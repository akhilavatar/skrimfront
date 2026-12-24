import { describe, expect, it } from 'vitest';
import { puzzleLink, readPuzzle, resultLine } from './share';

describe('Vikram aur Betaal sharing', () => {
  it('shows the result and streak, never the answer', () => {
    expect(resultLine(42, true, false, 7)).toBe('🌙 Betaal 42 ✅ 🔥7');
    expect(resultLine(42, false, true, 7)).toBe('🌙 Betaal 42 🛡️ 🔥7');
    expect(resultLine(9, false, false, 0)).toBe('🌙 Betaal 9 ❌');
  });
  it('makes and reads puzzle links, refusing bad numbers', () => {
    expect(puzzleLink(1234, 'https://x.in')).toBe('https://x.in/games/betaal?puzzle=1234');
    expect(readPuzzle('1234')).toBe(1234);
    expect(readPuzzle('0')).toBe(null);
    expect(readPuzzle('10001')).toBe(null);
    expect(readPuzzle('12.5')).toBe(null);
    expect(readPuzzle(null)).toBe(null);
  });
});
