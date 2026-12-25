/**
 * Skrim Rail — the header on every Skrim Rail screen: back, title, an
 * optional line under it, the language picker (shared with the games) and
 * any extra buttons.
 */
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, Languages } from 'lucide-react';
import { LANGS, setLang, type Lang } from '../../lib/arcade/i18n';
import { useT } from '../../lib/rail/i18n';

export function RailHeader({ title, sub, right }: { title: string; sub?: string; right?: React.ReactNode }) {
  const navigate = useNavigate();
  const { t, lang } = useT();
  return (
    <header className="sticky top-0 z-30 bg-skrim-bg/95 backdrop-blur px-3 pt-4 pb-3 border-b border-white/5 flex items-center gap-2">
      <button type="button" onClick={() => navigate(-1)} aria-label={t('back')} className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10">
        <ChevronLeft className="w-5 h-5" />
      </button>
      <div className="flex-1 min-w-0">
        <h1 className="text-lg font-bold truncate">{title}</h1>
        {sub && <p className="text-xs text-white/60 truncate">{sub}</p>}
      </div>
      {right}
      <label className="relative min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10 cursor-pointer" aria-label={t('language')}>
        <Languages className="w-5 h-5 text-white/70" aria-hidden />
        <select
          value={lang}
          onChange={(e) => setLang(e.target.value as Lang)}
          className="absolute inset-0 opacity-0 cursor-pointer"
          aria-label={t('language')}
        >
          {LANGS.map((l) => (
            <option key={l.code} value={l.code}>{l.name}</option>
          ))}
        </select>
      </label>
    </header>
  );
}
