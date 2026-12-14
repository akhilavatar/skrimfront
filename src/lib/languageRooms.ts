/**
 * Language Rooms: the 22 scheduled languages of India plus 28 major world
 * languages (50 total). Each room holds REAL Vibes whose creator chose that
 * language in the New Vibe composer (`creatorLanguage` on the backend).
 * No counts or people are invented here — rooms only carry static names.
 */
export interface LanguageRoom {
  /** Stored on each Vibe as `creatorLanguage`. */
  code: string;
  /** English name. */
  name: string;
  /** The language's own name for itself. */
  nativeName: string;
  flag: string;
  group: 'india' | 'world';
}

export const LANGUAGE_ROOMS: LanguageRoom[] = [
  // ── 22 scheduled languages of India ──
  { code: 'as', name: 'Assamese', nativeName: 'অসমীয়া', flag: '🇮🇳', group: 'india' },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা', flag: '🇮🇳', group: 'india' },
  { code: 'brx', name: 'Bodo', nativeName: 'बड़ो', flag: '🇮🇳', group: 'india' },
  { code: 'doi', name: 'Dogri', nativeName: 'डोगरी', flag: '🇮🇳', group: 'india' },
  { code: 'gu', name: 'Gujarati', nativeName: 'ગુજરાતી', flag: '🇮🇳', group: 'india' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', flag: '🇮🇳', group: 'india' },
  { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ', flag: '🇮🇳', group: 'india' },
  { code: 'ks', name: 'Kashmiri', nativeName: 'کٲشُر', flag: '🇮🇳', group: 'india' },
  { code: 'kok', name: 'Konkani', nativeName: 'कोंकणी', flag: '🇮🇳', group: 'india' },
  { code: 'mai', name: 'Maithili', nativeName: 'मैथिली', flag: '🇮🇳', group: 'india' },
  { code: 'ml', name: 'Malayalam', nativeName: 'മലയാളം', flag: '🇮🇳', group: 'india' },
  { code: 'mni', name: 'Manipuri', nativeName: 'মণিপুরী', flag: '🇮🇳', group: 'india' },
  { code: 'mr', name: 'Marathi', nativeName: 'मराठी', flag: '🇮🇳', group: 'india' },
  { code: 'ne', name: 'Nepali', nativeName: 'नेपाली', flag: '🇮🇳', group: 'india' },
  { code: 'or', name: 'Odia', nativeName: 'ଓଡ଼ିଆ', flag: '🇮🇳', group: 'india' },
  { code: 'pa', name: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', flag: '🇮🇳', group: 'india' },
  { code: 'sa', name: 'Sanskrit', nativeName: 'संस्कृतम्', flag: '🇮🇳', group: 'india' },
  { code: 'sat', name: 'Santali', nativeName: 'ᱥᱟᱱᱛᱟᱲᱤ', flag: '🇮🇳', group: 'india' },
  { code: 'sd', name: 'Sindhi', nativeName: 'سنڌي', flag: '🇮🇳', group: 'india' },
  { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்', flag: '🇮🇳', group: 'india' },
  { code: 'te', name: 'Telugu', nativeName: 'తెలుగు', flag: '🇮🇳', group: 'india' },
  { code: 'ur', name: 'Urdu', nativeName: 'اردو', flag: '🇮🇳', group: 'india' },
  // ── 28 major world languages ──
  { code: 'en', name: 'English', nativeName: 'English', flag: '🇬🇧', group: 'world' },
  { code: 'es', name: 'Spanish', nativeName: 'Español', flag: '🇪🇸', group: 'world' },
  { code: 'fr', name: 'French', nativeName: 'Français', flag: '🇫🇷', group: 'world' },
  { code: 'de', name: 'German', nativeName: 'Deutsch', flag: '🇩🇪', group: 'world' },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português', flag: '🇵🇹', group: 'world' },
  { code: 'it', name: 'Italian', nativeName: 'Italiano', flag: '🇮🇹', group: 'world' },
  { code: 'nl', name: 'Dutch', nativeName: 'Nederlands', flag: '🇳🇱', group: 'world' },
  { code: 'ru', name: 'Russian', nativeName: 'Русский', flag: '🇷🇺', group: 'world' },
  { code: 'uk', name: 'Ukrainian', nativeName: 'Українська', flag: '🇺🇦', group: 'world' },
  { code: 'pl', name: 'Polish', nativeName: 'Polski', flag: '🇵🇱', group: 'world' },
  { code: 'tr', name: 'Turkish', nativeName: 'Türkçe', flag: '🇹🇷', group: 'world' },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', flag: '🇸🇦', group: 'world' },
  { code: 'fa', name: 'Persian', nativeName: 'فارسی', flag: '🇮🇷', group: 'world' },
  { code: 'he', name: 'Hebrew', nativeName: 'עברית', flag: '🇮🇱', group: 'world' },
  { code: 'zh', name: 'Chinese', nativeName: '中文', flag: '🇨🇳', group: 'world' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語', flag: '🇯🇵', group: 'world' },
  { code: 'ko', name: 'Korean', nativeName: '한국어', flag: '🇰🇷', group: 'world' },
  { code: 'id', name: 'Indonesian', nativeName: 'Bahasa Indonesia', flag: '🇮🇩', group: 'world' },
  { code: 'ms', name: 'Malay', nativeName: 'Bahasa Melayu', flag: '🇲🇾', group: 'world' },
  { code: 'th', name: 'Thai', nativeName: 'ไทย', flag: '🇹🇭', group: 'world' },
  { code: 'vi', name: 'Vietnamese', nativeName: 'Tiếng Việt', flag: '🇻🇳', group: 'world' },
  { code: 'fil', name: 'Filipino', nativeName: 'Filipino', flag: '🇵🇭', group: 'world' },
  { code: 'sw', name: 'Swahili', nativeName: 'Kiswahili', flag: '🇰🇪', group: 'world' },
  { code: 'el', name: 'Greek', nativeName: 'Ελληνικά', flag: '🇬🇷', group: 'world' },
  { code: 'sv', name: 'Swedish', nativeName: 'Svenska', flag: '🇸🇪', group: 'world' },
  { code: 'ro', name: 'Romanian', nativeName: 'Română', flag: '🇷🇴', group: 'world' },
  { code: 'hu', name: 'Hungarian', nativeName: 'Magyar', flag: '🇭🇺', group: 'world' },
  { code: 'cs', name: 'Czech', nativeName: 'Čeština', flag: '🇨🇿', group: 'world' },
];

const ROOM_BY_CODE = new Map(LANGUAGE_ROOMS.map((r) => [r.code, r]));
export const getLanguageRoom = (code: string | null | undefined) =>
  (code ? ROOM_BY_CODE.get(code) : undefined);

/** The language last picked in the New Vibe composer (pins that room first). */
const PREFERRED_KEY = 'skrimchat_vibe_language';
export function getPreferredLanguage(): string {
  try {
    const saved = localStorage.getItem(PREFERRED_KEY);
    if (saved && ROOM_BY_CODE.has(saved)) return saved;
  } catch { /* storage unavailable */ }
  const nav = typeof navigator !== 'undefined' ? navigator.languages || [navigator.language] : [];
  for (const tag of nav) {
    const base = String(tag || '').toLowerCase().split('-')[0];
    if (ROOM_BY_CODE.has(base)) return base;
  }
  return 'en';
}
export function setPreferredLanguage(code: string): void {
  try { localStorage.setItem(PREFERRED_KEY, code); } catch { /* ignore */ }
}

/** "Your language" first, then Indian languages, then world languages. */
export function orderedLanguageRooms(preferred: string): LanguageRoom[] {
  const mine = ROOM_BY_CODE.get(preferred);
  const rest = LANGUAGE_ROOMS.filter((r) => r.code !== preferred);
  return mine ? [mine, ...rest] : rest;
}
