import { describe, it, expect } from 'vitest';
import { posesFor } from './cast';
import { fetchKept } from './loader';

describe('Gita cast poses', () => {
  it('Krishna drives while Sanjaya tells the story, and turns to teach', () => {
    expect(posesFor('S', 1, 14).krishna).toBe('reins');
    expect(posesFor('S', 1, 14).krishnaTurn).toBe(0);
    const k = posesFor('K', 2, 47);
    expect(k.krishna).toBe('teach');
    expect(k.krishnaTurn).toBeGreaterThan(2);
    expect(k.arjuna).toBe('listen');
  });
  it('Arjuna sinks in sorrow, then raises his bow at the end', () => {
    expect(posesFor('A', 1, 47).arjuna).toBe('sorrow');
    expect(posesFor('K', 2, 3).arjuna).toBe('sorrow');
    expect(posesFor('A', 18, 73).arjuna).toBe('raise');
  });
  it('the universal form: Krishna blesses, Arjuna folds his hands', () => {
    const p = posesFor('K', 11, 32);
    expect(p.krishna).toBe('abhaya');
    expect(p.arjuna).toBe('folded');
  });
  it('points to the field at 1.25', () => {
    expect(posesFor('K', 1, 25).krishna).toBe('point');
  });
});

describe('Gita cast file', () => {
  it('downloads with progress when nothing is kept', async () => {
    const bytes = new Uint8Array([1, 2, 3, 4]);
    const seen: number[] = [];
    const real = globalThis.fetch;
    globalThis.fetch = (async () => new Response(bytes, { headers: { 'content-length': '4' } })) as typeof fetch;
    try {
      const buf = await fetchKept('/dharma/models/x.glb?v=1', (d) => seen.push(d));
      expect(new Uint8Array(buf)).toEqual(bytes);
      expect(seen[seen.length - 1]).toBe(4);
    } finally {
      globalThis.fetch = real;
    }
  });
});
