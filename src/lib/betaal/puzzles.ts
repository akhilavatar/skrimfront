/**
 * Vikram aur Betaal — the puzzle path: 10 trees of 1,000 puzzles, made from a
 * seed. Fourteen kinds of puzzle, mostly about numbers, days, times and
 * pictures so they read the same in every language, and four from Betaal's
 * own world: a lying courtier, a fake coin, the palace paths and matchsticks.
 * Every puzzle has four choices, and a checker (check() below) re-solves it
 * and proves exactly one of them is right; the maker tries the next seed
 * until the checker passes. Each puzzle also carries `art`, a plain
 * description that PuzzlePicture draws the same way on every phone.
 */

export const TREE_SIZE = 1000;
export const TREES = 10;

export type Kind = 'seq' | 'balance' | 'odd' | 'calendar' | 'clock' | 'thali' | 'truth' | 'river' | 'rangoli' | 'trains'
  | 'courtier' | 'coins' | 'maze' | 'matchstick';
/** The order the kinds first appear in, one every 7 puzzles in the first tree. */
export const KINDS: Kind[] = ['seq', 'balance', 'calendar', 'odd', 'clock', 'thali', 'matchstick', 'trains', 'coins', 'rangoli', 'truth', 'maze', 'river', 'courtier'];
/** A new kind opens every this many puzzles in the first tree. */
export const INTRO_EVERY = 7;
/** Kinds a big puzzle (every 100th) never uses: they're quick sums, not big puzzles. */
export const NOT_BIG: Kind[] = ['trains', 'calendar', 'clock'];

/** Text to show: a key in the game's text table and the values to put in it. */
export interface Txt { k: string; v?: Record<string, string | number> }
/** A choice is plain text (numbers, times, pictures) or a key in the text table (days, people). */
export type Label = string | Txt;

// ------------------------------------------------------------------ the drawn pictures
/** One pan of a scale: `n` of fruit number `f` (an index into FRUIT). */
export interface Pan { f: number; n: number }
export interface Stmt { by: number; about: number; did: boolean }
export interface CourtStmt { by: number; kind: 'took' | 'liar'; about: number; not: boolean }
/** One weighing: coins on the left and right pans (numbered from 1), and how it fell: -1 left side down, 0 level, 1 right side down. */
export interface Weighing { l: number[]; r: number[]; res: -1 | 0 | 1 }
export interface Door { x: number; y: number; side: 'n' | 'e' | 's' | 'w' }
/**
 * What PuzzlePicture draws. It holds everything needed to re-solve the puzzle,
 * so the checker works from the same picture the player sees.
 */
export type Art =
  | { type: 'seq'; nums: number[] }
  /** A chain of level scales; `ask` is [first fruit, last fruit]. */
  | { type: 'balance'; scales: [Pan, Pan][]; ask: [number, number] }
  | { type: 'odd'; nums: number[] }
  /** first: weekday of the 1st (0 Sunday); n: the date asked about. */
  | { type: 'calendar'; first: number; n: number }
  /** at: minutes after midnight; len: trip minutes. */
  | { type: 'clock'; at: number; len: number }
  | { type: 'thali'; per: number; people: number; extra: number }
  | { type: 'truth'; people: number; cat: boolean; lines: Stmt[] }
  | { type: 'river'; n: number; k: number }
  /** Colour numbers (into COLOURS) row by row; -1 is the hidden cell. */
  | { type: 'rangoli'; grid: number[][] }
  | { type: 'trains'; dist: number; v1: number; v2: number }
  | { type: 'courtier'; n: number; lines: CourtStmt[]; ask: 'liar' | 'thief' }
  | { type: 'coins'; mode: 'light' | 'odd'; n: number; weighings: Weighing[] }
  | { type: 'coins'; mode: 'count'; n: number }
  /** open: one number per cell, row by row: 1 north, 2 east, 4 south, 8 west are open passages. */
  | { type: 'maze'; mode: 'doors'; w: number; h: number; open: number[]; doors: Door[]; throne: [number, number] }
  | { type: 'maze'; mode: 'paths'; w: number; h: number; blocked: number[]; start: [number, number]; end: [number, number] }
  | { type: 'matchstick'; mode: 'move'; eq: string }
  | { type: 'matchstick'; mode: 'make' | 'biggest'; n: number };

export interface Puzzle {
  level: number;
  tree: number;
  local: number;
  kind: Kind;
  text: Txt;
  /** Lines of numbers or pictures as text: for sharing, and shown when there's no drawing. */
  picture: string[];
  /** The drawn picture (see PuzzlePicture). */
  art?: Art;
  choices: Label[];
  answer: number;
  /** The first hint (the second hint removes two wrong choices). */
  hint: Txt;
  /** Seconds for full time bonus. */
  par: number;
  /** True for every 10th puzzle (a little harder) and every 100th (a big one). */
  special: 'normal' | 'challenge' | 'big';
}

// ------------------------------------------------------------------ helpers
export function rng(seed: number) {
  let x = (seed >>> 0) || 1;
  return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
}
/** Mixes a level and a seed into one start number. The multiplies make it well mixed, so the kind of a
 *  level (seed 7919) tells nothing about the puzzle made from seed 0. */
