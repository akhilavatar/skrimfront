/**
 * Jyotish Mitra round 2 — Learn: astrology words in simple language.
 * Shows only the glossary entries the astrologer has approved, in the
 * reader's chosen language (English when a translation isn't approved yet).
 */
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, BookOpen, PenLine } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { ExplainSheet, isExpertMode, setExpertMode, type ExplainTarget } from '../components/jyotish/ExplainSheet';
import { getEditorMe, getJyotishLang, getLanguages, getTextsByPrefix, setJyotishLang, type ExplainText, type Language } from '../lib/jyotishApi';
import { useJyotishUi } from '../hooks/useJyotishUi';

export default function JyotishLearnScreen() {
  const navigate = useNavigate();
  const { t: ui } = useJyotishUi();
  const [lang, setLang] = useState(getJyotishLang());
  const [languages, setLanguages] = useState<Language[]>([]);
  const [terms, setTerms] = useState<ExplainText[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [expert, setExpert] = useState(isExpertMode());
  const [canEdit, setCanEdit] = useState(false);
  const [open, setOpen] = useState<ExplainTarget | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    getLanguages().then(setLanguages).catch(() => {});
    getEditorMe().then((m) => setCanEdit(m.canEdit)).catch(() => {});
  }, []);

  useEffect(() => {
    let live = true;
    setState('loading');
    getTextsByPrefix('glossary.', lang)
      .then((t) => {
        if (!live) return;
        setTerms(Object.values(t).sort((a, b) => a.title.localeCompare(b.title)));
        setState('ready');
      })
      .catch(() => live && setState('error'));
    return () => { live = false; };
  }, [lang, retry]);

  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h,0px)+2rem)]">
      <header className="sticky top-0 z-30 bg-skrim-bg/95 backdrop-blur px-3 pt-4 pb-3 border-b border-white/5 flex items-center gap-2">
        <button type="button" onClick={() => navigate(-1)} aria-label="Go back" className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="text-lg font-bold flex items-center gap-2"><BookOpen className="w-5 h-5 text-neon-blue" aria-hidden /> {ui('ui.screen.learn', 'Learn')}</h1>
          <p className="text-xs text-white/50">Jyotish Mitra words in simple language</p>
        </div>
        {canEdit && (
          <button type="button" onClick={() => navigate('/jyotish/editor')} className="min-h-11 px-3 rounded-full glass-panel text-xs font-bold inline-flex items-center gap-1.5">
            <PenLine className="w-4 h-4" aria-hidden /> Editor
          </button>
        )}
      </header>

      <div className="px-4 pt-3 flex flex-wrap items-center gap-3">
        <label className="text-xs text-white/60 flex items-center gap-2">
          Language
          <select
            value={lang}
            onChange={(e) => { setJyotishLang(e.target.value); setLang(e.target.value); }}
            className="min-h-11 rounded-xl bg-white/5 border border-white/10 px-3 text-sm text-white"
          >
            {(languages.length ? languages : [{ code: 'en', name: 'English', rtl: false }]).map((l) => (
              <option key={l.code} value={l.code} className="bg-[#12121c]">{l.name}</option>
            ))}
          </select>
        </label>
        <button
          type="button"
          role="switch"
          aria-checked={expert}
          onClick={() => { setExpertMode(!expert); setExpert(!expert); }}
          className={`min-h-11 px-4 rounded-full text-xs font-bold border ${expert ? 'bg-neon-purple/20 border-neon-purple/50' : 'bg-white/5 border-white/10'}`}
        >
          {expert ? 'Expert view on' : 'Simple view'}
        </button>
      </div>

      <div className="p-4 flex flex-col gap-2">
        {state === 'loading' && <p className="text-sm text-white/50">Loading…</p>}
        {state === 'error' && (
          <EmptyState title="Couldn't load the words" line="Check your internet and try again." actionLabel="Try again" onAction={() => setRetry((n) => n + 1)} />
        )}
        {state === 'ready' && terms.length === 0 && (
          <EmptyState icon={BookOpen} title="No explanations yet" line="The astrologer is still writing these. They'll appear here once approved." />
        )}
        {state === 'ready' &&
          terms.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setOpen({ key: t.key, label: t.title })}
              className="text-left rounded-2xl bg-white/[0.04] border border-white/10 px-4 py-3 min-h-11 hover:bg-white/[0.07]"
            >
              <p className="text-sm font-bold">{t.title}</p>
              <p className="text-xs text-white/60 line-clamp-2">{t.simple}</p>
            </button>
          ))}
      </div>
      <ExplainSheet target={open} onClose={() => setOpen(null)} />
    </div>
  );
}
