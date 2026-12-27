/**
 * Awaaz Uchhal — Lambi Daud's level checker, run off the main thread so the
 * game never stops while the next stretches are checked. It only sends back
 * which seed each stretch uses (one small number each); the game builds the
 * stretch itself from that.
 */
import { ENDLESS_STRETCHES, endlessTryFor } from './generator';

self.onmessage = (e: MessageEvent<{ dateKey: string }>) => {
  const { dateKey } = e.data;
  for (let k = 0; k < ENDLESS_STRETCHES; k++) (self as unknown as Worker).postMessage({ k, t: endlessTryFor(dateKey, k) });
};
