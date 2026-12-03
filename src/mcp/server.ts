import { join } from 'node:path';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { App } from '../app.js';
import { SpendGuard, X402_PATHS, createBaseSigner, loadPayFetch, paidCmcCall } from '../syra/x402Cmc.js';
import { TOOLS } from './tools.js';

const text = (value: string) => ({ type: 'text' as const, text: value });

export interface McpOptions {
  /** Only the local stdio server may spend. The HTTP endpoint never gets the paid tool. */
  allowPaid: boolean;
}

export function createMcpServer(app: App, options: McpOptions): McpServer {
  const server = new McpServer(
    { name: 'syra-cmc-lp-radar', version: '0.1.0' },
    {
      instructions:
        'LP pool radar on CoinMarketCap data. Results are heuristics with receipts, not financial advice. Always state the data label (LIVE, CACHED, RECORDED).',
    },
  );
  for (const tool of TOOLS) {
    server.registerTool(
      tool.name,
      {
        title: tool.title,
        description: tool.description,
        inputSchema: tool.input,
        annotations: { readOnlyHint: true, openWorldHint: true },
      },
      async (args: Record<string, unknown>) => {
        try {
          const result = await tool.run(app, z.object(tool.input).parse(args));
          return {
            content: [text(result.summary), text(JSON.stringify(result.data))],
            structuredContent: result.data as Record<string, unknown>,
          };
        } catch (error) {
          return { isError: true, content: [text(error instanceof Error ? error.message : String(error))] };
        }
      },
    );
  }

  const { x402 } = app.config;
  if (options.allowPaid && x402.enabled && x402.privateKey && !app.cmc.recorded) {
    const privateKey = x402.privateKey;
    const guard = new SpendGuard(x402.maxUsdPerCall, x402.dailyCapUsd, join(app.config.dataDir, 'x402-spend.json'));
    server.registerTool(
      'lp_cmc_paid_call',
      {
        title: 'Pay CMC per call',
        description: `Pays real USDC on Base for one CMC x402 call. Cap $${x402.maxUsdPerCall} per call, $${x402.dailyCapUsd} per day. Ask the user before each call.`,
        inputSchema: {
          path: z.enum(X402_PATHS),
          params: z.record(z.string().max(40), z.string().max(200)),
        },
        annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: true },
      },
      async (args) => {
        try {
          const result = await paidCmcCall(args.path, args.params, {
            guard,
            receipts: app.cmc.receipts,
            sign: await createBaseSigner(privateKey),
            payFetch: await loadPayFetch(),
            secrets: [privateKey],
          });
          const data = {
            priceUsd: result.priceUsd,
            charged: result.charged,
            spentToday: guard.spentToday,
            receipts: [result.receipt],
            result: result.data,
          };
          return {
            content: [text(`Paid $${result.priceUsd}. Spent today $${guard.spentToday}.`), text(JSON.stringify(data))],
          };
        } catch (error) {
          return { isError: true, content: [text(error instanceof Error ? error.message : String(error))] };
        }
      },
    );
  }
  return server;
}
