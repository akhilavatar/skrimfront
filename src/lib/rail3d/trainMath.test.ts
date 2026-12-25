import { describe, expect, it } from 'vitest';
import { carLengthM, carPlaces, glideKm, MAX_GLIDE_KM, metresPerPixel } from './trainMath';
import { cumulativeKm, type LonLat } from '../rail/geo';
import { istMidnightMs } from '../rail/time';

const stops = [
  { code: 'A', arr: null, dep: 600 },   // 10:00
  { code: 'B', arr: 660, dep: 665 },    // 11:00–11:05
  { code: 'C', arr: 725, dep: null },   // 12:05
];
const kmByStop = [0, 60, 120];
const day = '2026-12-25';
const at = (min: number) => istMidnightMs(day) + min * 60_000;

describe('Skrim Rail 3D train (round R2)', () => {
  it('moves the train on from its fix at timetable speed', () => {
    const g = { fixKm: 30, fixMs: at(630), stops, kmByStop, runDate: day, delayMin: 0, running: true };
    expect(glideKm(g, at(630))).toBe(30);
    expect(glideKm(g, at(640))).toBeCloseTo(40, 6);
  });
  it('never goes backwards and never runs too far from a stale fix', () => {
    const g = { fixKm: 10, fixMs: at(601), stops, kmByStop, runDate: day, delayMin: 0, running: true };
    expect(glideKm(g, at(720)) - 10).toBe(MAX_GLIDE_KM);
    expect(glideKm(g, at(500))).toBe(10);
    expect(glideKm({ ...g, running: false }, at(700))).toBe(10);
  });
  it('places cars behind the engine along the line, facing the way of travel', () => {
    const line: LonLat[] = [[77, 20], [77, 21]]; // due north, ~110 km
    const cum = cumulativeKm(line);
    const cars = carPlaces(line, cum, 50, 1, 3);
    expect(cars).toHaveLength(3);
    expect(cars[0].lat).toBeGreaterThan(cars[1].lat);
    expect(cars[1].lat).toBeGreaterThan(cars[2].lat);
    expect(Math.round(cars[0].bearing)).toBe(0);
  });
  it('draws cars at least a few pixels long when zoomed out', () => {
    expect(carLengthM(20, 16)).toBe(24);
    expect(carLengthM(20, 5)).toBeCloseTo(metresPerPixel(20, 5) * 13, 6);
  });
});
