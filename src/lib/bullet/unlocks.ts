/** Bullet Train Sprint — something new every 10 stations, shown the first time you clear the station before it. */
import type { TFn } from '../arcade/i18n';
import { LINE_SIZE, thingsAt } from './maker';

export function unlockText(t: TFn, n: number): string | null {
  const l = Math.ceil(n / LINE_SIZE), local = n - (l - 1) * LINE_SIZE;
  if (local % 10 !== 0 || local >= LINE_SIZE) return null;
  const a = thingsAt(l, local), b = thingsAt(l, local + 1);
  return b.length > a.length ? t('newThing', { w: t(`thing_${b[b.length - 1]}`) }) : null;
}
