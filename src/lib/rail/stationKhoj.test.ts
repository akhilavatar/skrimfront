import { describe, expect, it } from 'vitest';
import type { StationGame } from '../railApi';
import { tr } from './i18n';
import { arrow, clueText, shareText } from './stationKhoj';

const t = (k: string, v?: Record<string, string | number>) => tr('en', k, v);
const game: StationGame = {
  day: '2026-12-31', nextAtMs: 0, maxGuesses: 5, over: true, solved: true, clues: [], stats: { played: 1, solved: 1, streak: 1, best: 1 },
  guesses: [{ code: 'A', name: 'Delhi', right: false, km: 1500, heading: 'S' }, { code: 'B', name: 'Chennai', right: false, km: 150, heading: 'N' }, { code: 'C', name: 'Nellore', right: true, km: 0, heading: null }],
  answer: { code: 'C', name: 'Nellore', state: null, lat: 0, lon: 0, trains: 3 },
};

describe('Station Khoj', () => {
  it('writes every kind of clue', () => {
    const all = [clueText(t, { kind: 'trains', n: 12, side: 'south' }), clueText(t, { kind: 'nearest', km: 52, heading: 'N' }), clueText(t, { kind: 'state', state: 'Telangana' }), clueText(t, { kind: 'letters', first: 'K', length: 7 }), clueText(t, { kind: 'neighbours', names: ['X', 'Y'] }), clueText(t, { kind: 'neighbours', names: ['X'] })];
    for (const s of all) { expect(s.length).toBeGreaterThan(5); expect(s).not.toMatch(/[{}]|_/); }
    expect(new Set(all).size).toBe(6);
  });
  it('shares a result without giving the station away', () => {
    const s = shareText(t, game, '31 Dec');
    expect(s).toContain('3/5');
    expect(s).toContain('🟥🟧🚉');
    expect(s).not.toMatch(/Nellore|Delhi|Chennai/);
    expect(shareText(t, { ...game, solved: false }, '31 Dec')).toContain('X/5');
  });
  it('points an arrow the right way', () => { expect(arrow('NE')).toBe('↗️'); expect(arrow(null)).toBe(''); });
});
