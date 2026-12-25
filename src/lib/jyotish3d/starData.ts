/**
 * 3D round J8 — the main star (yogatara) of each Nakshatra, as commonly given
 * (some books name other stars, for example ι Librae for Vishakha). Positions
 * are J2000 right ascension (hours) and declination (degrees), rounded, from
 * the public Yale Bright Star Catalogue values. Bayer names are given with
 * the star's common name.
 */
export interface YogaStar { nakshatra: number; bayer: string; name: string; raH: number; decD: number }

const hms = (h: number, m: number, s: number) => h + m / 60 + s / 3600;
const dms = (d: number, m: number) => Math.sign(d || 1) * (Math.abs(d) + m / 60);

export const YOGATARAS: YogaStar[] = [
  { nakshatra: 1, bayer: 'β Ari', name: 'Sheratan', raH: hms(1, 54, 38), decD: dms(20, 48) },
  { nakshatra: 2, bayer: '41 Ari', name: 'Bharani', raH: hms(2, 50, 0), decD: dms(27, 15) },
  { nakshatra: 3, bayer: 'η Tau', name: 'Alcyone', raH: hms(3, 47, 29), decD: dms(24, 6) },
  { nakshatra: 4, bayer: 'α Tau', name: 'Aldebaran', raH: hms(4, 35, 55), decD: dms(16, 30) },
  { nakshatra: 5, bayer: 'λ Ori', name: 'Meissa', raH: hms(5, 35, 8), decD: dms(9, 56) },
  { nakshatra: 6, bayer: 'α Ori', name: 'Betelgeuse', raH: hms(5, 55, 10), decD: dms(7, 24) },
  { nakshatra: 7, bayer: 'β Gem', name: 'Pollux', raH: hms(7, 45, 19), decD: dms(28, 1) },
  { nakshatra: 8, bayer: 'δ Cnc', name: 'Asellus Australis', raH: hms(8, 44, 41), decD: dms(18, 9) },
  { nakshatra: 9, bayer: 'ε Hya', name: 'Ashlesha', raH: hms(8, 46, 47), decD: dms(6, 25) },
  { nakshatra: 10, bayer: 'α Leo', name: 'Regulus', raH: hms(10, 8, 22), decD: dms(11, 58) },
  { nakshatra: 11, bayer: 'δ Leo', name: 'Zosma', raH: hms(11, 14, 6), decD: dms(20, 31) },
  { nakshatra: 12, bayer: 'β Leo', name: 'Denebola', raH: hms(11, 49, 4), decD: dms(14, 34) },
  { nakshatra: 13, bayer: 'δ Crv', name: 'Algorab', raH: hms(12, 29, 52), decD: dms(-16, 31) },
  { nakshatra: 14, bayer: 'α Vir', name: 'Spica', raH: hms(13, 25, 12), decD: dms(-11, 10) },
  { nakshatra: 15, bayer: 'α Boo', name: 'Arcturus', raH: hms(14, 15, 40), decD: dms(19, 11) },
  { nakshatra: 16, bayer: 'α Lib', name: 'Zubenelgenubi', raH: hms(14, 50, 53), decD: dms(-16, 3) },
  { nakshatra: 17, bayer: 'δ Sco', name: 'Dschubba', raH: hms(16, 0, 20), decD: dms(-22, 37) },
  { nakshatra: 18, bayer: 'α Sco', name: 'Antares', raH: hms(16, 29, 24), decD: dms(-26, 26) },
  { nakshatra: 19, bayer: 'λ Sco', name: 'Shaula', raH: hms(17, 33, 36), decD: dms(-37, 6) },
  { nakshatra: 20, bayer: 'δ Sgr', name: 'Kaus Media', raH: hms(18, 21, 0), decD: dms(-29, 50) },
  { nakshatra: 21, bayer: 'σ Sgr', name: 'Nunki', raH: hms(18, 55, 16), decD: dms(-26, 18) },
  { nakshatra: 22, bayer: 'α Aql', name: 'Altair', raH: hms(19, 50, 47), decD: dms(8, 52) },
  { nakshatra: 23, bayer: 'β Del', name: 'Rotanev', raH: hms(20, 37, 33), decD: dms(14, 36) },
  { nakshatra: 24, bayer: 'λ Aqr', name: 'Hydor', raH: hms(22, 52, 37), decD: dms(-7, 35) },
  { nakshatra: 25, bayer: 'α Peg', name: 'Markab', raH: hms(23, 4, 46), decD: dms(15, 12) },
  { nakshatra: 26, bayer: 'γ Peg', name: 'Algenib', raH: hms(0, 13, 14), decD: dms(15, 11) },
  { nakshatra: 27, bayer: 'ζ Psc', name: 'Revati', raH: hms(1, 13, 44), decD: dms(7, 35) },
];

const EPS = (23.4393 * Math.PI) / 180;

/** Unit vector for RA/Dec, in this scene's axes (y up = north celestial pole). */
export function raDecVec(raH: number, decD: number): [number, number, number] {
  const ra = (raH * 15 * Math.PI) / 180;
  const dec = (decD * Math.PI) / 180;
  return [Math.cos(dec) * Math.cos(ra), Math.sin(dec), -Math.cos(dec) * Math.sin(ra)];
}

/** Ecliptic latitude (degrees) of an RA/Dec, J2000. */
export function eclipticLatitude(raH: number, decD: number): number {
  const ra = (raH * 15 * Math.PI) / 180;
  const dec = (decD * Math.PI) / 180;
  return (Math.asin(Math.sin(dec) * Math.cos(EPS) - Math.cos(dec) * Math.sin(EPS) * Math.sin(ra)) * 180) / Math.PI;
}

/** RA (hours) and Dec (degrees) of a point on the ecliptic at longitude λ (degrees). */
export function eclipticToRaDec(lonD: number): { raH: number; decD: number } {
  const l = (lonD * Math.PI) / 180;
  const ra = Math.atan2(Math.sin(l) * Math.cos(EPS), Math.cos(l));
  const dec = Math.asin(Math.sin(l) * Math.sin(EPS));
  return { raH: ((((ra * 180) / Math.PI) + 360) % 360) / 15, decD: (dec * 180) / Math.PI };
}
