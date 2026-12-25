import { describe, expect, it } from 'vitest';
import { cityOf, blocked } from '../city/gen';
import { arrivedAt, newWorld, step, RUN } from './sim';

describe('India Unbound moving around', () => {
  it('the officer walks, runs, and never goes through a building', () => {
    const m = cityOf(1);
    const w = newWorld(m, m.hq.x, m.hq.z, 7);
    for (let i = 0; i < 600; i++) {
      const a = Math.floor(i / 60) * 1.3;
      step(m, w, { mx: Math.cos(a), mz: Math.sin(a), run: i % 120 < 60 }, 1 / 30);
      expect(blocked(m, w.officer.x, w.officer.z, 0.44)).toBe(false);
    }
  });

  it('running is faster than walking', () => {
    const m = cityOf(1);
    const a = newWorld(m, m.hq.x, m.hq.z, 1), b = newWorld(m, m.hq.x, m.hq.z, 1);
    // along the road in front of the office
    for (let i = 0; i < 30; i++) { step(m, a, { mx: 0.5, mz: 0, run: false }, 1 / 30); step(m, b, { mx: 0.5, mz: 0, run: true }, 1 / 30); }
    expect(b.officer.x - m.hq.x).toBeGreaterThan(a.officer.x - m.hq.x);
    expect(b.officer.x - m.hq.x).toBeLessThanOrEqual(RUN * 1.01);
  });

  it('fills the streets with people, who stay on open ground', () => {
    const m = cityOf(1);
    const w = newWorld(m, m.hq.x, m.hq.z, 3);
    expect(w.people.length).toBeGreaterThan(10);
    for (let i = 0; i < 300; i++) step(m, w, { mx: 0, mz: 0, run: false }, 1 / 30);
    for (const p of w.people) expect(blocked(m, p.x, p.z, 0.3)).toBe(false);
  });

  it('knows when the officer is at a doorstep', () => {
    const m = cityOf(1);
    const w = newWorld(m, m.hq.x, m.hq.z, 1);
    expect(arrivedAt(w, { hq: m.hq, far: { x: m.hq.x + 100, z: m.hq.z } }, ['hq', 'far'])).toBe('hq');
  });
});

import { getOff, getOn, riding, vehicleNear } from './sim';
describe('India Unbound vehicles', () => {
  it('the Crime Branch bike and car wait outside the office', () => {
    const m = cityOf(1);
    const w = newWorld(m, m.hq.x, m.hq.z, 5);
    const police = w.vehicles.filter((v) => v.police);
    expect(police.map((v) => v.kind).sort()).toEqual(['bike', 'car']);
    expect(vehicleNear(w)).not.toBeNull();
  });

  it('a car drives faster than walking, never through buildings, and you can get off', () => {
    const m = cityOf(1);
    const w = newWorld(m, m.hq.x, m.hq.z, 5);
    const car = w.vehicles.find((v) => v.kind === 'car')!;
    w.officer.x = car.x; w.officer.z = car.z;
    expect(getOn(w, car.id)).toBe(true);
    const x0 = w.officer.x, z0 = w.officer.z;
    let dist = 0, px = x0, pz = z0;
    for (let i = 0; i < 300; i++) {
      step(m, w, { mx: Math.sin(i / 50), mz: Math.cos(i / 50) * 0.3 - 0.2, run: false }, 1 / 30);
      dist += Math.hypot(w.officer.x - px, w.officer.z - pz); px = w.officer.x; pz = w.officer.z;
      expect(blocked(m, w.officer.x, w.officer.z, 1.2)).toBe(false);
    }
    expect(dist).toBeGreaterThan(10 * 3.4);
    for (let i = 0; i < 60; i++) step(m, w, { mx: 0, mz: 0, run: false }, 1 / 30);
    expect(getOff(m, w)).toBe(true);
    expect(riding(w)).toBeNull();
    expect(blocked(m, w.officer.x, w.officer.z, 0.44)).toBe(false);
  });

  it('people jump clear of a fast vehicle instead of being hit', () => {
    const m = cityOf(1);
    const w = newWorld(m, m.hq.x, m.hq.z, 5);
    const bike = w.vehicles.find((v) => v.kind === 'bike')!;
    w.officer.x = bike.x; w.officer.z = bike.z; getOn(w, bike.id);
    bike.speed = 15;
    w.people = [{ id: 99, x: bike.x + Math.sin(bike.rot) * 1, z: bike.z + Math.cos(bike.rot) * 1, rot: 0, speed: 0, tx: bike.x, tz: bike.z, tint: 0, wait: 0 }];
    w.officer.speed = 15;
    step(m, w, { mx: Math.sin(bike.rot), mz: Math.cos(bike.rot), run: false }, 1 / 30);
    const p = w.people.find((x) => x.id === 99);
    if (p) expect(Math.hypot(p.x - w.officer.x, p.z - w.officer.z)).toBeGreaterThan(0.9);
  });

  it('traffic stays on open ground', () => {
    const m = cityOf(2);
    const w = newWorld(m, m.hq.x, m.hq.z, 9);
    for (let i = 0; i < 300; i++) step(m, w, { mx: 0, mz: 0, run: false }, 1 / 30);
    expect(w.traffic.length).toBeGreaterThan(3);
    for (const c of w.traffic) expect(blocked(m, c.x, c.z, 0.5)).toBe(false);
  });
});

import { findWay, wayLength } from '../city/gen';
import { autoMove } from './sim';
describe('India Unbound getting around', () => {
  it('every district has train halts, and auto-drive reaches any place on foot', () => {
    for (const d of [1, 6, 9]) {
      const m = cityOf(d);
      expect(m.stations.length).toBeGreaterThanOrEqual(3);
      const w = newWorld(m, m.hq.x, m.hq.z, d);
      const target = m.spots[Math.floor(m.spots.length * 0.7)];
      const way = findWay(m, w.officer.x, w.officer.z, target.x, target.z);
      expect(wayLength(w.officer.x, w.officer.z, way)).toBeGreaterThan(0);
      for (let i = 0; i < 30 * 400 && way.length; i++) step(m, w, autoMove(w, way), 1 / 30);
      expect(Math.hypot(w.officer.x - target.x, w.officer.z - target.z)).toBeLessThan(4);
    }
  });
});
