import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { blinkAmount, followMouth, nextBlinkGap } from './face';
import { shotFor, shotKind } from './shots';
import { conchPitch } from './ambience';

describe('faces', () => {
  it('blinks close and open again in about a fifth of a second', () => {
    expect(blinkAmount(0)).toBe(0);
    expect(blinkAmount(0.08)).toBeCloseTo(1);
    expect(blinkAmount(0.3)).toBe(0);
  });
  it('waits 2 to 6 seconds between blinks', () => {
    expect(nextBlinkGap(0)).toBeGreaterThanOrEqual(2);
    expect(nextBlinkGap(1)).toBeLessThanOrEqual(6.5);
  });
  it('lips follow the voice smoothly', () => {
    let m = 0;
    for (let i = 0; i < 10; i++) m = followMouth(m, 0.8, 1 / 60);
    expect(m).toBeGreaterThan(0.5);
    for (let i = 0; i < 60; i++) m = followMouth(m, 0, 1 / 60);
    expect(m).toBeLessThan(0.05);
  });
});

describe('film camera', () => {
  const k = new THREE.Vector3(0, 3.5, 0.55);
  const a = new THREE.Vector3(0, 3.5, -0.45);
  it('picks a shot for each moment', () => {
    expect(shotKind('S', 1, 1)).toBe('wide');
    expect(shotKind('S', 1, 14)).toBe('armies');
    expect(shotKind('K', 2, 20)).toBe('krishna');
    expect(shotKind('K', 2, 47)).toBe('pushin');
    expect(shotKind('A', 2, 4)).toBe('arjuna');
    expect(shotKind('K', 11, 32)).toBe('hero');
  });
  it('looks at Krishna from behind Arjuna when Krishna teaches, softly blurring the rest', () => {
    const s = shotFor('krishna', 0, k, a, false);
    expect(s.pos.z).toBeLessThan(a.z);
    expect(s.look.distanceTo(k)).toBeLessThan(0.2);
    expect(s.blur).toBeGreaterThan(0);
  });
  it('pushes in slowly on the dearest verses', () => {
    const start = shotFor('pushin', 0, k, a, false);
    const later = shotFor('pushin', 10, k, a, false);
    expect(later.pos.distanceTo(k)).toBeLessThan(start.pos.distanceTo(k));
    expect(later.fov).toBeLessThan(start.fov);
  });
  it('widens the lens on a tall phone screen', () => {
    expect(shotFor('wide', 0, k, a, true).fov).toBeGreaterThan(shotFor('wide', 0, k, a, false).fov);
  });
});

describe('sound of the field', () => {
  it('gives each conch of chapter 1 its own note', () => {
    const notes = new Set([12, 13, 14, 15, 16, 17, 18, 19].map(conchPitch));
    expect(notes.size).toBe(8);
  });
});
