import { describe, expect, it } from 'vitest';
import { LESSON_FOR_ACTION, LESSON_FOR_CROP, LESSONS, isChecked, lessonOf, mayShow, optionOrder } from './lessons';
import { nextLesson, TEACHERS, teacherNear } from './teachers';
import { TRIPS } from './trips';
import { walkable } from './map';
import { CROPS } from './crops';

const gate = (ids: string[], drafts = false) => ({ checked: new Set(ids), showDrafts: drafts, all: false, known: true });

describe('Kheti Duniya lessons and teachers', () => {
  it('has unique lessons with three questions and a right answer each', () => {
    const ids = new Set<string>();
    for (const l of LESSONS) {
      expect(ids.has(l.id)).toBe(false); ids.add(l.id);
      expect(l.quiz.length).toBe(3);
      for (const q of l.quiz) { expect(q.options.length).toBe(3); expect([0, 1, 2]).toContain(q.answer); }
    }
  });

  it('has every lesson taught by exactly one teacher or one farmer you visit', () => {
    for (const l of LESSONS) expect(TEACHERS.filter((t) => t.lessons.includes(l.id)).length + TRIPS.filter((t) => t.lessons.includes(l.id)).length).toBe(1);
    for (const tr of TRIPS) for (const id of tr.lessons) expect(!!lessonOf(id)).toBe(true);
    for (const t of TEACHERS) for (const id of t.lessons) expect(!!lessonOf(id)).toBe(true);
  });

  it('opens real lessons for actions and crops', () => {
    for (const id of Object.values(LESSON_FOR_ACTION)) expect(!!lessonOf(id)).toBe(true);
    for (const [crop, id] of Object.entries(LESSON_FOR_CROP)) { expect(!!CROPS[crop]).toBe(true); expect(!!lessonOf(id)).toBe(true); }
  });

  it('puts every teacher on a walkable tile you can stand next to', () => {
    for (const t of TEACHERS) { expect(walkable(t.at.x, t.at.y)).toBe(true); expect(teacherNear(t.at.x, t.at.y + 1)?.id ?? teacherNear(t.at.x + 1, t.at.y)?.id).toBe(t.id); }
  });

  it('teaches in order and skips lessons the expert has not checked on the live site', () => {
    const dadi = TEACHERS.find((t) => t.id === 'dadi')!;
    expect(nextLesson(dadi, [], gate([], true))).toBe(dadi.lessons[0]);
    expect(nextLesson(dadi, [dadi.lessons[0]], gate([], true))).toBe(dadi.lessons[1]);
    expect(nextLesson(dadi, [], gate([dadi.lessons[2]]))).toBe(dadi.lessons[2]);
    expect(nextLesson(dadi, [], gate([]))).toBeNull();
    expect(isChecked('mulch', gate(['mulch']))).toBe(true);
    expect(mayShow('mulch', gate([]))).toBe(false);
  });

  it('mixes the answer order the same way every time', () => {
    expect(optionOrder('mulch', 0)).toEqual(optionOrder('mulch', 0));
    expect([...optionOrder('mulch', 1)].sort()).toEqual([0, 1, 2]);
  });
});
