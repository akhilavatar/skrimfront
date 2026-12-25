/**
 * 3D round J4 — a sky place (height above the horizon, compass direction
 * from north through east) to a point on a dome. Pure, tested.
 * three.js axes here: y up, north is −z, east is +x.
 */
export function skyPos(altitudeDeg: number, azimuthDeg: number, r: number): [number, number, number] {
  const alt = (altitudeDeg * Math.PI) / 180;
  const az = (azimuthDeg * Math.PI) / 180;
  return [r * Math.cos(alt) * Math.sin(az), r * Math.sin(alt), -r * Math.cos(alt) * Math.cos(az)];
}
