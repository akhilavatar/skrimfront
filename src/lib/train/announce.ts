/**
 * Local Train Rush — station announcements made in code: the phone's own
 * voice (the browser's speech) says the next station and "please stand
 * clear of the doors", in the game's language. No sound files and nothing
 * sent anywhere. Phones without a voice for the language stay quiet.
 */
import type { Lang } from '../awaaz/i18n';

const VOICE_LANG: Record<string, string> = { en: 'en-IN', hi: 'hi-IN', te: 'te-IN', ta: 'ta-IN', kn: 'kn-IN' };
export const canAnnounce = () => typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
export function announce(text: string, lang: Lang) {
  if (!canAnnounce()) return;
  try {
    const want = VOICE_LANG[lang] ?? 'en-IN';
    const voices = window.speechSynthesis.getVoices();
    const voice = voices.find((v) => v.lang === want) ?? voices.find((v) => v.lang.startsWith(want.slice(0, 2)));
    if (!voice && lang !== 'en') return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = want; if (voice) u.voice = voice;
    u.rate = 0.95; u.volume = 0.8;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  } catch { /* no voice: stay quiet */ }
}
export function stopAnnouncing() { try { if (canAnnounce()) window.speechSynthesis.cancel(); } catch { /* ignore */ } }
