/**
 * UPI Scam Buster — round 8: more ways to play. Rules only (no screens), so
 * they can be tested. None of these modes sends a score to the server: their
 * bests are kept on this phone (a leaderboard for them would need a new score
 * type on the server, which is a separate change).
 *
 * - Rapid fire: one message after another until 3 mistakes; the same messages
 *   in the same order for everyone on a day, from the worlds you have opened.
 * - Find the clue: tap the word that gives a scam away (10 messages a go).
 * - Scam gang chats: each world's long con as a live chat; you pick replies,
 *   and the made-up gang behind it gives up when you don't fall for it.
 * - How to check: after a right "Check first", pick the safe way to check.
 */
import { fillVars, pattern, render, wordings, worldCons, worldPatterns, type Clue, type Item, type Kind, type Pattern } from './content';
import { markWord } from './draw';
import { hash, rng } from './rng';

const shuffle = <T,>(xs: T[], r: () => number): T[] => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
const item = (p: Pattern, r: () => number): Item => ({ pid: p.id, vars: { ...fillVars(r), v: String(Math.floor(r() * wordings(p))) } });

/** Everyday messages (no long cons) from worlds 1..open. */
function pool(open: number, keep: (p: Pattern) => boolean): Pattern[] {
  const out: Pattern[] = [];
  for (let w = 1; w <= Math.max(1, Math.min(10, open)); w++) out.push(...worldPatterns(w).filter(keep));
  return out;
}

// ---------------------------------------------------------------- rapid fire

export const RAPID_LIVES = 3;
/** The day's seed: the same for everyone (dayKey is the daily round's key). */
export const rapidSeed = (dayKey: string) => hash(`rapid:${dayKey}`);

/**
 * Message n (0, 1, 2, …) of the day's rapid fire. Only Scam and Safe here
 * ("check first" messages count as scams, as in rounds without the third button).
 * The pool is walked in a shuffled order, so nothing repeats until it runs out.
 */
export function rapidItem(seed: number, n: number, open: number): Item {
  const list = pool(open, () => true);
  const lap = Math.floor(n / list.length);
  const order = shuffle(list, rng(seed + lap * 7919));
  return item(order[n % list.length], rng(seed * 31 + n));
}
export const rapidRight = (it: Item, a: 'scam' | 'safe') => (pattern(it.pid).verdict === 'safe' ? 'safe' : 'scam') === a;

/** Seconds for one rapid-fire message: a little less as the run goes on, never under 4. */
export const rapidSeconds = (n: number) => Math.max(4, 9 - Math.floor(n / 10));

const RAPID_KEY = 'scam_rapid_best_v1';
export function loadRapidBest(dayKey: string): { day: number; ever: number } {
  try {
    const v = JSON.parse(localStorage.getItem(RAPID_KEY) || '{}') as { day?: string; dayBest?: number; ever?: number };
    return { day: v.day === dayKey ? v.dayBest ?? 0 : 0, ever: v.ever ?? 0 };
  } catch { return { day: 0, ever: 0 }; }
}
export function saveRapidBest(dayKey: string, score: number) {
  const now = loadRapidBest(dayKey);
  try { localStorage.setItem(RAPID_KEY, JSON.stringify({ day: dayKey, dayBest: Math.max(now.day, score), ever: Math.max(now.ever, score) })); } catch { /* ignore */ }
}

// ---------------------------------------------------------------- find the clue

export const CLUE_ROUND = 10;

/** The word positions (split on spaces) that give the message away. */
export function clueWords(body: string, clues: Clue[]): number[] {
  const out: number[] = [];
  body.split(' ').forEach((w, i) => { if (markWord(w, clues)) out.push(i); });
  return out;
}

/** Ten scam messages from the opened worlds, each with at least one word to find (in its English wording). */
export function clueRound(seed: number, open: number): Item[] {
  const r = rng(seed);
  const list = shuffle(pool(open, (p) => p.verdict !== 'safe'), r);
  const out: Item[] = [];
  for (const p of list) {
    if (out.length >= CLUE_ROUND) break;
    const it = item(p, r);
    const shown = render(it);
    if (clueWords(shown.body, shown.clues).length) out.push(it);
  }
  return out;
}

const CLUE_KEY = 'scam_clue_best_v1';
export const loadClueBest = (): number => { try { return Number(localStorage.getItem(CLUE_KEY) || 0); } catch { return 0; } };
export const saveClueBest = (n: number) => { try { if (n > loadClueBest()) localStorage.setItem(CLUE_KEY, String(n)); } catch { /* ignore */ } };

// ---------------------------------------------------------------- how to check

