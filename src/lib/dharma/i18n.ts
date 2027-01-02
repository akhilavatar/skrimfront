/**
 * Sanatana Dharma round 6: the Yuga Yatra's own labels in Hindi, Telugu,
 * Tamil and Kannada, and the Sanskrit script each reader sees.
 *
 * The translated labels are drafts. They stay hidden until a native speaker
 * has checked them: add a language code to DHARMA_LIVE_LANGUAGES to switch it
 * on. A reviewer can preview the drafts on their own phone by setting
 * localStorage "skrim_dharma_preview" to "1". The stories and the Gita
 * meanings are in English for now. The Sanskrit script choice works for
 * everyone today, since it is worked out by rule.
 */
import { useEffect, useState } from 'react';
import { getJyotishLang, JYOTISH_LANG_EVENT } from '../jyotishApi';
import { scriptForLanguage, type SanskritScript } from './script';

/** Languages whose labels a native speaker has checked. Empty until then. */
export const DHARMA_LIVE_LANGUAGES: string[] = [];

type Key =
  | 'yatra' | 'intro' | 'gita' | 'gita_blurb' | 'verse_of_day' | 'read_in_gita' | 'share' | 'stories'
  | 'start_over' | 'next' | 'script' | 'satsang' | 'voice_room' | 'about_stories';

const WORDS: Record<string, Record<Key, string>> = {
  en: {
    yatra: 'Yuga Yatra',
    intro: 'Walk through the four ages of time, from the age of truth to our own, and hear the stories that happened in each.',
    gita: 'Bhagavad Gita',
    gita_blurb: 'Sit with Krishna and Arjuna on the chariot, verse by verse.',
    verse_of_day: 'Verse of the day',
    read_in_gita: 'Read in the Gita',
    share: 'Share to the World',
    stories: 'Stories',
    start_over: 'Start the journey over',
    next: 'Next',
    script: 'Sanskrit script',
    satsang: 'Gita satsang',
    voice_room: 'Go to the voice room',
    about_stories: 'About these stories',
  },
  hi: {
    yatra: 'युग यात्रा',
    intro: 'सत्य के युग से हमारे अपने युग तक, समय के चारों युगों से गुज़रिए और हर युग में घटी कथाएँ सुनिए।',
    gita: 'भगवद्गीता',
    gita_blurb: 'रथ पर कृष्ण और अर्जुन के साथ बैठिए, श्लोक दर श्लोक।',
    verse_of_day: 'आज का श्लोक',
    read_in_gita: 'गीता में पढ़ें',
    share: 'वर्ल्ड में साझा करें',
    stories: 'कथाएँ',
    start_over: 'यात्रा फिर से शुरू करें',
    next: 'आगे',
    script: 'संस्कृत की लिपि',
    satsang: 'गीता सत्संग',
    voice_room: 'वॉइस रूम में जाएँ',
    about_stories: 'इन कथाओं के बारे में',
  },
  te: {
    yatra: 'యుగ యాత్ర',
    intro: 'సత్య యుగం నుండి మన యుగం వరకు, కాలంలోని నాలుగు యుగాల గుండా నడవండి, ప్రతి యుగంలో జరిగిన కథలు వినండి.',
    gita: 'భగవద్గీత',
    gita_blurb: 'రథంపై కృష్ణార్జునులతో కూర్చోండి, శ్లోకం తర్వాత శ్లోకం.',
    verse_of_day: 'నేటి శ్లోకం',
    read_in_gita: 'గీతలో చదవండి',
    share: 'వరల్డ్‌లో పంచుకోండి',
    stories: 'కథలు',
    start_over: 'యాత్రను మళ్ళీ మొదలుపెట్టండి',
    next: 'తర్వాత',
    script: 'సంస్కృత లిపి',
    satsang: 'గీతా సత్సంగం',
    voice_room: 'వాయిస్ రూమ్‌కి వెళ్ళండి',
    about_stories: 'ఈ కథల గురించి',
  },
  ta: {
    yatra: 'யுக யாத்திரை',
    intro: 'சத்திய யுகம் முதல் நம் யுகம் வரை, காலத்தின் நான்கு யுகங்கள் வழியாக நடந்து, ஒவ்வொரு யுகத்திலும் நடந்த கதைகளைக் கேளுங்கள்.',
    gita: 'பகவத் கீதை',
    gita_blurb: 'தேரில் கிருஷ்ணருடனும் அர்ஜுனனுடனும் அமருங்கள், ஸ்லோகம் ஸ்லோகமாக.',
    verse_of_day: 'இன்றைய ஸ்லோகம்',
    read_in_gita: 'கீதையில் படியுங்கள்',
    share: 'வேர்ல்டில் பகிருங்கள்',
    stories: 'கதைகள்',
    start_over: 'யாத்திரையை மீண்டும் தொடங்குங்கள்',
    next: 'அடுத்து',
    script: 'சமஸ்கிருத எழுத்து',
    satsang: 'கீதை சத்சங்கம்',
    voice_room: 'வாய்ஸ் ரூமுக்குச் செல்லுங்கள்',
    about_stories: 'இந்தக் கதைகளைப் பற்றி',
  },
  kn: {
    yatra: 'ಯುಗ ಯಾತ್ರೆ',
    intro: 'ಸತ್ಯ ಯುಗದಿಂದ ನಮ್ಮ ಯುಗದವರೆಗೆ, ಕಾಲದ ನಾಲ್ಕು ಯುಗಗಳ ಮೂಲಕ ನಡೆಯಿರಿ, ಪ್ರತಿ ಯುಗದಲ್ಲಿ ನಡೆದ ಕಥೆಗಳನ್ನು ಕೇಳಿ.',
    gita: 'ಭಗವದ್ಗೀತೆ',
    gita_blurb: 'ರಥದಲ್ಲಿ ಕೃಷ್ಣ ಮತ್ತು ಅರ್ಜುನರೊಂದಿಗೆ ಕುಳಿತುಕೊಳ್ಳಿ, ಶ್ಲೋಕದಿಂದ ಶ್ಲೋಕಕ್ಕೆ.',
    verse_of_day: 'ಇಂದಿನ ಶ್ಲೋಕ',
    read_in_gita: 'ಗೀತೆಯಲ್ಲಿ ಓದಿ',
    share: 'ವರ್ಲ್ಡ್‌ನಲ್ಲಿ ಹಂಚಿಕೊಳ್ಳಿ',
    stories: 'ಕಥೆಗಳು',
    start_over: 'ಯಾತ್ರೆಯನ್ನು ಮತ್ತೆ ಆರಂಭಿಸಿ',
    next: 'ಮುಂದೆ',
    script: 'ಸಂಸ್ಕೃತ ಲಿಪಿ',
    satsang: 'ಗೀತಾ ಸತ್ಸಂಗ',
    voice_room: 'ವಾಯ್ಸ್ ರೂಮ್‌ಗೆ ಹೋಗಿ',
    about_stories: 'ಈ ಕಥೆಗಳ ಬಗ್ಗೆ',
  },
};