const hash = (a: number, b: number) => {
  let h = (Math.imul(a, 0x9e3779b1) + Math.imul(b + 1, 0x85ebca77)) | 0;
  h ^= h >>> 16; h = Math.imul(h, 0x7feb352d); h ^= h >>> 15; h = Math.imul(h, 0x846ca68b); h ^= h >>> 16;
  return h >>> 0;
};
type R = () => number;
const int = (r: R, lo: number, hi: number) => lo + Math.floor(r() * (Math.floor(hi) - lo + 1));
const pick = <T,>(r: R, xs: T[]): T => xs[Math.floor(r() * xs.length)];
function shuffle<T>(r: R, xs: T[]): T[] { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const same = (a: Label, b: Label) => JSON.stringify(a) === JSON.stringify(b);

/** Puts the right answer among three wrong ones in a random order. */
function choicesOf(r: R, right: Label, wrong: Label[]): { choices: Label[]; answer: number } {
  const uniq: Label[] = [];
  for (const w of wrong) if (!same(w, right) && !uniq.some((u) => same(u, w))) uniq.push(w);
  const all = shuffle(r, [right, ...uniq.slice(0, 3)]);
  return { choices: all, answer: all.findIndex((c) => same(c, right)) };
}
function numberWrongs(r: R, ans: number, spread: number, extra: number[] = []): string[] {
  const out = new Set<number>(extra.filter((x) => x !== ans && x >= 0));
  let guard = 0;
  while (out.size < 6 && guard++ < 50) { const d = int(r, 1, Math.max(2, spread)) * (r() < 0.5 ? -1 : 1); if (ans + d >= 0 && ans + d !== ans) out.add(ans + d); }
  return [...out].map(String);
}

/**
 * How hard: 0 at the start of tree 1, 1 at the end of tree 10. It climbs fast
 * at first and then more slowly (a square root), so the middle trees are
 * already hard, plus a little climb inside each tree.
 */
export function difficulty(tree: number, local: number): number {
  const f = ((tree - 1) * TREE_SIZE + local) / (TREES * TREE_SIZE);
  return Math.min(1, Math.sqrt(f) * 0.8 + (local / TREE_SIZE) * 0.2);
}

type Made = Omit<Puzzle, 'level' | 'tree' | 'local' | 'kind' | 'special' | 'par'>;

// ------------------------------------------------------------------ number sequences
function seq(r: R, d: number): Made {
  const rules = ['add', 'mul', 'alt', 'down', 'square', 'grow', 'fib', 'mulAdd'] as const;
  const rule = pick(r, rules.slice(0, 3 + Math.round(d * 5)));
  let xs: number[] = []; let hint = '';
  if (rule === 'add') { const a = int(r, 1, 20 + d * 80), k = int(r, 2, 5 + d * 20); xs = [0, 1, 2, 3, 4].map((i) => a + i * k); hint = 'h_seq_add'; }
  if (rule === 'down') { const k = int(r, 2, 4 + d * 15), a = k * 6 + int(r, 0, 50); xs = [0, 1, 2, 3, 4].map((i) => a - i * k); hint = 'h_seq_add'; }
  if (rule === 'mul') { const a = int(r, 1, 4), k = int(r, 2, 3); xs = [0, 1, 2, 3, 4].map((i) => a * k ** i); hint = 'h_seq_mul'; }
  if (rule === 'alt') { const a = int(r, 1, 20), p = int(r, 2, 9), q = int(r, 2, 9) === p ? p + 1 : int(r, 2, 9); xs = [a]; for (let i = 1; i < 6; i++) xs.push(xs[i - 1] + (i % 2 ? p : q)); hint = 'h_seq_alt'; }
  if (rule === 'square') { const s = int(r, 1, 6), o = int(r, 0, 5); xs = [0, 1, 2, 3, 4].map((i) => (s + i) ** 2 + o); hint = 'h_seq_square'; }
  if (rule === 'grow') { const a = int(r, 1, 10), g = int(r, 1, 3); xs = [a]; for (let i = 1; i < 5; i++) xs.push(xs[i - 1] + g * i); hint = 'h_seq_grow'; }
  if (rule === 'fib') { const a = int(r, 1, 4), b = int(r, a, a + 4); xs = [a, b]; for (let i = 2; i < 6; i++) xs.push(xs[i - 1] + xs[i - 2]); hint = 'h_seq_fib'; }
  if (rule === 'mulAdd') { const c = int(r, 1, 3); xs = [int(r, 1, 5)]; for (let i = 1; i < 5; i++) xs.push(xs[i - 1] * 2 + c); hint = 'h_seq_muladd'; }
  const shown = xs.slice(0, xs.length - 1), ans = xs[xs.length - 1];
  const last = shown[shown.length - 1], prev = shown[shown.length - 2];
  const c = choicesOf(r, String(ans), numberWrongs(r, ans, Math.max(3, Math.round(Math.abs(ans - last) / 2)), [last + (last - prev), ans + 1, ans - 1, last * 2]));
  return { text: { k: 'pz_seq' }, picture: [`${shown.join(',  ')},  ?`], art: { type: 'seq', nums: shown }, ...c, hint: { k: hint } };
}

// ------------------------------------------------------------------ scales and fruit
export const FRUIT = ['🥭', '🍌', '🍍', '🍉', '🥥', '🍋', '🍎', '🍇', '🫓', '🪔'];
/** How many of the last fruit weigh the same as one of the first, along a chain of level scales (null if not whole). */
export function balanceSolve(scales: [Pan, Pan][]): number | null {
  // each scale says left.n × X = right.n × Y, where Y is the next fruit in the chain
  let worth = 1; // one of the first fruit, counted in the current fruit
  for (const [l, rt] of scales) worth = (worth * rt.n) / l.n;
  return Number.isInteger(worth) ? worth : null;
}
function balance(r: R, d: number): Made {
  const steps = d >= 0.7 ? 3 : 2;
  const fr = shuffle(r, FRUIT.map((_, i) => i)).slice(0, steps + 1);
  // p A = (p·m) B, then B = s C (and C = u D): one A is worth m·s(·u) of the last fruit
  const p = pick(r, d < 0.3 ? [1, 2] : [1, 2, 3]), m = int(r, 2, 3), s = int(r, 2, 3 + Math.round(d * 5)), u = int(r, 2, 3);
  const scales: [Pan, Pan][] = [[{ f: fr[0], n: p }, { f: fr[1], n: p * m }], [{ f: fr[1], n: 1 }, { f: fr[2], n: s }]];
  if (steps === 3) scales.push([{ f: fr[2], n: 1 }, { f: fr[3], n: u }]);
  const ans = balanceSolve(scales)!;
  const last = fr[steps];
  const line = (n: number, x: number) => Array(n).fill(FRUIT[x]).join('');
  return {
    text: { k: 'pz_balance', v: { a: FRUIT[fr[0]], c: FRUIT[last] } },
    picture: scales.map(([a, b]) => `${line(a.n, a.f)} ⚖️ ${line(b.n, b.f)}`),
    art: { type: 'balance', scales, ask: [fr[0], last] },
    ...choicesOf(r, String(ans), numberWrongs(r, ans, 3, [p * m + s, s, p * m, ans * 2, steps === 3 ? m * s : ans + u])),
    hint: { k: 'h_balance', v: { b: FRUIT[fr[1]] } },
  };
}

// ------------------------------------------------------------------ odd one out
const PROPS: { k: string; f: (n: number) => boolean }[] = [
  { k: 'even', f: (n) => n % 2 === 0 },
  { k: 'm3', f: (n) => n % 3 === 0 },
  { k: 'm4', f: (n) => n % 4 === 0 },
  { k: 'm5', f: (n) => n % 5 === 0 },
  { k: 'm7', f: (n) => n % 7 === 0 },
  { k: 'square', f: (n) => Number.isInteger(Math.sqrt(n)) },
  { k: 'prime', f: (n) => n > 1 && [...Array(Math.max(0, Math.floor(Math.sqrt(n)) - 1))].every((_, i) => n % (i + 2) !== 0) },
  { k: 'big', f: (n) => n >= 50 },
];
/** The numbers in an 'odd one out' set that stand alone under some simple rule. */
export function oddCandidates(xs: number[]): Set<number> {
  const out = new Set<number>();
  for (const p of PROPS) {
    const has = xs.filter(p.f);
    if (has.length === 1) out.add(has[0]);
    if (has.length === xs.length - 1) out.add(xs.find((x) => !p.f(x))!);
  }
  return out;
}
function odd(r: R, d: number): Made {
  const prop = pick(r, PROPS.slice(0, 3 + Math.round(d * 4)).filter((p) => p.k !== 'big'));
  const pool = Array.from({ length: 98 }, (_, i) => i + 2);
  // try a few sets until the odd one is the only number that stands alone under any simple rule
  let yes: number[] = [], no = 0, xs: number[] = [];
  for (let tries = 0; tries < 40; tries++) {
    yes = shuffle(r, pool.filter(prop.f)).slice(0, 3);
    no = pick(r, pool.filter((n) => !prop.f(n)));
    xs = shuffle(r, [...yes, no]);
    const c = oddCandidates(xs);
    if (c.size === 1 && c.has(no)) break;
  }
  return { text: { k: 'pz_odd' }, picture: [xs.join('   ')], art: { type: 'odd', nums: xs }, choices: xs.map(String), answer: xs.indexOf(no), hint: { k: `h_odd_${prop.k}` } };
}

// ------------------------------------------------------------------ days and times
/** 1st, 2nd, 3rd, 4th … 11th, 12th, 13th … 21st, 22nd, 23rd … 31st. */
export function ordinalEn(n: number): string {
  const t = n % 100;
  if (t >= 11 && t <= 13) return `${n}th`;
  return `${n}${({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th'}`;
}
function calendar(r: R, d: number): Made {
  const start = int(r, 0, 6), n = int(r, 8, d < 0.4 ? 20 : 31);
  const ans = (start + n - 1) % 7;
  const wrong = [(ans + 1) % 7, (ans + 6) % 7, (ans + 2) % 7, (ans + 3) % 7].map((x) => ({ k: `day_${x}` }));
  return { text: { k: 'pz_calendar', v: { n, nth: ordinalEn(n), first: `day_${start}` } }, picture: ['📅'], art: { type: 'calendar', first: start, n }, ...choicesOf(r, { k: `day_${ans}` }, wrong), hint: { k: 'h_calendar' } };
}

/** Minutes after midnight as 24-hour time, like 07:05. */
export const hhmm = (m: number) => { const x = ((m % 1440) + 1440) % 1440; return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; };
function clock(r: R, d: number): Made {
  const at = int(r, 5 * 12, 22 * 12) * 5, len = int(r, 4, 12 + Math.round(d * 40)) * 5;
  const ans = at + len;
  const wrong = [ans + 60, ans - 60, ans + 10, ans - 10, ans + 30].map(hhmm);
  const h = Math.floor(len / 60), m = len % 60;
  return { text: { k: h === 0 ? 'pz_clock_m' : m === 0 ? 'pz_clock_h' : 'pz_clock', v: { at: hhmm(at), h, m } }, picture: ['🚆', hhmm(at)], art: { type: 'clock', at, len }, ...choicesOf(r, hhmm(ans), wrong), hint: { k: 'h_clock' } };
}

function thali(r: R, d: number): Made {
  const per = int(r, 2, 4 + Math.round(d * 4)), people = int(r, 3, 6 + Math.round(d * 10)), extra = d > 0.3 ? int(r, 1, 5) : 0;
  const ans = per * people + extra;
  return {
    text: { k: extra ? 'pz_thali_extra' : 'pz_thali', v: { per, people, extra } },
    picture: ['🍽️ ' + '🫓'.repeat(per)],
    art: { type: 'thali', per, people, extra },
    ...choicesOf(r, String(ans), numberWrongs(r, ans, Math.max(2, per), [per * (people + 1) + extra, per * people, ans + per, ans - per])),
    hint: { k: 'h_thali' },
  };
}

// ------------------------------------------------------------------ who broke the pot
export const PEOPLE = ['🧔', '👩', '🧑', '👵'];
/**
 * Who broke the pot? Returns the culprits (0 to n - 1) that fit "exactly `truthful` statements are true".
 * Pass one more than the number of people to test the cat too (nobody's statement is about the cat).
 */
export function truthSolutions(n: number, st: Stmt[], truthful: number): number[] {
  const out: number[] = [];
  for (let c = 0; c < n; c++) {
    const t = st.filter((s) => (s.did ? s.about === c : s.about !== c)).length;
    if (t === truthful) out.push(c);
  }
  return out;
}
function truth(r: R, d: number): Made {
  const n = d < 0.5 ? 3 : 4;
  const truthful = pick(r, [1, n - 1]);
  let st: Stmt[] = [], ans = -1;
  // with three people the cat is a fourth choice, so the cat must be tested too (it fits when every 👉 is false and every 🙅 true)
  for (let tries = 0; tries < 30 && ans < 0; tries++) {
    st = Array.from({ length: n }, (_, by) => ({ by, about: int(r, 0, n - 1), did: r() < 0.5 }));
    const sol = truthSolutions(n === 3 ? 4 : n, st, truthful);
    ans = sol.length === 1 ? sol[0] : -1;
  }
  const lines = st.map((s) => `${PEOPLE[s.by]}: ${s.did ? '👉' : '🙅'} ${PEOPLE[s.about]}`);
  const choices = PEOPLE.slice(0, n).concat(n === 3 ? ['🐈'] : []);
  return {
    text: { k: truthful === 1 ? 'pz_truth_one' : 'pz_truth_onelie' },
    picture: lines,
    art: { type: 'truth', people: n, cat: n === 3, lines: st },
    choices, answer: ans,
    hint: { k: 'h_truth' },
  };
}

// ------------------------------------------------------------------ the river
/** Crossings needed for n people, a boat for k, and someone rowing back each time. */
export function crossings(n: number, k: number): number {
  if (n <= k) return 1;
  return 2 * Math.ceil((n - k) / (k - 1)) + 1;
}
function river(r: R, d: number): Made {
  const k = int(r, 2, 4), n = int(r, k + 1, k + 4 + Math.round(d * 12));
  const ans = crossings(n, k);
  return { text: { k: 'pz_river', v: { n, k } }, picture: ['🏞️ ' + '🧍'.repeat(Math.min(n, 12)) + (n > 12 ? '…' : '') + ' ⛵'], art: { type: 'river', n, k }, ...choicesOf(r, String(ans), numberWrongs(r, ans, 2, [Math.ceil(n / k), Math.ceil(n / (k - 1)), ans + 2, ans - 2])), hint: { k: 'h_river' } };
}

// ------------------------------------------------------------------ rangoli
export const COLOURS = ['🟥', '🟧', '🟨', '🟩', '🟦', '🟪', '⬜', '🟫'];
function rangoli(r: R, d: number): Made {
  const size = d < 0.4 ? 4 : d < 0.8 ? 5 : 6, half = Math.ceil(size / 2);
  const cols = shuffle(r, COLOURS.map((_, i) => i)).slice(0, 3 + Math.round(d * 3));
  const grid: number[][] = Array.from({ length: size }, () => Array(size).fill(0));
  for (let y = 0; y < size; y++) for (let x = 0; x < half; x++) { grid[y][x] = pick(r, cols); grid[y][size - 1 - x] = grid[y][x]; }
  // a hidden cell on the right half (never the middle column), with its mirror on the left
  const y = int(r, 0, size - 1);
  let x = int(r, size - half, size - 1);
  if (x === size - 1 - x) x += 1;
  const ans = grid[y][x];
  grid[y][x] = -1;
  const wrong = shuffle(r, COLOURS.filter((_, i) => i !== ans));
  return {
    text: { k: 'pz_rangoli' }, picture: grid.map((row) => row.map((c) => (c < 0 ? '❓' : COLOURS[c])).join('')),
    art: { type: 'rangoli', grid }, ...choicesOf(r, COLOURS[ans], wrong), hint: { k: 'h_rangoli' },
  };
}

function trains(r: R, d: number): Made {
  const v1 = int(r, 4, 8 + Math.round(d * 6)) * 10, v2 = int(r, 4, 8 + Math.round(d * 6)) * 10, h = int(r, 1, 4);
  const dist = (v1 + v2) * h;
  return { text: { k: 'pz_trains', v: { dist, v1, v2 } }, picture: ['🚆➡️      ⬅️🚆'], art: { type: 'trains', dist, v1, v2 }, ...choicesOf(r, { k: 'hours', v: { n: h } }, [h + 1, h - 1, h * 2, h + 2, h + 3].filter((x) => x > 0).map((n) => ({ k: 'hours', v: { n } }))), hint: { k: 'h_trains' } };
}

// ------------------------------------------------------------------ the lying courtier
/** The king's courtiers (their text keys are ct_<name>); Mitthu the palace parrot is number n. */
export const COURTIERS = ['mantri', 'senapati', 'pandit', 'nartaki', 'kavi'] as const;
const COURT_EMOJI = ['👳', '💂', '🧘', '💃', '✍️'];
/** Text key of courtier i of n (i === n is the parrot). */
export const courtierKey = (i: number, n: number) => (i === n ? 'ct_parrot' : `ct_${COURTIERS[i]}`);
/**
 * Every way the story can be true: exactly one courtier lies, and the ring was
 * taken by one courtier or by the parrot (thief === n). "took" statements are
 * about the thief, "liar" statements about the liar; `not` turns one round.
 */
export function courtierWorlds(n: number, st: CourtStmt[]): { thief: number; liar: number }[] {
  const out: { thief: number; liar: number }[] = [];
  for (let thief = 0; thief <= n; thief++) for (let liar = 0; liar < n; liar++) {
    const fits = st.every((s) => {
      const fact = s.kind === 'took' ? thief === s.about : liar === s.about;
      return (s.not ? !fact : fact) === (s.by !== liar);
    });
    if (fits) out.push({ thief, liar });
  }
  return out;
}
function courtier(r: R, d: number): Made {
  const n = d < 0.3 ? 3 : d < 0.65 ? 4 : 5;
  // with three courtiers there are only four choices if the parrot is one, so ask who took the ring
  const ask: 'liar' | 'thief' = n === 3 ? 'thief' : r() < 0.5 ? 'liar' : 'thief';
  let st: CourtStmt[] = [], world = { thief: 0, liar: 0 }, ok = false;
  for (let tries = 0; tries < 80 && !ok; tries++) {
    // plant a true story, then have everyone speak: the liar says something false, the rest something true
    world = { thief: int(r, 0, n), liar: int(r, 0, n - 1) };
    st = Array.from({ length: n }, (_, by) => {
      const kind: CourtStmt['kind'] = d < 0.2 || r() < 0.55 ? 'took' : 'liar';
      let about = kind === 'took' ? int(r, 0, n) : int(r, 0, n - 1);
      if (kind === 'liar' && about === by) about = (about + 1) % n;
      const fact = kind === 'took' ? world.thief === about : world.liar === about;
      return { by, kind, about, not: fact !== (by !== world.liar) };
    });
    ok = courtierWorlds(n, st).length === 1;
  }
  const ans = ask === 'liar' ? world.liar : world.thief;
  const pool = Array.from({ length: ask === 'liar' ? n : n + 1 }, (_, i) => i).filter((i) => i !== ans);
  const c = choicesOf(r, { k: courtierKey(ans, n) }, shuffle(r, pool).slice(0, 3).map((i) => ({ k: courtierKey(i, n) })));
  const who = (i: number) => (i === n ? '🦜' : COURT_EMOJI[i]);
  return {
    text: { k: ask === 'liar' ? 'pz_court_liar' : 'pz_court_thief' },
    picture: st.map((s) => `${who(s.by)}: ${s.kind === 'took' ? '💍' : '🤥'} ${s.not ? '🙅' : '👉'} ${who(s.about)}`),
    art: { type: 'courtier', n, lines: st, ask },
    ...c, answer: ok ? c.answer : -1,
    hint: { k: 'h_court' },
  };
}

// ------------------------------------------------------------------ the fake coin
/** How a weighing falls if coin `fake` is light (dir -1) or heavy (dir 1). */
function falls(w: Weighing, fake: number, dir: number): -1 | 0 | 1 {
  const diff = (w.l.includes(fake) ? dir : 0) - (w.r.includes(fake) ? dir : 0);
  return diff > 0 ? -1 : diff < 0 ? 1 : 0;
}
/** The coins (numbered from 1) that fit every weighing: only lighter for 'light', lighter or heavier for 'odd'. */
export function coinCandidates(n: number, ws: Weighing[], mode: 'light' | 'odd'): number[] {
  const out: number[] = [];
  for (let c = 1; c <= n; c++) {
    const dirs = mode === 'light' ? [-1] : [-1, 1];
    if (dirs.some((dir) => ws.every((w) => falls(w, c, dir) === w.res))) out.push(c);
  }
  return out;
}
/** The fewest weighings that always find one lighter coin among n: each weighing splits them in three. */
export function minWeighings(n: number): number { let w = 0, reach = 1; while (reach < n) { reach *= 3; w++; } return w; }
function coins(r: R, d: number): Made {
  const mode: 'light' | 'odd' | 'count' = d < 0.15 ? 'light' : d < 0.5 ? pick(r, ['light', 'light', 'count'] as const) : pick(r, ['light', 'odd', 'count'] as const);
  if (mode === 'count') {
    const n = int(r, 4, 10 + Math.round(d * 80));
    const ans = minWeighings(n);
    return {
      text: { k: 'pz_coins_count', v: { n } }, picture: ['🪙'.repeat(Math.min(n, 12)) + (n > 12 ? '…' : '') + ' ⚖️'],
      art: { type: 'coins', mode, n },
      ...choicesOf(r, String(ans), [ans + 1, ans - 1, ans + 2, Math.ceil(Math.log2(n)), Math.ceil(n / 3)].filter((x) => x > 0).map(String)),
      hint: { k: 'h_coins_count' },
    };
  }
  const n = mode === 'odd' ? int(r, 5, 6 + Math.round(d * 6)) : int(r, 4, 5 + Math.round(d * 7));
  const times = mode === 'odd' ? 3 : n > 9 ? 3 : 2;
  let ws: Weighing[] = [], fake = 1, ok = false;
  for (let tries = 0; tries < 150 && !ok; tries++) {
    fake = int(r, 1, n);
    const dir = mode === 'light' ? -1 : pick(r, [-1, 1]);
    ws = Array.from({ length: times }, () => {
      const size = int(r, 1, Math.floor(n / 2)), order = shuffle(r, Array.from({ length: n }, (_, i) => i + 1));
      const w: Weighing = { l: order.slice(0, size).sort((a, b) => a - b), r: order.slice(size, size * 2).sort((a, b) => a - b), res: 0 };
      w.res = falls(w, fake, dir);
      return w;
    });
    const cand = coinCandidates(n, ws, mode);
    ok = cand.length === 1 && cand[0] === fake;
  }
  const c = choicesOf(r, String(fake), shuffle(r, Array.from({ length: n }, (_, i) => String(i + 1))));
  const sym = (x: number) => (x < 0 ? '⬇️⬆️' : x > 0 ? '⬆️⬇️' : '⚖️');
  return {
    text: { k: mode === 'light' ? 'pz_coins_light' : 'pz_coins_odd', v: { n } },
    picture: ws.map((w) => `${w.l.join(' ')} ${sym(w.res)} ${w.r.join(' ')}`),
    art: { type: 'coins', mode, n, weighings: ws },
    ...c, answer: ok ? c.answer : -1,
    hint: { k: mode === 'light' ? 'h_coins_light' : 'h_coins_odd' },
  };
}

// ------------------------------------------------------------------ palace paths
const DIRS = [{ bit: 1, dx: 0, dy: -1, back: 4 }, { bit: 2, dx: 1, dy: 0, back: 8 }, { bit: 4, dx: 0, dy: 1, back: 1 }, { bit: 8, dx: -1, dy: 0, back: 2 }];
/** Which of the doors lead to the throne room, walking only through open passages (by door number, from 0). */
export function doorsToThrone(w: number, h: number, open: number[], doors: Door[], throne: [number, number]): number[] {
  const seen = new Set<number>([throne[1] * w + throne[0]]), todo: [number, number][] = [throne];
  while (todo.length) {
    const [x, y] = todo.pop()!;
    for (const dd of DIRS) {
      const nx = x + dd.dx, ny = y + dd.dy;
      if (!(open[y * w + x] & dd.bit) || nx < 0 || ny < 0 || nx >= w || ny >= h || seen.has(ny * w + nx)) continue;
      seen.add(ny * w + nx); todo.push([nx, ny]);
    }
  }
  return doors.map((dr, i) => (seen.has(dr.y * w + dr.x) ? i : -1)).filter((i) => i >= 0);
}
/** How many shortest walks go from start to end, one square at a time, never through a blocked square (0 if none). */
export function shortestPaths(w: number, h: number, blocked: number[], start: [number, number], end: [number, number]): number {
  const bad = new Set(blocked), dist: number[] = Array(w * h).fill(-1), ways: number[] = Array(w * h).fill(0);
  const s = start[1] * w + start[0];
  dist[s] = 0; ways[s] = 1;
  const queue = [s];
  for (let qi = 0; qi < queue.length; qi++) {
    const c = queue[qi], x = c % w, y = Math.floor(c / w);
    for (const dd of DIRS) {
      const nx = x + dd.dx, ny = y + dd.dy, nc = ny * w + nx;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h || bad.has(nc)) continue;
      if (dist[nc] < 0) { dist[nc] = dist[c] + 1; queue.push(nc); }
      if (dist[nc] === dist[c] + 1) ways[nc] += ways[c];
    }
  }
  return ways[end[1] * w + end[0]];
}
function mazeDoors(r: R, d: number): Made | null {
  const w = int(r, 4, 5 + Math.round(d * 2)), h = int(r, 4, 5 + Math.round(d * 2));
  // a maze with exactly one way between any two rooms (a walk that carves passages)
  const open: number[] = Array(w * h).fill(0), seen = new Set([0]), stack = [0];
  while (stack.length) {
    const c = stack[stack.length - 1], x = c % w, y = Math.floor(c / w);
    const next = shuffle(r, DIRS).find((dd) => { const nx = x + dd.dx, ny = y + dd.dy; return nx >= 0 && ny >= 0 && nx < w && ny < h && !seen.has(ny * w + nx); });
    if (!next) { stack.pop(); continue; }
    const nc = (y + next.dy) * w + x + next.dx;
    open[c] |= next.bit; open[nc] |= next.back; seen.add(nc); stack.push(nc);
  }
  const throne: [number, number] = [int(r, 1, w - 2), int(r, 1, h - 2)];
  // one door on each side of the palace
  const doors: Door[] = [
    { x: int(r, 0, w - 1), y: 0, side: 'n' }, { x: w - 1, y: int(r, 0, h - 1), side: 'e' },
    { x: int(r, 0, w - 1), y: h - 1, side: 's' }, { x: 0, y: int(r, 0, h - 1), side: 'w' },
  ];
  if (new Set(doors.map((dr) => dr.y * w + dr.x)).size < 4) return null;
  const tIdx = throne[1] * w + throne[0];
  // the way from a room to the throne, as [cell, direction] steps (null if it's cut off)
  const pathTo = (from: number): [number, number][] | null => {
    const prev = new Map<number, [number, number]>([[from, [-1, -1]]]), todo = [from];
    while (todo.length) {
      const c = todo.shift()!, x = c % w, y = Math.floor(c / w);
      DIRS.forEach((dd, di) => { const nc = (y + dd.dy) * w + x + dd.dx; if (open[c] & dd.bit && !prev.has(nc)) { prev.set(nc, [c, di]); todo.push(nc); } });
    }
    if (!prev.has(tIdx)) return null;
    const out: [number, number][] = []; let c = tIdx;
    while (c !== from) { const [p, di] = prev.get(c)!; out.push([p, di]); c = p; }
    return out;
  };
  const step = (c: number, di: number) => c + DIRS[di].dx + DIRS[di].dy * w;
  const right = int(r, 0, 3);
  const rightSteps = new Set(pathTo(doors[right].y * w + doors[right].x)!.flatMap(([c, di]) => [`${c}:${di}`, `${step(c, di)}:${(di + 2) % 4}`]));
  for (let i = 0; i < 4; i++) {
    if (i === right) continue;
    const way = pathTo(doors[i].y * w + doors[i].x);
    if (!way) continue; // already cut off by an earlier closing
    // close one passage on this door's way to the throne that the right door's way doesn't use
    const mine = way.filter(([c, di]) => !rightSteps.has(`${c}:${di}`));
    if (!mine.length) return null;
    const [c, di] = pick(r, mine);
    open[c] &= ~DIRS[di].bit; open[step(c, di)] &= ~DIRS[di].back;
  }
  return { text: { k: 'pz_maze_door' }, picture: ['🏰 🚪1 🚪2 🚪3 🚪4 ➡️ 👑'], art: { type: 'maze', mode: 'doors', w, h, open, doors, throne }, choices: ['1', '2', '3', '4'], answer: right, hint: { k: 'h_maze_door' } };
}
function mazePaths(r: R, d: number): Made {
  const w = int(r, 3, 4 + Math.round(d)), h = int(r, 3, 4 + Math.round(d));
  const start: [number, number] = [0, h - 1], end: [number, number] = [w - 1, 0];
  const cap = 6 + Math.round(d * 24);
  let blocked: number[] = [], ans = 0;
  for (let tries = 0; tries < 60; tries++) {
    const cells = Array.from({ length: w * h }, (_, i) => i).filter((i) => i !== start[1] * w + start[0] && i !== end[1] * w + end[0]);
    blocked = shuffle(r, cells).slice(0, int(r, 1, 1 + Math.round(d * 3))).sort((a, b) => a - b);
    ans = shortestPaths(w, h, blocked, start, end);
    if (ans >= 2 && ans <= cap) break;
  }
  const grid = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => {
    const c = y * w + x;
    return x === start[0] && y === start[1] ? '🚪' : x === end[0] && y === end[1] ? '👑' : blocked.includes(c) ? '🪨' : '⬜';
  }).join(''));
  return {
    text: { k: 'pz_maze_paths' }, picture: grid, art: { type: 'maze', mode: 'paths', w, h, blocked, start, end },
    ...choicesOf(r, String(ans), numberWrongs(r, ans, Math.max(2, Math.round(ans / 3)), [ans + 1, ans - 1, ans * 2])),
    hint: { k: 'h_maze_paths' },
  };
}
function maze(r: R, d: number): Made {
  const mode = d < 0.15 || r() < 0.5 ? 'doors' : 'paths';
  if (mode === 'paths') return mazePaths(r, d);
  for (let tries = 0; tries < 40; tries++) { const m = mazeDoors(r, d); if (m) return m; }
  return mazePaths(r, d);
}

