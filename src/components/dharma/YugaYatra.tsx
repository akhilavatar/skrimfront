/**
 * Sanatana Dharma round 1: the Yuga Yatra, opened from the temple gate in the
 * official Sanatana Dharma World's lobby. It is a full-page layer over the
 * same World page (the address gets ?yatra=1, so the phone's back button
 * closes it): no new screen, and the rest of the app stays as it is.
 *
 * Home: the map of the four yugas. Each yuga: what the Puranas say about it,
 * then its story chapters. Progress is saved on the server (only ids).
 * Round 2: the chapter reader with its quiz.
 * Round 4: the Bhagavad Gita, verse by verse, with the chariot in 3D.
 * Round 5: verse of the day, a kind streak, verse cards shared as posts in
 * this World, and the weekly satsang suggestion.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, X, Check, BookOpen, Award } from 'lucide-react';
import { YugaMap } from './YugaMap';
import { ChapterReader } from './ChapterReader';
import { GitaChapterList, GitaChapterReader } from './GitaReader';
import { SatsangCard, StreakLine, VerseOfDay } from './DailyPanel';
import { createWorldPost } from '../../lib/worldPostsApi';
import { useDharmaT, useSanskritScript } from '../../lib/dharma/i18n';
import { toScript } from '../../lib/dharma/script';
import { GITA_CHAPTERS, GITA_TOTAL_VERSES } from '../../lib/dharma/gita/chapters';
import { YUGAS, YUGA_BY_ID, yugaYears, MAHA_YUGA_YEARS } from '../../lib/dharma/yugas';
import { STORIES, storyItemId, quizItemId } from '../../lib/dharma/stories';
import { getDharmaProgress, markDharmaDone, resetDharmaProgress, type DharmaProgress } from '../../lib/dharma/api';
import type { YugaId } from '../../lib/dharma/types';

type View =
  | { kind: 'home' }
  | { kind: 'yuga'; yuga: YugaId }
  | { kind: 'story'; yuga: YugaId; index: number }
  | { kind: 'gita' }
  | { kind: 'gitaChapter'; chapter: number; verse?: number; listen?: boolean };

/** Gyana Kosha: where the Yatra opens when the library links into it ("story:treta.hanuman", "gita:2.47"). */
export function viewFromAt(at: string | undefined): View {
  if (!at) return { kind: 'home' };
  const [kind, ref] = [at.slice(0, at.indexOf(':')), at.slice(at.indexOf(':') + 1)];
  if (kind === 'gita') {
    const [c, v] = ref.split('.').map(Number);
    if (c >= 1 && c <= 18) return { kind: 'gitaChapter', chapter: c, verse: v || undefined };
  }
  if (kind === 'yuga' && STORIES[ref as YugaId]) return { kind: 'yuga', yuga: ref as YugaId };
  if (kind === 'story') {
    const [yuga, id] = ref.split('.');
    const list = STORIES[yuga as YugaId];
    const index = list ? list.findIndex((c) => c.id === id) : -1;
    if (index >= 0) return { kind: 'story', yuga: yuga as YugaId, index };
    if (list) return { kind: 'yuga', yuga: yuga as YugaId };
  }
  return { kind: 'home' };
}

