import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { ReceiptStore } from '../src/cmc/receipts.js';
import { ALLOWED_TOOLS, callSyraLp, previewParams } from '../src/syra/lpPreview.js';
import { fetchMeteora } from '../src/syra/meteoraEnrich.js';
import { paidCmcCall, parsePaymentRequired, SpendGuard, type PayFetch } from '../src/syra/x402Cmc.js';

describe('Syra LP allowlist', () => {
  it('has exactly three read or preview tools', () => {
    expect([...ALLOWED_TOOLS]).toEqual(['lpbot-status', 'lpbot-hot', 'lpbot-preview-open']);
  });

  it.each([
    'lpbot-confirm-open',
    'lpbot-open',
    'lpbot-preview-close',
    'lpbot-confirm-close',
    'lpbot-confirm-withdraw',
    'lpbot-preview-withdraw',
    'lpbot-preview-swap',
    'lpbot-confirm-swap',
    'lpbot-confirm-cashout',
    'lpbot-preview-cashout',
    'lpbot-autopilot-run',
    'lpbot-payout-set',
    'lpbot-status ',
    'LPBOT-STATUS',
    '__proto__',
    '',
  ])('throws on %j before any network call', async (toolId) => {
    const fetchImpl = vi.fn();
    await expect(callSyraLp(toolId, {}, 'token', fetchImpl)).rejects.toThrow(/allowlist/);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('sends the token in the header to one fixed url', async () => {
    const fetchImpl = vi.fn(async () => new Response('{"ok":true}'));
    await callSyraLp('lpbot-hot', { sort: 'smart' }, 'tok', fetchImpl as unknown as typeof fetch);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.syraa.fun/lpbot/mcp/call');
    expect((init.headers as Record<string, string>)['X-Syra-Lp-Mcp-Token']).toBe('tok');
    expect(JSON.parse(String(init.body))).toEqual({ toolId: 'lpbot-hot', params: { sort: 'smart' } });
  });

  it('reports HTTP errors', async () => {
    await expect(
      callSyraLp('lpbot-status', {}, 't', (async () => new Response('', { status: 500 })) as unknown as typeof fetch),
    ).rejects.toThrow('500');
  });

  it('builds a small SOL-only preview without auto-rebalance', () => {
    expect(previewParams('p', 0.1, 50)).toEqual({
      poolAddress: 'p',
      depositMode: 'sol_only',
      depositSol: 0.1,
      pctBelow: 50,
      lpShape: 'spot',
    });
    for (const bad of [0, -1, 1.01, NaN]) expect(() => previewParams('p', bad, 50)).toThrow();
  });
});

describe('Meteora enrichment', () => {
  it('is marked non-CMC and computes fee/TVL', async () => {
    const receipts = new ReceiptStore();
    const body = { pool_config: { bin_step: 50, base_fee_pct: 0.75 }, tvl: 1000, fees: { '24h': 20 } };
    const info = await fetchMeteora(
      'p',
      receipts,
      (async () => new Response(JSON.stringify(body))) as unknown as typeof fetch,
    );
    expect(info).toMatchObject({ source: 'non-CMC', binStep: 50, baseFeePct: 0.75, feeTvlPct: 2 });
    expect(receipts.get(info.receiptId)?.mode).toBe('non-cmc');
  });
  it('fails cleanly', async () => {
    await expect(
      fetchMeteora(
        'p',
        new ReceiptStore(),
        (async () => new Response('x', { status: 404 })) as unknown as typeof fetch,
      ),
    ).rejects.toThrow('404');
  });
});

describe('x402 (mocked 402 flow)', () => {
  const USDC = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
  const option = (over: object = {}) => ({
    scheme: 'exact',
    network: 'eip155:8453',
    asset: USDC,
    amount: '10000',
    payTo: '0xpay',
    maxTimeoutSeconds: 30,
    extra: {},
    ...over,
  });
  const header = (accepts: object[]) =>
    Buffer.from(JSON.stringify({ x402Version: 2, resource: { url: 'u' }, accepts })).toString('base64');
  const PATH = '/x402/v1/dex/search';

  function deps(accepts: object[] = [option()], guard = new SpendGuard(0.01, 0.2)) {
    const sign = vi.fn(async () => 'signature');
    const payFetch = vi.fn<PayFetch>(async (_url, _init, options) => {
      await options.signPayment();
      return { ok: true, status: 200, data: { data: [1] }, charged: true };
    });
    const fetchImpl = vi.fn(
      async () => new Response('{}', { status: 402, headers: { 'payment-required': header(accepts) } }),
    ) as unknown as typeof fetch;
    return { guard, receipts: new ReceiptStore(), sign, payFetch, fetchImpl, secrets: ['super-secret-value'] };
  }

  it('reads the price of the Base USDC option', () => {
    const parsed = parsePaymentRequired(header([option({ network: 'eip155:56', amount: '1' }), option()]));
    expect(parsed).toMatchObject({ usd: 0.01, x402Version: 2, option: { network: 'eip155:8453' } });
  });
  it.each([
    ['another network', [option({ network: 'eip155:56' })]],
    ['another asset', [option({ asset: '0xdead' })]],
    ['another scheme', [option({ scheme: 'upto' })]],
    ['a non-integer amount', [option({ amount: '0.01' })]],
    ['nothing', []],
  ])('refuses %s', (_, accepts) => {
    expect(() => parsePaymentRequired(header(accepts))).toThrow();
  });
  it('pays once and leaves a receipt without secrets', async () => {
    const d = deps();
    const result = await paidCmcCall(PATH, { q: 'x' }, d);
    expect(result).toMatchObject({ priceUsd: 0.01, charged: true });
    expect(d.sign).toHaveBeenCalledTimes(1);
    expect(d.receipts.latest(1)[0]).toMatchObject({ mode: 'x402', endpoint: PATH, httpStatus: 200 });
    expect(JSON.stringify(d.receipts.latest(1))).not.toMatch(/signature|super-secret/);
    expect(d.guard.spentToday).toBeCloseTo(0.01);
  });
  it('never signs above the per-call cap', async () => {
    const d = deps([option({ amount: '10001' })]);
    await expect(paidCmcCall(PATH, {}, d)).rejects.toThrow(/per-call cap/);
    expect(d.sign).not.toHaveBeenCalled();
  });
  it('never signs above the daily cap', async () => {
    const d = deps([option()], new SpendGuard(0.01, 0.015));
    await paidCmcCall(PATH, {}, d);
    await expect(paidCmcCall(PATH, {}, d)).rejects.toThrow(/Daily/);
    expect(d.sign).toHaveBeenCalledTimes(1);
  });
  it('refuses to sign twice in one call', async () => {
    const d = deps();
    d.payFetch.mockImplementation(async (_u, _i, options) => {
      await options.signPayment();
      await options.signPayment();
      return { ok: true, status: 200, charged: true };
    });
    await expect(paidCmcCall(PATH, {}, d)).rejects.toThrow(/twice/);
    expect(d.sign).toHaveBeenCalledTimes(1);
  });
  it('refuses paths outside the allowlist without a request', async () => {
    const d = deps();
    await expect(paidCmcCall('/x402/v9/anything', {}, d)).rejects.toThrow(/allowlist/);
    expect(d.fetchImpl).not.toHaveBeenCalled();
  });
  it('stops when the server does not quote a price', async () => {
    const d = { ...deps(), fetchImpl: (async () => new Response('{}')) as unknown as typeof fetch };
    await expect(paidCmcCall(PATH, {}, d)).rejects.toThrow(/402/);
  });
  it('reports a failed payment without secrets', async () => {
    const d = deps();
    d.payFetch.mockResolvedValue({ ok: false, status: 402, charged: false, error: 'bad super-secret-value' });
    await expect(paidCmcCall(PATH, {}, d)).rejects.toThrow('bad [REDACTED]');
  });
  it('persists the daily spend across restarts and rolls over', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'radar-')), 'x', 's.json');
    let now = Date.parse('2026-12-03T10:00:00Z');
    new SpendGuard(1, 1, file, () => now).reserve(0.9);
    expect(() => new SpendGuard(1, 1, file, () => now).reserve(0.2)).toThrow(/Daily/);
    now += 86_400_000;
    expect(new SpendGuard(1, 1, file, () => now).spentToday).toBe(0);
    expect(() => new SpendGuard(1, 1).reserve(0)).toThrow(/positive/);
  });
});
