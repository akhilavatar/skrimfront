import { describe, expect, it } from 'vitest';
import { newState, step, type Input, type State } from './engine';
import { LevelBuilder } from './build';
import { statsAt, tiersFor, unlockedFor, upgradeAt, WEAPON_IDS, WEAPONS, weaponOpeningAt, weaponTitle, type WeaponId } from './weapons';
import { makeLevel } from './generator';
import { solve } from './solver';

const I = (o: Partial<Input>): Input => ({ dir: 0, jump: false, attack: false, ...o });

/** One still creature `dist` units in front of Veer. */
function target(kind: string, dist: number) {
  const b = new LevelBuilder('jungle', 2); b.ground(40);
  const L = b.done({ id: 1, kingdom: 1, name: 't' });
  L.creatures.push({ kind, x: 1.6 + dist, y: kind === 'hornet' ? 0.3 : 0, w: kind === 'snake' ? 1.3 : 1, h: 0.6, x0: 1.6 + dist, x1: 1.6 + dist + 1.3, speed: 0, hp: 1 });
  return L;
}
function attackWith(weapon: WeaponId, kind: string, dist: number, steps = 120): State {
  const L = target(kind, dist);
  const s = newState(L, { weapons: [...WEAPON_IDS], weapon });
  for (let i = 0; i < 4; i++) step(s, L, I({}));
  for (let i = 0; i < steps && !s.creatures[0].calmed; i++) step(s, L, I({ attack: i === 0 }));
  return s;
}

describe('Vanara Veer weapons', () => {
  it('a new weapon opens every 10 levels until 91; all ten by level 91', () => {
    expect(unlockedFor(1)).toEqual(['lathi']);
    expect(unlockedFor(10)).toEqual(['lathi']);
    expect(unlockedFor(11)).toEqual(['lathi', 'gulel']);
    expect(unlockedFor(91).length).toBe(10);
    expect(weaponOpeningAt(41)).toBe('rassi');
    expect(WEAPON_IDS.map((w) => WEAPONS[w].unlock)).toEqual([1, 11, 21, 31, 41, 51, 61, 71, 81, 91]);
  });

  it('after level 100, every 10 levels upgrades the next weapon in turn', () => {
    expect(upgradeAt(100)).toBe(null);
    expect(upgradeAt(110)).toBe('lathi');
    expect(upgradeAt(120)).toBe('gulel');
    expect(upgradeAt(200)).toBe('chakri');
    expect(upgradeAt(210)).toBe('lathi');
    expect(upgradeAt(115)).toBe(null);
    const t = tiersFor(210);
    expect(t.lathi).toBe(2); expect(t.gulel).toBe(1); expect(t.chakri).toBe(1);
    expect(statsAt('gulel', 6).damage).toBe(3);
    expect(statsAt('gulel', 30).range).toBeLessThanOrEqual(WEAPONS.gulel.range * 1.5 + 1e-9);
    expect(weaponTitle('gulel', 4, 7)).toBe('Agni Gulel ★4');
    expect(weaponTitle('gulel', 0, 7)).toBe('Gulel');
  });

  it('far weapons reach a creature the lathi cannot', () => {
    expect(attackWith('lathi', 'boar', 5).creatures[0].calmed).toBe(false);
    expect(attackWith('gulel', 'boar', 5).creatures[0].calmed).toBe(true);
    expect(attackWith('lattu', 'snake', 5).creatures[0].calmed).toBe(true);
    expect(attackWith('bansuri', 'boar', 5, 200).creatures[0].calmed).toBe(true);
    expect(attackWith('pichkari', 'boar', 2.5).creatures[0].calmed).toBe(true);
    expect(attackWith('chakri', 'boar', 2.5, 200).creatures[0].calmed).toBe(true);
  });

  it('the valari comes back and is caught', () => {
    const s = attackWith('valari', 'boar', 4, 300);
    expect(s.creatures[0].calmed).toBe(true);
    const L = target('boar', 30);
    const t = newState(L, { weapons: [...WEAPON_IDS], weapon: 'valari' });
    step(t, L, I({ attack: true }));
    expect(t.projectiles.length).toBe(1);
    for (let i = 0; i < 300; i++) step(t, L, I({}));
    expect(t.projectiles.length).toBe(0);
  });

  it('the dhol shakes a stone beetle through its shell; the rassi reaches further than the lathi', () => {
    const L = target('boar', 1.5); L.creatures[0].armored = true;
    const s = newState(L, { weapons: [...WEAPON_IDS], weapon: 'dhol' });
    step(s, L, I({ attack: true }));
    expect(s.creatures[0].calmed).toBe(true);
    expect(attackWith('rassi', 'boar', 1.8).creatures[0].calmed).toBe(true);
    expect(attackWith('lathi', 'boar', 1.8).creatures[0].calmed).toBe(false);
  });

  it('the dhaal, held up, blocks a creature walking into Veer', () => {
    const b = new LevelBuilder('jungle', 2); b.ground(20).creature('boar', -2, 8); const L = b.done({ id: 1, kingdom: 1, name: 'd' });
    const open = newState(L); for (let i = 0; i < 400; i++) step(open, L, I({}));
    expect(open.hits).toBeGreaterThan(0);
    const s = newState(L, { weapons: [...WEAPON_IDS], weapon: 'dhaal' }); for (let i = 0; i < 400; i++) step(s, L, I({ attack: true }));
    expect(s.hits).toBe(0);
  });

  it('switching weapons works only for open weapons', () => {
    const L = target('boar', 30);
    const s = newState(L, { weapons: ['lathi', 'gulel'] });
    step(s, L, I({ weapon: 'chakri' })); expect(s.weapon).toBe('lathi');
    step(s, L, I({ weapon: 'gulel' })); expect(s.weapon).toBe('gulel');
  });

  it('the level checker only ever uses the lathi', () => {
    for (const n of [12, 95, 333]) { const r = solve(makeLevel(n)); expect(r.ok).toBe(true); expect(r.inputs.some((x) => x.weapon)).toBe(false); }
  });
});
