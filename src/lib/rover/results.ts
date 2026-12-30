/** Chandrayaan Rover Run — a drive's result in words, for the shared result panel, the score card and the clip. */
import type { ArcadeResult } from '../arcade/spec';
import type { TFn } from '../arcade/i18n';
import type { RoverLevel, Result } from './sim';

export function toArcade(t: TFn, l: RoverLevel, r: Result): ArcadeResult {
  if (!r.won) {
    const k = r.outcome === 'run' ? 'late' : r.outcome;
    return { won: false, stars: 0, score: 0, x: 999, headline: t(k), tip: t(`${k}Tip`), lines: [], cardLine: t(k), clipLabel: t('clipFail') };
  }
  const lines = [(r.samples === 1 ? t('samplesLineOne') : t('samplesLine', { n: r.samples })), t('batteryLine', { n: r.batteryLeft }), t('metresLine', { n: r.metres }), t('timeLine', { s: r.secs, p: l.par })];
  if (r.bumps) lines.push(t('bumpLine', { n: r.bumps }));
  return { won: true, stars: r.stars, score: r.score, x: r.secs, headline: r.stars === 3 ? t('perfect') : t('won'), lines, cardLine: t('cardLine', { n: r.samples, s: r.secs }), clipLabel: t('clipWon') };
}
