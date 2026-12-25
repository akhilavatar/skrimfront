/** Bharat 2047 City Builder — a city's result in words, for the shared result panel, the score card and the clip. */
import type { ArcadeResult } from '../arcade/spec';
import type { TFn } from '../arcade/i18n';
import type { CityLevel, Result } from './sim';

export function toArcade(t: TFn, _l: CityLevel, r: Result): ArcadeResult {
  if (!r.won) return { won: false, stars: 0, score: 0, x: 0, headline: t('late'), tip: t('lateTip'), lines: [], cardLine: t('late'), clipLabel: t('late') };
  const lines = [t('totalLine', { n: r.total, p: r.target }), t('catLine', { a: r.cats.travel, b: r.cats.air, c: r.cats.water, d: r.cats.happy }), t('homesLine', { n: r.cats.homes })];
  return { won: true, stars: r.stars, score: r.score, x: Math.max(0, r.total), headline: r.total > r.target ? t('beyond') : r.total === r.target ? t('perfect') : t('won'), lines, cardLine: t('cardLine', { n: r.total }), clipLabel: t('won') };
}
