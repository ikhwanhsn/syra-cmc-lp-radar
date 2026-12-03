import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
// @ts-expect-error plain JS script
import { scan, scanText } from '../scripts/check-secrets.mjs';

const check = scanText as (text: string, env?: Record<string, string | undefined>) => string[];
// Built at run time, so this file itself stays clean.
const uuid = ['1a2b3c4d', '1a2b', '4c3d', '8a1b', '1a2b3c4d5e6f'].join('-');

describe('secret scan', () => {
  // A ZIP download has no git metadata to list files from.
  it.runIf(existsSync('.git'))('finds nothing in the repository', () => {
    expect((scan as (mode: string) => string[])('all')).toEqual([]);
  });
  it.each([
    ['a CMC key', `key: ${uuid}`],
    ['the header with a value', `X-CMC_PRO_API_KEY: ${'a1'.repeat(16)}`],
    ['a hex private key', `private_key = 0x${'ab'.repeat(32)}`],
    ['a base58 private key', `"secretKey": "${'5Jx'.repeat(29)}"`],
    ['a keypair array', `[${Array(64).fill(12).join(',')}]`],
    ['a PEM key', ['-----BEGIN', 'PRIVATE KEY-----'].join(' ')],
    ['a filled env line', `SYRA_LP_MCP_TOKEN${'='}abc`],
  ])('catches %s', (_, text) => {
    expect(check(text, {}).length).toBeGreaterThan(0);
  });
  it('catches the real key value wherever it is', () => {
    expect(check('log: opaque-key-value', { CMC_PRO_API_KEY: 'opaque-key-value' })).toHaveLength(1);
  });
  it('allows redacted headers, placeholders and hashes', () => {
    expect(
      check('"X-CMC_PRO_API_KEY":"[REDACTED]" -H "X-CMC_PRO_API_KEY: $CMC_PRO_API_KEY" sha256 ' + 'ab'.repeat(32), {}),
    ).toEqual([]);
    expect(check('CMC_PRO_API_KEY=\nCMC_MODE=live', {})).toEqual([]);
  });
});
