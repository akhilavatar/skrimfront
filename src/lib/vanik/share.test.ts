import { describe, expect, it } from 'vitest';
import { botMove, chooseAction, GOOD_TRADER } from './bot';
import { act, newGame, pratishtha, scoreFor, type Action } from './sim';
import { getScenario } from './scenarios';
import { beatLink, framesOf, houseLine, readBeat, replay, SCORE_MAX, type GameLog } from './share';
import { rng } from './rng';

describe('Vanik round 10: sharing', () => {
  it('plays a game again from its moves to the very same end (for the time-lapse)', () => {
    for (const n of [3, 57, 412]) {
      const def = getScenario(n);
      let s = newGame(def);
      const log: GameLog = { helpers: [], moves: [] };
      const roll = rng(n);
      let guard = 0;
      while (!s.over && guard++ < 2000) {
        const a: Action = botMove(s) ?? chooseAction(s, GOOD_TRADER, roll);
        log.moves.push(a); s = act(s, a);
      }
      expect(s.over).toBe(true);
      const again = replay(def, log);
      expect(again.over).toBe(true);
      expect(scoreFor(again)).toBe(scoreFor(s));
      expect(pratishtha(again, 0)).toEqual(pratishtha(s, 0));
      expect(again.players.map((p) => p.routes)).toEqual(s.players.map((p) => p.routes));
      const frames = framesOf(def, log);
      expect(frames.length).toBeGreaterThan(def.turns);
      expect(frames[frames.length - 1].over).toBe(true);
      expect(houseLine(frames[frames.length - 1]).towns).toBe(s.players[0].served.length);
    }
  });

  it('a "beat my score" link opens the same scenario with a score in range', () => {
    expect(beatLink(42, 1234.6, 'https://x')).toBe('https://x/games/vanik?level=42&beat=1235');
    expect(beatLink('daily', 99_999, 'https://x')).toBe(`https://x/games/vanik?level=daily&beat=${SCORE_MAX}`);
    expect(readBeat('1235')).toBe(1235);
    expect(readBeat(String(SCORE_MAX + 1))).toBe(null);
    expect(readBeat('-5')).toBe(null);
    expect(readBeat('12.5')).toBe(null);
    expect(readBeat('<b>')).toBe(null);
    expect(readBeat(null)).toBe(null);
  });
});
