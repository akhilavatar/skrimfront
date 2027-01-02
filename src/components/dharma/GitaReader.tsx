/**
 * Sanatana Dharma round 4: the Bhagavad Gita, verse by verse, with Krishna
 * and Arjuna on the chariot above. Each verse shows who speaks, the Sanskrit,
 * its Roman transliteration and the meaning in plain words. Moving past a
 * verse marks it read. 3D where the phone can draw it, a flat drawing
 * otherwise, and a switch between the two.
 */
import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Check, Box, Image as ImageIcon, Share2, Bookmark, BookmarkCheck, Headphones, ImageDown } from 'lucide-react';
import { verseCardText } from '../../lib/dharma/daily';
import { GITA_CHAPTERS, GITA_TOTAL_VERSES, gitaItemId } from '../../lib/dharma/gita/chapters';
import { loadGitaChapter } from '../../lib/dharma/gita';
import { SPEAKER_NAME, type GitaVerse } from '../../lib/dharma/gita/types';
import { toScript, SCRIPTS, type SanskritScript } from '../../lib/dharma/script';
import { useDharmaT, useSanskritScript } from '../../lib/dharma/i18n';
import { can3D, prefers3D, setPrefers3D } from '../../lib/threeD';
import { GitaChariot25D } from './GitaChariot25D';
import { useVerseVoice, VoiceBar, KaraokeSanskrit, KaraokeIast, KaraokeMeaning, SceneCaption } from './VerseVoice';
import { isSaved, saveReflection, setListenPlace, toggleVerse, useListenPlace, useMine } from '../../lib/dharma/mine';
import { shareVerseCard } from '../../lib/dharma/verseCard';

const GitaChariot3D = React.lazy(() => import('./GitaChariot3D'));
export const GITA_3D_KEY = 'skrim_gita_3d';

/** Round 6: which script the Sanskrit shows in. */
export function ScriptPicker({ value, onChange, label }: { value: SanskritScript; onChange: (s: SanskritScript) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap items-center gap-1.5">
      <span className="text-[11px] text-white/55 mr-1">{label}</span>
      {SCRIPTS.map((s) => (
        <button key={s.id} type="button" role="radio" aria-checked={value === s.id} onClick={() => onChange(s.id)} className={`min-h-8 px-2.5 rounded-full text-xs border ${value === s.id ? 'bg-amber-300 text-black border-amber-300 font-bold' : 'border-white/15 text-white/80'}`}>
          {s.label}
        </button>
      ))}
    </div>
  );
}

export function GitaChapterList({ done, onOpen }: { done: Set<string>; onOpen: (chapter: number, verse?: number, listen?: boolean) => void }) {
  const read = (c: number, n: number) => Array.from({ length: n }, (_, i) => gitaItemId(c, i + 1)).filter((id) => done.has(id)).length;
  const total = GITA_CHAPTERS.reduce((s, c) => s + read(c.n, c.verses), 0);
  const mine = useMine();
  const [place] = useListenPlace();
  const lines = new Map(mine.reflections.map((r) => [r.chapter, r.text]));
  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-3xl p-5 border border-white/10" style={{ background: 'linear-gradient(135deg, #f9731640, #07050d 75%)' }}>
        <p className="text-2xl font-black" lang="sa">श्रीमद्भगवद्गीता</p>
        <p className="text-sm text-white/80">Krishna’s song to Arjuna on the field of Kurukshetra, from the Mahabharata.</p>
        <p className="mt-3 text-xs text-white/60">{total} of {GITA_TOTAL_VERSES} verses read</p>
      </div>
      {/* Speaking Krishna round 5: listen to a chapter, carrying on where you left off. */}
      <button
        type="button"
        onClick={() => onOpen(place?.chapter ?? 1, place?.verse ?? 1, true)}
        className="min-h-14 text-left flex items-center gap-3 rounded-2xl border border-amber-300/30 bg-amber-300/10 px-4 py-3"
      >
        <Headphones className="w-6 h-6 text-amber-300 shrink-0" />
        <span className="flex-1">
          <span className="block text-sm font-bold">{place ? `Carry on listening: chapter ${place.chapter}, verse ${place.verse}` : 'Listen to a chapter'}</span>
          <span className="block text-xs text-white/60">The verses are read aloud one after another, with Krishna and Arjuna on the chariot. The screen stays on.</span>
        </span>
      </button>
      {mine.verses.length > 0 && (
        <section aria-label="My verses" className="rounded-2xl border border-white/10 bg-white/5 p-3">
          <p className="text-xs font-bold uppercase tracking-wider text-amber-200/80 mb-2">My verses</p>
          <div className="flex flex-wrap gap-1.5">
            {mine.verses.slice(0, 40).map((v) => (
              <button key={`${v.chapter}.${v.verse}`} type="button" onClick={() => onOpen(v.chapter, v.verse)} className="min-h-9 px-3 rounded-full border border-white/15 text-xs">
                {v.chapter}.{v.verse}
              </button>
            ))}
          </div>
        </section>
      )}
      <p className="text-xs text-white/55">The Sanskrit is the traditional text. The meanings are written in plain words for Skrim, verse by verse; read them as a guide, and a teacher or a full commentary for depth.</p>
      {GITA_CHAPTERS.map((c) => {
        const r = read(c.n, c.verses);
        return (
          <button key={c.n} type="button" onClick={() => onOpen(c.n)} className="min-h-14 text-left flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 hover:bg-white/10">
            <span className="w-9 h-9 shrink-0 rounded-full flex items-center justify-center text-sm font-black" style={{ background: r === c.verses ? '#f59e0b' : 'rgba(255,255,255,0.08)', color: r === c.verses ? '#111' : '#fff' }}>
              {r === c.verses ? <Check className="w-4 h-4" aria-label="Chapter read" /> : c.n}
            </span>
            <span className="flex-1 min-w-0">
              <span className="block text-sm font-bold">{c.n}. {c.name}</span>
              <span className="block text-xs text-white/60 truncate">{c.summary}</span>
              {lines.get(c.n) && <span className="block text-xs italic text-amber-100/70 truncate">“{lines.get(c.n)}”</span>}
            </span>
            <span className="text-[11px] text-white/50">{r}/{c.verses}</span>
          </button>
        );
      })}
    </div>
  );
}

