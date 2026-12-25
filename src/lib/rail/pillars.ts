/**
 * Skrim Rail 3D round R1 — station pillars for the tilted map. Pure, tested.
 *
 * Each placed station becomes a small square (as a GeoJSON polygon) that the
 * map raises into a pillar. The first and last stations stand tallest, the
 * next station is lit, the rest are short.
 */
export interface PillarStop { code: string; name: string; lat: number | null; lon: number | null }

/** A square of half-side `halfM` metres around a point, as a closed GeoJSON ring. */
export function squareAround(lon: number, lat: number, halfM: number): Array<[number, number]> {
  const dLat = halfM / 110574;
  const dLon = halfM / (111320 * Math.max(0.01, Math.cos((lat * Math.PI) / 180)));
  return [[lon - dLon, lat - dLat], [lon + dLon, lat - dLat], [lon + dLon, lat + dLat], [lon - dLon, lat + dLat], [lon - dLon, lat - dLat]];
}

export const PILLAR_HEIGHT = { end: 1800, next: 1300, stop: 700 } as const;

export function pillarFeatures(stops: PillarStop[], nextCode: string | null, halfM = 380): GeoJSON.Feature[] {
  const placed = stops.filter((s) => s.lat !== null && s.lon !== null);
  return placed.map((s, i) => {
    const kind = i === 0 || i === placed.length - 1 ? 'end' : s.code === nextCode ? 'next' : 'stop';
    return {
      type: 'Feature',
      properties: { code: s.code, name: s.name, kind, h: PILLAR_HEIGHT[kind] },
      geometry: { type: 'Polygon', coordinates: [squareAround(s.lon!, s.lat!, halfM)] },
    };
  });
}

/** 3D round R5: a credit line from settings, safe to put into the map's HTML credits. */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}
