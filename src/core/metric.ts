import type { Receipt } from '../cmc/receipts.js';
import type { Label, Metric } from './types.js';

export function labelOf(receipt: Receipt): Label {
  if (receipt.cache === 'recorded') return 'RECORDED';
  return receipt.cache === 'live' ? 'LIVE' : 'CACHED';
}

/** A value read straight from a response. */
export function direct(value: number | null, unit: Metric['unit'], receipt: Receipt, note?: string): Metric {
  return { value, unit, label: labelOf(receipt), receiptIds: [receipt.id], ...(note ? { note } : {}) };
}

/** A value we computed from one or more responses. */
export function derived(value: number | null, unit: Metric['unit'], receiptIds: string[], note?: string): Metric {
  return { value, unit, label: 'DERIVED', receiptIds, ...(note ? { note } : {}) };
}

export function missing(unit: Metric['unit'], note: string): Metric {
  return { value: null, unit, label: 'DERIVED', receiptIds: [], note };
}

export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? (sorted[mid] as number) : ((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2;
}

export function stdev(values: readonly number[]): number | null {
  if (values.length < 2) return null;
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  return Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (values.length - 1));
}

export const usd = (value: number): string =>
  `${value < 0 ? '-' : ''}$${Math.abs(value).toLocaleString('en-US', { maximumFractionDigits: Math.abs(value) < 10 ? 2 : 0 })}`;

export const shortAddress = (address: string): string =>
  address.length > 12 ? `${address.slice(0, 4)}…${address.slice(-4)}` : address;
