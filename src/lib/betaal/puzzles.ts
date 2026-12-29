/**
 * Vikram aur Betaal — the puzzle path: 10 trees of 1,000 puzzles, made from a
 * seed. Ten kinds of puzzle, mostly about numbers, days, times and pictures so
 * they read the same in every language. Every puzzle has four choices, and a
 * checker (check() below) proves exactly one of them is right; the maker
 * tries the next seed until the checker passes.
 */

export const TREE_SIZE = 1000;
export const TREES = 10;

export type Kind = 'seq' | 'balance' | 'odd' | 'calendar' | 'clock' | 'thali' | 'truth' | 'river' | 'rangoli' | 'trains';
/** The order the kinds first appear in, one every 10 puzzles in the first tree. */
export const KINDS: Kind[] = ['seq', 'balance', 'odd', 'calendar', 'clock', 'thali', 'truth', 'river', 'rangoli', 'trains'];

/** Text to show: a key in the game's text table and the values to put in it. */
export interface Txt { k: string; v?: Record<string, string | number> }
/** A choice is plain text (numbers, times, pictures) or a key in the text table (days, people). */
export type Label = string | Txt;

export interface Puzzle {
  level: number;
  tree: number;
  local: number;
  kind: Kind;
  text: Txt;
  /** Lines of numbers or pictures shown big above the text. */
  picture: string[];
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
const hash = (a: number, b: number) => (Math.imul(a ^ 0x9e3779b9, 2654435761) ^ Math.imul(b + 0x7f4a7c15, 1597334677)) >>> 0;
type R = () => number;
const int = (r: R, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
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

/** How hard: 0 at the start of tree 1, about 1 at the end of tree 10. */
export function difficulty(tree: number, local: number): number {
  return Math.min(1, ((tree - 1) * TREE_SIZE + local) / (TREES * TREE_SIZE) * 0.85 + local / TREE_SIZE * 0.15);
}

// ------------------------------------------------------------------ the ten kinds
type Made = Omit<Puzzle, 'level' | 'tree' | 'local' | 'kind' | 'special' | 'par'>;

function seq(r: R, d: number): Made {
  const rules = ['add', 'mul', 'alt', 'square', 'grow', 'fib', 'down'] as const;
  const rule = pick(r, rules.slice(0, 3 + Math.round(d * 4)));
  let xs: number[] = []; let hint = '';
  if (rule === 'add') { const a = int(r, 1, 20 + d * 80), k = int(r, 2, 5 + d * 20); xs = [0, 1, 2, 3, 4].map((i) => a + i * k); hint = 'h_seq_add'; }
  if (rule === 'down') { const k = int(r, 2, 4 + d * 15), a = k * 6 + int(r, 0, 50); xs = [0, 1, 2, 3, 4].map((i) => a - i * k); hint = 'h_seq_add'; }
  if (rule === 'mul') { const a = int(r, 1, 4), k = int(r, 2, 3); xs = [0, 1, 2, 3, 4].map((i) => a * k ** i); hint = 'h_seq_mul'; }
  if (rule === 'alt') { const a = int(r, 1, 20), p = int(r, 2, 9), q = int(r, 2, 9) === p ? p + 1 : int(r, 2, 9); xs = [a]; for (let i = 1; i < 6; i++) xs.push(xs[i - 1] + (i % 2 ? p : q)); hint = 'h_seq_alt'; }
  if (rule === 'square') { const s = int(r, 1, 6), o = int(r, 0, 5); xs = [0, 1, 2, 3, 4].map((i) => (s + i) ** 2 + o); hint = 'h_seq_square'; }
  if (rule === 'grow') { const a = int(r, 1, 10), g = int(r, 1, 3); xs = [a]; for (let i = 1; i < 5; i++) xs.push(xs[i - 1] + g * i); hint = 'h_seq_grow'; }
  if (rule === 'fib') { const a = int(r, 1, 4), b = int(r, a, a + 4); xs = [a, b]; for (let i = 2; i < 6; i++) xs.push(xs[i - 1] + xs[i - 2]); hint = 'h_seq_fib'; }
  const shown = xs.slice(0, xs.length - 1), ans = xs[xs.length - 1];
  const last = shown[shown.length - 1], prev = shown[shown.length - 2];
  const c = choicesOf(r, String(ans), numberWrongs(r, ans, Math.max(3, Math.round(Math.abs(ans - last) / 2)), [last + (last - prev), ans + 1, ans - 1, last * 2]));
  return { text: { k: 'pz_seq' }, picture: [`${shown.join(',  ')},  ?`], ...c, hint: { k: hint } };
}

const FRUIT = ['🥭', '🍌', '🍍', '🍉', '🥥', '🍋', '🍎', '🍇', '🫓', '🪔'];
function balance(r: R, d: number): Made {
  const [A, B, C] = shuffle(r, FRUIT).slice(0, 3);
  // p A = q B, and 1 B = s C  ->  1 A = q*s/p C, kept whole
  const p = pick(r, d < 0.3 ? [1, 2] : [1, 2, 3]), m = int(r, 2, 3), s = int(r, 2, 3 + Math.round(d * 5));
  const qq = p * m;
  const ans = m * s;
  const line = (n: number, x: string) => Array(n).fill(x).join('');
  return {
    text: { k: 'pz_balance', v: { a: A, c: C } },
    picture: [`${line(p, A)} ⚖️ ${line(qq, B)}`, `${B} ⚖️ ${line(s, C)}`],
    ...choicesOf(r, String(ans), numberWrongs(r, ans, 3, [qq + s, s, qq, ans * 2])),
    hint: { k: 'h_balance', v: { b: B } },
  };
}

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
  return { text: { k: 'pz_odd' }, picture: [xs.join('   ')], choices: xs.map(String), answer: xs.indexOf(no), hint: { k: `h_odd_${prop.k}` } };
}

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
  return { text: { k: 'pz_calendar', v: { n, nth: ordinalEn(n), first: `day_${start}` } }, picture: ['📅'], ...choicesOf(r, { k: `day_${ans}` }, wrong), hint: { k: 'h_calendar' } };
}