export type CheckWay = 'way_card' | 'way_bankApp' | 'way_saved' | 'way_typeSite' | 'way_branch' | 'way_reply' | 'way_callBack' | 'way_link';
/** The safe way to check for each kind of message. */
const RIGHT_WAY: Record<Kind, CheckWay> = {
  sms: 'way_bankApp', chat: 'way_saved', collect: 'way_bankApp', qr: 'way_bankApp', call: 'way_card',
  kyc: 'way_branch', job: 'way_typeSite', prize: 'way_typeSite', courier: 'way_typeSite', family: 'way_saved',
};
const WRONG_WAYS: CheckWay[] = ['way_reply', 'way_callBack', 'way_link'];

/** Three ways to check (one safe, two that the scammer controls), in an order set by the seed. */
export function checkChoices(kind: Kind, seed: number): { way: CheckWay; right: boolean }[] {
  const r = rng(seed);
  const wrong = shuffle(WRONG_WAYS, r).slice(0, 2);
  return shuffle([{ way: RIGHT_WAY[kind], right: true }, ...wrong.map((way) => ({ way, right: false }))], r);
}

// ---------------------------------------------------------------- scam gang chats

/** A made-up gang per world (no real names), with the colours its drawn boss wears. */
export interface Gang { world: number; mask: string; coat: string; hat: 'cap' | 'hood' | 'fedora' | 'turban' | 'helmet' }
export const GANGS: Gang[] = [
  { world: 1, mask: '#f87171', coat: '#1e3a8a', hat: 'cap' },
  { world: 2, mask: '#34d399', coat: '#064e3b', hat: 'hood' },
  { world: 3, mask: '#c084fc', coat: '#4c1d95', hat: 'fedora' },
  { world: 4, mask: '#e5e7eb', coat: '#374151', hat: 'cap' },
  { world: 5, mask: '#fb923c', coat: '#7c2d12', hat: 'helmet' },
  { world: 6, mask: '#60a5fa', coat: '#1e3a8a', hat: 'fedora' },
  { world: 7, mask: '#fbbf24', coat: '#78350f', hat: 'turban' },
  { world: 8, mask: '#f472b6', coat: '#831843', hat: 'fedora' },
  { world: 9, mask: '#a8a29e', coat: '#1c1917', hat: 'helmet' },
  { world: 10, mask: '#fde047', coat: '#111827', hat: 'hood' },
];

/** The reply pair for a message: a safe reply and the one the scammer wants (text keys). */
const REPLY: Partial<Record<Clue, string>> = {
  otp: 'otp', pin: 'pin', card: 'card', link: 'link', lookalike: 'link', apk: 'app', screen: 'app',
  fee: 'fee', collect: 'collect', qrPay: 'collect', fakeCredit: 'collect', amount: 'collect',
  prize: 'fee', tooGood: 'fee', secret: 'secret', threat: 'threat', rush: 'threat', verify: 'verify',
  newnum: 'verify', hacked: 'verify', voice: 'verify', fakeSender: 'verify', sender: 'verify', mule: 'mule', contacts: 'app', qrName: 'collect',
};
export type ReplyTopic = 'otp' | 'pin' | 'card' | 'link' | 'app' | 'fee' | 'collect' | 'secret' | 'threat' | 'verify' | 'mule' | 'any';
export function replyTopic(clues: Clue[]): ReplyTopic {
  for (const c of clues) { const t = REPLY[c]; if (t) return t as ReplyTopic; }
  return 'any';
}

/** One step of a gang chat: the scammer's message and three replies (one safe, one falling for it, one that only stalls). */
export interface ChatStep { item: Item; topic: ReplyTopic; replies: { key: string; good: boolean | null }[] }

/** World w's gang chat: its first long con, the same names all through, replies in an order set by the seed. */
export function gangChat(world: number, seed: number): ChatStep[] {
  const con = worldCons(world)[0] ?? [];
  const r = rng(seed + world * 101);
  const vars = fillVars(r);
  return con.map((p) => {
    const topic = replyTopic(p.clues);
    const replies = shuffle([
      { key: `rp_${topic}_good`, good: true as boolean | null },
      { key: `rp_${topic}_bad`, good: false as boolean | null },
      { key: 'rp_stall', good: null as boolean | null },
    ], r);
    return { item: { pid: p.id, vars }, topic, replies };
  });
}

/** Stars for a gang chat: 3 for no slip and no stalling, 2 for no slip, 1 for at most one slip. */
export function chatStars(picks: (boolean | null)[]): 0 | 1 | 2 | 3 {
  const bad = picks.filter((p) => p === false).length, stall = picks.filter((p) => p === null).length;
  if (bad === 0) return stall === 0 ? 3 : 2;
  return bad === 1 ? 1 : 0;
}
const GANG_KEY = 'scam_gang_stars_v1';
export function loadGangStars(): Record<number, number> { try { return JSON.parse(localStorage.getItem(GANG_KEY) || '{}'); } catch { return {}; } }
export function saveGangStars(world: number, stars: number) {
  const all = loadGangStars();
  if ((all[world] ?? 0) >= stars) return;
  all[world] = stars;
  try { localStorage.setItem(GANG_KEY, JSON.stringify(all)); } catch { /* ignore */ }
}
