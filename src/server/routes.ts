import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { HTTPException } from 'hono/http-exception';
import { streamSSE } from 'hono/streaming';
import { z } from 'zod';
import type { App } from '../app.js';
import { CmcError } from '../cmc/client.js';
import { toRef, type Receipt } from '../cmc/receipts.js';
import { CHAINS, getChain } from '../config.js';
import { watchInput } from '../live/watchlist.js';
import { createMcpServer } from '../mcp/server.js';
import { TOOLS } from '../mcp/tools.js';
import { callSyraLp, previewParams } from '../syra/lpPreview.js';
import {
  evidenceView,
  liveView,
  findingsView,
  methodView,
  versionView,
  modeInfo,
  poolView,
  radarView,
  regimeView,
  repeatLpView,
  usageView,
  withReceipts,
} from '../views.js';
import { RULES } from '../core/rules.js';
import { BodyCache, RateLimiter } from './cache.js';
import { openapi } from './openapi.js';

export interface RouteOptions {
  /** Reads the socket address; injected so tests can run without a socket. */
  clientIp?: (c: Context) => string;
  /** While true, health answers 503 so a deploy keeps the old instance until this one has data. */
  warming?: () => boolean;
}

const chainParam = z.enum(Object.keys(CHAINS) as [string, ...string[]]).catch('solana');

