/**
 * 3D round O1 — where people sit in the 3D Orbit view (pure, tested).
 *
 * Privacy: the app only ever gets the server's coarse label for each person
 * ("same_area" or "nearby"). That picks the ring and nothing else. The place
 * on the ring is shuffled with a seed that changes every time the view opens,
 * so it can never be read as a direction. Ball size shows shared interests
 * (the compatibility score), never closeness.
 */
export interface OrbitPerson { id: string; proximity: 'same_area' | 'nearby'; score: number }
export interface OrbitSpot { id: string; ring: 0 | 1; radius: number; angle: number; size: number; y: number }

export const RING_RADIUS: [number, number] = [1.7, 2.9];

/** A small seeded random (so a poll that brings the same people back doesn't move them). */
export function seeded(seed: number): () => number {
  let s = (Math.floor(Math.abs(seed) * 2147483646) % 2147483646) + 1;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

/** Stable small number for a string, mixed with the open's seed. */
function mix(id: string, seed: number): number {
  let h = Math.floor(seed * 1e9) | 0;
  for (let i = 0; i < id.length; i++) h = (Math.imul(h ^ id.charCodeAt(i), 2654435761) >>> 0);
  return (h >>> 0) / 4294967296;
}

export function ballSize(score: number): number {
  const s = Number.isFinite(score) ? Math.max(0, Math.min(100, score)) : 0;
  return 0.16 + (s / 100) * 0.2;
}

/**
 * Spots for everyone. People on a ring are spread evenly, in an order
 * shuffled by `seed` (a new seed each time the view opens).
 */
export function layoutOrbit(people: OrbitPerson[], seed: number): OrbitSpot[] {
  const out: OrbitSpot[] = [];
  ([0, 1] as const).forEach((ring) => {
    const onRing = people
      .filter((p) => (ring === 0 ? p.proximity === 'same_area' : p.proximity !== 'same_area'))
      .map((p) => ({ p, k: mix(p.id, seed) }))
      .sort((a, b) => a.k - b.k);
    const n = onRing.length;
    const start = seeded(seed + ring)() * Math.PI * 2;
    onRing.forEach(({ p, k }, i) => {
      out.push({
        id: p.id,
        ring,
        radius: RING_RADIUS[ring],
        angle: start + (i / Math.max(1, n)) * Math.PI * 2,
        size: ballSize(p.score),
        y: (k - 0.5) * 0.5,
      });
    });
  });
  return out;
}
