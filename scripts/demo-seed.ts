/** Copies one evidence run into tests/fixtures/session, which powers `pnpm demo` and the tests. */
import { cpSync, existsSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import type { RecordingManifest } from '../src/cmc/transport.js';

const root = 'docs/evidence';
const runs = readdirSync(root)
  .filter((name) => existsSync(join(root, name, 'manifest.json')))
  .sort();
const run = process.argv[2] ?? runs.at(-1);
if (!run) throw new Error('No evidence run found. Run "pnpm evidence" first.');
const from = join(root, run);
const to = 'tests/fixtures/session';
rmSync(to, { recursive: true, force: true });
const manifest = JSON.parse(readFileSync(join(from, 'manifest.json'), 'utf8')) as RecordingManifest;
for (const entry of manifest.entries) cpSync(join(from, entry.file), join(to, entry.file), { recursive: true });
for (const file of ['manifest.json', 'ws-transcript.jsonl']) {
  if (existsSync(join(from, file))) cpSync(join(from, file), join(to, file));
}
console.log(`Seeded ${to} from ${from} (${manifest.entries.length} calls, ${manifest.mode}, ${manifest.recordedAt})`);
