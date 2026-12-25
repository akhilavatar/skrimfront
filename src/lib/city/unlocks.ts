/** Bharat 2047 City Builder — something new every 10 cities, shown the first time you finish the city before it. */
import type { TFn } from '../arcade/i18n';
import { PLACE_SIZE, thingsAt } from './maker';

export function unlockText(t: TFn, n: number): string | null {
  const region = Math.ceil(n / PLACE_SIZE), local = n - (region - 1) * PLACE_SIZE;
  if (local % 10 !== 0 || local >= PLACE_SIZE) return null;
  const a = thingsAt(region, local), b = thingsAt(region, local + 1);
  return b.length > a.length ? t('newThing', { w: t(`thing_${b[b.length - 1]}`) }) : null;
}
