/**
 * Word Chain extras: online rooms (party.ts — turns, word checks, fuse,
 * leaving, scores), saving a level in progress (ui.ts snapshot/restore),
 * "New!" cards, and the fingerprint shared with the server copy.
 */
import { describe, expect, it } from 'vitest';
import WORDS from './words';
import { buildDict } from './dict';
import { levelConfig, newGame, submit, tick } from './engine';
import { CATEGORY_WORDS } from './categories';
import { newPartyGame, partyCheck, partyLeft, partyPlaces, partySubmit, partyTick, PARTY_INTRO, type PState } from './party';
import { featuresOf, restore, snapshot, validSave } from './ui';

const dict = buildDict(WORDS);
const good = (s: PState) => {
  const used = new Set(s.used);
  if (s.theme !== 'any') return CATEGORY_WORDS[s.theme].find((w) => w[0] === s.letter && w.length >= 3 && !used.has(w))!;
  return dict.common.get(s.letter)!.find((w) => w.length >= 4 && w.length <= 7 && !used.has(w))!;
};
const ready = (s: PState) => partyTick(s, PARTY_INTRO + 0.01);

describe('online rooms (party.ts)', () => {
  it('starts with a countdown, then turns go round the circle', () => {
    const s = newPartyGame(['A', 'B', 'C'], 42, 3, 'any');
    expect(s.t).toBeLessThan(0); expect(partyCheck(s, dict, s.who, good(s))).toBe('wait');
    ready(s);
    const first = s.who;
    expect(partySubmit(s, dict, (first + 1) % 3, good(s))).toBe('turn');
    const w = good(s);
    expect(partySubmit(s, dict, first, w)).toBeNull();
    expect(s.who).toBe((first + 1) % 3); expect(s.turn).toBe(2);
    expect(s.players[first].score).toBeGreaterThan(30); expect(s.chain[0]).toMatchObject({ word: w, by: first });
    expect(w.includes(s.letter)).toBe(true); // the next letter comes from the word (usually its last letter)
  });
  it('refuses bad words with a reason and keeps the turn', () => {
    const s = newPartyGame(['A', 'B'], 7, 3, 'any'); ready(s);
    const p = s.who;
    expect(partySubmit(s, dict, p, (s.letter === 'z' ? 'a' : 'z') + 'ebra')).toBe('start');
    expect(partySubmit(s, dict, p, s.letter + 'x')).toBe('short');
    expect(partySubmit(s, dict, p, s.letter + 'qqzx')).toBe('notword');
    expect(s.who).toBe(p); expect(s.chain.length).toBe(0);
  });
  it('a used word and a word outside the category are refused', () => {
    const s = newPartyGame(['A', 'B'], 9, 5, 'any'); ready(s);
    const w = good(s); partySubmit(s, dict, s.who, w);
    s.letter = w[0]; expect(partyCheck(s, dict, s.who, w)).toBe('used');
    const c = newPartyGame(['A', 'B'], 11, 5, 'food'); ready(c);
    const notFood = dict.common.get(c.letter)!.find((x) => x.length >= 4 && !CATEGORY_WORDS.food.includes(x))!;
    expect(partyCheck(c, dict, c.who, notFood)).toBe('category');
    expect(partySubmit(c, dict, c.who, good(c))).toBeNull();
    expect(c.fuse).toBe(30);
  });
  it('out of time: no points, chain broken, combo reset, next player', () => {
    const s = newPartyGame(['A', 'B', 'C'], 3, 3, 'any'); ready(s);
    const p = s.who;
    partyTick(s, 25.1);
    expect(s.players[p].score).toBe(0); expect(s.players[p].turns).toBe(1); expect(s.chain[0]).toMatchObject({ broke: true, by: p });
    expect(s.who).not.toBe(p); expect(s.events.some((e) => e.k === 'timeout' && e.p === p)).toBe(true);
  });
  it('everyone plays their turns, then the top score wins', () => {
    const s = newPartyGame(['A', 'B', 'C'], 5, 3, 'any'); ready(s);
    for (let k = 0; k < 20 && s.phase === 'turn'; k++) expect(partySubmit(s, dict, s.who, good(s))).toBeNull();
    expect(s.phase).toBe('over'); expect(s.players.every((p) => p.turns === 3)).toBe(true);
    const over = s.events.find((e) => e.k === 'over');
    const top = Math.max(...s.players.map((p) => p.score));
    expect(over && over.k === 'over' && over.winners.every((i) => s.players[i].score === top)).toBe(true);
    expect(partyPlaces(s).filter((x) => x === 1).length).toBeGreaterThanOrEqual(1);
  });
  it('the player whose turn it is leaving moves on; alone = over', () => {
    const s = newPartyGame(['A', 'B', 'C'], 8, 3, 'any'); ready(s);
    const p = s.who;
    partyLeft(s, p); expect(s.who).not.toBe(p); expect(s.phase).toBe('turn');
    partyLeft(s, s.who); expect(s.phase).toBe('over');
  });
});

describe('saving a level in progress', () => {
  it('snapshot → JSON → restore keeps the chain, score, hearts and used words', () => {
    const s = newGame(37);
    tick(s, dict, 1);
    const w = dict.common.get(s.letter)!.find((x) => x.length >= s.cfg.minLen && x.length <= 8)!;
    if (!s.cfg.category) expect(submit(s, dict, w).ok).toBe(true);
    const sv = JSON.parse(JSON.stringify(snapshot(s)));
    expect(validSave(sv)).toBe(true);
    const r = restore(37, sv);
    expect(r.chain).toEqual(s.chain); expect(r.score).toBe(s.score); expect(r.lives).toBe(s.lives);
    expect([...r.used]).toEqual([...s.used]); expect(r.cfg).toEqual(levelConfig(37));
    expect(typeof r.rand()).toBe('number');
    expect(validSave({ chain: 'x' } as never)).toBe(false);
  });
});

describe('New! cards', () => {
  it('level 1 shows the goal and hints; later levels bring longer words, categories, tough levels', () => {
    expect(featuresOf(levelConfig(1)).map((f) => f.key)).toEqual(['goal-words', 'hint']);
    expect(featuresOf(levelConfig(10)).some((f) => f.key === 'tough')).toBe(true);
    expect(featuresOf(levelConfig(50)).some((f) => f.key === 'supertough')).toBe(true);
    let cat = 0;
    for (let L = 15; L < 400 && !cat; L++) if (levelConfig(L).category) cat = L;
    expect(featuresOf(levelConfig(cat)).some((f) => f.key.startsWith('cat-'))).toBe(true);
    expect(featuresOf(levelConfig(9000)).some((f) => f.key.startsWith('len'))).toBe(true);
  });
});

describe('fingerprint', () => {
  it('matches the server copy (skrimchat-signaling test/part51)', () => {
    let h = 0;
    const t = JSON.stringify([dict.size, [...dict.common.keys()].sort().map((k) => dict.common.get(k)!.length), ...[1, 77, 1234, 5000, 9999].map((L) => { const c = levelConfig(L); return [c.goal, c.minLen, c.fuse, c.target, c.turns, c.category, c.botSkill]; })]);
    for (const ch of t) h = (Math.imul(h, 31) + ch.charCodeAt(0)) | 0;
    expect(h).toBe(-119613069);
  });
});