export function GitaChapterReader({ chapter, startVerse = 1, listen = false, done, onFinish, onChapter, onShare }: {
  chapter: number;
  startVerse?: number;
  /** Round 5: start reading the chapter aloud as soon as it opens. */
  listen?: boolean;
  done: Set<string>;
  onFinish: (items: string[]) => void;
  onChapter: (n: number) => void;
  /** Round 5: shares this verse as a post in the World; missing when you can't post there. */
  onShare?: (text: string) => Promise<void>;
}) {
  const meta = GITA_CHAPTERS[chapter - 1];
  const [verses, setVerses] = useState<GitaVerse[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [i, setI] = useState(Math.max(0, startVerse - 1));
  const canDo3D = useMemo(() => can3D(), []);
  const [want3D, setWant3D] = useState(() => canDo3D && prefers3D(GITA_3D_KEY, true));
  const [failed3D, setFailed3D] = useState(false);
  const [shared, setShared] = useState<Record<string, 'sending' | 'sent' | 'failed'>>({});
  const [script, setScript] = useSanskritScript();
  const t = useDharmaT();
  const mine = useMine();
  const [keepErr, setKeepErr] = useState<string | null>(null);
  const [card, setCard] = useState<'making' | 'done' | 'failed' | null>(null);
  const reflection = mine.reflections.find((r) => r.chapter === chapter)?.text ?? '';
  const [line, setLine] = useState(reflection);
  const [lineState, setLineState] = useState<'saving' | 'saved' | 'failed' | null>(null);
  useEffect(() => { setLine(reflection); setLineState(null); }, [chapter, reflection]);

  useEffect(() => {
    let alive = true;
    setVerses(null); setError(null); setI(Math.max(0, startVerse - 1));
    loadGitaChapter(chapter).then((v) => { if (alive) setVerses(v); }).catch(() => { if (alive) setError("Couldn't load this chapter. Check your connection and try again."); });
    return () => { alive = false; };
  }, [chapter, startVerse]);

  const v = verses?.[i];
  const show3D = want3D && canDo3D && !failed3D;
  const sceneLabel = v ? `Krishna and Arjuna on the chariot at Kurukshetra. ${SPEAKER_NAME[v.sp]} is speaking.` : 'Krishna and Arjuna on the chariot at Kurukshetra.';

  const next = () => {
    if (!verses || !v) return;
    onFinish([gitaItemId(chapter, v.n)]);
    if (i + 1 < verses.length) setI(i + 1);
  };
  const last = !!verses && i === verses.length - 1;

  // Speaking Krishna round 1: in chapter mode a finished verse counts as read and the next one plays.
  const voice = useVerseVoice(v, chapter, () => {
    if (!verses || !v) return false;
    onFinish([gitaItemId(chapter, v.n)]);
    if (i + 1 < verses.length) { setI(i + 1); return true; }
    // End of the chapter: next time, listening carries on with the next one.
    setListenPlace(chapter < 18 ? { chapter: chapter + 1, verse: 1 } : null);
    return false;
  });
  // Round 5: remember where you are while listening, and start when opened to listen.
  useEffect(() => { if (voice.chapterMode && v) setListenPlace({ chapter, verse: v.n }); }, [voice.chapterMode, v, chapter]);
  const started = useRef(false);
  useEffect(() => { started.current = false; }, [chapter]);
  useEffect(() => {
    if (listen && verses && !started.current) { started.current = true; voice.playChapter(); }
  }, [listen, verses, voice]);

  return (
    <div className="flex flex-col gap-4">
      <div className="relative w-full rounded-3xl overflow-hidden border border-white/10 bg-[#1b1538]" style={{ aspectRatio: '16 / 10' }}>
        {show3D ? (
          <Suspense fallback={<GitaChariot25D speaker={v?.sp ?? 'D'} chapter={chapter} verse={v?.n ?? 1} label={sceneLabel} />}>
            <GitaChariot3D speaker={v?.sp ?? 'D'} chapter={chapter} verse={v?.n ?? 1} label={sceneLabel} onFail={() => setFailed3D(true)} />
          </Suspense>
        ) : (
          <GitaChariot25D speaker={v?.sp ?? 'D'} chapter={chapter} verse={v?.n ?? 1} label={sceneLabel} />
        )}
        {v && <SceneCaption verse={v} script={script} highlight={voice.highlight} />}
        {canDo3D && !failed3D && (
          <button
            type="button"
            onClick={() => { const on = !want3D; setWant3D(on); setPrefers3D(on, GITA_3D_KEY); }}
            className="absolute top-2 right-2 min-h-9 px-3 rounded-full bg-black/50 border border-white/20 text-xs font-bold flex items-center gap-1"
            aria-pressed={show3D}
          >
            {show3D ? <><ImageIcon className="w-3.5 h-3.5" /> Flat view</> : <><Box className="w-3.5 h-3.5" /> 3D view</>}
          </button>
        )}
      </div>

      <div>
        <p className="text-xs uppercase tracking-wider text-white/55">Chapter {chapter} · {meta.name}</p>
        <p className="text-sm text-white/70" lang="sa">{toScript(meta.sanskrit, script)}</p>
      </div>
      <ScriptPicker value={script} onChange={setScript} label={t('script')} />
      {verses && <VoiceBar voice={voice} />}

      {error && <p className="text-sm text-amber-300" role="alert">{error}</p>}
      {!verses && !error && <p className="text-sm text-white/60" role="status">Opening the chapter…</p>}

      {v && (
        <article aria-label={`Chapter ${chapter}, verse ${v.n}`} className="rounded-2xl border border-white/10 bg-white/5 p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-wider" style={{ color: v.sp === 'K' ? '#fcd34d' : v.sp === 'A' ? '#bfdbfe' : '#e5e7eb' }}>
              {v.h ? `${SPEAKER_NAME[v.sp]} said` : SPEAKER_NAME[v.sp]}
            </p>
            <p className="text-xs text-white/50">
              {chapter}.{v.n} {done.has(gitaItemId(chapter, v.n)) && <Check className="inline w-3.5 h-3.5 text-amber-300" aria-label="Read" />}
            </p>
          </div>
          <KaraokeSanskrit verse={v} script={script} highlight={voice.highlight} className={`leading-relaxed font-semibold text-amber-50 ${script === 'latn' ? 'text-base' : 'text-lg'}`} />
          {script !== 'latn' && (
            <KaraokeIast verse={v} highlight={voice.highlight} className="text-sm italic text-white/65 leading-relaxed" />
          )}
          <KaraokeMeaning text={v.en} highlight={voice.highlight} className="text-[15px] leading-relaxed text-white/90" />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              aria-pressed={isSaved(mine, chapter, v.n)}
              onClick={() => { setKeepErr(null); toggleVerse(chapter, v.n).catch(() => setKeepErr('Couldn’t save that just now. Try again.')); }}
              className="min-h-9 px-3 rounded-full border border-white/15 text-xs flex items-center gap-1"
            >
              {isSaved(mine, chapter, v.n) ? <><BookmarkCheck className="w-3.5 h-3.5 text-amber-300" /> In My verses</> : <><Bookmark className="w-3.5 h-3.5" /> Keep in My verses</>}
            </button>
            <button
              type="button"
              disabled={card === 'making'}
              onClick={async () => {
                setCard('making');
                try { await shareVerseCard({ chapter, verse: v.n, sa: v.sa, en: v.en }, script); setCard('done'); }
                catch { setCard('failed'); }
              }}
              className="min-h-9 px-3 rounded-full border border-white/15 text-xs flex items-center gap-1"
            >
              <ImageDown className="w-3.5 h-3.5" /> {card === 'making' ? 'Making the picture…' : card === 'failed' ? 'Couldn’t make it. Try again' : 'Verse picture'}
            </button>
          </div>
          {keepErr && <p className="text-xs text-amber-300" role="alert">{keepErr}</p>}
          {onShare && (() => {
            const key = `${chapter}.${v.n}`;
            const st = shared[key];
            return (
              <button
                type="button"
                disabled={st === 'sending' || st === 'sent'}
                onClick={async () => {
                  setShared((s) => ({ ...s, [key]: 'sending' }));
                  try { await onShare(verseCardText(chapter, v.n, v.sa, v.en)); setShared((s) => ({ ...s, [key]: 'sent' })); }
                  catch { setShared((s) => ({ ...s, [key]: 'failed' })); }
                }}
                className="self-start min-h-9 px-3 rounded-full border border-white/15 text-xs flex items-center gap-1"
              >
                <Share2 className="w-3.5 h-3.5" />
                {st === 'sent' ? 'Shared to the World' : st === 'sending' ? 'Sharing…' : st === 'failed' ? 'Couldn’t share. Try again' : 'Share this verse to the World'}
              </button>
            );
          })()}
        </article>
      )}

      {last && (
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3 flex flex-col gap-2">
          <label htmlFor={`gita-line-${chapter}`} className="text-xs text-white/70">A line for yourself about this chapter. Only you see it.</label>
          <textarea
            id={`gita-line-${chapter}`}
            value={line}
            maxLength={280}
            rows={2}
            onChange={(e) => { setLine(e.target.value); setLineState(null); }}
            className="w-full rounded-xl bg-black/30 border border-white/10 p-2 text-sm"
            placeholder="What stays with you?"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={lineState === 'saving' || line.trim() === reflection.trim()}
              onClick={async () => {
                setLineState('saving');
                try { await saveReflection(chapter, line); setLineState('saved'); } catch { setLineState('failed'); }
              }}
              className="min-h-9 px-3 rounded-full bg-amber-300 text-black text-xs font-bold disabled:opacity-40"
            >
              {lineState === 'saving' ? 'Saving…' : 'Save my line'}
            </button>
            <span className="text-[11px] text-white/50" role="status">{lineState === 'saved' ? 'Saved.' : lineState === 'failed' ? 'Couldn’t save. Try again.' : `${line.length}/280`}</span>
          </div>
        </div>
      )}

      {verses && (
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setI(Math.max(0, i - 1))} disabled={i === 0} className="min-h-11 min-w-11 rounded-full border border-white/15 flex items-center justify-center disabled:opacity-40" aria-label="Previous verse">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <label className="flex-1 text-center text-xs text-white/60">
            <span className="sr-only">Go to verse</span>
            <select value={i} onChange={(e) => setI(Number(e.target.value))} className="bg-transparent border border-white/15 rounded-full px-3 min-h-9 text-white">
              {verses.map((x, k) => <option key={x.n} value={k} className="bg-[#07050d]">Verse {x.n} of {verses.length}</option>)}
            </select>
          </label>
          {!last ? (
            <button type="button" onClick={next} className="min-h-11 px-4 rounded-full font-bold text-black bg-amber-300 flex items-center gap-1" aria-label="Next verse">
              {t('next')} <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button type="button" onClick={() => { next(); if (chapter < 18) onChapter(chapter + 1); }} className="min-h-11 px-4 rounded-full font-bold text-black bg-amber-300">
              {chapter < 18 ? `Chapter ${chapter + 1}` : 'Finish the Gita'}
            </button>
          )}
        </div>
      )}
      <p className="text-[11px] text-white/40">Sanskrit: the traditional text, in the public domain. Meanings: written for Skrim in plain words, to be checked by a Sanskrit scholar.</p>
    </div>
  );
}