// ------------------------------------------------------------------ matchsticks
/** Sticks of each digit, as bits: 1 top, 2 top right, 4 bottom right, 8 bottom, 16 bottom left, 32 top left, 64 middle. */
export const DIGIT_STICKS = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f];
const bits = (m: number) => { let c = 0; for (; m; m &= m - 1) c++; return c; };
/** Matchsticks needed for a number. */
export function stickCost(num: string): number { return [...num].reduce((t, ch) => t + bits(DIGIT_STICKS[Number(ch)]), 0); }
/** The biggest number you can make with exactly n sticks (n >= 2): as many 1s as possible, with a 7 in front when n is odd. */
export function biggestWithSticks(n: number): string { return n % 2 === 0 ? '1'.repeat(n / 2) : '7' + '1'.repeat((n - 3) / 2); }

/** A sum as sticks: digit shapes for each number, and whether the sign is + (two sticks) or − (one). */
interface Eq { a: number[]; plus: boolean; b: number[]; c: number[] }
/** The minus sign used in matchstick sums. */
export const MINUS = '−';
const EQ_RE = /^(\d+)([+-])(\d+)=(\d+)$/;
const eqParts = (s: string) => s.replace(/\s/g, '').replace(MINUS, '-').match(EQ_RE);
export function parseEq(s: string): Eq {
  const m = eqParts(s)!;
  const ds = (x: string) => [...x].map((ch) => DIGIT_STICKS[Number(ch)]);
  return { a: ds(m[1]), plus: m[2] === '+', b: ds(m[3]), c: ds(m[4]) };
}
/** The sum's text, or null if a shape is not a digit (or a number starts with 0). */
function eqText(e: Eq): string | null {
  const num = (xs: number[]) => { const ds = xs.map((m) => DIGIT_STICKS.indexOf(m)); return ds.some((x) => x < 0) || (ds.length > 1 && ds[0] === 0) ? null : ds.join(''); };
  const a = num(e.a), b = num(e.b), c = num(e.c);
  return a === null || b === null || c === null ? null : `${a} ${e.plus ? '+' : MINUS} ${b} = ${c}`;
}
export function eqTrue(s: string): boolean {
  const m = eqParts(s);
  if (!m) return false;
  return (m[2] === '+' ? Number(m[1]) + Number(m[3]) : Number(m[1]) - Number(m[3])) === Number(m[4]);
}
/** Every sum (as text) made by moving exactly one stick; the = sign stays put. */
export function oneMove(s: string): Set<string> {
  const e = parseEq(s);
  // the places a stick can be: each digit's seven places, and the upright stick of the + sign
  const slots: { get: (x: Eq) => boolean; set: (x: Eq, on: boolean) => void }[] = [];
  (['a', 'b', 'c'] as const).forEach((k) => e[k].forEach((_, i) => {
    for (let bit = 1; bit < 128; bit <<= 1) slots.push({ get: (x) => !!(x[k][i] & bit), set: (x, on) => { x[k][i] = on ? x[k][i] | bit : x[k][i] & ~bit; } });
  }));
  slots.push({ get: (x) => x.plus, set: (x, on) => { x.plus = on; } });
  const out = new Set<string>();
  for (const from of slots) {
    if (!from.get(e)) continue;
    for (const to of slots) {
      if (to === from) continue;
      const x: Eq = { a: [...e.a], plus: e.plus, b: [...e.b], c: [...e.c] };
      from.set(x, false);
      if (to.get(x)) continue;
      to.set(x, true);
      const t = eqText(x);
      if (t) out.add(t);
    }
  }
  return out;
}
/** The true sums one stick away. */
export const trueMoves = (s: string) => new Set([...oneMove(s)].filter(eqTrue));
function matchMove(r: R, d: number): Made | null {
  const plus = d < 0.3 || r() < 0.6;
  const a = int(r, plus ? 0 : 1, 9), b = plus ? int(r, 0, d < 0.4 ? 9 - a : 9) : int(r, 0, a);
  const c = plus ? a + b : a - b;
  const goal = `${a} ${plus ? '+' : MINUS} ${b} = ${c}`;
  // start from a wrong sum one move away whose only one-move fix is the goal
  const starts = shuffle(r, [...oneMove(goal)].filter((s) => !eqTrue(s)));
  const start = starts.find((s) => { const t = trueMoves(s); return t.size === 1 && t.has(goal); });
  if (!start) return null;
  const fixes = trueMoves(start);
  // wrong choices are true sums too (so checking the sums is no help), just not one move away
  const wrong: string[] = [];
  for (let tries = 0; tries < 60 && wrong.length < 3; tries++) {
    const p = r() < 0.7 ? plus : !plus;
    const x = int(r, 0, 9), y = p ? int(r, 0, 9) : int(r, 0, x), z = p ? x + y : x - y;
    const s = `${x} ${p ? '+' : MINUS} ${y} = ${z}`;
    if (String(z).length === String(c).length && !fixes.has(s) && s !== goal && !wrong.includes(s)) wrong.push(s);
  }
  return { text: { k: 'pz_match_move' }, picture: [start], art: { type: 'matchstick', mode: 'move', eq: start }, ...choicesOf(r, goal, wrong), hint: { k: 'h_match_move' } };
}
/** A random number (no leading 0) that uses exactly `left` sticks, or null. */
function numberOfCost(r: R, left: number, maxLen = 6): string | null {
  let s = '';
  while (left > 0) {
    if (s.length >= maxLen) return null;
    // a digit that leaves 0 sticks, or at least 2 (every count from 2 up can still be finished)
    const ok = DIGIT_STICKS.map((m, dg) => [dg, bits(m)]).filter(([dg, c]) => !(s === '' && dg === 0) && c <= left && (left - c === 0 || left - c >= 2));
    if (!ok.length) return null;
    const [dg, c] = pick(r, ok); s += dg; left -= c;
  }
  return s;
}
function matchMake(r: R, d: number): Made {
  const n = int(r, 5, 8 + Math.round(d * 6));
  let ans = numberOfCost(r, n, 3);
  for (let tries = 0; tries < 10 && !ans; tries++) ans = numberOfCost(r, n, 3);
  ans = ans ?? biggestWithSticks(n);
  // the wrong ones look alike but need a stick or two more or fewer
  const wrong: string[] = [];
  for (let tries = 0; tries < 60 && wrong.length < 3; tries++) {
    const s = numberOfCost(r, n + pick(r, [-2, -1, 1, 2]), 3);
    if (s && s !== ans && stickCost(s) !== n && !wrong.includes(s)) wrong.push(s);
  }
  return { text: { k: 'pz_match_make', v: { n } }, picture: ['🔥'.repeat(Math.min(n, 14)) + ` (${n})`], art: { type: 'matchstick', mode: 'make', n }, ...choicesOf(r, ans, wrong), hint: { k: 'h_match_make' } };
}
function matchBiggest(r: R, d: number): Made {
  const n = int(r, 7, 9 + Math.round(d * 9));
  const ans = biggestWithSticks(n);
  const wrong: string[] = [];
  for (let tries = 0; tries < 80 && wrong.length < 3; tries++) {
    const s = numberOfCost(r, n, 10);
    if (s && s !== ans && !wrong.includes(s)) wrong.push(s);
  }
  // plain look-alikes too: the right digits in another order, and all 7s
  wrong.push([...ans].reverse().join(''), '7'.repeat(Math.floor(n / 3)));
  return { text: { k: 'pz_match_big', v: { n } }, picture: ['🔥'.repeat(Math.min(n, 14)) + ` (${n})`], art: { type: 'matchstick', mode: 'biggest', n }, ...choicesOf(r, ans, shuffle(r, wrong.filter((w) => w !== ans))), hint: { k: 'h_match_big' } };
}
function matchstick(r: R, d: number): Made {
  const mode = d < 0.12 ? 'make' : d < 0.35 ? pick(r, ['make', 'move']) : pick(r, ['make', 'move', 'move', 'biggest']);
  if (mode === 'make') return matchMake(r, d);
  if (mode === 'biggest') return matchBiggest(r, d);
  for (let tries = 0; tries < 30; tries++) { const m = matchMove(r, d); if (m) return m; }
  return matchMake(r, d);
}

