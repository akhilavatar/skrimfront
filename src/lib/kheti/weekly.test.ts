import { describe, expect, it } from 'vitest';
import { askVillage, FESTIVALS, festivalKey, festivalsNow, SEASON_LESSONS, weekKey, weekLessons } from './weekly';
import { lessonOf } from './lessons';
import { CROPS } from './crops';

const at = (s: string) => Date.parse(s);
const all = { checked: new Set<string>(), showDrafts: true, all: false, known: true };

describe('Kheti Duniya every week', () => {
  it('starts the week on Monday, India time', () => {
    expect(weekKey(at('2027-01-06T10:00:00Z'))).toBe('2027-01-04');
    expect(weekKey(at('2027-01-10T19:00:00Z'))).toBe('2027-01-11'); // Sunday night UTC is Monday in India
  });

  it('picks three real lessons of the season, the same all week', () => {
    for (const ids of Object.values(SEASON_LESSONS)) for (const id of ids) expect(!!lessonOf(id)).toBe(true);
    const a = weekLessons(at('2027-07-06T10:00:00Z'), all), b = weekLessons(at('2027-07-08T10:00:00Z'), all);
    expect(a.length).toBe(3);
    expect(a).toEqual(b);
    expect(new Set(a).size).toBe(3);
    for (const id of a) expect(SEASON_LESSONS.kharif).toContain(id);
    expect(weekLessons(at('2027-07-06T10:00:00Z'), { checked: new Set(['monsoon']), showDrafts: false, all: false, known: true })).toEqual(['monsoon']);
  });

  it('shows festivals in their window', () => {
    for (const f of FESTIVALS) expect(!!CROPS[f.gift]).toBe(true);
    expect(festivalsNow(at('2027-01-14T06:00:00Z')).map((f) => f.id)).toContain('sankranti');
    expect(festivalsNow(at('2027-03-01T06:00:00Z')).length).toBe(0);
    expect(festivalKey(FESTIVALS[0], at('2027-01-13T06:00:00Z'))).toBe('lohri-2027');
  });

  it('finds lessons for a question', () => {
    expect(askVillage('how do I save water', all).length).toBeGreaterThan(0);
    expect(askVillage('mulch', all)[0].id).toBe('mulch');
    expect(askVillage('', all)).toEqual([]);
  });
});