export function createRoutes(app: App, options: RouteOptions = {}): Hono {
  const api = new Hono();
  // Pool lookups can spend credits, so they get a tighter limit than cached reads.
  const reads = new RateLimiter(240, 60_000);
  const costly = new RateLimiter(20, 60_000);
  const ip = (c: Context) => options.clientIp?.(c) ?? 'local';

  const bodies = new BodyCache();
  const compact = (c: Context) => c.req.query('receipts') === 'compact';
  /** Pages ask for compact receipts and load the full ones on click. Everyone else gets them in full. */
  const shape = <T extends { receipts: Receipt[] }>(c: Context, body: T) =>
    compact(c) ? { ...body, receipts: body.receipts.map(toRef) } : body;
  /** `version` must change whenever the body would, apart from its `asOf` time. */
  const versioned = <T extends { receipts: Receipt[] }>(c: Context, key: string, version: unknown, build: () => T) => {
    const { mode, degraded, blocked } = modeInfo(app);
    const name = `${key}:${compact(c)}`;
    const etag = bodies.etag(JSON.stringify([name, version, mode, degraded, blocked]));
    const headers = { ETag: etag, 'Cache-Control': 'no-cache' };
    const known = c.req
      .header('if-none-match')
      ?.split(',')
      .map((tag) => tag.trim());
    if (known?.includes(etag)) return c.body(null, 304, headers);
    return c.body(
      bodies.body(name, etag, () => shape(c, build())),
      200,
      {
        ...headers,
        'Content-Type': 'application/json',
      },
    );
  };

  api.use('*', async (c, next) => {
    await next();
    c.header('X-Content-Type-Options', 'nosniff');
    c.header('Referrer-Policy', 'no-referrer');
    c.header('X-Frame-Options', 'DENY');
  });
  api.use('/api/*', async (c, next) => {
    if (!reads.allow(ip(c))) return c.json({ error: 'Too many requests' }, 429);
    return next();
  });
  api.use('/api/watchlist', bodyLimit({ maxSize: 4 * 1024 }));
  api.use('/api/syra/*', bodyLimit({ maxSize: 4 * 1024 }));
  api.use('/mcp', bodyLimit({ maxSize: 64 * 1024 }));

  api.onError((error, c) => {
    if (error instanceof CmcError) {
      const status = error.kind === 'budget' || error.kind === 'rate' ? 503 : error.kind === 'plan' ? 403 : 502;
      return c.json({ error: error.message, kind: error.kind, endpoint: error.endpoint }, status);
    }
    if (error instanceof HTTPException) return error.getResponse();
    console.error(error.message);
    return c.json({ error: 'Internal error' }, 500);
  });

  api.get('/api/health', (c) =>
    c.json(
      {
        ok: true,
        ...modeInfo(app),
        version: versionView().short,
        scanReady: app.radar.latest('solana', 'meteora-dlmm') !== null,
      },
      options.warming?.() ? 503 : 200,
    ),
  );

  api.get('/api/radar', (c) => {
    const chain = chainParam.parse(c.req.query('chain'));
    const dex = c.req.query('dex') ?? getChain(chain).defaultDex;
    if (!getChain(chain).dexes[dex]) return c.json({ error: 'Unknown dex for this chain' }, 400);
    const limit = z.coerce.number().int().min(1).max(300).catch(50).parse(c.req.query('limit'));
    const scan = app.radar.latest(chain, dex);
    // Other chains scan on first request; the default DEX scans on a timer.
    if (!scan && !app.radar.progress.running && costly.allow(ip(c))) {
      void app.radar.scan(chain, dex).catch((error: Error) => console.error(`Scan failed: ${error.message}`));
    }
    const build = () => withReceipts(app, radarView(app, scan, limit));
    if (!scan) return c.json(shape(c, build()));
    const { running, step, error } = app.radar.progress;
    return versioned(c, `radar:${chain}:${dex}:${limit}`, [scan.finishedAt, running, step, error], build);
  });

  api.get('/api/pool/:address', async (c) => {
    const chain = chainParam.parse(c.req.query('chain'));
    const address = c.req.param('address');
    if (!getChain(chain).addressPattern.test(address)) return c.json({ error: 'Not a valid pool address' }, 400);
    const known = app.radar.latest(chain, getChain(chain).defaultDex)?.rows.some((row) => row.pool.address === address);
    if (!known && !costly.allow(ip(c))) return c.json({ error: 'Too many pool lookups' }, 429);
    const view = await poolView(app, address, chain);
    return view ? c.json(shape(c, withReceipts(app, view))) : c.json({ error: 'CMC does not know this pool' }, 404);
  });

  api.get('/api/regime', async (c) => {
    const chain = chainParam.parse(c.req.query('chain'));
    const regime = await app.radar.regime(chain);
    return versioned(c, `regime:${chain}`, regime, () => withReceipts(app, regimeView(app, regime)));
  });

  api.get('/api/repeat-lps', (c) => {
    const chain = chainParam.parse(c.req.query('chain'));
    const scan = app.radar.latest(chain, getChain(chain).defaultDex);
    return versioned(c, `repeat:${chain}`, scan?.finishedAt, () => withReceipts(app, repeatLpView(app, scan)));
  });

  api.get('/api/live', (c) => versioned(c, 'live', app.live.version, () => withReceipts(app, liveView(app))));
  api.get('/api/method', (c) => c.json(methodView()));
  api.get('/api/version', (c) => c.json(versionView()));
  api.get('/api/findings', (c) => {
    const findings = findingsView();
    return findings ? c.json(findings) : c.json({ error: 'No saved findings' }, 404);
  });
  api.get('/api/evidence', (c) =>
    versioned(c, 'evidence', [app.cmc.receipts.version, app.cmc.budget.usage(), app.live.version], () =>
      evidenceView(app),
    ),
  );
  api.get('/api/receipts', (c) => {
    const ids = (c.req.query('ids') ?? '').split(',').filter(Boolean).slice(0, 100);
    return c.json({ ...modeInfo(app), receipts: app.cmc.receipts.pick(ids) });
  });
  api.get('/api/usage', (c) => c.json(usageView(app)));

  api.get('/api/stream', (c) => {
    const queue: { event: string; data: string }[] = [];
    let wake: (() => void) | null = null;
    const unsubscribe = app.hub.subscribe((message) => {
      if (queue.length < 200) queue.push({ event: message.event, data: JSON.stringify(message.data) });
      wake?.();
    });
    if (!unsubscribe) return c.json({ error: 'Too many stream clients' }, 503);
    c.header('X-Accel-Buffering', 'no');
    return streamSSE(c, async (stream) => {
      let open = true;
      stream.onAbort(() => {
        open = false;
        unsubscribe();
        wake?.();
      });
      await stream.writeSSE({ event: 'status', data: JSON.stringify(app.live.status()) });
      while (open) {
        const next = queue.shift();
        if (next) {
          await stream.writeSSE(next);
          continue;
        }
        const timedOut = await new Promise<boolean>((resolve) => {
          const timer = setTimeout(() => resolve(true), 20_000);
          wake = () => {
            clearTimeout(timer);
            resolve(false);
          };
        });
        wake = null;
        if (timedOut && open) await stream.writeSSE({ event: 'ping', data: '{}' });
      }
    });
  });

  api.get('/api/watchlist', (c) => {
    const scan = app.radar.latest('solana', 'meteora-dlmm');
    const entries = app.watchlist.list().map((entry) => ({
      ...entry,
      classification: scan?.rows.find((row) => row.pool.address === entry.pool)?.verdict.classification ?? null,
    }));
    return c.json({ ...modeInfo(app), entries });
  });

  api.post('/api/watchlist', async (c) => {
    if (!costly.allow(ip(c))) return c.json({ error: 'Too many requests' }, 429);
    const parsed = watchInput.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: parsed.error.issues[0]?.message ?? 'Invalid body' }, 400);
    const input = parsed.data;
    const report = await app.radar.pool(input.pool, input.chain);
    if (!report) return c.json({ error: 'CMC does not know this pool' }, 404);
    const { pool } = report.row;
    const saved = app.watchlist.put({
      pool: pool.address,
      chain: input.chain,
      token: pool.target.address,
      quote: pool.quote.address,
      symbol: pool.name,
      bandBottom: input.bandBottom,
      bandTop: input.bandTop,
      addedAt: new Date().toISOString(),
    });
    if (!saved) return c.json({ error: 'The watchlist is full' }, 409);
    app.live.refresh();
    return c.json({ ok: true, entries: app.watchlist.list() }, 201);
  });

  api.delete('/api/watchlist/:address', (c) => {
    const removed = app.watchlist.remove(c.req.param('address'));
    if (removed) app.live.refresh();
    return c.json({ ok: removed, entries: app.watchlist.list() }, removed ? 200 : 404);
  });

  // The preview uses the operator's own Syra token, so it exists on a local server only.
  const previewEnabled = Boolean(app.config.syraLpToken) && !app.config.publicBaseUrl && !app.cmc.recorded;
  api.get('/api/syra/status', (c) => c.json({ previewEnabled }));
  api.post('/api/syra/preview', async (c) => {
    const token = app.config.syraLpToken;
    if (!previewEnabled || !token) return c.json({ error: 'Syra LP preview is off' }, 404);
    const body = z
      .object({ pool: z.string().regex(getChain('solana').addressPattern), depositSol: z.number().positive().max(1) })
      .safeParse(await c.req.json().catch(() => null));
    if (!body.success) return c.json({ error: 'Invalid body' }, 400);
    const params = previewParams(body.data.pool, body.data.depositSol, RULES.plan.depthPct);
    const preview = await callSyraLp('lpbot-preview-open', params, token);
    return c.json({ note: 'Preview only. Nothing was opened or signed.', preview });
  });

  api.all('/mcp', async (c) => {
    if (!costly.allow(`mcp:${ip(c)}`)) return c.json({ error: 'Too many requests' }, 429);
    // Stateless: a new server and transport per request, so clients cannot share state.
    const server = createMcpServer(app, { allowPaid: false });
    const transport = new WebStandardStreamableHTTPServerTransport({ enableJsonResponse: true });
    await server.connect(transport);
    return transport.handleRequest(c.req.raw);
  });

  const baseUrl = () => app.config.publicBaseUrl ?? `http://localhost:${app.config.port}`;
  api.get('/openapi.json', (c) => c.json(openapi(baseUrl())));
  api.get('/llms.txt', (c) =>
    c.text(
      [
        '# Tidewatch (by Syra)',
        '',
        'Meteora DLMM pool radar on CoinMarketCap data. Deterministic heuristics with a receipt for every number. Not financial advice.',
        '',
        'Created by Syra (https://syraa.fun).',
        '',
        `REST: ${baseUrl()}/openapi.json`,
        `MCP (streamable HTTP): ${baseUrl()}/mcp`,
        '',
        '## MCP tools',
        ...TOOLS.map((tool) => `- ${tool.name}: ${tool.description}`),
        '',
        'Always repeat the data label: LIVE, CACHED, RECORDED or DERIVED.',
      ].join('\n'),
    ),
  );
  return api;
}
