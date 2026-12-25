/** Ghat Road Rider — something new every 10 rides, shown the first time you clear the ride before it. */
import type { TFn } from '../arcade/i18n';
import { ROUTE_SIZE, thingsAt } from './maker';

export function unlockText(t: TFn, n: number): string | null {
  const route = Math.ceil(n / ROUTE_SIZE), local = n - (route - 1) * ROUTE_SIZE;
  if (local % 10 !== 0 || local >= ROUTE_SIZE) return null;
  const a = thingsAt(route, local), b = thingsAt(route, local + 1);
  return b.length > a.length ? t('newThing', { w: t(`thing_${b[b.length - 1]}`) }) : null;
}
