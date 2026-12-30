/** Gully Cricket Super Over — picture quality and light mode, kept on the phone. */
export type Quality = 'auto' | 'low' | 'medium' | 'high';
const QK = 'gully_quality_v1', LK = 'gully_light_v1';
export function loadQuality(): Quality { try { const q = localStorage.getItem(QK) as Quality | null; return q && ['auto', 'low', 'medium', 'high'].includes(q) ? q : 'auto'; } catch { return 'auto'; } }
export function saveQuality(q: Quality) { try { localStorage.setItem(QK, q); } catch { /* ignore */ } }
/** Light mode: no confetti and no rain, easier on older phones. */
export function loadLight(): boolean { try { return localStorage.getItem(LK) === '1'; } catch { return false; } }
export function saveLight(on: boolean) { try { localStorage.setItem(LK, on ? '1' : '0'); } catch { /* ignore */ } }

/** Round 2: a little buzz on a hit, a six and a wicket (phones that can), on unless turned off. */
const VK = 'gully_vibe_v1', HK = 'gully_lefty_v1', RK = 'gully_ring_v1';
export function loadVibe(): boolean { try { return localStorage.getItem(VK) !== '0'; } catch { return true; } }
export function saveVibe(on: boolean) { try { localStorage.setItem(VK, on ? '1' : '0'); } catch { /* ignore */ } }
/** Bat left-handed: the whole lane is drawn the other way round (early then goes right). */
export function loadLefty(): boolean { try { return localStorage.getItem(HK) === '1'; } catch { return false; } }
export function saveLefty(on: boolean) { try { localStorage.setItem(HK, on ? '1' : '0'); } catch { /* ignore */ } }
/** The timing ring that closes on the ball as it comes in; on unless turned off. */
export function loadRing(): boolean { try { return localStorage.getItem(RK) !== '0'; } catch { return true; } }
export function saveRing(on: boolean) { try { localStorage.setItem(RK, on ? '1' : '0'); } catch { /* ignore */ } }
/** A short buzz, if the phone can and the player hasn't turned it off. */
export function buzz(pattern: number | number[]) {
  try { if (loadVibe() && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(pattern); } catch { /* ignore */ }
}
/** Phones and tablets (a finger, not a mouse): the help talks about taps, not keys. */
export function isTouch(): boolean {
  try { return !!window.matchMedia?.('(pointer: coarse)').matches; } catch { return false; }
}