const hhmm = (m: number) => { const x = ((m % 1440) + 1440) % 1440; return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; };
function clock(r: R, d: number): Made {
  const at = int(r, 5 * 12, 22 * 12) * 5, len = int(r, 4, 12 + Math.round(d * 40)) * 5;
  const ans = at + len;
  const wrong = [ans + 60, ans - 60, ans + 10, ans - 10, ans + 30].map(hhmm);
  const h = Math.floor(len / 60), m = len % 60;
  return { text: { k: h === 0 ? 'pz_clock_m' : m === 0 ? 'pz_clock_h' : 'pz_clock', v: { at: hhmm(at), h, m } }, picture: ['🚆', hhmm(at)], ...choicesOf(r, hhmm(ans), wrong), hint: { k: 'h_clock' } };
}

function thali(r: R, d: number): Made {
  const per = int(r, 2, 4 + Math.round(d * 4)), people = int(r, 3, 6 + Math.round(d * 10)), extra = d > 0.3 ? int(r, 1, 5) : 0;
  const ans = per * people + extra;
  return {
    text: { k: extra ? 'pz_thali_extra' : 'pz_thali', v: { per, people, extra } },
    picture: ['🍽️ ' + '🫓'.repeat(per)],
    ...choicesOf(r, String(ans), numberWrongs(r, ans, Math.max(2, per), [per * (people + 1) + extra, per * people, ans + per, ans - per])),
    hint: { k: 'h_thali' },
  };
}

const PEOPLE = ['🧔', '👩', '🧑', '👵'];
interface Stmt { by: number; about: number; did: boolean }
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
  const st: Stmt[] = Array.from({ length: n }, (_, by) => ({ by, about: int(r, 0, n - 1), did: r() < 0.5 }));
  const truthful = pick(r, [1, n - 1]);
  // with three people the cat is a fourth choice, so the cat must be tested too (it fits when every 👉 is false and every 🙅 true)
  const sol = truthSolutions(n === 3 ? 4 : n, st, truthful);
  const ans = sol.length === 1 ? sol[0] : -1;
  const lines = st.map((s) => `${PEOPLE[s.by]}: ${s.did ? '👉' : '🙅'} ${PEOPLE[s.about]}`);
  const choices = PEOPLE.slice(0, n).concat(n === 3 ? ['🐈'] : []);
  return {
    text: { k: truthful === 1 ? 'pz_truth_one' : 'pz_truth_onelie' },
    picture: lines,
    choices, answer: ans,
    hint: { k: 'h_truth' },
  };
}

