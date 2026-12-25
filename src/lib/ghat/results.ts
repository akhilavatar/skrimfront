/** Ghat Road Rider — a ride's result in words, for the shared result panel, the score card and the clip. */
import type { ArcadeResult } from '../arcade/spec';
import type { TFn } from '../arcade/i18n';
import type { Result, RoadLevel } from '../road/sim';

export function toArcade(t: TFn, l: RoadLevel, r: Result): ArcadeResult {
  if (!r.won) {
    const head = r.outcome === 'run' ? 'late' : r.outcome;
    return { won: false, stars: 0, score: 0, x: 999, headline: t(head), tip: t(`${head}Tip`), lines: [], cardLine: t(head), clipLabel: t('clipFail') };
  }
  const lines = [
    t('timeLine', { s: r.secs, p: l.par }),
    t('leftLine', { n: r.left }),
    r.jolts ? t('joltLine', { n: r.jolts }) : t('noJolt'),
  ];
  if (r.blind) lines.push(t('blindLine', { n: r.blind }));
  if (r.slides) lines.push(t('slideLine'));
  const perfect = r.stars === 3;
  return { won: true, stars: r.stars, score: r.score, x: r.secs, headline: perfect ? t('perfect') : t('won'), lines, cardLine: t('cardLine', { s: r.secs, n: r.left }), clipLabel: t('clipWon') };
}
