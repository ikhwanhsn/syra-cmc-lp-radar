import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import { getConnInfo } from '@hono/node-server/conninfo';
import { serveStatic } from '@hono/node-server/serve-static';
import { createApp } from '../app.js';
import { createRoutes } from './routes.js';

const app = createApp();
const started = Date.now();
/** Long enough for a keyed first scan that meets one rate-limit reset. After that the server takes traffic with or without data. */
const WARM_MS = 120_000;
const routes = createRoutes(app, {
  warming: () =>
    Boolean(app.config.publicBaseUrl) &&
    app.cmc.keyed &&
    !app.radar.latest('solana', 'meteora-dlmm') &&
    app.radar.progress.error === null &&
    Date.now() - started < WARM_MS,
  clientIp: (c) => {
    // Only trusted behind the deploy proxy. A client can forge it, so the daily credit caps are the real backstop.
    const forwarded = app.config.publicBaseUrl ? c.req.header('x-forwarded-for')?.split(',')[0]?.trim() : undefined;
    return forwarded || getConnInfo(c).remote.address || 'unknown';
  },
});

// Works from src (tsx) and from dist (node): both sit one level under the project root.
const web = resolve(dirname(fileURLToPath(import.meta.url)), '../../web/dist');
if (existsSync(web)) {
  const index = readFileSync(join(web, 'index.html'), 'utf8');
  // Vite puts a content hash in every asset name, so browsers can keep them forever.
  routes.use('/assets/*', async (c, next) => {
    await next();
    if (c.res.ok) c.header('Cache-Control', 'public, max-age=31536000, immutable');
  });
  routes.use('/assets/*', serveStatic({ root: relative(process.cwd(), web) || '.' }));
  routes.get('/favicon.svg', serveStatic({ root: relative(process.cwd(), web) || '.' }));
  routes.get('/og.png', serveStatic({ root: relative(process.cwd(), web) || '.' }));
  routes.get('/judge', (c) => c.redirect('/#/judge'));
  routes.get('*', (c) =>
    c.req.path.startsWith('/api/')
      ? c.json({ error: 'Not found' }, 404)
      : c.html(index, 200, { 'Cache-Control': 'no-cache' }),
  );
}

const server = serve(
  // Without PUBLIC_BASE_URL this is a local tool, so do not listen on the network.
  { fetch: routes.fetch, port: app.config.port, hostname: app.config.publicBaseUrl ? '0.0.0.0' : '127.0.0.1' },
  (info) => {
    const mode = app.cmc.recorded ? 'recorded' : app.cmc.keyed ? 'keyed' : 'keyless';
    console.log(`Tidewatch on http://localhost:${info.port} (${mode})`);
  },
);

async function scan(): Promise<void> {
  try {
    const result = await app.radar.scan();
    app.live.refresh();
    app.hub.publish({ event: 'scan', data: { finishedAt: result.finishedAt } });
  } catch (error) {
    console.error(`Scan failed: ${(error as Error).message}`);
  }
}

app.radar.onScan = () => console.log(app.radar.memoryLine());
app.live.start();
void scan();
if (!app.cmc.recorded) setInterval(() => void scan(), app.config.scanMinutes * 60_000).unref();

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    app.live.stop();
    app.cmc.budget.save();
    server.close();
    process.exit(0);
  });
}
