import { describe, expect, it } from 'vitest';
import { GLIDE_VMAX, newState, RUN, step, type Input } from './engine';
import { LevelBuilder } from './build';
import { build, FRIEND_INTRO, PIECES, rng, seedFor } from './generator';
import { kingdomDef } from './kingdoms';
import { solve } from './solver';

const I = (o: Partial<Input>): Input => ({ dir: 0, jump: false, attack: false, ...o });
function pieceLevel(name: string) {
  const b = new LevelBuilder('jungle', 8); PIECES.find((p) => p.name === name)!.make(b, kingdomDef(1), rng(1), 0.5);
  return b.done({ id: 1, kingdom: 1, name });
}
const withoutCages = (L: ReturnType<typeof pieceLevel>) => ({ ...L, cages: [] });

describe('Vanara Veer animal friends', () => {
  it('hitting a cage frees the friend inside', () => {
    const b = new LevelBuilder('jungle', 2); b.ground(10).cage(0.6, 'bagh'); const L = b.done({ id: 1, kingdom: 1, name: 'c' });
    const s = newState(L);
    for (let i = 0; i < 5; i++) step(s, L, I({}));
    step(s, L, I({ attack: true }));
    for (let i = 0; i < 10; i++) step(s, L, I({}));
    expect(s.friends).toEqual(['bagh']);
  });

  it('Haathi smashes a cracked wall that no jump can clear', () => {
    const L = pieceLevel('haathiWall');
    expect(solve(withoutCages(L)).ok).toBe(false);
    expect(solve(L).ok).toBe(true);
  });

  it('Saras gives a third jump that crosses a gap no double jump can', () => {
    const L = pieceLevel('sarasGap');
    expect(solve(withoutCages(L)).ok).toBe(false);
    expect(solve(L).ok).toBe(true);
  });

  it('Mor makes Veer glide while jump is held; Bagh makes him run faster', () => {
    const L = new LevelBuilder('jungle', 200).done({ id: 0, kingdom: 1, name: 'f' });
    const s = newState(L); s.friends.push('mor');
    step(s, L, I({}));
    s.hero.y = 8; s.hero.onGround = false; s.hero.jumpsUsed = 2;
    for (let i = 0; i < 60; i++) step(s, L, I({ jump: true }));
    expect(s.hero.vy).toBeGreaterThanOrEqual(-GLIDE_VMAX - 1e-9);
    const t = newState(L); t.friends.push('bagh');
    for (let i = 0; i < 60; i++) step(t, L, I({ dir: 1 }));
    expect(t.hero.vx).toBeGreaterThan(RUN * 1.2);
  });

  it('each friend first shows up on its own level, and those levels pass the checker', () => {
    for (const [friend, at] of Object.entries(FRIEND_INTRO)) {
      const L = build(at, seedFor(at, 0));
      expect(L.cages?.some((c) => c.friend === friend), friend).toBe(true);
      expect(solve(L).ok, `level ${at}`).toBe(true);
    }
    expect(build(20, seedFor(20, 0)).cages ?? []).toEqual([]);
  });
});
