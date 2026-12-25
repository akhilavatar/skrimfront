/** Chai Tapri Tycoon — something new every 10 rush hours, shown the first time you clear the rush before it. */
import type { TFn } from '../arcade/i18n';
import { DRINKS, SNACKS } from './sim';
import { PLACE_SIZE, thingsAt, type Thing } from './maker';

const nameOf = (t: TFn, x: Thing) => (typeof x === 'string' ? t(`thing_${x}`) : 'drink' in x ? t(`d_${DRINKS[x.drink].id}`) : t(`sn_${SNACKS[x.snack]}`));
export function unlockText(t: TFn, n: number): string | null {
  const place = Math.ceil(n / PLACE_SIZE), local = n - (place - 1) * PLACE_SIZE;
  if (local % 10 !== 0 || local >= PLACE_SIZE) return null;
  const a = thingsAt(place, local), b = thingsAt(place, local + 1);
  return b.length > a.length ? t('newThing', { w: nameOf(t, b[b.length - 1]) }) : null;
}
