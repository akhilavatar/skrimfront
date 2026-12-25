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
