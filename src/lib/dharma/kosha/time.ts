/**
 * Gyana Kosha: the Puranic count of time, from a mahayuga to Brahma's life,
 * as the Vishnu Purana (1.3), the Bhagavata Purana (3.11) and the Surya
 * Siddhanta (1.15 to 1.23) give it. These are the texts' numbers, not a
 * scientific claim, and the library labels them that way.
 */

export const DIVINE_YEAR = 360; // human years in one year of the gods

export const YUGA_YEARS = { satya: 1_728_000, treta: 1_296_000, dvapara: 864_000, kali: 432_000 } as const;
export const MAHAYUGA = YUGA_YEARS.satya + YUGA_YEARS.treta + YUGA_YEARS.dvapara + YUGA_YEARS.kali; // 4,320,000
export const MANVANTARA = 71 * MAHAYUGA; // 306,720,000, plus a dawn the length of a Satya Yuga
export const KALPA = 1000 * MAHAYUGA; // 4,320,000,000: one day of Brahma
export const BRAHMA_LIFE = 100 * 360 * 2 * KALPA; // 100 years of 360 days and nights: 311,040,000,000,000

export interface TimeLevel {
  key: string;
  name: string;
  years: number;
  /** What it is made of, in plain words. */
  made: string;
}

export const TIME_LEVELS: TimeLevel[] = [
  { key: 'kali', name: 'Kali Yuga', years: YUGA_YEARS.kali, made: '1,200 years of the gods (each 360 human years)' },
  { key: 'mahayuga', name: 'Mahayuga (the four yugas)', years: MAHAYUGA, made: 'Satya, Treta, Dvapara and Kali together, in the ratio 4 : 3 : 2 : 1' },
  { key: 'manvantara', name: 'Manvantara (the age of one Manu)', years: MANVANTARA, made: '71 mahayugas' },
  { key: 'kalpa', name: 'Kalpa (one day of Brahma)', years: KALPA, made: '1,000 mahayugas, or 14 Manus with the dawns between them' },
  { key: 'brahma', name: 'Brahma\'s lifetime', years: BRAHMA_LIFE, made: '100 years of Brahma, each of 360 days and 360 nights' },
];

/**
 * The traditional start of the Kali Yuga: 3102 BCE, the date astronomers
 * such as Aryabhata worked back to. So a year CE is Kali year (CE + 3101).
 */
export const KALI_START_BCE = 3102;
export const kaliYear = (ce: number) => ce + KALI_START_BCE - 1;
export const kaliLeft = (ce: number) => YUGA_YEARS.kali - kaliYear(ce);

/** Indian grouping: 43,20,000. */
export const inIndian = (n: number) => n.toLocaleString('en-IN');

/** Big numbers in words: "4.32 billion". */
export function inWords(n: number): string {
  const units: [number, string][] = [[1e12, 'trillion'], [1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']];
  for (const [v, w] of units) if (n >= v) return `${+(n / v).toFixed(2)} ${w}`;
  return String(n);
}
