/**
 * Shaadi Plate Stack — the checker. It plays a plate with careful taps (only
 * the dishes the goal needs, balancing against the lean) and proves it can
 * be finished. Plates it can't finish get another seed (seeds.ts).
 */
import { carefulInputs, result, type PlateDef } from './sim';

export interface Check { ok: boolean; stars: number; seconds: number }
export function check(p: PlateDef): Check {
  const { state } = carefulInputs(p);
  const r = result(p, state);
  return { ok: r.won, stars: r.stars, seconds: state.f / 60 };
}
