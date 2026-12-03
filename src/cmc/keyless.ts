/** Plan and access rules: which failures mean "not on this plan" and how to degrade. */

export const KEYED_BASE = 'https://pro-api.coinmarketcap.com';
export const KEYLESS_BASE = 'https://pro-api.coinmarketcap.com/public-api';

export type FailureKind =
  'plan' | 'auth' | 'rate' | 'credits' | 'budget' | 'request' | 'server' | 'network' | 'schema' | 'not_recorded';

const PLAN_CODES = new Set(['1005', '1006', '1013']);
const AUTH_CODES = new Set(['1001', '1002', '1003', '1004', '1007']);
const CREDIT_CODES = new Set(['1009', '1010']);
const RATE_CODES = new Set(['1008', '1011', '1022']);

export function classifyFailure(httpStatus: number, errorCode: string): FailureKind {
  if (PLAN_CODES.has(errorCode)) return 'plan';
  if (AUTH_CODES.has(errorCode)) return 'auth';
  if (CREDIT_CODES.has(errorCode)) return 'credits';
  if (RATE_CODES.has(errorCode) || httpStatus === 429) return 'rate';
  if (httpStatus === 401) return 'auth';
  if (httpStatus === 402 || httpStatus === 403) return 'plan';
  if (httpStatus >= 500 || errorCode === '500') return 'server';
  return 'request';
}

/** After one of these the key is unusable and the client falls back to the keyless root. */
export function shouldDropKey(kind: FailureKind): boolean {
  return kind === 'auth' || kind === 'credits';
}
