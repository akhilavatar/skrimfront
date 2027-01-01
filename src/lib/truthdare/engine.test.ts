/**
 * Truth or Dare: the prompt bank (size, packs, every prompt well-formed and
 * safe-shaped), level settings, the mini-challenge dares, the solo rules
 * (spins, bots, hearts, skips, goals), friends rooms (spin fairness, votes,
 * chicken out) and a sample of the 10,000-level test run (the full run is a
 * separate script).
 */
import { describe, expect, it } from 'vitest';
import { clean, getBank, MODE_IDS, MODES } from './bank';
import {
  castVote, chicken, chLetter, chPick, chTap, chTick, choose, done, levelConfig, makeChallenge, upgradeOldDare, SPOT_MISS_COST, SOLO_PACKS, MAX_LEVEL, newFriendsGame, newGame, rng, tick,
  FRIEND_DARE, FRIEND_TRUTH, FRIEND_CHICKEN, FRIEND_SKIPS, type State,
} from './engine';
import { playLevel } from './autoPlayer';

const bank = getBank();
const run = (s: State, secs: number) => { for (let i = 0; i < secs * 20; i++) tick(s, 0.05, bank); };

describe('truth or dare bank', () => {
  it('has 3,000+ prompts across 4 packs, each with plenty of truths and dares', () => {
    expect(bank.length).toBeGreaterThanOrEqual(3_000);
    for (const m of MODE_IDS) {
      expect(bank.filter((p) => p.mode === m && p.kind === 'T').length).toBeGreaterThanOrEqual(350);
      expect(bank.filter((p) => p.mode === m && p.kind === 'D').length).toBeGreaterThanOrEqual(350);
      expect(bank.filter((p) => p.mode === m && p.spice === 1).length).toBeGreaterThanOrEqual(200); // mild ones for the first spins
    }
  });
  it('every prompt is well-formed, unique per pack, with unique ids', () => {
    const ids = new Set<number>(), texts = new Set<string>();
    for (const p of bank) {
      expect(p.text.length).toBeGreaterThanOrEqual(12); expect(p.text.length).toBeLessThanOrEqual(160);
      expect(/[`<>]|TODO|META/.test(p.text)).toBe(false);
      ids.add(p.id); texts.add(p.mode + '|' + p.text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim());
    }
    expect(ids.size).toBe(bank.length); expect(texts.size).toBe(bank.length);
  });
  it('only the Couples pack is 18+', () => {
    expect(MODE_IDS.filter((m) => MODES[m].adult)).toEqual(['couples']);
  });
  it('no prompt asks for anything unsafe (a quick word screen on top of the hand check)', () => {
    const bad = /\b(nude|naked|sex|strip|drug|alcohol|vodka|beer|cigarette|smoke|knife|lighter|(?<!rapid-)fire\b|pills?|bleach|password|otp|bank|aadhaar|address of|cut yourself|hurt yourself|choke)\b/i;
    expect(bank.filter((p) => bad.test(p.text)).map((p) => p.text)).toEqual([]);
  });
  it('parses lines and refuses bad ones', () => {
    expect(clean('fun', 'T|1|What is the funniest thing you have ever googled?')).toMatchObject({ kind: 'T', spice: 1, mode: 'fun' });
    expect(clean('fun', 'X|1|What is the funniest thing you have ever googled?')).toBeNull();
    expect(clean('fun', 'T|1|short')).toBeNull();
  });
});

describe('levels', () => {
  it('tough every 10th, boss every 50th, more spins and harder dares later', () => {
    expect(levelConfig(10).tough).toBe(true); expect(levelConfig(50).goal).toBe('boss'); expect(levelConfig(100).superTough).toBe(true);
    expect(levelConfig(1).mine).toBe(4); expect(levelConfig(9999).mine).toBe(7);
    expect(levelConfig(1).types).toEqual(['spot', 'memory']); expect(levelConfig(9).types.length).toBe(5);
    expect(levelConfig(9000).t).toBeGreaterThan(levelConfig(20).t);
    for (const L of [1, 7, 33, 404, 2500, 9999]) { const c = levelConfig(L); expect(c.n).toBeGreaterThanOrEqual(c.mine * 2); }
  });
});

describe('levels per pack', () => {
  it('Fun + Family keeps the original levels; every other pack has its own goals and bots on the same curve', () => {
    for (const L of [1, 77, 1234, 5000, 9999]) expect(levelConfig(L, 'mixed')).toEqual(levelConfig(L));
    for (const pack of SOLO_PACKS.filter((p) => p !== 'mixed')) {
      let differ = 0;
      for (let L = 4; L < 400; L += 7) {
        const a = levelConfig(L), b = levelConfig(L, pack);
        expect(b.pack).toBe(pack); if (!a.eased && !b.eased) expect(b.t).toBe(a.t); expect(b.mine).toBeGreaterThan(0); expect(b.types).toEqual(a.types);
        if (a.goal !== b.goal) differ++;
      }
      expect(differ).toBeGreaterThan(10);
      expect(levelConfig(50, pack).goal).toBe('boss'); expect(levelConfig(10, pack).tough).toBe(true);
      const s = newGame(12, 1, 'You', pack); expect(s.pack).toBe(pack); expect(s.cfg.pack).toBe(pack);
    }
  });
});

describe('mini-challenge dares', () => {
  it('spot: tap the odd emoji in every grid; a wrong cell costs a second; running out of time fails', () => {
    const c = makeChallenge('spot', 0, rng(1)); chTick(c, 1.6);
    expect(c.grids!.length).toBe(3); expect(c.grids![0].length).toBe(9);
    for (const [k, g] of c.grids!.entries()) { expect(new Set(g).size).toBe(2); expect(g.filter((e) => e === g[c.odds![k]]).length).toBe(1); }
    for (const o of c.odds!) chPick(c, o);
    expect(c.done && c.ok).toBe(true); expect(c.bonus).toBeGreaterThan(0);
    const hard = makeChallenge('spot', 0.9, rng(2)); expect(hard.grids![0].length).toBe(16); expect(hard.grids!.length).toBe(5);
    chTick(hard, 1.6); const t0 = hard.t; chPick(hard, (hard.odds![0] + 1) % 16);
    expect(hard.done).toBe(false); expect(hard.misses).toBe(1); expect(hard.t).toBeCloseTo(t0 + SPOT_MISS_COST); expect(hard.gi).toBe(0);
    const slow = makeChallenge('spot', 0.5, rng(3)); chTick(slow, 1.6); chTick(slow, slow.limit); expect(slow.done && !slow.ok).toBe(true);
  });
  it('a saved level holding an old Tap fast dare gets a spot dare instead', () => {
    const s = newGame(1, 1);
    s.phase = 'dare'; s.ch = { type: 'taps', t: 2, limit: 6, done: false, ok: false, bonus: 0 } as unknown as State['ch'];
    upgradeOldDare(s);
    expect(s.ch!.type).toBe('spot'); expect(s.ch!.grids!.length).toBeGreaterThan(0); expect(s.ch!.t).toBeLessThan(0); expect(s.limit).toBeGreaterThan(s.ch!.limit);
  });
  it('reaction: tapping on red fails; quick taps on green pass', () => {
    const a = makeChallenge('reaction', 0, rng(2)); chTick(a, 1.6); chTap(a); expect(a.ok).toBe(false); expect(a.early).toBe(true);
    const b = makeChallenge('reaction', 0, rng(3)); chTick(b, 1.5);
    while (!b.done) { chTick(b, Math.max(0.01, b.greenAt! - b.t + 0.2)); chTap(b); }
    expect(b.ok).toBe(true); expect(b.bonus).toBeGreaterThanOrEqual(0);
  });
  it('memory: shows the row, then you tap it in order', () => {
    const c = makeChallenge('memory', 0.5, rng(4)); chTick(c, 1.5);
    expect(chPick(c, 0)).toBe(false); // still showing
    chTick(c, c.showFor!);
    for (const e of c.seq!) chPick(c, c.options!.indexOf(e));
    expect(c.ok).toBe(true);
  });
  it('quick-fire: right answers pass, a wrong one fails', () => {
    const c = makeChallenge('quick', 0.3, rng(5)); chTick(c, 1.5);
    for (const q of c.qs!) chPick(c, q.ans);
    expect(c.ok).toBe(true);
    const d = makeChallenge('quick', 0.3, rng(6)); chTick(d, 1.5); chPick(d, (d.qs![0].ans + 1) % 4); expect(d.done && !d.ok).toBe(true);
  });
  it('scramble: a wrong word resets the tiles; the right one passes', () => {
    const c = makeChallenge('scramble', 0.2, rng(7)); chTick(c, 1.5);
    expect(c.letters!.join('')).not.toBe(c.word);
    const used = new Set<number>();
    for (const ch of c.word!) { const i = c.letters!.findIndex((l, k) => l === ch && !used.has(k)); used.add(i); chLetter(c, i); }
    expect(c.ok).toBe(true);
  });
});

describe('solo rules', () => {
  it('the bottle lands on you exactly `mine` times, never twice in a row; bots play themselves', () => {
    for (const L of [1, 23, 640]) {
      const s = newGame(L, 1);
      expect(s.order.filter((x) => x === 0).length).toBe(s.cfg.mine);
      for (let i = 1; i < s.order.length; i++) expect(s.order[i] === 0 && s.order[i - 1] === 0).toBe(false);
    }
  });
  it('a truth gives points; too slow to choose = a truth; chicken out uses a skip, not a heart', () => {
    const s = newGame(1, 1);
    while (!(s.phase === 'choose' && s.who === 0)) run(s, 0.05);
    choose(s, 0, 'T', bank); expect(s.phase).toBe('truth'); expect(s.prompt?.text.length).toBeGreaterThan(10);
    expect(['fun', 'family']).toContain(bank.find((p) => p.id === s.prompt!.id)!.mode); // solo truths never use Couples
    done(s, 0); expect(s.players[0].score).toBe(40);
    while (!(s.phase === 'choose' && s.who === 0)) run(s, 0.05);
    const skips = s.skips, hearts = s.hearts;
    chicken(s, 0); expect(s.skips).toBe(skips - 1); expect(s.hearts).toBe(hearts);
    while (!(s.phase === 'choose' && s.who === 0)) run(s, 0.05);
    run(s, 12.1); expect(s.phase).toBe('truth');
  });
  it('solo truths come from the chosen pack (default Fun + Family)', () => {
    for (const pack of ['couples', 'family', 'friends'] as const) {
      const s = newGame(1, 1, 'You', pack);
      while (!(s.phase === 'choose' && s.who === 0)) run(s, 0.05);
      choose(s, 0, 'T', bank);
      expect(bank.find((p) => p.id === s.prompt!.id)!.mode).toBe(pack);
    }
    expect(newGame(1, 1).pack).toBeUndefined();
  });
  it('a failed dare costs a heart; out of hearts = lost', () => {
    const s = newGame(1, 1);
    for (let k = 0; k < 10 && s.phase !== 'lost'; k++) {
      while (!(s.phase === 'choose' && s.who === 0) && (s.phase as string) !== "lost" && (s.phase as string) !== "won") run(s, 0.05);
      if ((s.phase as string) !== 'choose') break;
      choose(s, 0, 'D', bank); expect(s.phase).toBe('dare');
      run(s, s.limit + 0.2); // do nothing → fail
    }
    expect(s.phase).toBe('lost'); expect(s.hearts).toBeLessThanOrEqual(0);
  });
});

describe('friends rooms', () => {
  it('everyone gets picked fairly, never the same friend twice in a row', () => {
    const s = newFriendsGame(['A', 'B', 'C', 'D'], 99, 20, 'friends');
    let prev = -1;
    while (s.phase !== 'over') {
      if (s.phase === 'choose') { expect(s.who).not.toBe(prev); prev = s.who; chicken(s, s.who); }
      run(s, 0.1);
    }
    const picks = s.players.map((p) => p.picked);
    expect(Math.max(...picks) - Math.min(...picks)).toBeLessThanOrEqual(1);
  });
  it('prompts come from the room pack (mild first); votes decide; chicken out −20', () => {
    const s = newFriendsGame(['A', 'B', 'C'], 7, 10, 'family');
    run(s, 3); expect(s.phase).toBe('choose');
    const w = s.who, o = [0, 1, 2].filter((i) => i !== w);
    choose(s, w, 'D', bank);
    const p = bank.find((x) => x.id === s.prompt!.id)!;
    expect(p.mode).toBe('family'); expect(p.kind).toBe('D'); expect(p.spice).toBe(1);
    expect(castVote(s, o[0], true)).toBe(false); // not voting yet
    done(s, w); expect(s.phase).toBe('vote');
    expect(castVote(s, w, true)).toBe(false);
    castVote(s, o[0], false); castVote(s, o[1], false);
    expect(s.phase).toBe('result'); expect(s.players[w].score).toBe(0); // voted down
    run(s, 6);
    const w2 = s.who; choose(s, w2, 'T', bank); done(s, w2);
    for (const i of [0, 1, 2]) if (i !== w2) castVote(s, i, true);
    expect(s.players[w2].score).toBe(FRIEND_TRUTH);
    run(s, 6);
    const w3 = s.who, before = s.players[w3].score;
    chicken(s, w3); expect(s.players[w3].skipsLeft).toBe(FRIEND_SKIPS - 1);
    expect(s.players[w3].score).toBe(Math.max(0, before + FRIEND_CHICKEN));
    expect(FRIEND_DARE).toBeGreaterThan(FRIEND_TRUTH);
  });
});

describe('level run (sample — the full 10,000 run is a separate script)', () => {
  it('every sampled level can be won within 5 tries', () => {
    const fails: number[] = [];
    for (let L = 1; L <= MAX_LEVEL; L += 487) if (!playLevel(L, bank).won) fails.push(L);
    for (const pack of SOLO_PACKS) for (let L = 3; L <= MAX_LEVEL; L += 997) if (!playLevel(L, bank, 5, pack).won) fails.push(L);
    for (const L of [10, 50, 100, 500, 1000, 5000, 10_000]) if (!playLevel(L, bank).won) fails.push(L);
    expect(fails).toEqual([]);
  }, 60_000);
});

describe('fingerprint', () => {
  it('matches the server copy (skrimchat-signaling test/part50)', () => {
    let h = 0;
    const counts = ['fun', 'friends', 'family', 'couples'].map((m) => [bank.filter((p) => p.mode === m && p.kind === 'T').length, bank.filter((p) => p.mode === m && p.kind === 'D').length]);
    const t = JSON.stringify([bank.length, bank[0].id, bank[bank.length - 1].id, counts, ...[1, 77, 1234, 5000, 9999].map((L) => { const c = levelConfig(L); return [c.goal, c.n, c.mine, c.bots, c.hearts, c.skips, c.need, c.target, c.types.length, c.botSkill]; })]);
    for (const ch of t) h = (Math.imul(h, 31) + ch.charCodeAt(0)) | 0;
    expect(h).toBe(-752361474);
  });
});
