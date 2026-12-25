/** Gaganyaan Docking — a docking's result in words, for the shared result panel, the score card and the clip. */
import type { ArcadeResult } from '../arcade/spec';
import type { TFn } from '../arcade/i18n';
import type { DockLevel, Result } from './sim';

export function toArcade(t: TFn, l: DockLevel, r: Result): ArcadeResult {
  if (!r.won) {
    const k = r.outcome === 'run' ? 'late' : r.outcome;
    return { won: false, stars: 0, score: 0, x: 999, headline: t(k), tip: t(`${k}Tip`), lines: [], cardLine: t(k), clipLabel: t('clipFail') };
  }
  const lines = [t('speedLine', { n: r.speedCm }), t('centreLine', { n: r.offCm }), t('fuelLine', { n: r.fuelLeft }), t('timeLine', { s: r.secs, p: l.par })];
  return { won: true, stars: r.stars, score: r.score, x: r.speedCm, headline: r.stars === 3 ? t('perfect') : t('won'), lines, cardLine: t('cardLine', { n: r.speedCm }), clipLabel: t('clipWon') };
}
