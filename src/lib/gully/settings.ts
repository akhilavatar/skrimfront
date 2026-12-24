/** Gully Cricket Super Over — picture quality and light mode, kept on the phone. */
export type Quality = 'auto' | 'low' | 'medium' | 'high';
const QK = 'gully_quality_v1', LK = 'gully_light_v1';
export function loadQuality(): Quality { try { const q = localStorage.getItem(QK) as Quality | null; return q && ['auto', 'low', 'medium', 'high'].includes(q) ? q : 'auto'; } catch { return 'auto'; } }
export function saveQuality(q: Quality) { try { localStorage.setItem(QK, q); } catch { /* ignore */ } }
/** Light mode: no confetti and no rain, easier on older phones. */
export function loadLight(): boolean { try { return localStorage.getItem(LK) === '1'; } catch { return false; } }
export function saveLight(on: boolean) { try { localStorage.setItem(LK, on ? '1' : '0'); } catch { /* ignore */ } }
