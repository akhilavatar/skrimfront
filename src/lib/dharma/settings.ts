/** Dharmakshetra — picture quality, fewer effects and music, kept on the phone. */
export type Quality = 'auto' | 'low' | 'medium' | 'high';
const QK = 'dharma_quality_v1', LK = 'dharma_light_v1', MK = 'dharma_music_v1', GK = 'dharma_guide_done_v1';
export function loadQuality(): Quality { try { const q = localStorage.getItem(QK) as Quality | null; return q && ['auto', 'low', 'medium', 'high'].includes(q) ? q : 'auto'; } catch { return 'auto'; } }
export function saveQuality(q: Quality) { try { localStorage.setItem(QK, q); } catch { /* ignore */ } }
/** Fewer effects: no confetti and no rising light, easier on older phones. */
export function loadLight(): boolean { try { return localStorage.getItem(LK) === '1'; } catch { return false; } }
export function saveLight(on: boolean) { try { localStorage.setItem(LK, on ? '1' : '0'); } catch { /* ignore */ } }
export function loadMusic(): boolean { try { return localStorage.getItem(MK) !== '0'; } catch { return true; } }
export function saveMusic(on: boolean) { try { localStorage.setItem(MK, on ? '1' : '0'); } catch { /* ignore */ } }
export function guideDone(): boolean { try { return localStorage.getItem(GK) === '1'; } catch { return true; } }
export function markGuideDone() { try { localStorage.setItem(GK, '1'); } catch { /* ignore */ } }
