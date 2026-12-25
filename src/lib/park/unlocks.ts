/** Gaadi Park Karo — something new every 10 spots, shown the first time you clear the spot before it. */
import type { TFn } from '../arcade/i18n';
import { PLACE_SIZE, thingsAt } from './maker';

export function unlockText(t: TFn, n: number): string | null {
  const place = Math.ceil(n / PLACE_SIZE), local = n - (place - 1) * PLACE_SIZE;
  if (local % 10 !== 0 || local >= PLACE_SIZE) return null;
  const a = thingsAt(place, local), b = thingsAt(place, local + 1);
  return b.length > a.length ? t('newThing', { w: t(`thing_${b[b.length - 1]}`) }) : null;
}
