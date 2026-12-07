export const ROUTES = [
  ['get', '/api/radar', 'Ranked pools from the latest scan', ['chain', 'dex', 'limit']],
  ['get', '/api/pool/{address}', 'One pool: rule checks, score, LP flow, plan', ['address', 'chain']],
  ['get', '/api/regime', 'Market regime and its inputs', ['chain']],
  ['get', '/api/repeat-lps', 'Wallets adding liquidity across several tokens', ['chain']],
  ['get', '/api/live', 'Recent LP events and alerts', []],
  ['get', '/api/method', 'Rules, thresholds, sources, limits and endpoints', []],
  ['get', '/api/evidence', 'Last 200 receipts and credit usage', []],
  ['get', '/api/usage', 'Credit usage and live-layer status', []],
  ['get', '/api/stream', 'Server-sent events: lp, alert, metric, price, status, scan', []],
  ['get', '/api/watchlist', 'Watched pools', []],
  ['post', '/api/watchlist', 'Watch a pool, with an optional price band', []],
  ['delete', '/api/watchlist/{address}', 'Stop watching a pool', ['address']],
  ['get', '/api/health', 'Health check', []],
  ['get', '/api/version', 'Commit that is live and when it booted', []],
  ['get', '/api/findings', 'Saved replay result for the cooled-runner thesis (docs/findings.json)', []],
] as const;

export function openapi(baseUrl: string) {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const [method, path, summary, params] of ROUTES) {
    const entry: Record<string, unknown> = {
      summary,
      parameters: params.map((name) => ({
        name,
        in: path.includes(`{${name}}`) ? 'path' : 'query',
        required: path.includes(`{${name}}`),
        schema: { type: name === 'limit' ? 'integer' : 'string' },
      })),
      responses: { 200: { description: 'Derived result. Numbers carry receiptIds; receipts[] holds the CMC calls.' } },
    };
    if (method === 'post') {
      entry.requestBody = {
        required: true,
        content: {
          'application/json': {
            schema: {
              type: 'object',
              required: ['pool'],
              properties: {
                pool: { type: 'string' },
                chain: { type: 'string', default: 'solana' },
                bandBottom: { type: 'number' },
                bandTop: { type: 'number' },
              },
            },
          },
        },
      };
    }
    paths[path] = { ...paths[path], [method]: entry };
  }
  return {
    openapi: '3.1.0',
    info: {
      title: 'Tidewatch by Syra',
      version: '0.1.0',
      contact: { name: 'Syra', url: 'https://syraa.fun' },
      description:
        'Derived LP scores, flags and plans on CoinMarketCap data. No raw CMC passthrough. Not financial advice.',
    },
    servers: [{ url: baseUrl }],
    paths,
  };
}