export function YugaYatra({ onClose, worldId, joined, onOpenVoice, at, onOpenKosha }: {
  worldName?: string;
  /** Gyana Kosha: open straight at a story or verse. */
  at?: string;
  /** Gyana Kosha: opens the library. */
  onOpenKosha?: () => void;
  onClose: () => void;
  /** Round 5: this World, so a verse card can be shared here as a post. */
  worldId?: string;
  joined?: boolean;
  /** Round 5: opens this World's voice room (members only). */
  onOpenVoice?: () => void;
}) {
  const [view, setView] = useState<View>(() => viewFromAt(at));
  const [progress, setProgress] = useState<DharmaProgress>({ done: [] });
  const [loadError, setLoadError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const t = useDharmaT();
  const [script] = useSanskritScript();
  const done = useMemo(() => new Set(progress.done), [progress.done]);

  useEffect(() => {
    let alive = true;
    getDharmaProgress().then((p) => { if (alive) setProgress(p); }).catch((e) => { if (alive) setLoadError(e?.message || "Couldn't load your progress."); });
    return () => { alive = false; };
  }, []);

  /** Saves finished items and shows them at once, even before the server answers. */
  const finish = useCallback(async (items: string[]) => {
    setProgress((p) => ({ ...p, done: [...new Set([...p.done, ...items])] }));
    const saved = await markDharmaDone(items);
    if (saved) setProgress(saved);
  }, []);

  const share = useMemo(() => (worldId && joined
    ? async (text: string) => { await createWorldPost(worldId, { type: 'text', text, tag: 'Gita' }); }
    : undefined), [worldId, joined]);

  const back = useCallback(() => {
    if (view.kind === 'home') onClose();
    else if (view.kind === 'story') setView({ kind: 'yuga', yuga: view.yuga });
    else if (view.kind === 'gitaChapter') setView({ kind: 'gita' });
    else setView({ kind: 'home' });
  }, [view, onClose]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') back(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [back]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  const perYuga = useMemo(() => {
    const out = {} as Record<YugaId, { done: number; total: number }>;
    for (const y of YUGAS) {
      const list = STORIES[y.id];
      out[y.id] = { done: list.filter((c) => done.has(storyItemId(y.id, c.id))).length, total: list.length };
    }
    return out;
  }, [done]);

  const title = view.kind === 'home' ? t('yatra')
    : view.kind === 'gita' ? t('gita')
    : view.kind === 'gitaChapter' ? `Gita · Chapter ${view.chapter}`
    : YUGA_BY_ID[view.yuga].name;
  const gitaRead = useMemo(() => progress.done.filter((id) => id.startsWith('gita:')).length, [progress.done]);
  const scroller = React.useRef<HTMLDivElement>(null);
  useEffect(() => { scroller.current?.scrollTo?.({ top: 0 }); }, [view]);

  return (
    <div ref={scroller} className="fixed inset-0 z-[60] bg-[#07050d] text-white overflow-y-auto" role="dialog" aria-modal="true" aria-label="Yuga Yatra" data-testid="yuga-yatra">
      <div className="sticky top-0 z-10 bg-[#07050d]/95 backdrop-blur-md border-b border-white/10 px-3 pt-[max(env(safe-area-inset-top),12px)] pb-2 flex items-center gap-2">
        <button type="button" onClick={back} className="min-h-11 min-w-11 flex items-center justify-center rounded-full hover:bg-white/10" aria-label={view.kind === 'home' ? 'Close Yuga Yatra' : 'Back'}>
          <ChevronLeft className="w-5 h-5" />
        </button>
        <h1 className="flex-1 text-base font-bold truncate">{title}</h1>
        <button type="button" onClick={onClose} className="min-h-11 min-w-11 flex items-center justify-center rounded-full hover:bg-white/10" aria-label="Close Yuga Yatra">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="max-w-xl mx-auto px-4 py-5 pb-[max(env(safe-area-inset-bottom),24px)]">
        {view.kind === 'home' && (
          <div className="flex flex-col gap-5">
            <div>
              <p className="text-sm text-white/75">{t('intro')}</p>
              {loadError && <p className="mt-2 text-xs text-amber-300" role="status">{loadError} Your reading still counts on this phone.</p>}
              <div className="mt-2"><StreakLine streak={progress.streak} /></div>
            </div>
            <VerseOfDay onOpen={(chapter, verse) => setView({ kind: 'gitaChapter', chapter, verse })} onShare={share} />
            <YugaMap progress={perYuga} onPick={(id) => setView({ kind: 'yuga', yuga: id })} />
            <button type="button" onClick={() => setView({ kind: 'gita' })} className="text-left rounded-3xl border border-amber-300/30 p-4 flex items-center gap-4" style={{ background: 'linear-gradient(135deg, #f9731633, #1b1538)' }}>
              <span className="text-3xl" aria-hidden="true">🦚</span>
              <span className="flex-1">
                <span className="block font-black">{t('gita')}</span>
                <span className="block text-xs text-white/70">{t('gita_blurb')} {GITA_CHAPTERS.length} chapters · {gitaRead}/{GITA_TOTAL_VERSES} verses read</span>
              </span>
            </button>
            {onOpenKosha && (
              <button type="button" onClick={onOpenKosha} className="text-left rounded-3xl border border-white/15 p-4 flex items-center gap-4 bg-white/5">
                <span className="text-3xl" aria-hidden="true">📚</span>
                <span className="flex-1">
                  <span className="block font-black">Gyana Kosha</span>
                  <span className="block text-xs text-white/70">The library: scriptures, deities, avatars, the grahas, sages, temples, philosophy and festivals.</span>
                </span>
              </button>
            )}
            <SatsangCard onOpenVoice={joined && onOpenVoice ? () => { onClose(); onOpenVoice(); } : undefined} />
            <p className="text-xs text-white/60">The four yugas together make one Maha Yuga of {yugaYears(MAHA_YUGA_YEARS)} years, as the Vishnu Purana counts it.</p>
            <section className="rounded-2xl border border-white/10 bg-white/5 p-4 text-xs text-white/70 flex flex-col gap-2">
              <h2 className="text-sm font-bold text-white">{t('about_stories')}</h2>
              <p>Every chapter is retold in our own words from the old text named on it. Families and traditions tell some stories differently, and place a few of them in different yugas. Where they differ, we say which text we follow.</p>
              {!confirmReset ? (
                <button type="button" onClick={() => setConfirmReset(true)} className="self-start min-h-9 px-3 rounded-full border border-white/15 text-white/80">{t('start_over')}</button>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <span>This clears every chapter, quiz and verse you've finished.</span>
                  <button type="button" onClick={async () => { setConfirmReset(false); try { setProgress(await resetDharmaProgress()); } catch { /* keep what we have */ } }} className="min-h-9 px-3 rounded-full bg-red-500/20 border border-red-400/40 text-red-200">Clear my progress</button>
                  <button type="button" onClick={() => setConfirmReset(false)} className="min-h-9 px-3 rounded-full border border-white/15">Keep it</button>
                </div>
              )}
            </section>
          </div>
        )}

        {view.kind === 'yuga' && (() => {
          const y = YUGA_BY_ID[view.yuga];
          const list = STORIES[y.id];
          return (
            <div className="flex flex-col gap-5">
              <div className="rounded-3xl p-5 border border-white/10" style={{ background: `linear-gradient(135deg, ${y.colors[0]}40, #07050d 75%)` }}>
                <p className="text-2xl font-black" lang="sa">{script === 'latn' ? y.name : toScript(y.sanskrit, script)}</p>
                <p className="text-sm text-white/80">{y.tagline}</p>
                <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
                  <div><dt className="text-white/60">Length</dt><dd className="font-bold">{yugaYears(y.years)} years</dd></div>
                  <div><dt className="text-white/60">Dharma stands on</dt><dd className="font-bold">{y.legs} of 4 legs</dd></div>
                  <div><dt className="text-white/60">The way to the divine</dt><dd className="font-bold">{y.path}</dd></div>
                  <div><dt className="text-white/60">Metal</dt><dd className="font-bold">{y.metal}</dd></div>
                </dl>
              </div>
              <div className="flex flex-col gap-3 text-sm leading-relaxed text-white/85">
                {y.intro.map((p, i) => <p key={i}>{p}</p>)}
                <p className="text-xs text-white/50">As told in the Vishnu Purana and the Bhagavata Purana.</p>
              </div>
              <section aria-label={`Stories of ${y.name}`} className="flex flex-col gap-2">
                <h2 className="text-sm font-bold uppercase tracking-wider text-white/70">{t('stories')} · {perYuga[y.id].done}/{list.length}</h2>
                {list.length === 0 && <p className="text-sm text-white/60">The stories of this age are on their way.</p>}
                {list.map((c, i) => {
                  const read = done.has(storyItemId(y.id, c.id));
                  const passed = done.has(quizItemId(y.id, c.id));
                  return (
                    <button type="button" key={c.id} onClick={() => setView({ kind: 'story', yuga: y.id, index: i })} className="min-h-12 text-left flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 hover:bg-white/10" data-chapter={c.id}>
                      <span className="w-7 h-7 shrink-0 rounded-full flex items-center justify-center text-xs font-bold" style={{ background: read ? y.colors[0] : 'rgba(255,255,255,0.08)', color: read ? '#111' : '#fff' }}>
                        {read ? <Check className="w-4 h-4" aria-label="Read" /> : i + 1}
                      </span>
                      <span className="flex-1 text-sm font-semibold">{c.title}</span>
                      {passed && <Award className="w-4 h-4 text-amber-300" aria-label="Quiz passed" />}
                      <BookOpen className="w-4 h-4 text-white/50" />
                    </button>
                  );
                })}
              </section>
            </div>
          );
        })()}

        {view.kind === 'gita' && <GitaChapterList done={done} onOpen={(n, verse, listen) => setView({ kind: 'gitaChapter', chapter: n, verse, listen })} />}

        {view.kind === 'gitaChapter' && (
          <GitaChapterReader
            chapter={view.chapter}
            startVerse={view.verse}
            listen={view.listen}
            done={done}
            onFinish={finish}
            onChapter={(n) => setView({ kind: 'gitaChapter', chapter: n })}
            onShare={share}
          />
        )}

        {view.kind === 'story' && (() => {
          const y = YUGA_BY_ID[view.yuga];
          const list = STORIES[y.id];
          const c = list[view.index];
          if (!c) return null;
          const hasNext = view.index + 1 < list.length;
          return (
            <ChapterReader
              yuga={y}
              chapter={c}
              index={view.index}
              total={list.length}
              read={done.has(storyItemId(y.id, c.id))}
              quizPassed={done.has(quizItemId(y.id, c.id))}
              onRead={() => finish([storyItemId(y.id, c.id)])}
              onQuizPassed={() => finish([storyItemId(y.id, c.id), quizItemId(y.id, c.id)])}
              onNext={hasNext ? () => setView({ kind: 'story', yuga: y.id, index: view.index + 1 }) : null}
            />
          );
        })()}
      </div>
    </div>
  );
}

export default YugaYatra;
