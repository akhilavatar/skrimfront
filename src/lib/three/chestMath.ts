/**
 * 3D round C1 — the reward chest's timeline (pure, tested).
 *
 * The chest only ever shows the coins the server has already added. The
 * number of little coins that fly out is decoration (a few more for bigger
 * rewards); the label always shows the exact amount.
 */
import { clamp01, easeOutBack, easeInOut } from '../jyotish3d/base';

/** How many coin shapes fly out for a reward: 3 to 12. */
export function coinCount(coins: number): number {
  if (!Number.isFinite(coins) || coins <= 0) return 3;
  return Math.max(3, Math.min(12, Math.round(3 + Math.log10(coins) * 2)));
}

/** Seconds until everything has settled and the drawing can sleep. */
export const CHEST_DONE_AT = 2.4;

export interface ChestPose {
  /** Chest size, 0..~1.1 (drops in with a little bounce). */
  scale: number;
  /** Lid angle in radians (0 shut, about -1.9 open). */
  lid: number;
  /** How far the coins have risen, 0..1. */
  rise: number;
  /** Label opacity, 0..1. */
  label: number;
}

export function chestPose(t: number): ChestPose {
  return {
    scale: easeOutBack(clamp01(t / 0.45)),
    lid: -1.9 * easeInOut(clamp01((t - 0.4) / 0.5)),
    rise: easeInOut(clamp01((t - 0.7) / 1.1)),
    label: clamp01((t - 1.0) / 0.5),
  };
}

/** Where coin `i` of `n` ends up (a fan above the open chest). */
export function coinSpot(i: number, n: number): [number, number, number] {
  const a = n <= 1 ? 0 : (i / (n - 1) - 0.5) * 2.4;
  return [Math.sin(a) * 1.4, 1.7 + Math.cos(a) * 0.5 + (i % 2) * 0.15, 0.2 + Math.cos(a) * 0.3];
}
