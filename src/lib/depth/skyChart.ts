/**
 * 2.5D round 5 — flat sky drawings. Pure and tested.
 *
 * skyChartXY: a sky place (altitude above the horizon, azimuth from north
 * through east) on a round chart looking up at the sky: overhead in the
 * middle, the horizon at radius R, north at the top and east on the LEFT
 * (as on any chart of the sky seen from below). Places below the horizon go
 * into a band outside R (up to R·(1+band) at the nadir).
 *
 * eclipticOf: J2000 right ascension and declination to ecliptic longitude
 * and latitude, for laying the Nakshatra stars along the Sun's path.
 */
const RAD = Math.PI / 180;

export function skyChartXY(altitudeDeg: number, azimuthDeg: number, R: number, band = 0.3): [number, number] {
  const r = altitudeDeg >= 0 ? ((90 - altitudeDeg) / 90) * R : R * (1 + (Math.min(90, -altitudeDeg) / 90) * band);
  const az = azimuthDeg * RAD;
  return [-Math.sin(az) * r, -Math.cos(az) * r];
}

export function eclipticOf(raHours: number, decDeg: number, obliquityDeg = 23.4393): { lon: number; lat: number } {
  const a = raHours * 15 * RAD;
  const d = decDeg * RAD;
  const e = obliquityDeg * RAD;
  const lat = Math.asin(Math.sin(d) * Math.cos(e) - Math.cos(d) * Math.sin(e) * Math.sin(a));
  const lon = Math.atan2(Math.sin(a) * Math.cos(e) + Math.tan(d) * Math.sin(e), Math.cos(a));
  return { lon: (((lon / RAD) % 360) + 360) % 360, lat: lat / RAD };
}