const MAKERS: Record<Kind, (r: R, d: number) => Made> = { seq, balance, odd, calendar, clock, thali, truth, river, rangoli, trains, courtier, coins, maze, matchstick };

// ------------------------------------------------------------------ the checker
const isNum = (c: Label) => typeof c === 'string' && /^\d+$/.test(c);
/** The right choice worked out again from the drawn picture: 'many' if it has no single answer, null if the kind has no solver here. */
export function solve(p: Puzzle): Label | 'many' | null {
  const a = p.art;
  if (!a) return null;
  switch (a.type) {
    case 'balance': { const v = balanceSolve(a.scales); return v === null ? 'many' : String(v); }
    case 'calendar': return { k: `day_${(a.first + a.n - 1) % 7}` };
    case 'clock': return hhmm(a.at + a.len);
    case 'thali': return String(a.per * a.people + a.extra);
    case 'river': return String(crossings(a.n, a.k));
    case 'trains': { const h = a.dist / (a.v1 + a.v2); return Number.isInteger(h) ? { k: 'hours', v: { n: h } } : 'many'; }
    case 'rangoli': {
      const y = a.grid.findIndex((row) => row.includes(-1)), x = y < 0 ? -1 : a.grid[y].indexOf(-1);
      const m = y < 0 ? -1 : a.grid[y][a.grid[y].length - 1 - x];
      return m < 0 ? 'many' : COLOURS[m];
    }
    case 'truth': {
      const truthful = p.text.k === 'pz_truth_one' ? 1 : a.people - 1;
      const sol = truthSolutions(a.cat ? a.people + 1 : a.people, a.lines, truthful);
      return sol.length !== 1 ? 'many' : sol[0] === a.people ? '🐈' : PEOPLE[sol[0]];
    }
    case 'courtier': {
      const ws = courtierWorlds(a.n, a.lines);
      if (ws.length !== 1) return 'many';
      return { k: courtierKey(a.ask === 'liar' ? ws[0].liar : ws[0].thief, a.n) };
    }
    case 'coins': {
      if (a.mode === 'count') return String(minWeighings(a.n));
      const cand = coinCandidates(a.n, a.weighings, a.mode);
      return cand.length === 1 ? String(cand[0]) : 'many';
    }
    case 'maze': {
      if (a.mode === 'paths') { const v = shortestPaths(a.w, a.h, a.blocked, a.start, a.end); return v > 0 ? String(v) : 'many'; }
      const ok = doorsToThrone(a.w, a.h, a.open, a.doors, a.throne);
      return ok.length === 1 ? String(ok[0] + 1) : 'many';
    }
    case 'matchstick': {
      if (a.mode !== 'move') {
        if (a.mode === 'biggest') return biggestWithSticks(a.n);
        // exactly one choice uses all the sticks
        const n = a.n, fit = p.choices.filter((c) => typeof c === 'string' && stickCost(c) === n);
        return fit.length === 1 ? fit[0] : 'many';
      }
      if (eqTrue(a.eq)) return 'many';
      // exactly one of the choices must be a true sum one move away
      const fixes = trueMoves(a.eq), fit = p.choices.filter((c) => typeof c === 'string' && fixes.has(c));
      return fit.length === 1 ? fit[0] : 'many';
    }
    default: return null;
  }
}

