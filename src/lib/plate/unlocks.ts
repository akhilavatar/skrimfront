/**
 * Shaadi Plate Stack — something new every 10 plates: a new dish on the
 * buffet, or someone new in the hall. Shown the first time you finish the
 * plate before it.
 */
import { dishOf } from './dishes';
import { bumpersAt, poolAt, WEDDING_SIZE } from './maker';

export type Unlock = { kind: 'dish'; name: string; veg: boolean } | { kind: 'hall'; who: string } | null;
const WHO: Record<string, string> = { kid: 'Running kids', waiter: 'A waiter with a tray', aunty: 'An aunty with one more sweet', photographer: 'The photographer stepping back', dancer: 'The dance floor', drummer: 'The dhol player', cousin: 'The cousin who films everything', step: 'The mandapam step' };

/** What opens after finishing plate n (overall), if anything. */
export function unlockAfter(n: number): Unlock {
  const w = Math.ceil(n / WEDDING_SIZE), local = n - (w - 1) * WEDDING_SIZE;
  if (local % 10 !== 0 || local >= WEDDING_SIZE) return null;
  const now = poolAt(w, local), next = poolAt(w, local + 1);
  if (next.length > now.length) { const d = dishOf(next[next.length - 1]); return { kind: 'dish', name: d.name, veg: d.veg }; }
  const b0 = bumpersAt(w, local), b1 = bumpersAt(w, local + 1);
  if (b1.length > b0.length) return { kind: 'hall', who: WHO[b1[b1.length - 1]] ?? b1[b1.length - 1] };
  return null;
}
export const whoName = (who: string) => WHO[who] ?? who;
