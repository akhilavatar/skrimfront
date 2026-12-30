/** Auto Wala — a shift's result in words, for the shared result panel, the score card and the clip. */
import type { ArcadeResult } from '../arcade/spec';
import type { TFn } from '../arcade/i18n';
import type { AutoLevel, Result } from './sim';

export function toArcade(t: TFn, l: AutoLevel, r: Result): ArcadeResult {
  const n = l.trips.length;
  if (!r.won) {
    const head = r.outcome === 'run' ? 'late' : r.outcome;
    return { won: false, stars: 0, score: 0, x: 999, headline: t(head), tip: t(`${head}Tip`), lines: [], cardLine: t(head), clipLabel: t('clipFail') };
  }
  const lines = [t('tripsLine', { a: r.fair, b: n }), t('onTimeLine', { a: r.onTime, b: n }), t('timeLine', { s: r.secs, p: l.par }), t('earnedLine', { n: r.earned })];
  if (r.extra > 0) lines.push(t('extraLine', { n: r.extra }));
  if (r.jolts) lines.push(t('joltLine', { n: r.jolts }));
  if (r.slips) lines.push(t('slipLine', { n: r.slips }));
  return { won: true, stars: r.stars, score: r.score, x: r.secs, headline: r.stars === 3 ? t('perfect') : t('won'), lines, cardLine: t('cardLine', { a: r.fair, b: n, n: r.earned }), clipLabel: t('clipWon') };
}
