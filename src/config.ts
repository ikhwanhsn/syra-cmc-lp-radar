/** Runtime configuration. The CMC key lives here and in the request headers, nowhere else. */

export interface ChainConfig {
  id: string;
  platformId: number;
  /** Value for `network_slug` (pairs) and `platform` / `platformName` (DEX v1). */
  slug: string;
  nativeUcid: number;
  nativeSymbol: string;
  /** Quote assets, by contract address. Comparison is case-insensitive for EVM chains. */
  quotes: Record<string, string>;
  dexes: Record<string, { label: string; exchangeId?: number }>;
  defaultDex: string;
  addressPattern: RegExp;
}

const EVM_ADDRESS = /^0x[0-9a-fA-F]{40}$/;

export const CHAINS: Record<string, ChainConfig> = {
  solana: {
    id: 'solana',
    platformId: 16,
    slug: 'solana',
    nativeUcid: 5426,
    nativeSymbol: 'SOL',
    quotes: {
      So11111111111111111111111111111111111111112: 'SOL',
      EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: 'USDC',
      Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB: 'USDT',
    },
    dexes: { 'meteora-dlmm': { label: 'Meteora DLMM', exchangeId: 9882 } },
    defaultDex: 'meteora-dlmm',
    addressPattern: /^[1-9A-HJ-NP-Za-km-z]{32,44}$/,
  },
  bsc: {
    id: 'bsc',
    platformId: 14,
    slug: 'bsc',
    nativeUcid: 1839,
    nativeSymbol: 'BNB',
    quotes: {
      '0xbb4cdb9cbd36b01bd1cbaebf2de08d9173bc095c': 'WBNB',
      '0x55d398326f99059ff775485246999027b3197955': 'USDT',
      '0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d': 'USDC',
    },
    dexes: { 'pancakeswap-v3-bsc': { label: 'PancakeSwap v3' } },
    defaultDex: 'pancakeswap-v3-bsc',
    addressPattern: EVM_ADDRESS,
  },
  base: {
    id: 'base',
    platformId: 199,
    slug: 'base',
    nativeUcid: 1027,
    nativeSymbol: 'ETH',
    quotes: {
      '0x4200000000000000000000000000000000000006': 'WETH',
      '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913': 'USDC',
    },
    dexes: { 'uniswap-v3-base': { label: 'Uniswap v3 (Base)' } },
    defaultDex: 'uniswap-v3-base',
    addressPattern: EVM_ADDRESS,
  },
  ethereum: {
    id: 'ethereum',
    platformId: 1,
    slug: 'ethereum',
    nativeUcid: 1027,
    nativeSymbol: 'ETH',
    quotes: {
      '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2': 'WETH',
      '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48': 'USDC',
      '0xdac17f958d2ee523a2206206994597c13d831ec7': 'USDT',
    },
    dexes: { 'uniswap-v3': { label: 'Uniswap v3 (Ethereum)' } },
    defaultDex: 'uniswap-v3',
    addressPattern: EVM_ADDRESS,
  },
};

export type Mode = 'keyed' | 'keyless' | 'recorded';

export interface Config {
  mode: Mode;
  apiKey: string | undefined;
  dailyCreditCap: number;
  wsDailyCreditCap: number;
  universe: number;
  shortlist: number;
  liquidityMin: number;
  volumeMin: number;
  /** In-depth checks per scan once the key is gone (keyless is limited to about one call per 2 s). */
  keylessShortlist: number;
  /** Optional time (CMC_KEY_UNTIL, ISO) after which the key is put aside, for a key that expires. */
  keyUntil: number | null;
  /** Why the key was put aside at boot, if it was. */
  keyRetired: string | null;
  scanMinutes: number;
  port: number;
  publicBaseUrl: string | undefined;
  dataDir: string;
  recordedDir: string;
  syraLpToken: string | undefined;
  meteoraEnrich: boolean;
  x402: {
    enabled: boolean;
    privateKey: string | undefined;
    maxUsdPerCall: number;
    dailyCapUsd: number;
  };
}

function number(value: string | undefined, fallback: number): number {
  if (value === undefined || value.trim() === '') return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error(`Expected a non-negative number in the environment, got "${value}"`);
  }
  return parsed;
}

function text(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env, now = Date.now()): Config {
  const keyUntil = text(env.CMC_KEY_UNTIL) ? Date.parse(env.CMC_KEY_UNTIL as string) : null;
  if (keyUntil !== null && Number.isNaN(keyUntil)) {
    throw new Error(`Expected an ISO time in CMC_KEY_UNTIL, got "${env.CMC_KEY_UNTIL}"`);
  }
  const configured = text(env.CMC_PRO_API_KEY);
  const keyRetired =
    configured && keyUntil !== null && now >= keyUntil
      ? `CMC_KEY_UNTIL (${new Date(keyUntil).toISOString()}) has passed, so the key is not used`
      : null;
  const apiKey = keyRetired ? undefined : configured;
  const mode: Mode = env.CMC_MODE === 'recorded' ? 'recorded' : apiKey ? 'keyed' : 'keyless';
  return {
    keylessShortlist: number(env.RADAR_KEYLESS_SHORTLIST, 10),
    keyUntil,
    keyRetired: mode === 'recorded' ? null : keyRetired,
    mode,
    // Recorded mode never needs the key, so it does not hold it.
    apiKey: mode === 'keyed' ? apiKey : undefined,
    dailyCreditCap: number(env.CMC_DAILY_CREDIT_CAP, 15_000),
    wsDailyCreditCap: number(env.CMC_WS_DAILY_CREDIT_CAP, 8_000),
    universe: number(env.RADAR_UNIVERSE, 300),
    shortlist: number(env.RADAR_SHORTLIST, mode === 'keyless' ? 10 : 40),
    liquidityMin: number(env.RADAR_LIQUIDITY_MIN, 20_000),
    volumeMin: number(env.RADAR_VOLUME_MIN, 50_000),
    scanMinutes: Math.max(15, number(env.RADAR_SCAN_MINUTES, 60)),
    port: number(env.PORT, 8787),
    publicBaseUrl: text(env.PUBLIC_BASE_URL),
    dataDir: text(env.DATA_DIR) ?? 'data',
    recordedDir: text(env.RECORDED_DIR) ?? 'tests/fixtures/session',
    syraLpToken: text(env.SYRA_LP_MCP_TOKEN),
    meteoraEnrich: env.ENABLE_METEORA_ENRICH === 'true',
    x402: {
      enabled: env.CMC_X402_ENABLED === 'true',
      privateKey: text(env.X402_EVM_PRIVATE_KEY),
      maxUsdPerCall: number(env.X402_MAX_USD_PER_CALL, 0.01),
      dailyCapUsd: number(env.X402_DAILY_CAP_USD, 0.2),
    },
  };
}

export function getChain(id: string): ChainConfig {
  const chain = CHAINS[id];
  if (!chain) throw new Error(`Unknown chain "${id}". Known: ${Object.keys(CHAINS).join(', ')}`);
  return chain;
}

/** Solana addresses are case-sensitive; EVM addresses are not. */
export function sameAddress(a: string, b: string): boolean {
  return a === b || (a.startsWith('0x') && a.toLowerCase() === b.toLowerCase());
}

export function quoteSymbol(chain: ChainConfig, address: string): string | undefined {
  return chain.quotes[address] ?? chain.quotes[address.toLowerCase()];
}
