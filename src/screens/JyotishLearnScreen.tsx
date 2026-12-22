/**
 * Jyotish Mitra round 2 — Learn: astrology words in simple language.
 * Shows only the glossary entries the astrologer has approved, in the
 * reader's chosen language (English when a translation isn't approved yet).
 *
 * Round 49: beside the words, 12 groups of full pages (Nakshatras, Rashis,
 * planets, houses, Panchang parts, yogas, doshas, Dashas, divisional charts).
 * Each row keeps its short line; "Read more" opens the full page.
 */
import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronLeft, BookOpen, PenLine, ChevronRight } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { ExplainSheet, isExpertMode, setExpertMode, type ExplainTarget } from '../components/jyotish/ExplainSheet';
import { GROUP_TITLE, glossaryPage } from '../components/jyotish/learnLinks';
import { getEditorMe, getJyotishLang, getLanguages, getLearnGroups, getTexts, getTextsByPrefix, setJyotishLang, type ExplainText, type Language, type LearnGroup } from '../lib/jyotishApi';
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
  // Round 49: which group is showing ('words' is the glossary), kept in the address so Back returns here.
  const [params, setParams] = useSearchParams();
  const group = params.get('group') || 'words';
  const [groups, setGroups] = useState<LearnGroup[]>([]);
  const [pages, setPages] = useState<Record<string, ExplainText>>({});
  const [summaries, setSummaries] = useState<Record<string, ExplainText>>({});
  // Round 50: say so when the full pages can't load, instead of hiding the topic row.
  const [pagesState, setPagesState] = useState<'loading' | 'ready' | 'error'>('loading');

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

  useEffect(() => {
    let live = true;
    setPagesState('loading');
    getLearnGroups()
      .then(async (g) => {
        if (!live) return;
        setGroups(g);
        const [p, s] = await Promise.all([
          getTextsByPrefix('learn.', lang),
          getTexts(g.flatMap((x) => x.topics.map((t) => t.summaryKey).filter((k): k is string => !!k)), lang),
        ]);
        if (!live) return;
        setPages(p);
        setSummaries(s);
        setPagesState('ready');
      })
      .catch(() => live && setPagesState('error'));
    return () => { live = false; };
  }, [lang, retry]);

  const current = groups.find((g) => g.id === group) ?? null;
  const groupsReady = groups.length > 0;

  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h,0px)+2rem)]">
      <header className="sticky top-0 z-30 bg-skrim-bg/95 backdrop-blur px-3 pt-4 pb-3 border-b border-white/5 flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => navigate(-1)} aria-label="Go back" className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="text-lg font-bold flex items-center gap-2"><BookOpen className="w-5 h-5 text-neon-blue" aria-hidden /> {ui('ui.screen.learn', 'Learn')}</h1>
            <p className="text-xs text-white/50">Jyotish Mitra words and full pages in simple language</p>
          </div>
          {canEdit && (
            <button type="button" onClick={() => navigate('/jyotish/editor')} className="min-h-11 px-3 rounded-full glass-panel text-xs font-bold inline-flex items-center gap-1.5">
              <PenLine className="w-4 h-4" aria-hidden /> Editor
            </button>
          )}
        </div>
        {/* Round 50: the topic row stays in view at the top while the list scrolls. */}
        {groups.length > 0 && (
          <div className="flex gap-2 overflow-x-auto no-scrollbar" role="tablist" aria-label="Learn topics">
            {[{ id: 'words', title: ui('ui.learn.words', 'Words') }, ...groups.map((g) => ({ id: g.id, title: ui(g.titleKey, GROUP_TITLE[g.id] ?? g.id) }))].map((c) => (
              <button
                key={c.id}
                type="button"
                role="tab"
                aria-selected={group === c.id}
                onClick={() => setParams(c.id === 'words' ? {} : { group: c.id }, { replace: true })}
                className={`shrink-0 min-h-11 px-4 rounded-full text-xs font-bold border ${group === c.id ? 'bg-neon-blue/20 border-neon-blue/50' : 'bg-white/5 border-white/10'}`}
              >
                {c.title}
              </button>
            ))}
          </div>
        )}
        {pagesState === 'loading' && groups.length === 0 && <p className="text-xs text-white/50">Loading the full pages…</p>}
        {pagesState === 'error' && (
          <p className="text-xs text-white/60">
            Couldn't load the full pages.{' '}
            <button type="button" onClick={() => setRetry((n) => n + 1)} className="min-h-11 font-bold text-neon-blue underline">Try again</button>
          </p>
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


      {current && (
        <div className="p-4 flex flex-col gap-2">
          {current.topics.map((t) => {
            const page = pages[t.key];
            const line = (t.summaryKey && summaries[t.summaryKey]?.simple) || page?.simple || '';
            return (
              <div key={t.key} className="rounded-2xl bg-white/[0.04] border border-white/10 px-4 py-3 flex flex-col gap-1">
                <p className="text-sm font-bold">{page?.title || t.id}</p>
                {line && <p className="text-xs text-white/60 line-clamp-3">{line}</p>}
                <button
                  type="button"
                  onClick={() => navigate(`/jyotish/learn/${current.id}/${encodeURIComponent(t.id)}`)}
                  className="self-start min-h-11 -mb-2 text-xs font-bold text-neon-blue inline-flex items-center gap-1"
                >
                  {ui('ui.learn.read_more', 'Read more')} <ChevronRight className="w-4 h-4" aria-hidden />
                </button>
              </div>
            );
          })}
        </div>
      )}

      <div className={`p-4 flex flex-col gap-2 ${current ? 'hidden' : ''}`}>
        {state === 'loading' && <p className="text-sm text-white/50">Loading…</p>}
        {state === 'error' && (
          <EmptyState title="Couldn't load the words" line="Check your internet and try again." actionLabel="Try again" onAction={() => setRetry((n) => n + 1)} />
        )}
        {state === 'ready' && terms.length === 0 && (
          <EmptyState icon={BookOpen} title="No explanations yet" line="Explanations for this language aren't ready yet." />
        )}
        {state === 'ready' &&
          terms.map((t) => {
            // Round 50: a word with a full page gets Read more, which opens that page (or its group).
            const target = groupsReady ? glossaryPage(t.key, groups) : null;
            return (
              <div key={t.key} className="rounded-2xl bg-white/[0.04] border border-white/10 flex flex-col">
                <button
                  type="button"
                  onClick={() => setOpen({ key: t.key, label: t.title })}
                  className="text-left px-4 pt-3 pb-3 min-h-11 rounded-2xl hover:bg-white/[0.07]"
                >
                  <p className="text-sm font-bold">{t.title}</p>
                  <p className="text-xs text-white/60 line-clamp-2">{t.simple}</p>
                </button>
                {target && (
                  <button
                    type="button"
                    onClick={() => navigate(target)}
                    className="self-start min-h-11 px-4 -mt-2 text-xs font-bold text-neon-blue inline-flex items-center gap-1"
                  >
                    {ui('ui.learn.read_more', 'Read more')} <ChevronRight className="w-4 h-4" aria-hidden />
                  </button>
                )}
              </div>
            );
          })}
      </div>
      <ExplainSheet target={open} onClose={() => setOpen(null)} />
    </div>
  );
}

