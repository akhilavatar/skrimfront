import { describe, expect, it } from 'vitest';
import type { LonLat } from '../rail/geo';
import { seeded, TrackPath } from './track';
import { EDGE, stationPlan } from './stationPlan';

const line: LonLat[] = [[80, 15], [80, 15.02], [80.01, 15.04], [80.03, 15.05]];

describe('track path', () => {
  const p = new TrackPath(line);
  it('starts north, turns towards east, and never jumps', () => {
    expect(p.lengthM).toBeGreaterThan(6500);
    expect(p.heading(500)).toBeCloseTo(0, 2);
    expect(p.heading(p.lengthM - 300)).toBeGreaterThan(0.9);
    for (let m = -300; m < p.lengthM + 300; m += 25) {
      const a = p.pos(m); const b = p.pos(m + 25);
      const d = Math.hypot(a.x - b.x, a.z - b.z);
      expect(d).toBeGreaterThan(22);
      expect(d).toBeLessThan(26);
      expect(Math.abs(p.heading(m + 25) - p.heading(m))).toBeLessThan(0.08);
    }
  });
  it('is dead straight past a station, and eases back without a kink', () => {
    const s = new TrackPath(line, [{ m: 2200, half: 200 }]);
    const h = s.heading(2200);
    for (let m = 2010; m <= 2390; m += 20) expect(s.heading(m)).toBeCloseTo(h, 5);
    for (let m = 500; m < 4500; m += 25) expect(Math.abs(s.heading(m + 25) - s.heading(m))).toBeLessThan(0.1);
  });
  it('puts right on the right: east when heading north', () => {
    const a = p.pos(500); const b = p.beside(500, 10);
    expect(b.x - a.x).toBeCloseTo(10, 1);
    expect(b.z - a.z).toBeCloseTo(0, 1);
  });
  it('finds the nearest point of the line to a place', () => {
    const n = p.nearest(80.001, 15.01, line);
    expect(n.m).toBeGreaterThan(1000); expect(n.m).toBeLessThan(1200);
    expect(n.offM).toBeGreaterThan(100); expect(n.offM).toBeLessThan(115);
  });
  it('gives the same random numbers for the same seed', () => {
    const a = seeded('SKNLR'); const b = seeded('SKNLR');
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    expect(seeded(1)()).not.toBe(seeded(2)());
  });
});

describe('station plans', () => {
  const codes = ['SKNLR', 'SKKVZ', 'SKOGL', 'SKCLX', 'SKBPP', 'SKTEL', 'SKBZA', 'SKKMT', 'SKWL', 'SKKZJ', 'SKSC', 'SKHYB'];
  it('gives the five large stations five different looks, and the rest the shared one', () => {
    const looks = codes.map((code) => stationPlan({ code, name: code }).look);
    expect(new Set(looks.filter((l) => l !== 'plain')).size).toBe(5);
    expect(looks.filter((l) => l === 'plain')).toHaveLength(7);
  });
  it('no platform is on a track, and none overlap', () => {
    for (const code of codes) {
      const s = stationPlan({ code, name: code });
      for (const pf of s.platforms) for (const t of s.tracks) expect(t < pf.from - EDGE + 0.01 || t > pf.to + EDGE - 0.01).toBe(true);
      const sorted = [...s.platforms].sort((a, b) => a.from - b.from);
      for (let i = 1; i < sorted.length; i++) expect(sorted[i].from).toBeGreaterThan(sorted[i - 1].to);
    }
  });
  it('writes the name in other scripts and in English', () => {
    expect(stationPlan({ code: 'SKNLR', name: 'Nellore', altNames: ['నెల్లూరు', 'नेल्लोर'] }).boards).toEqual(['నెల్లూరు', 'नेल्लोर', 'NELLORE']);
    expect(stationPlan({ code: 'X', name: 'X' }).boards).toEqual(['X']);
  });
});
