/** Sanjeevani — settings kept on this device: music, calm mode and picture quality. */
export type Quality = 'auto' | 'low' | 'medium' | 'high';
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };
export const loadMusic = () => get('sanj_music') !== '0';
export const saveMusic = (on: boolean) => set('sanj_music', on ? '1' : '0');
/** Calm mode: no sudden sounds, no shaking, softer Khokhle sounds and gentler music. The game plays the same. */
export const loadCalm = () => get('sanj_calm') === '1';
export const saveCalm = (on: boolean) => set('sanj_calm', on ? '1' : '0');
export const loadQuality = (): Quality => { const q = get('sanj_quality'); return q === 'low' || q === 'medium' || q === 'high' ? q : 'auto'; };
export const saveQuality = (q: Quality) => set('sanj_quality', q);
export const ageSeen = () => get('sanj_age_ok') === '1';
export const markAgeSeen = () => set('sanj_age_ok', '1');
