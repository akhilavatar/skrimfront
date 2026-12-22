/**
 * Jyotish Mitra round 45 — the 249 KP parts, kept apart from the 3D code so the
 * screen can name a number's sign, star lord and sub-lord without Three.js.
 * Each Nakshatra is split into nine parts in proportion to the Vimshottari
 * years, starting from its own lord; parts that cross a sign's edge are split.
 */
import type { GrahaId } from '../jyotishApi';

const LORDS: GrahaId[] = ['ketu', 'venus', 'sun', 'moon', 'mars', 'rahu', 'jupiter', 'saturn', 'mercury'];
const YEARS: Record<GrahaId, number> = { ketu: 7, venus: 20, sun: 6, moon: 10, mars: 7, rahu: 18, jupiter: 16, saturn: 19, mercury: 17 };

export interface KpPart { number: number; start: number; end: number; sign: number; starLord: GrahaId; subLord: GrahaId }

/** The 249 KP parts, in order from 0° Aries. */
export function kpParts(): KpPart[] {
  const out: KpPart[] = [];
  const nak = 360 / 27;
  for (let k = 0; k < 27; k++) {
    const starLord = LORDS[k % 9];
    let at = k * nak;
    for (let j = 0; j < 9; j++) {
      const subLord = LORDS[(k + j) % 9];
      const len = (nak * YEARS[subLord]) / 120;
      let a = at;
      const b = at + len;
      // Split at a sign's edge.
      const edge = Math.floor(a / 30 + 1e-9) * 30 + 30;
      if (b > edge + 1e-9 && edge - a > 1e-9) {
        out.push({ number: 0, start: a, end: edge, sign: Math.floor(a / 30 + 1e-9) + 1, starLord, subLord });
        a = edge;
      }
      out.push({ number: 0, start: a, end: b, sign: Math.floor(a / 30 + 1e-9) + 1, starLord, subLord });
      at = b;
    }
  }
  return out.map((p, i) => ({ ...p, number: i + 1 }));
}

