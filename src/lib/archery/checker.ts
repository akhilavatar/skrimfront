/**
 * Archery shot (kept from the removed Swayamvar Teer game because Dharmakshetra's fish-eye levels use it) — the level checker. A level can be won when, inside its
 * time, there are enough moments when a fish's eye moves slowly enough to be
 * hit by a person, and the perfect aim for those moments is inside the bowl
 * (you can only aim at the water). Shots at those moments are tried with the
 * same rules the game uses.
 */
import { eyeSpeed, perfectAim, resolveShot, type LevelDef } from './sim';

/** The fastest eye (bowl units a second) we count as hittable by a careful player. */
export const HITTABLE_SPEED = 0.95;
/** Seconds of hittable moments a level must have. */
export const NEEDED_SECONDS = 3;

export interface CheckResult { ok: boolean; seconds: number; why?: string }

export function check(level: LevelDef): CheckResult {
  const step = 0.1;
  let seconds = 0;
  // leave the first second (to look) and the last three (to shoot) out
  for (let t = 1; t <= level.time - 3; t += step) {
    let good = false;
    for (let i = 0; i < level.fish.length && !good; i++) {
      if (eyeSpeed(level, i, t + level.flight) > HITTABLE_SPEED) continue;
      const aim = perfectAim(level, t, i);
      if (Math.hypot(aim.x, aim.y) > 0.98) continue;
      if (resolveShot(level, { aim, at: t }).hit === 'eye') good = true;
    }
    if (good) seconds += step;
  }
  if (seconds < NEEDED_SECONDS) return { ok: false, seconds, why: 'too few moments to hit the eye' };
  return { ok: true, seconds };
}
