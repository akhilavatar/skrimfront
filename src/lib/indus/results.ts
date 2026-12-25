/** Indus Seal Decoder — a puzzle's result in words, for the shared result panel, the score card and the clip. */
import type { ArcadeResult } from '../arcade/spec';
import type { TFn } from '../arcade/i18n';
import type { IndusLevel, Result } from './sim';

export function toArcade(t: TFn, l: IndusLevel, r: Result): ArcadeResult {
  if (!r.won) return { won: false, stars: 0, score: 0, x: 9999, headline: t('late'), tip: t('lateTip'), lines: [], cardLine: t('late'), clipLabel: t('clipFail') };
  const lines = [t('timeLine', { s: r.secs, p: l.par })];
  if (r.hints) lines.push(t('hintsLine', { n: r.hints }));
  if (r.wrong) lines.push(t('wrongLine', { n: r.wrong }));
  return { won: true, stars: r.stars, score: r.score, x: r.secs, headline: r.stars === 3 ? t('perfect') : t('won'), lines, cardLine: t('cardLine', { s: r.secs }), clipLabel: t('clipWon') };
}
