/**
 * Vanara Veer — the ten kingdoms: name, look and colours. Each kingdom has
 * 1,000 levels; a kingdom opens once level 100 of the one before is cleared.
 */
export interface KingdomTheme {
  kingdom: number;
  name: string;
  /** short line on the kingdom card */
  tagline: string;
  emoji: string;
  sky: [string, string];
  fog: string;
  groundSide: string;
  groundTop: string;
  /** colour far below the ground (shows through gaps) */
  deep: string;
  leaf: string;
  trunk: string;
  /** card gradient (Tailwind classes) */
  card: string;
  /**
   * What is at the bottom of a gap, so a gap reads as a fall at a glance:
   * water (a river, moat or sea), mist (clouds) or a dark chasm.
   */
  pit: { kind: 'water' | 'mist' | 'chasm'; color: string; edge: string };
}

export const KINGDOMS: KingdomTheme[] = [
  { kingdom: 1, name: 'Aranya', tagline: 'The deep jungle: vines, ropes and thorn boars', emoji: '🌳',
    sky: ['#86efac', '#fef9c3'], fog: '#d9f99d', groundSide: '#6b4423', groundTop: '#4d7c0f', deep: '#14532d', leaf: '#15803d', trunk: '#78350f',
    pit: { kind: 'water', color: '#0f766e', edge: '#fef9c3' },
    card: 'from-green-500 via-emerald-400 to-lime-300' },
  { kingdom: 2, name: 'Gramya', tagline: 'Villages, wells and mango orchards', emoji: '🏡',
    sky: ['#7dd3fc', '#fde68a'], fog: '#fde9b8', groundSide: '#9a6a3c', groundTop: '#a3a635', deep: '#3f6b5a', leaf: '#65a30d', trunk: '#92400e',
    pit: { kind: 'water', color: '#0e7490', edge: '#fef3c7' },
    card: 'from-amber-500 via-orange-400 to-yellow-300' },
  { kingdom: 3, name: 'Rajgarh', tagline: 'Forts, walls and palace gardens', emoji: '🏰',
    sky: ['#fda4af', '#fde68a'], fog: '#fecdd3', groundSide: '#9f5f3a', groundTop: '#d6a35c', deep: '#7c2d12', leaf: '#4d7c0f', trunk: '#713f12',
    pit: { kind: 'water', color: '#155e75', edge: '#ffedd5' },
    card: 'from-rose-500 via-orange-400 to-amber-300' },
  { kingdom: 4, name: 'Marubhumi', tagline: 'Desert dunes and stepwells', emoji: '🐪',
    sky: ['#fdba74', '#fef3c7'], fog: '#fde4b4', groundSide: '#b7793f', groundTop: '#e6c07b', deep: '#92400e', leaf: '#65a30d', trunk: '#78350f',
    pit: { kind: 'chasm', color: '#451a03', edge: '#fef3c7' },
    card: 'from-orange-500 via-amber-400 to-yellow-200' },
  { kingdom: 5, name: 'Himadri', tagline: 'Snowy mountains and prayer flags', emoji: '🏔️',
    sky: ['#bae6fd', '#f1f5f9'], fog: '#e2e8f0', groundSide: '#64748b', groundTop: '#f8fafc', deep: '#1e3a8a', leaf: '#166534', trunk: '#57534e',
    pit: { kind: 'water', color: '#1e40af', edge: '#ffffff' },
    card: 'from-sky-400 via-cyan-200 to-white' },
  { kingdom: 6, name: 'Sagarika', tagline: 'Coasts, boats and coconut groves', emoji: '🌊',
    sky: ['#67e8f9', '#fef9c3'], fog: '#cffafe', groundSide: '#a16207', groundTop: '#fcd34d', deep: '#0e7490', leaf: '#16a34a', trunk: '#78350f',
    pit: { kind: 'water', color: '#0369a1', edge: '#ecfeff' },
    card: 'from-cyan-500 via-teal-400 to-yellow-200' },
  { kingdom: 7, name: 'Devgarh', tagline: 'Old temple towns in the hills', emoji: '🛕',
    sky: ['#c4b5fd', '#fde68a'], fog: '#ede9fe', groundSide: '#78716c', groundTop: '#d6d3d1', deep: '#4c1d95', leaf: '#15803d', trunk: '#57534e',
    pit: { kind: 'water', color: '#3730a3', edge: '#fef3c7' },
    card: 'from-violet-500 via-purple-400 to-amber-200' },
  { kingdom: 8, name: 'Navabharat', tagline: 'Busy cities, metros and rooftops', emoji: '🏙️',
    sky: ['#93c5fd', '#e0e7ff'], fog: '#dbeafe', groundSide: '#475569', groundTop: '#94a3b8', deep: '#1e293b', leaf: '#16a34a', trunk: '#57534e',
    pit: { kind: 'chasm', color: '#0f172a', edge: '#e0f2fe' },
    card: 'from-blue-500 via-indigo-400 to-slate-200' },
  { kingdom: 9, name: 'Akashlok', tagline: 'Floating islands in the clouds', emoji: '☁️',
    sky: ['#a5b4fc', '#fce7f3'], fog: '#f5f3ff', groundSide: '#a78bfa', groundTop: '#f0abfc', deep: '#c7d2fe', leaf: '#22c55e', trunk: '#7c3aed',
    pit: { kind: 'mist', color: '#e0e7ff', edge: '#ffffff' },
    card: 'from-indigo-400 via-fuchsia-300 to-pink-200' },
  { kingdom: 10, name: 'Mahayudh', tagline: 'The last stand against Kaalraksh', emoji: '⚡',
    sky: ['#1e1b4b', '#7c2d12'], fog: '#3b0764', groundSide: '#292524', groundTop: '#57534e', deep: '#0c0a09', leaf: '#3f6212', trunk: '#292524',
    pit: { kind: 'chasm', color: '#1c0505', edge: '#fca5a5' },
    card: 'from-slate-800 via-red-700 to-amber-500' },
];

export function kingdomTheme(k: number): KingdomTheme { return KINGDOMS[Math.max(0, Math.min(KINGDOMS.length - 1, k - 1))]; }
