/** Ghat Road Rider (road dash) — something new on the road, shown the first time you clear the ride before it turns up (region 1). */
import type { TFn } from '../../arcade/i18n';
import { REGION_SIZE, THINGS } from './maker';

export function unlockText(t: TFn, n: number): string | null {
  const region = Math.ceil(n / REGION_SIZE), local = n - (region - 1) * REGION_SIZE;
  if (region !== 1) return null;
  const next = THINGS.find(([at]) => at === local + 1);
  return next ? t('newThing', { w: t(`thing_${next[1]}`) }) : null;
}