export function check(p: Puzzle): { ok: boolean; why?: string } {
  if (p.choices.length !== 4) return { ok: false, why: 'not four choices' };
  if (new Set(p.choices.map((c) => JSON.stringify(c))).size !== 4) return { ok: false, why: 'repeated choice' };
  if (p.answer < 0 || p.answer > 3) return { ok: false, why: 'no single answer' };
  const right = p.choices[p.answer];
  // re-solve the puzzles that can be solved from what is shown
  if (p.kind === 'odd') {
    const xs = p.choices.map(Number);
    const c = oddCandidates(xs);
    if (c.size !== 1 || !c.has(Number(right))) return { ok: false, why: 'more than one odd one out' };
  }
  const s = solve(p);
  if (s === 'many') return { ok: false, why: 'the picture has no single answer' };
  if (s !== null && !same(s, right)) return { ok: false, why: 'the answer is not what the picture gives' };
  if (['seq', 'balance', 'thali', 'river', 'coins', 'matchstick'].includes(p.kind) || (p.art?.type === 'maze' && p.art.mode === 'paths')) {
    if (p.choices.some((c) => !isNum(c)) && !(p.art?.type === 'matchstick' && p.art.mode === 'move')) return { ok: false, why: 'not whole numbers' };
  }
  return { ok: true };
}

