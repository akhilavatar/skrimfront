/**
 * Bullet Train Sprint — the 10 made-up lines, 1,000 stations each. Names,
 * stations and the train are made up; no real railway or train company.
 */
export interface LineLook { n: number; color: string; ground: string; sky: string; far: string }
export const LINES: LineLook[] = [
  { n: 1, color: '#38bdf8', ground: '#65a30d', sky: '#bae6fd', far: '#4d7c0f' }, // practice line
  { n: 2, color: '#14b8a6', ground: '#a3e635', sky: '#a5f3fc', far: '#0e7490' }, // coastal line
  { n: 3, color: '#f59e0b', ground: '#e7c48a', sky: '#fde68a', far: '#c2410c' }, // desert line
  { n: 4, color: '#3b82f6', ground: '#4d7c0f', sky: '#bfdbfe', far: '#1e3a8a' }, // river bridges
  { n: 5, color: '#22c55e', ground: '#3f6212', sky: '#d9f99d', far: '#14532d' }, // ghat tunnels
  { n: 6, color: '#64748b', ground: '#4d7c0f', sky: '#94a3b8', far: '#334155' }, // monsoon line
  { n: 7, color: '#a855f7', ground: '#1e293b', sky: '#1e1b4b', far: '#312e81' }, // night line
  { n: 8, color: '#ef4444', ground: '#78716c', sky: '#e5e7eb', far: '#57534e' }, // busy junctions
  { n: 9, color: '#10b981', ground: '#166534', sky: '#ccfbf1', far: '#064e3b' }, // hill line
  { n: 10, color: '#f97316', ground: '#a16207', sky: '#fed7aa', far: '#7c2d12' }, // the great national line
];
export const lineLook = (n: number) => LINES[Math.max(0, Math.min(9, n - 1))];

const A = ['Nava', 'Sagar', 'Ret', 'Nadi', 'Ghat', 'Megh', 'Tara', 'Sangam', 'Parvat', 'Desh'];
const B = ['pur', 'nagar', 'gaon', 'puram', 'abad', 'kot', 'garh', 'pally', 'wadi', 'ganj'];
/** A made-up station name for a level number (the same everywhere). */
export function stationName(n: number): string {
  const h = Math.imul(n ^ 0x5bd1e995, 2654435761) >>> 0;
  return `${A[(h >>> 3) % A.length]}${B[(h >>> 11) % B.length]}`;
}
