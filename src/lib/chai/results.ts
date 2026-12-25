/** Chai Tapri Tycoon — a rush hour's result in words, for the shared result panel, the score card and the clip. */
import type { ArcadeResult } from '../arcade/spec';
import type { TFn } from '../arcade/i18n';
import type { ChaiLevel, Result } from './sim';

export function toArcade(t: TFn, _l: ChaiLevel, r: Result): ArcadeResult {
  const lines = [t('servedLine', { a: r.served, b: r.total }), t('perfectLine', { n: r.perfect }), t('earnedLine', { n: r.earned })];
  if (r.left) lines.push(t('leftLine', { n: r.left }));
  if (r.misses) lines.push(t('missLine', { n: r.misses }));
  if (!r.won) return { won: false, stars: 0, score: 0, x: r.earned, headline: t('short'), tip: t('shortTip'), lines, cardLine: t('cardLine', { a: r.served, b: r.total, n: r.perfect }), clipLabel: t('clipFail') };
  return { won: true, stars: r.stars, score: r.score, x: r.earned, headline: r.stars === 3 ? t('perfect') : t('won'), lines, cardLine: t('cardLine', { a: r.served, b: r.total, n: r.perfect }), clipLabel: t('clipWon') };
}
