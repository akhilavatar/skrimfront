/**
 * Jyotish Mitra round 40 — "Language for readings", shown on the Jyotish home
 * screen and at the end of the birth-details form (the report already had its
 * own). Choosing a language here changes every Jyotish screen and the PDF at
 * once, through setJyotishLang.
 *
 * Only languages the server offers are listed (a language is offered once
 * enough of its text is ready, or when the server lists it in
 * JYOTISH_LIVE_LANGUAGES). When only English is offered, the picker still
 * shows, with a line saying which languages are on the way, so people know
 * where the choice will be.
 */
import React, { useEffect, useState } from 'react';
import { Languages } from 'lucide-react';
import { getLanguages, setJyotishLang, type Language } from '../../lib/jyotishApi';
import { useJyotishLang, useJyotishUi } from '../../hooks/useJyotishUi';

const ENGLISH: Language = { code: 'en', name: 'English', rtl: false };

export function LanguagePicker({ compact = false }: { compact?: boolean }) {
  const lang = useJyotishLang();
  const { t } = useJyotishUi();
  const [languages, setLanguages] = useState<Language[]>([ENGLISH]);

  useEffect(() => {
    let live = true;
    getLanguages()
      .then((ls) => { if (live && ls.length) setLanguages(ls); })
      .catch(() => { /* English only */ });
    return () => { live = false; };
  }, []);

  const onlyEnglish = languages.length <= 1;

  return (
    <section className={`rounded-2xl bg-white/[0.04] border border-white/10 ${compact ? 'p-3' : 'p-4'} flex flex-col gap-2`} aria-label={t('ui.common.reading_language', 'Language for readings')}>
      <h2 className="text-sm font-bold flex items-center gap-2">
        <Languages className="w-4 h-4 text-neon-blue" aria-hidden /> {t('ui.common.reading_language', 'Language for readings')}
      </h2>
      <div className="flex flex-wrap gap-2" role="radiogroup">
        {languages.map((l) => (
          <button
            key={l.code}
            type="button"
            role="radio"
            aria-checked={lang === l.code}
            onClick={() => setJyotishLang(l.code)}
            className={`min-h-11 px-4 rounded-full text-sm font-bold border transition-colors ${lang === l.code ? 'bg-neon-purple/30 border-neon-purple text-white' : 'bg-white/5 border-white/10 text-white/75 hover:bg-white/10'}`}
          >
            {l.name}
          </button>
        ))}
      </div>
      {onlyEnglish && (
        <p className="text-xs text-white/55">Telugu, Hindi, Tamil and Kannada will show here once their readings are ready.</p>
      )}
    </section>
  );
}

export default LanguagePicker;