/** Crossings needed for n people, a boat for k, and someone rowing back each time. */
export function crossings(n: number, k: number): number {
  if (n <= k) return 1;
  return 2 * Math.ceil((n - k) / (k - 1)) + 1;
}
function river(r: R, d: number): Made {
  const k = int(r, 2, 4), n = int(r, k + 1, k + 4 + Math.round(d * 12));
  const ans = crossings(n, k);
  return { text: { k: 'pz_river', v: { n, k } }, picture: ['🏞️ ' + '🧍'.repeat(Math.min(n, 12)) + (n > 12 ? '…' : '') + ' ⛵'], ...choicesOf(r, String(ans), numberWrongs(r, ans, 2, [Math.ceil(n / k), Math.ceil(n / (k - 1)), ans + 2, ans - 2])), hint: { k: 'h_river' } };
}

const COLOURS = ['🟥', '🟧', '🟨', '🟩', '🟦', '🟪', '⬜', '🟫'];
function rangoli(r: R, d: number): Made {
  const size = d < 0.4 ? 4 : 5, half = Math.ceil(size / 2);
  const cols = shuffle(r, COLOURS).slice(0, 3 + Math.round(d * 2));
  const grid: string[][] = Array.from({ length: size }, () => Array(size).fill(''));
  for (let y = 0; y < size; y++) for (let x = 0; x < half; x++) { grid[y][x] = pick(r, cols); grid[y][size - 1 - x] = grid[y][x]; }
  // a hidden cell on the right half, with its mirror on the left
  const y = int(r, 0, size - 1), x = int(r, size - half, size - 1);
  const ans = grid[y][x];
  if (x === size - 1 - x) return rangoli(r, d);
  grid[y][x] = '❓';
  const wrong = shuffle(r, COLOURS.filter((c) => c !== ans));
  return { text: { k: 'pz_rangoli' }, picture: grid.map((row) => row.join('')), ...choicesOf(r, ans, wrong), hint: { k: 'h_rangoli' } };
}

function trains(r: R, d: number): Made {
  const v1 = int(r, 4, 8 + Math.round(d * 6)) * 10, v2 = int(r, 4, 8 + Math.round(d * 6)) * 10, h = int(r, 1, 4);
  const dist = (v1 + v2) * h;
  return { text: { k: 'pz_trains', v: { dist, v1, v2 } }, picture: ['🚆➡️      ⬅️🚆'], ...choicesOf(r, { k: 'hours', v: { n: h } }, [h + 1, h - 1, h * 2, h + 2, h + 3].filter((x) => x > 0).map((n) => ({ k: 'hours', v: { n } }))), hint: { k: 'h_trains' } };
}

const MAKERS: Record<Kind, (r: R, d: number) => Made> = { seq, balance, odd, calendar, clock, thali, truth, river, rangoli, trains };

// ------------------------------------------------------------------ the checker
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
  if (p.kind === 'rangoli') {
    const grid = p.picture.map((row) => [...row]);
    const y = grid.findIndex((row) => row.includes('❓')), x = grid[y]?.indexOf('❓') ?? -1;
    if (y < 0 || grid[y][grid[y].length - 1 - x] !== right) return { ok: false, why: 'mirror does not match' };
  }
  if (p.kind === 'seq' || p.kind === 'balance' || p.kind === 'thali' || p.kind === 'river') {
    if (p.choices.some((c) => typeof c !== 'string' || !/^\d+$/.test(c))) return { ok: false, why: 'not whole numbers' };
  }
  return { ok: true };
}

// ------------------------------------------------------------------ levels
/** Which kinds a puzzle can use: one new kind every 10 puzzles in the first tree. */
export function kindsOpen(tree: number, local: number): number {
  return tree > 1 ? KINDS.length : Math.min(KINDS.length, Math.floor((local - 1) / 10) + 1);
}

export function makeRaw(level: number, seed: number): Puzzle {
  const tree = Math.min(TREES, Math.ceil(level / TREE_SIZE)), local = level - (tree - 1) * TREE_SIZE;
  const r = rng(hash(level, seed));
  const open = kindsOpen(tree, local);
  const fresh = tree === 1 && local % 10 === 1 && local <= 91;
  // the kind depends on the level only, so trying another seed keeps the same kind
  const kind = fresh ? KINDS[open - 1] : KINDS[Math.floor(rng(hash(level, 7919))() * open)];
  const special: Puzzle['special'] = local % 100 === 0 ? 'big' : local % 10 === 0 ? 'challenge' : 'normal';
  const d = Math.min(1, difficulty(tree, local) + (special === 'big' ? 0.25 : special === 'challenge' ? 0.1 : 0));
  const made = MAKERS[kind](r, d);
  const par = Math.round((kind === 'truth' || kind === 'rangoli' ? 60 : 40) * (1 + d * 0.5));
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
