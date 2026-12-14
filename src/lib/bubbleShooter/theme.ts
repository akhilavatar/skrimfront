/**
 * Bubble Shooter design packs: what is printed on the bubbles and the
 * background. Changes every 10 levels. The COLOUR still decides what
 * matches; every colour keeps one design in a pack (red = peacock, ...),
 * so it is easy to see and helps colour-blind players too.
 *
 * Packs: Animals, Letters A–Z, Indian cities, Numbers 0–9, Monuments,
 * Districts & pincodes (district on the bubble, pincode shown when you pop
 * them), Fruits, Festivals.
 */
export type PackId = 'animals' | 'letters' | 'cities' | 'numbers' | 'monuments' | 'districts' | 'fruits' | 'festivals';
export interface Pack {
  id: PackId;
  name: string;
  icon: string;
  /** true = labels are emoji pictures, false = text */
  emoji: boolean;
  /** labels for each of the 6 colours (several = they vary across the board) */
  labels: string[][];
  /** optional extra line per colour (pincodes), shown when popping */
  info?: string[];
  /** background gradient (top → bottom) + decoration */
  bg: [string, string, string];
  deco: 'stars' | 'skyline' | 'hills' | 'waves' | 'lanterns' | 'confetti';
}

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const split = (arr: string[], parts = 6) => Array.from({ length: parts }, (_, i) => arr.filter((_, k) => k % parts === i));

/** 36 districts with a main pincode — a different 6 every time the pack comes round. */
const DISTRICTS: [string, string, string][] = [
  ['HYD', 'Hyderabad', '500001'], ['BLR', 'Bengaluru', '560001'], ['CHN', 'Chennai', '600001'], ['MUM', 'Mumbai', '400001'], ['DEL', 'New Delhi', '110001'], ['KOL', 'Kolkata', '700001'],
  ['PUNE', 'Pune', '411001'], ['JAI', 'Jaipur', '302001'], ['LKO', 'Lucknow', '226001'], ['PAT', 'Patna', '800001'], ['BPL', 'Bhopal', '462001'], ['AMD', 'Ahmedabad', '380001'],
  ['VIZ', 'Visakhapatnam', '530001'], ['VJA', 'Vijayawada', '520001'], ['NLR', 'Nellore', '524001'], ['GNT', 'Guntur', '522001'], ['TPT', 'Tirupati', '517501'], ['WGL', 'Warangal', '506001'],
  ['KOCHI', 'Kochi', '682001'], ['TVM', 'Thiruvananthapuram', '695001'], ['MDU', 'Madurai', '625001'], ['CBE', 'Coimbatore', '641001'], ['MYS', 'Mysuru', '570001'], ['MNG', 'Mangaluru', '575001'],
  ['NGP', 'Nagpur', '440001'], ['IND', 'Indore', '452001'], ['SRT', 'Surat', '395001'], ['GOA', 'Panaji (Goa)', '403001'], ['CHD', 'Chandigarh', '160001'], ['DDN', 'Dehradun', '248001'],
  ['GHY', 'Guwahati', '781001'], ['BBSR', 'Bhubaneswar', '751001'], ['RNC', 'Ranchi', '834001'], ['RPR', 'Raipur', '492001'], ['SXR', 'Srinagar', '190001'], ['VNS', 'Varanasi', '221001'],
];

const MONUMENT_FACTS = [
  '🛕 Meenakshi Temple — Madurai', '🕌 Charminar — Hyderabad, 1591', '🏯 Mysore Palace — Mysuru', '🏛️ Parliament House — New Delhi', '🗼 Qutub Minar — Delhi, 1220', '🏰 Amber Fort — Jaipur',
];

export const PACKS: Pack[] = [
  { id: 'animals', name: 'Animals', icon: '🐘', emoji: true, labels: [['🦚'], ['🐘'], ['🐅'], ['🐒'], ['🦜'], ['🐄']], bg: ['#0f172a', '#1e3a8a', '#0e7490'], deco: 'stars' },
  { id: 'letters', name: 'Letters A–Z', icon: '🔤', emoji: false, labels: split(LETTERS), bg: ['#3b0764', '#7e22ce', '#db2777'], deco: 'confetti' },
  {
    id: 'cities', name: 'Indian cities', icon: '🏙️', emoji: false,
    labels: [['Delhi', 'Agra', 'Pune'], ['Goa', 'Kochi', 'Surat'], ['Ooty', 'Leh', 'Puri'], ['Jaipur', 'Indore', 'Vizag'], ['Patna', 'Ranchi', 'Nagpur'], ['Mysore', 'Shimla', 'Hampi']],
    bg: ['#0c0a09', '#7c2d12', '#f59e0b'], deco: 'skyline',
  },
  { id: 'numbers', name: 'Numbers 0–9', icon: '🔢', emoji: false, labels: [['1', '7'], ['2', '8'], ['3', '9'], ['4', '0'], ['5'], ['6']], bg: ['#020617', '#0f172a', '#164e63'], deco: 'stars' },
  { id: 'monuments', name: 'Monuments', icon: '🛕', emoji: true, labels: [['🛕'], ['🕌'], ['🏯'], ['🏛️'], ['🗼'], ['🏰']], info: MONUMENT_FACTS, bg: ['#1e3a8a', '#60a5fa', '#fde68a'], deco: 'hills' },
  { id: 'districts', name: 'Districts & pincodes', icon: '📮', emoji: false, labels: [[], [], [], [], [], []], bg: ['#052e16', '#166534', '#65a30d'], deco: 'hills' },
  { id: 'fruits', name: 'Fruits', icon: '🥭', emoji: true, labels: [['🍎'], ['🫐'], ['🍐'], ['🥭'], ['🍇'], ['🍊']], bg: ['#431407', '#c2410c', '#fbbf24'], deco: 'waves' },
  { id: 'festivals', name: 'Festivals', icon: '🪔', emoji: true, labels: [['🧨'], ['🪁'], ['🌸'], ['🪔'], ['🎆'], ['🥁']], bg: ['#1e1b4b', '#4c1d95', '#be185d'], deco: 'lanterns' },
];

export interface LevelTheme { pack: Pack; labels: string[][]; info?: string[] }

/** The design pack for a level (changes every 10 levels; levels 1–10 = Animals). */
export function themeFor(level: number): LevelTheme {
  const band = Math.floor((level - 1) / 10);
  const pack = PACKS[band % PACKS.length];
  if (pack.id !== 'districts') return { pack, labels: pack.labels, info: pack.info };
  const round = Math.floor(band / PACKS.length);
  const ds = Array.from({ length: 6 }, (_, i) => DISTRICTS[(round * 6 + i) % DISTRICTS.length]);
  return { pack, labels: ds.map((d) => [d[0]]), info: ds.map((d) => `📮 ${d[1]} · ${d[2]}`) };
}

/** The design printed on one bubble (stable while it sits on the board). */
export function labelFor(th: LevelTheme, colour: number, key: number): string {
  const list = th.labels[colour] || [''];
  if (!list.length) return '';
  return list[Math.abs(key) % list.length];
}
