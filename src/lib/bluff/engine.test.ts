/**
 * Bluff Quiz: the question bank (size, mix, every question well-formed),
 * bluff checks (text.ts), level settings, the game rules (write → vote →
 * reveal, scoring, bots, lifelines, friends rooms), and a sample of the
 * 10,000-level test run (the full run is a separate script).
 */
import { describe, expect, it } from 'vitest';
import { CATS, getBank, clean, parseFile, REUSED_TARGET } from './bank';
import { believable, norm, sameAnswer, tidy } from './text';
import { current, levelConfig, MAX_LEVEL, newFriendsGame, newGame, starsFor, takeElim, takeHalf, tick, vote, writeBluff, THEMES, FRIEND_FOOL_PTS, TRUTH_PTS } from './engine';
import { playLevel } from './autoPlayer';

const bank = getBank();
const run = (s: ReturnType<typeof newGame>, secs: number) => { for (let i = 0; i < secs * 10; i++) tick(s, 0.1); };

describe('bluff bank', () => {
  it('has 10,000 questions: ~3,000 strange-but-true + 7,000 reused short-answer ones', () => {
    expect(bank.length).toBeGreaterThanOrEqual(10_000);
    expect(bank.filter((q) => q.strange).length).toBeGreaterThanOrEqual(3_000);
    expect(bank.filter((q) => !q.strange).length).toBe(REUSED_TARGET);
  });
  it('every question is well-formed: short truth, 3+ distinct fakes that are not the truth, unique ids', () => {
    const ids = new Set<number>();
    for (const q of bank) {
      expect(q.t.length).toBeGreaterThan(0); expect(q.t.length).toBeLessThanOrEqual(24);
      expect(q.f.length).toBeGreaterThanOrEqual(3);
      expect(new Set(q.f.map(norm)).size).toBe(q.f.length);
      for (const f of q.f) expect(sameAnswer(f, q.t)).toBe(false);
      expect(q.cat in CATS).toBe(true);
      expect(/which of (these|the following)|true or false/i.test(q.q)).toBe(false);
      expect(ids.has(q.id)).toBe(false); ids.add(q.id);
    }
  });
  it('drops malformed lines', () => {
    expect(parseFile('animals', '1|What is a baby kangaroo called?|Joey|Kit|Cub|Pup|Calf\n4|bad level line here?|X|a|b|c|d\n1|Too few fakes here?|Yes|No|Maybe')).toHaveLength(1); // bad level and too-few-fields lines are skipped
    expect(clean({ d: 1, cat: 'animals', q: 'What is a baby kangaroo called?', t: 'Joey', f: ['Kit', 'joey', 'Pup'], strange: true })).toBeNull();
    expect(clean({ d: 1, cat: 'animals', q: 'What is a baby kangaroo called?', t: 'Joey', f: ['Kit', 'Kit', 'Pup'], strange: true })).toBeNull();
  });
  it('every theme has questions at every difficulty', () => {
    for (const t of THEMES) for (const d of [1, 2, 3]) expect(bank.filter((q) => q.d === d && (t.strangeOnly ? q.strange : !t.cats.length || t.cats.includes(q.cat))).length).toBeGreaterThan(40);
  });
});

describe('bluff text checks', () => {
  it('same answer ignores case, punctuation, "the" and number units', () => {
    expect(sameAnswer('The Joey', 'joey!')).toBe(true);
    expect(sameAnswer('37', '37 years')).toBe(true);
    expect(sameAnswer('37', '38')).toBe(false);
    expect(sameAnswer('Paris', 'Parish')).toBe(false);
    expect(tidy('  hello   world|`  ')).toBe('Hello world');
  });
  it('believable: same kind and length beats silly', () => {
    expect(believable('42', '37')).toBeGreaterThan(believable('Banana', '37'));
    expect(believable('Flamingo dance', 'Flamboyance')).toBeGreaterThan(believable('lolololol', 'Flamboyance'));
    expect(believable('x', 'Flamboyance')).toBeLessThan(0.1);
  });
});

