import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { z } from 'zod';
import { CHAINS } from '../config.js';

export const watchInput = z
  .object({
    pool: z.string().min(32).max(64),
    chain: z.enum(Object.keys(CHAINS) as [string, ...string[]]).default('solana'),
    bandBottom: z.number().positive().finite().optional(),
    bandTop: z.number().positive().finite().optional(),
  })
  .refine((value) => CHAINS[value.chain]?.addressPattern.test(value.pool), {
    message: 'Not a valid pool address for this chain',
  })
  .refine(
    (value) => value.bandBottom === undefined || value.bandTop === undefined || value.bandBottom < value.bandTop,
    {
      message: 'Band bottom must be below band top',
    },
  );

export interface WatchEntry {
  pool: string;
  chain: string;
  token: string;
  quote: string;
  symbol: string;
  bandBottom?: number | undefined;
  bandTop?: number | undefined;
  addedAt: string;
}

export const WATCH_LIMIT = 50;

/** In memory plus a JSON file. There are no accounts: everyone on a deployment shares it. */
export class Watchlist {
  private entries = new Map<string, WatchEntry>();

  constructor(private readonly file: string | null) {
    if (!file) return;
    try {
      for (const entry of JSON.parse(readFileSync(file, 'utf8')) as WatchEntry[]) this.entries.set(entry.pool, entry);
    } catch {
      // First run.
    }
  }

  list(): WatchEntry[] {
    return [...this.entries.values()];
  }

  has(pool: string): boolean {
    return this.entries.has(pool);
  }

  put(entry: WatchEntry): boolean {
    if (!this.entries.has(entry.pool) && this.entries.size >= WATCH_LIMIT) return false;
    this.entries.set(entry.pool, entry);
    this.save();
    return true;
  }

  remove(pool: string): boolean {
    const removed = this.entries.delete(pool);
    if (removed) this.save();
    return removed;
  }

  private save(): void {
    if (!this.file) return;
    mkdirSync(dirname(this.file), { recursive: true });
    writeFileSync(`${this.file}.tmp`, JSON.stringify(this.list(), null, 2));
    renameSync(`${this.file}.tmp`, this.file);
  }
}
