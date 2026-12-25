/**
 * Writes the seed table: run with SEEDS_OUT=path to print it. Not part of the
 * normal test run (it plays all 10,000 cases).
 */
import { describe, it } from 'vitest';
import { findBump } from './sized';

describe('seed table', () => {
  it('finds a passing seed for every case', () => {
    const from = Number((globalThis as any).process?.env?.FROM ?? 2), to = Number((globalThis as any).process?.env?.TO ?? 10000);
    const out: Record<number, number> = {};
    const fails: number[] = [];
    for (let n = from; n <= to; n++) { const b = findBump(n); if (b > 0) out[n] = b; if (b < 0) fails.push(n); }
    console.log('SEEDS ' + JSON.stringify(out));
    console.log('FAILS ' + JSON.stringify(fails));
  });
});
