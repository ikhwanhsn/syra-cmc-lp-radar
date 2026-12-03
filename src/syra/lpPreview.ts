/**
 * Optional handoff to Syra LP. Off unless SYRA_LP_MCP_TOKEN is set.
 * Preview only: nothing here can confirm, open, close, swap, withdraw or cash out.
 */
export const SYRA_LP_URL = 'https://api.syraa.fun/lpbot/mcp/call';
export const ALLOWED_TOOLS = ['lpbot-status', 'lpbot-hot', 'lpbot-preview-open'] as const;
export type AllowedTool = (typeof ALLOWED_TOOLS)[number];

export class ToolNotAllowedError extends Error {
  constructor(toolId: string) {
    super(`Tool "${toolId}" is not on the allowlist`);
    this.name = 'ToolNotAllowedError';
  }
}

export function assertAllowed(toolId: string): asserts toolId is AllowedTool {
  if (!(ALLOWED_TOOLS as readonly string[]).includes(toolId)) throw new ToolNotAllowedError(toolId);
}

export async function callSyraLp(
  toolId: string,
  params: Record<string, unknown>,
  token: string,
  fetchImpl: typeof fetch = fetch,
): Promise<unknown> {
  assertAllowed(toolId);
  const response = await fetchImpl(SYRA_LP_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Syra-Lp-Mcp-Token': token },
    body: JSON.stringify({ toolId, params }),
    signal: AbortSignal.timeout(20_000),
    redirect: 'error',
  });
  if (!response.ok) throw new Error(`Syra LP answered HTTP ${response.status}`);
  return (await response.json()) as unknown;
}

/** SOL-only bid below price, per https://api.syraa.fun/skill-lp.md. Spot, no auto-rebalance. */
export function previewParams(pool: string, depositSol: number, depthPct: number): Record<string, unknown> {
  if (!(depositSol > 0 && depositSol <= 1)) throw new Error('depositSol must be above 0 and at most 1');
  return { poolAddress: pool, depositMode: 'sol_only', depositSol, pctBelow: depthPct, lpShape: 'spot' };
}
