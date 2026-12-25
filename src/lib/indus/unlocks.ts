/** Indus Seal Decoder — something new every 10 puzzles, shown the first time you solve the puzzle before it. */
import type { TFn } from '../arcade/i18n';
import { PLACE_SIZE, thingsAt } from './maker';

export function unlockText(t: TFn, n: number): string | null {
  const world = Math.ceil(n / PLACE_SIZE), local = n - (world - 1) * PLACE_SIZE;
  if (local % 10 !== 0 || local >= PLACE_SIZE) return null;
  const a = thingsAt(world, local), b = thingsAt(world, local + 1);
  return b.length > a.length ? t('newThing', { w: t(`thing_${b[b.length - 1]}`) }) : null;
}
