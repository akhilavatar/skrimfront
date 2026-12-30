import { describe, expect, it } from 'vitest';
import { isWoman, lookFor, myLook, SKINS } from './people';
import { BOWLERS } from './bowlers';
import { BOSSES, FINAL_BOWLER } from './maker';
import { BUDDIES, usableKit, DEFAULT_KIT } from './gear';
import { T } from './i18n';

describe('Gully Cricket improvements, round 3', () => {
  it('everyone in the lane gets a look that is the same on every phone', () => {
    for (const b of BOWLERS) expect(JSON.stringify(lookFor(b.name))).toBe(JSON.stringify(lookFor(b.name)));
  });
  it('the lane has both men and women: bowlers, bosses and team-mates', () => {
    const names = [...BOWLERS.map((b) => b.name), ...BOSSES, FINAL_BOWLER, ...BUDDIES.map((b) => b.name)];
    const women = names.filter(isWoman).length;
    expect(women).toBeGreaterThan(5);
    expect(names.length - women).toBeGreaterThan(5);
    for (const n of names) expect(lookFor(n).woman).toBe(isWoman(n));
  });
  it('grown-ups only: heights are adult heights', () => {
    for (const n of [...BOWLERS.map((b) => b.name), ...BUDDIES.map((b) => b.name)]) {
      const l = lookFor(n);
      expect(l.height).toBeGreaterThanOrEqual(0.9); expect(l.height).toBeLessThanOrEqual(1.08);
    }
  });
  it('a fielder keeps the shirt colour the game gives them', () => {
    expect(lookFor('Golu', '#123456').top).toBe('#123456');
  });
  it('your look follows your kit, and a bad saved look is ignored', () => {
    expect(myLook({ woman: true, skin: 0 }).skin).toBe(SKINS[0]);
    expect(myLook({ woman: true, skin: 0 }).woman).toBe(true);
    expect(myLook(undefined).woman).toBe(false);
    expect(usableKit({ ...DEFAULT_KIT, me: { woman: true, skin: 99 } }, 0).me).toEqual({ woman: true, skin: 6 });
    expect(usableKit({ ...DEFAULT_KIT, me: { woman: 'x' as unknown as boolean, skin: 1 } }, 0).me).toBeUndefined();
  });
  it('no game text calls the players kids or children any more', () => {
    for (const [k, row] of Object.entries(T)) expect(/\bkids?\b|child/i.test(row[0].replace(/\{kid\}/g, '')), `${k}: ${row[0]}`).toBe(false);
    expect(/बच्च/.test(T.rule_tip[1])).toBe(false);
    expect(/పిల్ల/.test(T.soundLine[2])).toBe(false);
  });
});
