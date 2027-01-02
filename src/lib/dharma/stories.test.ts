import { describe, expect, it } from 'vitest';
import { STORIES, storyItemId, quizItemId } from './stories';
import { YUGAS } from './yugas';

// Same rule as the server's DHARMA_ITEM_ID.
const ITEM_ID = /^(story|quiz|gita):[a-z0-9][a-z0-9._-]{0,63}$/;

describe('Sanatana Dharma stories', () => {
  it('every yuga has its facts', () => {
    expect(YUGAS.map((y) => y.id)).toEqual(['satya', 'treta', 'dvapara', 'kali']);
    expect(YUGAS.map((y) => y.legs)).toEqual([4, 3, 2, 1]);
    expect(YUGAS.reduce((n, y) => n + y.years, 0)).toBe(4_320_000);
  });

  it('every chapter is complete, with a source and a fair quiz', () => {
    for (const y of YUGAS) {
      const ids = new Set<string>();
      for (const c of STORIES[y.id]) {
        expect(ids.has(c.id), `${y.id}.${c.id} twice`).toBe(false);
        ids.add(c.id);
        expect(ITEM_ID.test(storyItemId(y.id, c.id))).toBe(true);
        expect(ITEM_ID.test(quizItemId(y.id, c.id))).toBe(true);
        expect(c.source.length, c.id).toBeGreaterThan(10);
        expect(c.paras.length, c.id).toBeGreaterThanOrEqual(3);
        expect(c.quiz.length, c.id).toBe(3);
        for (const q of c.quiz) {
          expect(new Set(q.options).size, `${c.id}: ${q.q}`).toBe(4);
          expect(q.answer).toBeGreaterThanOrEqual(0);
          expect(q.answer).toBeLessThan(4);
        }
      }
    }
  });
});
