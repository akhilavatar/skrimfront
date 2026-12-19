/**
 * Jyotish Mitra round 16 — the app's own words in the reader's language.
 *
 *   const { t, lang } = useJyotishUi();
 *   <h1>{t('ui.screen.horoscope', 'Horoscope')}</h1>
 *
 * Screen titles and buttons are catalog keys (ui.*) on the server. Until a
 * translation is approved, t() returns the English words written in the code,
 * so nothing ever shows blank or as a key.
 */
import { useEffect, useState } from 'react';
import { getJyotishLang, getTextsByPrefix, JYOTISH_LANG_EVENT, JYOTISH_RTL } from '../lib/jyotishApi';

const cache = new Map<string, Promise<Record<string, string>>>();

function loadUi(lang: string): Promise<Record<string, string>> {
  if (lang === 'en') return Promise.resolve({});
  let p = cache.get(lang);
  if (!p) {
    p = getTextsByPrefix('ui.', lang)
      .then((texts) => {
        const out: Record<string, string> = {};
        // Only real translations: an English fallback would just repeat the code's words.
        for (const [k, v] of Object.entries(texts)) if (v.lang === lang && v.title) out[k] = v.title;
        return out;
      })
      .catch(() => {
        cache.delete(lang);
        return {};
      });
    cache.set(lang, p);
  }
  return p;
}

/** The reader's Jyotish language, updated when they change it anywhere in Jyotish Mitra. */
export function useJyotishLang(): string {
  const [lang, setLang] = useState(getJyotishLang());
  useEffect(() => {
    const on = (e: Event) => setLang((e as CustomEvent<string>).detail || getJyotishLang());
    window.addEventListener(JYOTISH_LANG_EVENT, on);
    return () => window.removeEventListener(JYOTISH_LANG_EVENT, on);
  }, []);
  return lang;
}

export function useJyotishUi() {
  const lang = useJyotishLang();
  const [words, setWords] = useState<Record<string, string>>({});
  useEffect(() => {
    let live = true;
    loadUi(lang).then((w) => live && setWords(w));
    return () => { live = false; };
  }, [lang]);
  const t = (key: string, english: string) => words[key] ?? english;
  return { t, lang, rtl: JYOTISH_RTL.has(lang) };
}
