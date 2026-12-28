/**
 * Kheti Duniya — turns the saved world into what the picture shows (view.ts):
 * how each bed looks, and how bright the sky is at this hour in India.
 */
import { cropOf } from './crops';
import type { Bed } from './farm';
import type { BedLook } from './view';

export function bedLook(b: Bed): BedLook {
  const p = b.plant;
  const c = p ? cropOf(p.crop) : null;
  return {
    wet: b.water / 100,
    tilled: b.tilled,
    mulch: b.mulch,
    weeds: b.weeds,
    pests: (b.pests ?? 0) > 0.25,
    plant: p && c ? { green: c.green, ripe: c.ripe, height: c.height, growth: p.growth, health: p.health, thirsty: p.thirsty } : null,
  };
}

/** The hour in India (0 to 24, with minutes as a fraction). */
export function indiaHour(now = Date.now()): number {
  const d = new Date(now + 5.5 * 3600_000);
  return d.getUTCHours() + d.getUTCMinutes() / 60;
}

/** Daylight 0.25 (night) to 1 (day), following the real hour in India. */
export function daylight(now = Date.now()): number {
  const h = indiaHour(now);
  if (h >= 7 && h <= 17.5) return 1;
  if (h >= 5.5 && h < 7) return 0.25 + 0.75 * ((h - 5.5) / 1.5);
  if (h > 17.5 && h <= 19) return 1 - 0.75 * ((h - 17.5) / 1.5);
  return 0.25;
}