// ------------------------------------------------------------------ levels
/** Which kinds a puzzle can use: one new kind every 7 puzzles in the first tree. */
export function kindsOpen(tree: number, local: number): number {
  return tree > 1 ? KINDS.length : Math.min(KINDS.length, Math.floor((local - 1) / INTRO_EVERY) + 1);
}

/** The first page of tree 1 has a fixed plan, so every kind shows up at least this often in puzzles 1–100. */
export const FIRST_PAGE_EACH = 5;
let firstPage: Kind[] | null = null;
function firstPagePlan(): Kind[] {
  if (firstPage) return firstPage;
  const r = rng(2029), count = new Map<Kind, number>(), out: Kind[] = [];
  const lastIntro = (KINDS.length - 1) * INTRO_EVERY + 1;
  for (let s = 1; s <= 100; s++) {
    const open = kindsOpen(1, s);
    let k: Kind;
    if ((s - 1) % INTRO_EVERY === 0 && s <= lastIntro) k = KINDS[open - 1]; // a new kind starts here
    else {
      const allowed = KINDS.slice(0, open).filter((x) => !(s % 100 === 0 && NOT_BIG.includes(x)));
      const fresh = allowed.filter((x) => x !== out[out.length - 1]);
      const from = fresh.length ? fresh : allowed;
      // kinds still short of 5 go first (the newest of them), then a random mix
      const short = from.filter((x) => (count.get(x) ?? 0) < FIRST_PAGE_EACH);
      k = short.length ? short[short.length - 1] : pick(r, from);
    }
    count.set(k, (count.get(k) ?? 0) + 1);
    out.push(k);
  }
  firstPage = out;
  return out;
}

