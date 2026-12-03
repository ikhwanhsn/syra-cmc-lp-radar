import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { EXCERPT_LIMIT, redact, sha256, type Receipt, type ReceiptStore } from '../cmc/receipts.js';

/**
 * Optional: let the local MCP server pay CMC per call over x402 on Base. Off by default,
 * never exposed on HTTP, and capped per call and per day.
 */
export const X402_PATHS = [
  '/x402/v4/dex/pairs/quotes/latest',
  '/x402/v1/dex/search',
  '/x402/v3/cryptocurrency/quotes/latest',
] as const;
export type X402Path = (typeof X402_PATHS)[number];

const HOST = 'https://pro-api.coinmarketcap.com';
const BASE_NETWORK = 'eip155:8453';
const BASE_USDC = '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913';

export interface PaymentOption {
  scheme: string;
  network: string;
  asset: string;
  amount: string;
  payTo: string;
  maxTimeoutSeconds: number;
  extra: Record<string, unknown>;
}

export interface PaymentRequired {
  x402Version: number;
  resource: unknown;
  option: PaymentOption;
  usd: number;
}

/** Reads the Payment-Required header. Only exact USDC on Base is accepted. */
export function parsePaymentRequired(header: string): PaymentRequired {
  const json = JSON.parse(Buffer.from(header, 'base64').toString('utf8')) as {
    x402Version?: number;
    resource?: unknown;
    accepts?: PaymentOption[];
  };
  const option = json.accepts?.find(
    (item) => item.scheme === 'exact' && item.network === BASE_NETWORK && item.asset.toLowerCase() === BASE_USDC,
  );
  if (!option) throw new Error('No exact USDC on Base option in Payment-Required');
  if (!/^\d+$/.test(option.amount)) throw new Error('Payment amount is not an integer');
  return { x402Version: json.x402Version ?? 2, resource: json.resource, option, usd: Number(option.amount) / 1e6 };
}

export class SpendGuard {
  private spent = 0;
  private day = '';

  constructor(
    readonly maxPerCall: number,
    readonly dailyCap: number,
    private readonly file: string | null = null,
    private readonly now: () => number = Date.now,
  ) {
    if (!file) return;
    try {
      const saved = JSON.parse(readFileSync(file, 'utf8')) as { day: string; spent: number };
      this.day = saved.day;
      this.spent = saved.spent;
    } catch {
      // First run.
    }
  }

  private roll(): void {
    const today = new Date(this.now()).toISOString().slice(0, 10);
    if (this.day !== today) {
      this.day = today;
      this.spent = 0;
    }
  }

  /** Reserves the amount before signing. A failed call stays counted, which is the safe side. */
  reserve(usd: number): void {
    this.roll();
    if (!(usd > 0)) throw new Error('Price must be positive');
    if (usd > this.maxPerCall + 1e-9) throw new Error(`Price $${usd} is above the per-call cap $${this.maxPerCall}`);
    if (this.spent + usd > this.dailyCap + 1e-9) throw new Error(`Daily x402 cap $${this.dailyCap} reached`);
    this.spent += usd;
    if (this.file) {
      mkdirSync(dirname(this.file), { recursive: true });
      writeFileSync(this.file, JSON.stringify({ day: this.day, spent: this.spent }));
    }
  }

  get spentToday(): number {
    this.roll();
    return this.spent;
  }
}

export type SignPayment = (required: PaymentRequired) => Promise<string>;

/** Same shape as fetchWithX402Payment from @syra-ai/x402-payer, so tests can inject a fake. */
export type PayFetch = (
  url: string,
  init: RequestInit,
  options: { signPayment: () => Promise<string>; paymentHeader: 'PAYMENT-SIGNATURE'; maxRetries: number },
) => Promise<{ ok: boolean; status: number; data?: unknown; charged: boolean; error?: string }>;

export interface X402Deps {
  guard: SpendGuard;
  receipts: ReceiptStore;
  sign: SignPayment;
  payFetch: PayFetch;
  secrets?: readonly (string | undefined)[];
  fetchImpl?: typeof fetch;
}

export interface PaidResult {
  data: unknown;
  receipt: Receipt;
  priceUsd: number;
  charged: boolean;
}

export async function paidCmcCall(path: string, params: Record<string, string>, deps: X402Deps): Promise<PaidResult> {
  if (!(X402_PATHS as readonly string[]).includes(path)) throw new Error(`Path ${path} is not on the x402 allowlist`);
  const url = `${HOST}${path}?${new URLSearchParams(params).toString()}`;
  const started = Date.now();

  // Ask for the price first, so caps are checked before anything is signed.
  const quote = await (deps.fetchImpl ?? fetch)(url, { redirect: 'error', signal: AbortSignal.timeout(15_000) });
  const header = quote.headers.get('payment-required');
  if (quote.status !== 402 || !header) throw new Error(`Expected a 402 quote, got HTTP ${quote.status}`);
  const required = parsePaymentRequired(header);

  let signed = false;
  const result = await deps.payFetch(
    url,
    { redirect: 'error' },
    {
      paymentHeader: 'PAYMENT-SIGNATURE',
      maxRetries: 0,
      signPayment: async () => {
        if (signed) throw new Error('Refusing to sign twice for one call');
        deps.guard.reserve(required.usd);
        signed = true;
        return deps.sign(required);
      },
    },
  );
  if (!result.ok) throw new Error(redact(result.error ?? `HTTP ${result.status}`, deps.secrets ?? []));

  const text = redact(JSON.stringify(result.data ?? null), deps.secrets ?? []);
  const receipt = deps.receipts.add({
    id: deps.receipts.nextId(),
    endpoint: path,
    method: 'GET',
    params: { ...params, priceUsd: required.usd, network: required.option.network },
    mode: 'x402',
    httpStatus: result.status,
    cmcStatus: null,
    fetchedAt: new Date().toISOString(),
    latencyMs: Date.now() - started,
    cache: 'live',
    sha256: sha256(text),
    excerpt: text.slice(0, EXCERPT_LIMIT),
  });
  return { data: result.data, receipt, priceUsd: required.usd, charged: result.charged };
}

/** Loads the optional packages only when the feature is on. */
export async function createBaseSigner(privateKey: string): Promise<SignPayment> {
  const [{ privateKeyToAccount }, { ExactEvmScheme }] = await Promise.all([
    import('viem/accounts'),
    import('@x402/evm/exact/client'),
  ]);
  const scheme = new ExactEvmScheme(privateKeyToAccount(privateKey as `0x${string}`));
  return async ({ x402Version, resource, option }) => {
    const signed = await scheme.createPaymentPayload(x402Version, option as never);
    return Buffer.from(JSON.stringify({ ...signed, resource, accepted: option })).toString('base64');
  };
}

export async function loadPayFetch(): Promise<PayFetch> {
  const { fetchWithX402Payment } = await import('@syra-ai/x402-payer');
  return fetchWithX402Payment as unknown as PayFetch;
}
