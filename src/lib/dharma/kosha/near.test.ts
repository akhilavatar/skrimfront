import { describe, it, expect } from 'vitest';
import { kmBetween, nearest } from './near';
import type { KoshaEntry } from './types';

const temple = (id: string, lat: number, lng: number): KoshaEntry => ({ id, vol: 12, type: 'temple', name: id, short: 'a temple here', place: { lat, lng } });

describe('temples near me', () => {
  it('measures distance', () => {
    // Varanasi to Ujjain is roughly 770 km as the crow flies.
    const d = kmBetween({ lat: 25.31, lng: 83.01 }, { lat: 23.18, lng: 75.77 });
    expect(d).toBeGreaterThan(700);
    expect(d).toBeLessThan(800);
  });
  it('sorts the nearest first and skips entries with no map point', () => {
    const list = [temple('temple.a', 25.31, 83.01), temple('temple.b', 23.18, 75.77), { ...temple('temple.c', 0, 0), place: { town: 'x' } }];
    const near = nearest(list, { lat: 23.2, lng: 75.8 });
    expect(near.map((n) => n.e.id)).toEqual(['temple.b', 'temple.a']);
  });
});
