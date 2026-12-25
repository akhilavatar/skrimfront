import { describe, expect, it } from 'vitest';
import { SCENES } from './story';
import { levelsAvailable } from './levels';

const BANNED = /\b(covid|corona|virus|vaccine|ebola|plague|cholera|rabies|zombie|temple|mosque|church|gurdwara|mandir|masjid|dargah|minister|election|party|government|blood)\b/i;

describe('Sanjeevani story', () => {
  it('about 12 scenes for region 1, each with a unique id, on a mission that exists', () => {
    const r1 = SCENES.filter((s) => s.at <= 1000);
    expect(r1.length).toBeGreaterThanOrEqual(12);
    expect(new Set(SCENES.map((s) => s.id)).size).toBe(SCENES.length);
    for (const s of SCENES) { expect(s.at).toBeGreaterThanOrEqual(1); expect(s.at).toBeLessThanOrEqual(levelsAvailable()); expect(s.lines.length).toBeGreaterThan(0); }
  });
  it('names no real disease or medicine, no place of worship, no politics and no blood', () => {
    for (const s of SCENES) for (const l of [s.title, ...s.lines.map((x) => x.text)]) expect(BANNED.test(l)).toBe(false);
  });
  it('the first scene says the illness and the cure are made up', () => {
    expect(SCENES[0].lines.some((l) => /made up/.test(l.text))).toBe(true);
  });
});
