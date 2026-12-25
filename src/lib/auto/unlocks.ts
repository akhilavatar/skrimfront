/** Auto Wala — something new every 10 shifts, shown the first time you clear the shift before it. */
import type { TFn } from '../arcade/i18n';
import { CITY_SIZE, thingsAt } from './maker';

export function unlockText(t: TFn, n: number): string | null {
  const city = Math.ceil(n / CITY_SIZE), local = n - (city - 1) * CITY_SIZE;
  if (local % 10 !== 0 || local >= CITY_SIZE) return null;
  const a = thingsAt(city, local), b = thingsAt(city, local + 1);
  return b.length > a.length ? t('newThing', { w: t(`thing_${b[b.length - 1]}`) }) : null;
}
