/**
 * 3D round W2 — where people sit in the 3D voice room (pure, tested).
 * Speakers sit in an inner circle round the fire, table or stage; listeners
 * stand in an outer circle. At most 24 listeners are drawn (the count is in
 * words); the rest are in the list as before.
 */
export type RoomShape = 'campfire' | 'roundtable' | 'stage';

/** The app offers six room types; the 3D room has three shapes (same mapping as the server's formats). */
export function roomShape(roomType: string | undefined): RoomShape {
  if (roomType === 'roundtable' || roomType === 'debate') return 'roundtable';
  if (roomType === 'stage' || roomType === 'studio') return 'stage';
  return 'campfire';
}

export const MAX_LISTENERS_3D = 24;

/** Spots on a circle; on a stage, speakers stand in a row facing the room instead. */
export function seatSpots(n: number, radius: number, shape: RoomShape, inner: boolean): Array<[number, number]> {
  if (n <= 0) return [];
  if (shape === 'stage' && inner) {
    const gap = Math.min(0.9, 4 / Math.max(1, n));
    return Array.from({ length: n }, (_, i) => [(i - (n - 1) / 2) * gap, -0.9]);
  }
  const start = shape === 'stage' ? Math.PI * 0.15 : 0;
  const span = shape === 'stage' ? Math.PI * 0.7 : Math.PI * 2;
  return Array.from({ length: n }, (_, i) => {
    const a = start + (span === Math.PI * 2 ? (i / n) * span : (n === 1 ? 0.5 : i / (n - 1)) * span);
    return [Math.cos(a) * radius, Math.sin(a) * radius];
  });
}
