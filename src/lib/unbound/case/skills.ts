/**
 * India Unbound — the team's short tasks, made from the clue and case seed so
 * they're the same on every phone.
 * - Forensic: match the lifted print (or shoe sole, or tyre mark) to one of
 *   four cards, by its pattern and its two marks.
 * - Cyber: three phone-tower pings each give part of a number; pick the full
 *   number that fits all three.
 * - Social: a scared witness; pick the kind, patient thing to say.
 */
import { hash, int, pick, rng, shuffle } from '../rng';
import type { Clue } from './types';

export type PrintPattern = 'loop' | 'whorl' | 'arch' | 'zigzag' | 'blocks' | 'waves';
export interface PrintCard { pattern: PrintPattern; marks: [number, number]; label: string }
export interface PrintTask { lifted: PrintCard; cards: PrintCard[]; answer: number; what: 'finger' | 'shoe' | 'tyre' }

export function printTask(c: Clue, seed: number, names: string[]): PrintTask {
  const r = rng(hash(c.id + 'print') ^ seed);
  const what: PrintTask['what'] = /tyre|tire/i.test(c.kind + c.text) ? 'tyre' : /shoe|foot|boot|sole/i.test(c.kind + c.text) ? 'shoe' : 'finger';
  const pats: PrintPattern[] = what === 'finger' ? ['loop', 'whorl', 'arch'] : ['zigzag', 'blocks', 'waves'];
  const lifted: PrintCard = { pattern: pick(r, pats), marks: [int(r, 1, 8), int(r, 1, 8)], label: '' };
  const cards: PrintCard[] = [];
  const answer = int(r, 0, 3);
  const pool = shuffle(r, names.length >= 4 ? names : [...names, 'Unknown A', 'Unknown B', 'Unknown C', 'Unknown D']).slice(0, 4);
  for (let i = 0; i < 4; i++) {
    if (i === answer) { cards.push({ ...lifted, marks: [...lifted.marks] as [number, number], label: pool[i] }); continue; }
    // near-misses: same pattern with one mark off, or the same marks on another pattern
    const kind = int(r, 0, 1);
    let card: PrintCard = kind === 0
      ? { pattern: lifted.pattern, marks: [lifted.marks[0], ((lifted.marks[1] + int(r, 1, 6)) % 8) + 1], label: pool[i] }
      : { pattern: pick(r, pats.filter((p) => p !== lifted.pattern)), marks: [...lifted.marks] as [number, number], label: pool[i] };
    if (card.pattern === lifted.pattern && card.marks[0] === lifted.marks[0] && card.marks[1] === lifted.marks[1]) card = { ...card, marks: [card.marks[0], (card.marks[1] % 8) + 1] };
    cards.push(card);
  }
  return { lifted, cards, answer, what };
}

export interface TraceTask { pings: string[]; options: string[]; answer: number }
export function traceTask(c: Clue, seed: number): TraceTask {
  const r = rng(hash(c.id + 'trace') ^ seed);
  const digits = () => Array.from({ length: 10 }, (_, i) => (i === 0 ? String(int(r, 6, 9)) : String(int(r, 0, 9)))).join('');
  const num = digits();
  // three pings: digits 1-4, 4-7, 7-10 (overlapping by one)
  const pings = [num.slice(0, 4) + '······', '···' + num.slice(3, 7) + '···', '······' + num.slice(6)];
  const fmt = (n: string) => `${n.slice(0, 5)} ${n.slice(5)}`;
  const opts = new Set<string>([num]);
  while (opts.size < 4) {
    const k = int(r, 0, 9);
    const d = String((Number(num[k]) + int(r, 1, 8)) % 10);
    opts.add(num.slice(0, k) + d + num.slice(k + 1));
  }
  const options = shuffle(r, [...opts]);
  return { pings, options: options.map(fmt), answer: options.indexOf(num) };
}

export interface CalmTask { line: string; options: string[]; answer: number }
const CALM_LINES = [
  ['“I… I don’t want trouble. They know where I live.”', 'You’re safe here. Take your time, and tell me only what you want to.', 'Just answer the question. We don’t have all day.', 'If you don’t talk, you’re in trouble too.'],
  ['“Nobody listens to people like me.”', 'I’m listening now. Whatever you saw matters.', 'Hurry up, the officer is busy.', 'Fine, then don’t say anything.'],
  ['“If my boss finds out I talked, I’ll lose my job.”', 'Your name won’t be in this. We’ll keep you out of it.', 'That’s your problem, not ours.', 'Your boss will find out anyway.'],
  ['“My hands won’t stop shaking.”', 'That’s alright. Sit down, have some water. We can wait.', 'Stop shaking and talk.', 'Everyone gets scared. Get over it.'],
];
export function calmTask(witnessId: string, seed: number): CalmTask {
  const r = rng(hash(witnessId + 'calm') ^ seed);
  const [line, kind, ...rest] = pick(r, CALM_LINES);
  const options = shuffle(r, [kind, ...rest]);
  return { line, options, answer: options.indexOf(kind) };
}