describe('bluff levels', () => {
  it('ramps up: more bots and cards, less time; tough every 10th, boss every 50th; never past the cap', () => {
    const a = levelConfig(1), b = levelConfig(7000);
    expect(a.n).toBe(4); expect(a.bots).toBe(2); expect(a.mix[0]).toBe(1);
    expect(b.cards).toBeGreaterThan(a.cards); expect(b.writeTime).toBeLessThan(a.writeTime); expect(b.voteTime).toBeLessThan(a.voteTime);
    expect(levelConfig(50).goal).toBe('boss'); expect(levelConfig(50).n).toBe(8); expect(levelConfig(40).tough).toBe(true);
    expect(levelConfig(MAX_LEVEL + 9).level).toBe(MAX_LEVEL);
    expect(levelConfig(3).elims).toBe(0); expect(levelConfig(4).elims).toBeGreaterThan(0); expect(levelConfig(12).halves).toBe(1);
  });
  it('fingerprint of the bank + level settings (the server copy must match)', () => {
    let h = 0;
    const t = JSON.stringify([bank.length, bank[0].id, bank[bank.length - 1].id, ...[1, 77, 1234, 5000, 9999].map((L) => { const c = levelConfig(L); return [c.goal, c.theme, c.n, c.bots, c.cards, c.writeTime, c.voteTime, c.need, c.botSkill]; })]);
    for (const ch of t) h = (Math.imul(h, 31) + ch.charCodeAt(0)) | 0;
    expect(h).toBe(FINGERPRINT); // same number in signaling's test/part49-bluff-party.test.ts — change both together
  });
});