/** The kind of puzzle at a level (it depends on the level only, so trying another seed keeps the same kind). */
export function kindAt(level: number): Kind {
  const tree = Math.min(TREES, Math.ceil(level / TREE_SIZE)), local = level - (tree - 1) * TREE_SIZE;
  if (tree === 1 && local <= 100) return firstPagePlan()[local - 1];
  const kinds = local % 100 === 0 ? KINDS.filter((k) => !NOT_BIG.includes(k)) : KINDS;
  return kinds[Math.floor(rng(hash(level, 7919))() * kinds.length)];
}

export function makeRaw(level: number, seed: number): Puzzle {
  const tree = Math.min(TREES, Math.ceil(level / TREE_SIZE)), local = level - (tree - 1) * TREE_SIZE;
  const r = rng(hash(level, seed));
  const kind = kindAt(level);
  const special: Puzzle['special'] = local % 100 === 0 ? 'big' : local % 10 === 0 ? 'challenge' : 'normal';
  // big puzzles use the hardest settings of their kind; every 10th is a step harder
  const d = special === 'big' ? 1 : Math.min(1, difficulty(tree, local) + (special === 'challenge' ? 0.15 : 0));
  const made = MAKERS[kind](r, d);
  const slow: Kind[] = ['truth', 'rangoli', 'courtier', 'coins', 'maze', 'matchstick'];
  const par = Math.round((slow.includes(kind) ? 60 : 40) * (1 + d * 0.5) * (special === 'big' ? 1.3 : 1));
  return { level, tree, local, kind, special, par, ...made };
}

