/**
 * Couples round 4: Memory Match for two — pure rules, no screens.
 *
 * Sixteen cards, eight pairs, face down. Take turns flipping two. A pair is
 * yours and you go again, but first your partner answers a couples truth
 * (a sweet question, never explicit). No pair: the two cards stay up until
 * the next flip, and it's your partner's turn. Most pairs wins.
 *
 * The same moves drive one phone and two phones online:
 *   {t:'start', r, seed}   a new game (online: seat 0 sends it)
 *   {t:'flip', r, i}       the player whose turn it is flips card i
 *   {t:'answered', r}      the partner answered the question
 */
export const MEMORY_EMOJIS = ['💞', '🌹', '🍫', '💍', '🥂', '🌙', '🎶', '🍓'];
export const MEMORY_QUESTIONS = [
  'What was the moment you knew you really liked me?',
  'What is your favourite memory of us so far?',
  'What is one thing I do that always makes you smile?',
  'Where would you love us to travel together?',
  'What song reminds you of us?',
  'What is something you have never told me but want to?',
  'What do you love most about how we spend weekends?',
  'What was your first impression of me?',
  'What is one dream you would love us to chase together?',
  'What is the sweetest thing I have ever done for you?',
  'If we had a free day tomorrow, how would you plan it?',
  'What little habit of mine do you secretly love?',
  'What is your favourite photo of us, and why?',
  'What makes you feel most loved by me?',
  'What is one thing you would like us to do more often?',
  'Which meal would you love us to cook together?',
  'What is a date idea you have been saving for us?',
  'What is one thing about me that surprised you?',
  'When do you feel closest to me?',
  'What nickname would you give me today?',
  'What is one promise you would like us to keep?',
  'What is your favourite thing about my laugh?',
  'What would our perfect rainy day look like?',
  'Which movie would you pick for our next movie night?',
  'What is one thing you are proud of me for?',
  'What do you think our friends like most about us as a couple?',
  'What is the best surprise you could imagine getting from me?',
  'What is one thing you want to learn together?',
  'How would you describe us in three words?',
  'What is a small thing I could do this week to make your day?',
];

export type MemPhase = 'setup' | 'play' | 'question' | 'over';
export interface MemState {
  r: number;
  seed: number;
  cards: string[];
  /** Who matched each card (0 or 1), or null while it's still in play. */
  owner: (0 | 1 | null)[];
  /** Cards face up this turn (two after a miss, until the next flip). */
  open: number[];
  turn: 0 | 1;
  pairs: [number, number];
  phase: MemPhase;
  /** The question your partner answers after your pair. */
  question: number | null;
  asked: number;
  /** After the last pair's question, the game ends. */
  endAfterQuestion: boolean;
}

export type MemMove = { t: 'start'; r: number; seed: number } | { t: 'flip'; r: number; i: number } | { t: 'answered'; r: number };

/** A small seeded random (mulberry32), so both phones deal the same cards. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function deal(seed: number): string[] {
  const r = seeded(seed), cards = [...MEMORY_EMOJIS, ...MEMORY_EMOJIS];
  for (let i = cards.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [cards[i], cards[j]] = [cards[j], cards[i]]; }
  return cards;
}

/** The question for the k-th pair of a game: every question once before any repeats. */
export function questionFor(seed: number, k: number): number {
  const r = seeded(seed ^ 0x9e3779b9), order = MEMORY_QUESTIONS.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  return order[k % order.length];
}

export const newMem = (): MemState => ({ r: 0, seed: 0, cards: [], owner: [], open: [], turn: 0, pairs: [0, 0], phase: 'setup', question: null, asked: 0, endAfterQuestion: false });

export function parseMemMove(raw: unknown): MemMove | null {
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as Record<string, unknown>;
  if (!Number.isInteger(m.r) || (m.r as number) < 1) return null;
  const r = m.r as number;
  if (m.t === 'start' && Number.isInteger(m.seed)) return { t: 'start', r, seed: m.seed as number };
  if (m.t === 'flip' && Number.isInteger(m.i) && (m.i as number) >= 0 && (m.i as number) < MEMORY_EMOJIS.length * 2) return { t: 'flip', r, i: m.i as number };
  if (m.t === 'answered') return { t: 'answered', r };
  return null;
}

/** Apply a move; `from` is the seat that sent it (null on one phone). Returns the same state when it doesn't count. */
export function applyMem(s: MemState, m: MemMove, from: 0 | 1 | null): MemState {
  if (m.t === 'start') {
    if (m.r <= s.r || (from !== null && from !== 0)) return s;
    const cards = deal(m.seed);
    return { ...newMem(), r: m.r, seed: m.seed, cards, owner: cards.map(() => null), phase: 'play', turn: ((m.r + 1) % 2) as 0 | 1 };
  }
  if (m.r !== s.r) return s;
  if (m.t === 'answered') {
    if (s.phase !== 'question' || (from !== null && from === s.turn)) return s; // the partner answers
    return { ...s, phase: s.endAfterQuestion ? 'over' : 'play', question: null };
  }
  // flip
  if (s.phase !== 'play' || (from !== null && from !== s.turn)) return s;
  let open = s.open.length >= 2 ? [] : s.open; // a missed pair turns back over on the next flip
  if (s.owner[m.i] !== null || open.includes(m.i)) return s;
  open = [...open, m.i];
  if (open.length < 2) return { ...s, open };
  const [a, b] = open;
  if (s.cards[a] !== s.cards[b]) return { ...s, open, turn: s.turn === 0 ? 1 : 0 };
  const owner = [...s.owner]; owner[a] = s.turn; owner[b] = s.turn;
  const pairs: [number, number] = [...s.pairs] as [number, number]; pairs[s.turn]++;
  const done = owner.every((o) => o !== null);
  return { ...s, owner, open: [], pairs, phase: 'question', question: questionFor(s.seed, s.asked), asked: s.asked + 1, endAfterQuestion: done };
}

/** 0 or 1 for the winner, or null for a tie. */
export const memWinner = (s: MemState): 0 | 1 | null => (s.pairs[0] === s.pairs[1] ? null : s.pairs[0] > s.pairs[1] ? 0 : 1);