describe('bluff rules', () => {
  it('write: the real answer is refused; a bluff deals the cards (truth + bluffs + house fakes)', () => {
    const s = newGame(30, 1, bank);
    expect(writeBluff(s, 0, 'Anything')).toBe('late'); // intro
    run(s, 1);
    expect(writeBluff(s, 0, current(s).t.toUpperCase())).toBe('truth');
    expect(writeBluff(s, 0, '   ')).toBe('empty');
    expect(writeBluff(s, 0, 'Totally made up thing')).toBe('ok');
    expect(s.phase).toBe('vote');
    expect(s.cards.length).toBeGreaterThanOrEqual(4); expect(s.cards.length).toBeLessThanOrEqual(s.cfg.cards); // fewer when the question has few fakes
    expect(s.cards.filter((c) => c.truth)).toHaveLength(1);
    const mine = s.cards.findIndex((c) => c.by.includes(0));
    expect(mine).toBeGreaterThanOrEqual(0);
    expect(vote(s, 0, mine)).toBe(false); // never your own
  });
  it('vote: finding the truth scores 100+ with speed; bots vote and the round is revealed', () => {
    const s = newGame(30, 2, bank);
    run(s, 1);
    writeBluff(s, 0, s.ideas[0], false);
    expect(s.players[0].typed).toBe(false);
    const truth = s.cards.findIndex((c) => c.truth);
    expect(vote(s, 0, truth)).toBe(true);
    expect(s.phase).toBe('reveal');
    expect(s.players.every((p) => p.vote >= 0)).toBe(true);
    expect(s.players[0].gained).toBeGreaterThanOrEqual(TRUTH_PTS);
    expect(s.players[0].found).toBe(1);
    run(s, 5);
    expect(s.qi).toBe(1); expect(s.phase).toBe('write');
  });
  it('a typed bluff that fools a bot scores ×1.5', () => {
    let fooledTyped = 0;
    for (let a = 1; a <= 40 && !fooledTyped; a++) {
      const s = newGame(200, a, bank);
      run(s, 1);
      const t = current(s).t;
      writeBluff(s, 0, /^\d/.test(t) ? String(Number(t.replace(/\D.*/, '')) + 3) : t.split('').reverse().join('').replace(/^./, (c) => c.toUpperCase()), true);
      if (s.phase !== 'vote') continue;
      vote(s, 0, s.cards.findIndex((c) => c.truth));
      const ev = s.events.find((e) => e.k === 'reveal') as { fooledBy: number[] } | undefined;
      const n = ev ? ev.fooledBy.filter((x) => x === 0).length : 0;
      if (n && s.players[0].typed) { fooledTyped = n; expect(s.players[0].gained).toBeGreaterThanOrEqual(TRUTH_PTS + n * 90); }
    }
    expect(fooledTyped).toBeGreaterThan(0);
  });
  it('lifelines remove fakes but never the truth or your own card', () => {
    const s = newGame(60, 1, bank);
    run(s, 1);
    writeBluff(s, 0, 'My clever bluff');
    expect(takeElim(s)).toBe(true);
    const gone = s.gone.map((g, k) => (g ? k : -1)).filter((k) => k >= 0);
    expect(gone).toHaveLength(1);
    expect(s.cards[gone[0]].truth).toBe(false); expect(s.cards[gone[0]].by.includes(0)).toBe(false);
    expect(vote(s, 0, gone[0])).toBe(false);
    if (s.left.halves) expect(takeHalf(s)).toBe(true);
    expect(s.cards.some((c, k) => c.truth && s.gone[k])).toBe(false);
  });
  it('no bluff in time: the cards come anyway; no vote in time: no points', () => {
    const s = newGame(30, 3, bank);
    run(s, s.cfg.writeTime + 2);
    expect(s.phase).toBe('vote'); expect(s.players[0].bluff).toBeNull();
    run(s, s.cfg.voteTime + 1);
    expect(s.phase).toBe('reveal'); expect(s.players[0].gained).toBe(0);
  });
  it('friends game: everyone bluffs and votes; same bluffs share a card; fooling scores 50', () => {
    const s = newFriendsGame(['A', 'B', 'C', 'D'], 5, bank, 4);
    for (let r = 0; r < 4; r++) {
      run(s, 1);
      expect(writeBluff(s, 0, 'Purple Elephant')).toBe('ok');
      expect(writeBluff(s, 1, 'purple elephant!')).toBe('ok'); // same bluff → same card
      expect(writeBluff(s, 2, 'Zebra Crossing')).toBe('ok');
      expect(s.phase).toBe('write');
      expect(writeBluff(s, 3, 'Golden Spoon')).toBe('ok');
      expect(s.phase).toBe('vote');
      const pe = s.cards.findIndex((c) => c.by.includes(0));
      expect(s.cards[pe].by).toEqual([0, 1]);
      const truth = s.cards.findIndex((c) => c.truth), zebra = s.cards.findIndex((c) => c.by.includes(2));
      expect(vote(s, 0, truth)).toBe(true);
      expect(vote(s, 1, zebra)).toBe(true);
      expect(vote(s, 2, pe)).toBe(true);
      expect(s.phase).toBe('vote');
      expect(vote(s, 3, pe)).toBe(true);
      expect(s.phase).toBe('reveal');
      expect(s.players[0].gained).toBe(TRUTH_PTS + 2 * FRIEND_FOOL_PTS);
      expect(s.players[1].gained).toBe(2 * FRIEND_FOOL_PTS);
      expect(s.players[2].gained).toBe(FRIEND_FOOL_PTS);
      run(s, 5);
    }
    expect(s.phase).toBe('over');
    expect((s.events.find((e) => e.k === 'over') as { winners: number[] }).winners).toEqual([0]);
  });
  it('a sample of the test run: the test player wins every level within 5 tries', () => {
    for (const L of [1, 2, 3, 7, 10, 25, 50, 99, 100, 250, 500, 1000, 2500, 5000, 7777, 9999, 10000]) {
      const r = playLevel(L, bank);
      expect(r.won).toBe(true);
      if (r.won && r.attempts === 1) expect(starsFor(r.state)).toBeGreaterThan(0);
    }
  }, 60_000);
});
const FINGERPRINT = -1695035148;