const cache = new Map<number, Puzzle>();
/** The puzzle for a level (1 to 10,000): the first seed that passes the checker. */
export function getPuzzle(level: number): Puzzle {
  const hit = cache.get(level); if (hit) return hit;
  let p = makeRaw(level, 0);
  for (let s = 1; s < 60 && !check(p).ok; s++) p = makeRaw(level, s);
  cache.set(level, p);
  return p;
}
export const PUZZLES_AVAILABLE = TREES * TREE_SIZE;

// ------------------------------------------------------------------ scoring
/**
 * Tries used: each wrong pick, plus one when the second hint (which crosses out two wrong
 * choices) was used, so the two hints can't win a puzzle without thinking.
 */
export function triesUsed(wrongPicks: number, hints: number): number { return wrongPicks + (hints >= 2 ? 1 : 0); }
/** Stars: 3 if right first time within par, 2 if right first time, 1 after a wrong try (or the second hint). */
export function starsFor(wrongTries: number, seconds: number, par: number): 0 | 1 | 2 | 3 {
  if (wrongTries >= 2) return 0;
  if (wrongTries === 1) return 1;
  return seconds <= par ? 3 : 2;
}
export const HINT_SECONDS = 15;
export function scoreFor(stars: number, seconds: number, par: number): number {
  if (stars === 0) return 0;
  return Math.min(300, 100 + stars * 50 + Math.max(0, Math.round(50 * (1 - seconds / (par * 2)))));
}