function preview(): boolean {
  try { return localStorage.getItem('skrim_dharma_preview') === '1'; } catch { return false; }
}

/** The language the Yuga Yatra's labels show in: the reader's language once it's checked, else English. */
export function dharmaLang(lang: string = getJyotishLang()): string {
  const code = String(lang || 'en').slice(0, 2).toLowerCase();
  if (!WORDS[code]) return 'en';
  return code === 'en' || DHARMA_LIVE_LANGUAGES.includes(code) || preview() ? code : 'en';
}

export function dharmaT(key: Key, lang: string = dharmaLang()): string {
  return (WORDS[lang] ?? WORDS.en)[key] ?? WORDS.en[key];
}

/** Labels that follow the reader's language (changed from the Jyotish language picker). */
export function useDharmaT(): (key: Key) => string {
  const [lang, setLang] = useState(() => dharmaLang());
  useEffect(() => {
    const on = () => setLang(dharmaLang());
    window.addEventListener(JYOTISH_LANG_EVENT, on);
    return () => window.removeEventListener(JYOTISH_LANG_EVENT, on);
  }, []);
  return (key: Key) => dharmaT(key, lang);
}

const SCRIPT_KEY = 'skrim_dharma_script';
const SCRIPT_EVENT = 'skrim-dharma-script';

/** The Sanskrit script this reader chose, or the one that suits their language. */
export function useSanskritScript(): [SanskritScript, (s: SanskritScript) => void] {
  const read = (): SanskritScript => {
    try {
      const v = localStorage.getItem(SCRIPT_KEY);
      if (v === 'deva' || v === 'latn' || v === 'telu' || v === 'knda' || v === 'taml') return v;
    } catch { /* storage blocked */ }
    return scriptForLanguage(getJyotishLang());
  };
  const [script, setScript] = useState<SanskritScript>(read);
  useEffect(() => {
    const on = () => setScript(read());
    window.addEventListener(SCRIPT_EVENT, on);
    return () => window.removeEventListener(SCRIPT_EVENT, on);
  }, []);
  const choose = (s: SanskritScript) => {
    try { localStorage.setItem(SCRIPT_KEY, s); } catch { /* storage blocked */ }
    setScript(s);
    try { window.dispatchEvent(new Event(SCRIPT_EVENT)); } catch { /* no window */ }
  };
  return [script, choose];
}
