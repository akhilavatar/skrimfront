/**
 * UPI Scam Buster — learning to play: the practice round (no clock), the
 * "new in this round" cards, and whether this device is a touch screen (the
 * instructions say swipe and tap on phones, keys on computers).
 */
import { fillVars, type Item } from './content';
import { rng } from './rng';
import type { RoundDef } from './sim';

const TUTORIAL_KEY = 'scam_tutorial_v1';
const NEW_KEY = 'scam_new_seen_v1';

/** A touch screen (phone or tablet): no arrow keys, so the words say swipe and tap. */
export function isTouch(): boolean {
  try { return !!window.matchMedia?.('(pointer: coarse)').matches; } catch { return false; }
}

export function tutorialDone(): boolean { try { return localStorage.getItem(TUTORIAL_KEY) === '1'; } catch { return true; } }
export function saveTutorialDone() { try { localStorage.setItem(TUTORIAL_KEY, '1'); } catch { /* storage blocked */ } }

/** The practice round: a scam, a safe message and a "check first" one, each with its lesson. */
export interface TutorialStep { item: Item; answer: 'scam' | 'safe' | 'check'; text: string; marks: string[] }
export const TUTORIAL: { pid: string; answer: 'scam' | 'safe' | 'check'; text: string; marks: string[] }[] = [
  { pid: 's_blocked', answer: 'scam', text: 'tut1', marks: ['sender', 'rush', 'link', 'threat'] },
  { pid: 'ok_debit', answer: 'safe', text: 'tut2', marks: [] },
  { pid: 'c_friend_money', answer: 'check', text: 'tut3', marks: ['hacked'] },
];
export function tutorialSteps(): TutorialStep[] {
  return TUTORIAL.map((s, i) => ({ ...s, item: { pid: s.pid, vars: fillVars(rng(4242 + i * 17)) } }));
}

/** Things that get a short card the first time a round has them, in this order. */
export type NewThing = 'check' | 'collect' | 'qr' | 'call' | 'boss';
export const NEW_THINGS: NewThing[] = ['check', 'collect', 'qr', 'call', 'boss'];

/** What in this round the player hasn't been shown yet. `kinds` are the kinds of its messages. */
export function newThings(round: Pick<RoundDef, 'check' | 'thread'>, kinds: string[], seen: Set<string>): NewThing[] {
  const has: Record<NewThing, boolean> = {
    check: round.check, collect: kinds.includes('collect'), qr: kinds.includes('qr'), call: kinds.includes('call'), boss: !!round.thread,
  };
  return NEW_THINGS.filter((k) => has[k] && !seen.has(k));
}
export function loadSeenNew(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(NEW_KEY) || '[]') as string[]); } catch { return new Set(); }
}
export function saveSeenNew(seen: Set<string>) { try { localStorage.setItem(NEW_KEY, JSON.stringify([...seen])); } catch { /* storage blocked */ } }
