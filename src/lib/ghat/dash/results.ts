/** Ghat Road Rider (road dash) — a ride's result in words, for the shared result panel, the score card and the clip. */
import type { ArcadeResult } from '../../arcade/spec';
import type { TFn } from '../../arcade/i18n';
import type { DashLevel, Result } from './sim';

export function toArcade(t: TFn, l: DashLevel, r: Result): ArcadeResult {
  if (!r.won) {
    const head = r.outcome === 'run' ? 'late' : r.outcome;
    return { won: false, stars: 0, score: 0, x: 999, headline: t(head), tip: t(`${head}Tip`), lines: [], cardLine: t(head), clipLabel: t('clipFail') };
  }
  const lines = [
    t('timeLine', { s: r.secs, p: l.par }),
    t('chaiLine', { n: r.chai, m: r.chaiOf }),
    t('nearLine', { n: r.near }),
    r.jolts ? t('joltLine', { n: r.jolts }) : t('noJolt'),
  ];
  if (l.oncomingLane >= 0 && r.wrongPct > 0) lines.push(t('wrongLine', { n: r.wrongPct }));
  return { won: true, stars: r.stars, score: r.score, x: r.secs, headline: r.stars === 3 ? t('perfect') : t('won'), lines, cardLine: t('cardLine', { s: r.secs, n: r.chai }), clipLabel: t('clipWon') };
}
