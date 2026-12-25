/** Gaganyaan Docking — something new every 10 dockings, shown the first time you finish the docking before it. */
import type { TFn } from '../arcade/i18n';
import { PLACE_SIZE, thingsAt } from './maker';

export function unlockText(t: TFn, n: number): string | null {
  const mission = Math.ceil(n / PLACE_SIZE), local = n - (mission - 1) * PLACE_SIZE;
  if (local % 10 !== 0 || local >= PLACE_SIZE) return null;
  const a = thingsAt(mission, local), b = thingsAt(mission, local + 1);
  return b.length > a.length ? t('newThing', { w: t(`thing_${b[b.length - 1]}`) }) : null;
}
