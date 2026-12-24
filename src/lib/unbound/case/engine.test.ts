import { describe, expect, it } from 'vitest';
import { FIRST_CASE as C } from './first';
import { accuse, ask, chaseOver, fightOver, find, newCase, scoreFor, show, starsFor, visit, setEvidence, answer, type CaseState } from './engine';
import { playCase } from './check';

describe('India Unbound case engine', () => {
  it('case 1 can be closed with a perfect score, with or without a team', () => {
    for (const tools of [[], ['forensic', 'cyber', 'social']] as const) {
      const r = playCase(C, [...tools]);
      expect(r.problems).toEqual([]);
      expect(r.state.done).toBe(true);
      expect(starsFor(C, r.state)).toBe(3);
      expect(scoreFor(C, r.state)).toBeLessThanOrEqual(3_000);
    }
  });

  it('starts at the scene with only the scene and the owner known', () => {
    const s = newCase(C);
    expect(s.stage).toBe(1);
    expect(s.known).toEqual(['p_shop', 'w_owner']);
  });

  it('can’t search a place before going there, or question anyone in stage 1', () => {
    let s = newCase(C);
    const [s1, ev] = find(C, s, 'c_lock');
    expect(ev[0].t).toBe('nothing');
    expect(s1).toBe(s);
    [s] = visit(C, s, 'p_shop');
    const [, ev2] = ask(C, s, 'w_owner', 'q_o1');
    expect(ev2[0].t).toBe('nothing');
  });

  it('a wrong name sends the case back to the leads, and a lead visit brings it back', () => {
    let s = newCase(C);
    [s] = visit(C, s, 'p_shop', []);
    for (const id of ['c_lock', 'c_print', 'c_wrapper', 'c_grease']) [s] = find(C, s, id, []);
    expect(s.stage).toBe(2);
    for (const q of ['q_o1', 'q_o2', 'q_o3']) [s] = ask(C, s, 'w_owner', q, []);
    for (const p of ['p_tea', 'p_garage', 'p_chawl']) [s] = visit(C, s, p, []);
    [s] = find(C, s, 'c_boots', []);
    expect(s.stage).toBe(3);
    [s] = accuse(C, s, 's_karan', []);
    expect(s.stage).toBe(2);
    expect(s.wrong).toBe(1);
    [s] = visit(C, s, 'p_tea', []);
    expect(s.stage).toBe(3);
    // the cleared suspect can't be named again
    const [same] = accuse(C, s, 's_karan', []);
    expect(same).toBe(s);
    [s] = find(C, s, 'c_cashbox', []);
    const [, lie] = show(C, s, 's_imran', 'c_cashbox');
    expect(lie[0].t).toBe('lie');
    [s] = accuse(C, s, 's_imran', []);
    expect(s.stage).toBe(4);
    [s] = fightOver(C, s, true, false, []);
    [s] = chaseOver(C, s, true, []);
    expect(s.stage).toBe(5);
    s = setEvidence(C, s, C.evidence);
    for (const q of C.court) s = answer(C, s, q.id, q.answer);
    expect(s.done).toBe(true);
    expect(starsFor(C, s)).toBe(1);
  });

  it('three lost fights let the player skip, which costs the third star', () => {
    let s: CaseState = { ...newCase(C), stage: 4 };
    [s] = fightOver(C, s, false, true, []);
    expect(s.skips).toBe(0);
    for (let i = 0; i < 3; i++) [s] = fightOver(C, s, false, false, []);
    [s] = fightOver(C, s, false, true, []);
    expect(s.skips).toBe(1);
  });

  it('a case state stays small enough to save on the server', () => {
    const r = playCase(C, []);
    expect(JSON.stringify(r.state).length).toBeLessThan(4_000);
  });
});

describe('India Unbound questioning suspects', () => {
  it('suspects can be questioned only in stage 3 at their place, once per question', async () => {
    const { askSuspect, canAskSuspect } = await import('./engine');
    const r = playCase(C, ['forensic', 'cyber', 'social']);
    expect(r.ok).toBe(true);
    let s = newCase(C);
    expect(canAskSuspect(C, s, 's_imran')).toBe(false);
    s = { ...s, stage: 3, known: [...s.known, 's_imran'], visited: [...s.visited, 'p_garage'] };
    expect(canAskSuspect(C, s, 's_imran')).toBe(true);
    const [s2] = askSuspect(C, s, 's_imran', 'qs_i1');
    expect(s2.asked).toContain('qs_i1');
    const [s3, ev] = askSuspect(C, s2, 's_imran', 'qs_i1');
    expect(s3).toBe(s2);
    expect(ev[0].t).toBe('nothing');
  });
});

describe('India Unbound saves', () => {
  it('restores a save from an older version, another phone or a damaged one', async () => {
    const { restore, logEvents } = await import('./engine');
    expect(restore(C, null)).toBeNull();
    expect(restore(C, { n: C.n + 1 })).toBeNull();
    // an older save with fields missing
    const old = restore(C, { n: C.n, stage: 2, found: ['c_lock', 'nope'], known: ['p_tea'] })!;
    expect(old.stage).toBe(2);
    expect(old.found).toEqual(['c_lock']);
    expect(old.known).toContain('p_tea');
    expect(old.asked).toEqual([]);
    expect(old.done).toBe(false);
    // damaged numbers and ids are made safe
    const bad = restore(C, { n: C.n, stage: 99, wrong: -5, time: 'x', cleared: ['s_imran', 's_karan'], answers: { zzz: 'c_lock' } })!;
    expect(bad.stage).toBe(5);
    expect(bad.wrong).toBe(0);
    expect(bad.time).toBe(0);
    expect(bad.cleared).toEqual(['s_karan']);
    expect(bad.answers).toEqual({});
    // the diary is kept short enough for the server's save size
    let s = newCase(C);
    for (let i = 0; i < 500; i++) s = logEvents({ ...s, time: i * 10 }, [{ t: 'found', clue: 'c_lock' }]);
    expect(s.log!.length).toBe(80);
    const big = { ...s, found: C.clues.map((c) => c.id), known: [...C.places, ...C.suspects, ...C.witnesses].map((x) => x.id), asked: C.witnesses.flatMap((w) => w.questions.map((q) => q.id)) };
    expect(JSON.stringify({ s: big, at: 'p_garage', x: 123.4, z: 456.7 }).length).toBeLessThan(8000);
    expect(restore(C, JSON.parse(JSON.stringify(big)))!.log!.length).toBe(80);
  });
});

describe('India Unbound devices (district 10)', () => {
  it('each device has one right order of three cuts, and the stage waits for every device', async () => {
    const { defusePuzzle } = await import('./defuse');
    for (let seed = 1; seed < 40; seed++) for (let d = 0; d < 3; d++) {
      const p = defusePuzzle(seed, d);
      expect(new Set(p.wires).size).toBe(5);
      expect(p.answer.length).toBe(3);
      expect(p.answer.map((i) => p.legend.find((l) => l.colour === p.wires[i])!.shape)).toEqual(p.code);
    }
    const { defuseOne } = await import('./engine');
    const c = { ...C, move: { ...C.move, chase: undefined, defuse: 2 } };
    let s: CaseState = { ...newCase(c), stage: 4, fightsWon: c.move.fights.length };
    [s] = defuseOne(c, s);
    expect(s.stage).toBe(4);
    [s] = defuseOne(c, s);
    expect(s.stage).toBe(5);
  });
});
