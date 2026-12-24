import { describe, expect, it } from 'vitest';
import { isChecked, LEARNING_NOTE, optionOrder, LESSON_FOR_ACTION, LESSON_FOR_CROP, LESSON_FOR_EVENT, LESSONS, lessonOf, mayShow } from './lessons';

describe('Mitti Kheti Pathshala', () => {
  it('every lesson has what farmers do, why it helps and a 3-question check', () => {
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length);
    for (const l of LESSONS) {
      expect(l.what.length, l.id).toBeGreaterThan(30);
      expect(l.why.length, l.id).toBeGreaterThan(30);
      expect(l.quiz.length).toBe(3);
      for (const q of l.quiz) { expect(q.options.length).toBe(3); expect([0, 1, 2]).toContain(q.answer); }
    }
    expect(LEARNING_NOTE).toContain('Krishi Vigyan Kendra');
  });

  it('every way of farming that opens a lesson points at a real lesson', () => {
    for (const id of [...Object.values(LESSON_FOR_ACTION), ...Object.values(LESSON_FOR_CROP), ...Object.values(LESSON_FOR_EVENT), 'zeroTill', 'rotation', 'goatHen', 'bees', 'soilHealth']) expect(lessonOf(id), id).toBeTruthy();
  });

  it('on the live site only lessons an expert checked show; test servers show drafts', () => {
    const live = { checked: new Set(['mulch']), showDrafts: false, all: false };
    expect(mayShow('mulch', live)).toBe(true);
    expect(mayShow('jeevamrut', live)).toBe(false);
    const test = { checked: new Set<string>(), showDrafts: true, all: false };
    expect(mayShow('jeevamrut', test)).toBe(true);
    expect(isChecked('jeevamrut', test)).toBe(false);
    expect(mayShow('neem', { checked: new Set(['all']), showDrafts: false, all: true })).toBe(true);
  });

  it('mixes the order of answers, so the right one is not always first', () => {
    const firsts = new Set<number>();
    for (const l of LESSONS) l.quiz.forEach((q, k) => firsts.add(optionOrder(l.id, k).indexOf(q.answer)));
    expect(firsts.size).toBe(3);
  });
});
