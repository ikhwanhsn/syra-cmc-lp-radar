#!/usr/bin/env node
/**
 * Secret scan. --staged (pre-commit, default) or --all (tracked and untracked, not ignored).
 * Enable the hook with: git config core.hooksPath scripts/hooks
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

export function listFiles(mode) {
  const out =
    mode === 'staged'
      ? git('diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z')
      : git('ls-files', '--cached', '--others', '--exclude-standard', '-z');
  return out.split('\0').filter(Boolean);
}

// The real values are only in .env, so load it: a bare 32-hex key has no pattern of its own.
try {
  process.loadEnvFile('.env');
} catch {
  // No .env, nothing to load.
}

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}';
const PATTERNS = [
  ['CMC key (UUID v4)', new RegExp(`\\b${UUID}\\b`, 'i')],
  [
    'CMC header with a value',
    /X-CMC_PRO_API_KEY['"]?\s*[:=]\s*['"]?(?!\[REDACTED\]|\$|your|YOUR|apiKey|key\b)[A-Za-z0-9]{8}[A-Za-z0-9-]{8,}/,
  ],
  // Labelled only: hashes and transaction ids in evidence look the same as bare keys.
  ['hex private key', /(?:private|secret)[_ -]?key['"]?\s*[:=]\s*['"]?(?:0x)?[0-9a-f]{64}\b/i],
  ['base58 private key', /(?:private|secret)[_ -]?key['"]?\s*[:=]\s*['"]?[1-9A-HJ-NP-Za-km-z]{80,90}\b/i],
  ['Solana keypair array', /\[\s*(?:\d{1,3}\s*,\s*){63}\d{1,3}\s*\]/],
  ['PEM private key', /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----/],
  ['env file value', /^(?:CMC_PRO_API_KEY|SYRA_LP_MCP_TOKEN|X402_EVM_PRIVATE_KEY)=\S+/m],
];

/** Test-only values that match a pattern on purpose are built at run time, so nothing is allowlisted. */
export function scanText(text, env = process.env) {
  const hits = PATTERNS.filter(([, pattern]) => pattern.test(text)).map(([name]) => name);
  for (const name of ['CMC_PRO_API_KEY', 'SYRA_LP_MCP_TOKEN', 'X402_EVM_PRIVATE_KEY']) {
    const value = env[name];
    if (value && value.length >= 8 && text.includes(value)) hits.push(`the value of ${name}`);
  }
  return hits;
}

export function scan(mode) {
  const problems = [];
  for (const file of listFiles(mode)) {
    if (/(^|\/)\.env($|\.)/.test(file) && !file.endsWith('.env.example')) {
      problems.push(`${file}: env files must not be committed`);
      continue;
    }
    let text;
    try {
      text = mode === 'staged' ? git('show', `:${file}`) : readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    for (const hit of scanText(text)) problems.push(`${file}: ${hit}`);
  }
  return problems;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const mode = process.argv.includes('--all') ? 'all' : 'staged';
  const problems = scan(mode);
  if (problems.length) {
    console.error(`Possible secrets:\n${problems.map((item) => `  ${item}`).join('\n')}`);
    process.exit(1);
  }
  console.log(`No secrets found (${mode}).`);
}
