import { describe, it, expect } from 'vitest';
import { wrapWords } from './verseCard';

describe('verse picture', () => {
  it('lays words into lines that fit', () => {
    const measure = (s: string) => s.length * 10;
    const lines = wrapWords('You have a right to your work, but never to its fruits.', 200, measure);
    expect(lines.every((l) => measure(l) <= 200 || !l.includes(' '))).toBe(true);
    expect(lines.join(' ')).toBe('You have a right to your work, but never to its fruits.');
  });
  it('keeps a word longer than the line on its own line', () => {
    expect(wrapWords('a verylongwordindeed b', 50, (s) => s.length * 10)).toEqual(['a', 'verylongwordindeed', 'b']);
  });
});
