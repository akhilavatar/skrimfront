import { describe, expect, it } from 'vitest';
import { beatLink, bestShot, duelCode, duelLevel, duelLink, duelWinner, readBeat, readDuel } from './share';
import { check } from './checker';

const shot = (hit: any, from: number) => ({ res: { hit, points: 0, impact: { x: 0, y: 0 }, fish: 0, eyeDist: 1 }, from, land: from + 0.4 });

describe('Swayamvar Teer sharing and duels', () => {
  it('beat-my-shot links carry the level and a safe score', () => {
    expect(beatLink(42, 310.4, 'https://x')).toBe('https://x/games/teer?level=42&beat=310');
    expect(beatLink('daily', 5000, 'https://x')).toBe('https://x/games/teer?level=daily&beat=1000');
    expect(readBeat('250')).toBe(250);
    expect(readBeat('2000')).toBeNull();
    expect(readBeat('abc')).toBeNull();
    expect(readBeat(null)).toBeNull();
  });

  it('a duel link round-trips, and bad links are refused', () => {
    const code = duelCode(12345, [300, 0, 1000]);
    expect(code).toBe('12345.300-0-1000');
    expect(readDuel(code)).toEqual({ seed: 12345, scores: [300, 0, 1000] });
    expect(readDuel('12345.300-0')).toBeNull();
    expect(readDuel('12345.300-0-1001')).toBeNull();
    expect(readDuel('<script>')).toBeNull();
    expect(duelLink(7, [1, 2, 3], 'https://x')).toBe('https://x/games/teer?duel=7.1-2-3');
  });

  it('both players get the same 3 winnable levels, harder each round', () => {
    for (let r = 1; r <= 3; r++) {
      expect(duelLevel(99, r)).toEqual(duelLevel(99, r));
      expect(check(duelLevel(99, r)).ok).toBe(true);
    }
    expect(duelLevel(99, 3).fish[0].length).toBeLessThanOrEqual(duelLevel(99, 1).fish[0].length);
  });

  it('best of 3 counts rounds won, not total points', () => {
    expect(duelWinner([300, 200, 0], [250, 100, 900])).toBe('a');
    expect(duelWinner([0, 0, 1000], [10, 10, 0])).toBe('b');
    expect(duelWinner([100, 100, 100], [100, 100, 100])).toBe('tie');
  });

  it('the clip shows the best arrow', () => {
    expect(bestShot([])).toBeNull();
    expect(bestShot([shot('miss', 1), shot('eye', 3), shot('head', 5)])!.from).toBe(3);
  });
});
