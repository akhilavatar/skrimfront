/**
 * UPI Scam Buster — round 10: easier to play for everyone, all switches in Settings.
 * - Vibration: a short buzz for a right answer, a double buzz for a wrong one (on unless switched off).
 * - Read aloud: the phone's own voice reads each message, in the player's language when the phone
 *   has that voice (on by default in Parents mode). No recordings, nothing downloaded.
 * - Less movement: no sliding, shaking or flying phone (on by default when the phone asks for reduced motion).
 * - Higher contrast: brighter text and stronger edges.
 */
import type { Lang } from './i18n';

const get = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k: string, on: boolean) => { try { localStorage.setItem(k, on ? '1' : '0'); } catch { /* ignore */ } };
const osReduced = () => { try { return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };

export const loadVibrate = () => get('scam_vibrate_v1') !== '0';
export const saveVibrate = (on: boolean) => set('scam_vibrate_v1', on);
/** Read aloud: what was chosen, or on in Parents mode when never chosen. */
export const loadReadAloud = (parents: boolean) => { const v = get('scam_read_v1'); return v === null ? parents : v === '1'; };
export const saveReadAloud = (on: boolean) => set('scam_read_v1', on);
export const loadLessMotion = () => { const v = get('scam_still_v1'); return v === null ? osReduced() : v === '1'; };
export const saveLessMotion = (on: boolean) => set('scam_still_v1', on);
export const loadContrast = () => get('scam_contrast_v1') === '1';
export const saveContrast = (on: boolean) => set('scam_contrast_v1', on);

/** The buzz pattern for an answer (milliseconds on, off, on). */
export const BUZZ = { right: [25], wrong: [60, 50, 60] } as const;
export function buzz(kind: 'right' | 'wrong') {
  if (!loadVibrate()) return;
  try { navigator.vibrate?.([...BUZZ[kind]]); } catch { /* not on this phone */ }
}

/** The voice language tag for a game language. */
export const VOICE_LANG: Record<Lang, string> = { en: 'en-IN', hi: 'hi-IN', te: 'te-IN', ta: 'ta-IN', kn: 'kn-IN' } as Record<Lang, string>;

/** Picks the phone's voice for a language: the exact tag, then the same language anywhere, then none. */
export function pickVoice<V extends { lang: string }>(voices: V[], lang: Lang): V | null {
  const tag = VOICE_LANG[lang] ?? 'en-IN', base = tag.slice(0, 2);
  return voices.find((v) => v.lang.replace('_', '-') === tag) ?? voices.find((v) => v.lang.toLowerCase().startsWith(base)) ?? null;
}

/** Reads text aloud with the phone's own voice; false when the phone can't. */
export function speak(text: string, lang: Lang, slow = false): boolean {
  try {
    const s = window.speechSynthesis;
    if (!s || typeof SpeechSynthesisUtterance === 'undefined') return false;
    s.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const voice = pickVoice(s.getVoices(), lang);
    u.lang = voice?.lang ?? VOICE_LANG[lang] ?? 'en-IN';
    if (voice) u.voice = voice;
    u.rate = slow ? 0.85 : 1;
    s.speak(u);
    return true;
  } catch { return false; }
}
export function stopSpeaking() { try { window.speechSynthesis?.cancel(); } catch { /* ignore */ } }

/** CSS for higher contrast: every faded white text and edge in the game becomes brighter. */
export const CONTRAST_CSS = '.scam-contrast [class*="text-white/"] { color: #ffffff !important }'
  + ' .scam-contrast [class*="border-white/"] { border-color: rgba(255,255,255,0.5) !important }'
  + ' .scam-contrast [class*="bg-white/5"] { background-color: rgba(255,255,255,0.12) !important }';
