import { describe, expect, it } from 'vitest';
import * as s from '../src/cmc/schemas.js';

describe('tolerant parsing', () => {
  it.each([
    ['1.5', 1.5],
    [2, 2],
    ['', null],
    [null, null],
    [undefined, null],
    ['abc', null],
    ['0', 0],
  ])('reads %s as %s', (input, expected) => {
    expect(s.num.parse(input)).toBe(expected);
  });

  it('accepts a pool row without pubAt, as CMC returns for some Raydium pools', () => {
    const { data } = s.tokenPoolsSchema.parse({
      data: [{ addr: 'p', v24: '0', liqUsd: '24075.1', exid: 10557, t0: { addr: 'a', liqUsd: '1' }, t1: null }],
    });
    expect(data[0]).toMatchObject({ pubAt: null, liqUsd: 24075.1, exn: '', t1: { addr: '', liqUsd: null } });
  });

  it('allows unknown fields', () => {
    expect(
      s.fearGreedSchema.parse({ data: { value: 11, value_classification: 'Extreme fear', extra: 1 } }).data.value,
    ).toBe(11);
  });

  it('turns a null list into an empty one', () => {
    expect(s.liquidityChangesSchema.parse({ data: { lastId: null, lcs: null } }).data.lcs).toEqual([]);
  });

  it('keeps millisecond candles, converts seconds, drops empty rows and sorts', () => {
    const { data } = s.candlesSchema.parse({
      data: [
        [1, 1, 1, 2, 10, 1796266800000, 88],
        [1, 1, 1, 3, 10, 1796263200, null],
        [0, 0, 0, 0, 0, 1796270400000, null],
      ],
    });
    expect(data.map((candle) => [candle.ts, candle.close])).toEqual([
      [1796263200000, 3],
      [1796266800000, 2],
    ]);
  });

  it('keeps the sign of tu and numeric-string timestamps', () => {
    const row = s.liquidityChangesSchema.parse({
      data: { lastId: 'x', lcs: [{ ts: '1796267815000', tp: 'remove', eid: 9882, tu: -74.4 }] },
    }).data.lcs[0];
    expect(row).toMatchObject({ ts: 1796267815000, tu: -74.4, m: '' });
  });

  it('reads v5 OHLCV rows by position', () => {
    const { data } = s.ohlcvSchema.parse({
      data: [[1, 2, 0.5, 1.5, 100, 1000, '2026-12-01T00:00:00Z', 'a', 'b', 'c']],
    });
    expect(data[0]).toEqual({ open: 1, high: 2, low: 0.5, close: 1.5, time: '2026-12-01T00:00:00Z' });
  });

  it('rejects a spot pair with no quote', () => {
    expect(s.spotPairsSchema.safeParse({ data: [{ contract_address: 'p', quote: [] }] }).success).toBe(false);
  });
});
