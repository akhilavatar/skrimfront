/** Gaadi Park Karo — a park's result in words, for the shared result panel, the score card and the clip. */
import type { ArcadeResult } from '../arcade/spec';
import type { TFn } from '../arcade/i18n';
import type { ParkLevel, Result } from './sim';

export function toArcade(t: TFn, l: ParkLevel, r: Result, touched = -1): ArcadeResult {
  if (!r.won) {
    if (r.outcome === 'touch') {
      const what = touched >= 0 ? t(`ob_${l.obstacles[touched].kind}`) : t('ob_car');
      return { won: false, stars: 0, score: 0, x: 999, headline: t('touch', { w: what }), tip: t('touchTip'), lines: [], cardLine: t('clipFail'), clipLabel: t('clipFail') };
    }
    return { won: false, stars: 0, score: 0, x: 999, headline: t('late'), tip: t('lateTip'), lines: [], cardLine: t('late'), clipLabel: t('clipFail') };
  }
  const lines = [t('cmLine', { n: r.cm }), t('timeLine', { s: r.secs, p: l.par }), t('movesLine', { n: r.moves })];
  if (r.hard) lines.push(t('hardLine', { n: r.hard }));
  return { won: true, stars: r.stars, score: r.score, x: r.cm, headline: r.stars === 3 ? t('perfect') : t('won'), lines, cardLine: t('cardLine', { n: r.cm }), clipLabel: t('clipWon') };
}
