/** Bullet Train Sprint — a run's result in words, for the shared result panel, the score card and the clip. */
import type { ArcadeResult } from '../arcade/spec';
import type { TFn } from '../arcade/i18n';
import type { LineDef, Result } from './sim';

export function toArcade(t: TFn, l: LineDef, r: Result): ArcadeResult {
  const m = (n: number) => n.toFixed(n < 10 ? 2 : 1);
  if (!r.won) {
    const head = r.outcome === 'red' ? 'redFail' : r.outcome === 'speed' ? 'speedFail' : r.outcome === 'late' ? 'late' : 'over';
    const tip = r.outcome === 'red' ? 'redTip' : r.outcome === 'speed' ? 'speedTip' : r.outcome === 'late' ? 'lateTip' : 'overTip';
    return { won: false, stars: 0, score: 0, x: 10, headline: t(head), tip: t(tip), lines: [], cardLine: t(head), clipLabel: t('clipFail') };
  }
  const lines = [
    t('fromMark', { n: m(r.worst) }),
    t('timeLine', { s: r.secs, p: l.par }),
    r.spills ? t('spills', { n: r.spills }) : t('noSpill'),
  ];
  return { won: true, stars: r.stars, score: r.score, x: Math.min(10, r.worst), headline: r.worst <= 1 ? t('perfect') : t('won'), lines, cardLine: t('cardLine', { n: m(r.worst) }), clipLabel: r.worst <= 1 ? t('clipWon') : t('cardLine', { n: m(r.worst) }) };
}
