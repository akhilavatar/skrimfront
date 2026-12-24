import { describe, expect, it } from 'vitest';
import { beatLink, readBeat } from './share';
import { newState, step, type Input } from './engine';
import { getLevel } from './levels';
import { botInput } from './solver';

describe('Dharmakshetra sharing', () => {
  it('a challenge link opens the same level with the score to beat, and bad numbers are ignored', () => {
    expect(beatLink(57, 1234, 'https://x')).toBe('https://x/games/dharmakshetra?level=57&beat=1234');
    expect(beatLink('daily', 99999, 'https://x')).toBe('https://x/games/dharmakshetra?level=daily&beat=3000');
    expect(readBeat('812')).toBe(812);
    expect(readBeat('-3')).toBeNull();
    expect(readBeat('abc')).toBeNull();
    expect(readBeat(null)).toBeNull();
  });
  it('a battle played again from its inputs ends the same way (so the replay clip shows what happened)', () => {
    const l = getLevel(9);
    const a = newState(l), inputs: Input[] = [];
    while (a.status === 'playing' && a.t < l.time) { const i = botInput(a, l); inputs.push(i); step(a, l, i); a.events.length = 0; }
    const b = newState(l);
    for (const i of inputs) { step(b, l, i); b.events.length = 0; }
    expect(b.status).toBe(a.status);
    expect(b.hero.hp).toBe(a.hero.hp);
    expect(b.defeated).toBe(a.defeated);
  });
});
