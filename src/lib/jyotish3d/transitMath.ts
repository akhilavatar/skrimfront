/**
 * 3D round J5 — events in a run of daily planet positions: a planet entering
 * a new Rashi, and a moving planet meeting (passing over) a birth planet.
 * Pure, tested.
 */
export type GrahaKey = 'sun' | 'moon' | 'mars' | 'mercury' | 'jupiter' | 'venus' | 'saturn' | 'rahu' | 'ketu';
export interface TransitEvent { day: number; kind: 'enters' | 'meets'; graha: GrahaKey; rashi?: number; natal?: GrahaKey }

/** Signed shortest difference a − b in degrees, in (−180, 180]. */
export function signedDiff(a: number, b: number): number {
  let d = (((a - b) % 360) + 360) % 360;
  if (d > 180) d -= 360;
  return d;
}

const rashiOf = (lon: number) => Math.floor((((lon % 360) + 360) % 360) / 30) + 1;

/**
 * Events by day. The Moon only "enters" (it meets birth planets almost every
 * day, which would bury the rest); Rahu/Ketu meeting each other's birth place
 * is left out as it repeats Ketu/Rahu.
 */
export function transitEvents(lons: Partial<Record<GrahaKey, number[]>>, natal: Partial<Record<GrahaKey, number>>): TransitEvent[] {
  const out: TransitEvent[] = [];
  const ids = Object.keys(lons) as GrahaKey[];
  for (const g of ids) {
    const a = lons[g]!;
    for (let i = 1; i < a.length; i++) {
      const r0 = rashiOf(a[i - 1]);
      const r1 = rashiOf(a[i]);
      if (r0 !== r1) out.push({ day: i, kind: 'enters', graha: g, rashi: r1 });
      if (g === 'moon') continue;
      for (const n of Object.keys(natal) as GrahaKey[]) {
        if ((g === 'rahu' && n === 'ketu') || (g === 'ketu' && n === 'rahu')) continue;
        const d0 = signedDiff(a[i - 1], natal[n]!);
        const d1 = signedDiff(a[i], natal[n]!);
        // Crossing zero (not the 180° wrap), or landing exactly on it.
        if ((d0 < 0 && d1 >= 0) || (d0 > 0 && d1 <= 0)) {
          if (Math.abs(d1 - d0) < 30) out.push({ day: i, kind: 'meets', graha: g, natal: n });
        }
      }
    }
  }
  return out.sort((x, y) => x.day - y.day);
}

/** ISO date (YYYY-MM-DD) of sample `i` from a start time and step. */
export function sampleDate(fromIso: string, stepDays: number, i: number): string {
  return new Date(Date.parse(fromIso) + i * stepDays * 86_400_000).toISOString().slice(0, 10);
}
