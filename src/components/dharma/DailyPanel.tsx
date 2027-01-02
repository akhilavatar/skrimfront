/**
 * Sanatana Dharma round 5: the gentle daily loop on the Yuga Yatra home.
 * - Verse of the day, the same for everyone, with a way to open it in the
 *   Gita or share it as a post in this World.
 * - The streak, said kindly: free rest days, never a warning about losing it.
 * - A weekly Gita satsang in this World's voice room, as a suggestion.
 * No coins, no timers, no notifications from here.
 */
import React, { useEffect, useState } from 'react';
import { BookOpen, Share2, Mic, Flame } from 'lucide-react';
import { verseOfDay, verseCardText } from '../../lib/dharma/daily';
import { loadGitaChapter } from '../../lib/dharma/gita';
import type { GitaVerse } from '../../lib/dharma/gita/types';
import type { DharmaStreak } from '../../lib/dharma/api';
import { toIast, toScript } from '../../lib/dharma/script';
import { useDharmaT, useSanskritScript } from '../../lib/dharma/i18n';

export function StreakLine({ streak }: { streak?: DharmaStreak }) {
  if (!streak) return null;
  const rest = streak.restLeft === 1 ? '1 rest day' : `${streak.restLeft} rest days`;
  const text = streak.current === 0
    ? 'Read a story or a verse to begin a streak.'
    : streak.doneToday
      ? `${streak.current}-day streak. Today is counted.`
      : `${streak.current}-day streak. ${rest} this week, so no rush.`;
  return (
    <p className="flex items-center gap-2 text-xs text-white/75" data-testid="dharma-streak">
      <Flame className="w-4 h-4 text-amber-300" aria-hidden="true" />
      <span>{text}{streak.best > streak.current && streak.best > 1 ? ` Best: ${streak.best} days.` : ''}</span>
    </p>
  );
}

export function VerseOfDay({ onOpen, onShare }: {
  onOpen: (chapter: number, verse: number) => void;
  /** Shares the card as a post in this World; missing when you can't post here. */
  onShare?: (text: string) => Promise<void>;
}) {
  const today = verseOfDay();
  const [v, setV] = useState<GitaVerse | null>(null);
  const [shareState, setShareState] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle');
  const [script] = useSanskritScript();
  const t = useDharmaT();
  useEffect(() => {
    let alive = true;
    loadGitaChapter(today.chapter).then((vs) => { if (alive) setV(vs[today.verse - 1] ?? null); }).catch(() => {});
    return () => { alive = false; };
  }, [today.chapter, today.verse]);

  return (
    <section aria-label="Verse of the day" className="rounded-3xl border border-white/10 bg-white/5 p-4 flex flex-col gap-2">
      <p className="text-xs font-bold uppercase tracking-wider text-amber-200">{t('verse_of_day')} · {today.chapter}.{today.verse}</p>
      {v ? (
        <>
          <p lang="sa" className="text-base font-semibold text-amber-50">{toScript(v.sa[0], script)}{v.sa.length > 1 ? ' …' : ''}</p>
          {script !== 'latn' && <p lang="sa-Latn" className="text-xs italic text-white/55">{toIast(v.sa[0])}</p>}
          <p className="text-sm text-white/85">{v.en}</p>
        </>
      ) : <p className="text-sm text-white/60">Opening today’s verse…</p>}
      <div className="flex flex-wrap gap-2 mt-1">
        <button type="button" onClick={() => onOpen(today.chapter, today.verse)} className="min-h-10 px-4 rounded-full bg-amber-300 text-black text-sm font-bold flex items-center gap-1">
          <BookOpen className="w-4 h-4" /> {t('read_in_gita')}
        </button>
        {onShare && v && (
          <button
            type="button"
            disabled={shareState === 'sending' || shareState === 'sent'}
            onClick={async () => {
              setShareState('sending');
              try { await onShare(verseCardText(today.chapter, today.verse, v.sa, v.en)); setShareState('sent'); } catch { setShareState('failed'); }
            }}
            className="min-h-10 px-4 rounded-full border border-white/15 text-sm flex items-center gap-1"
          >
            <Share2 className="w-4 h-4" />
            {shareState === 'sent' ? 'Shared to the World' : shareState === 'sending' ? 'Sharing…' : shareState === 'failed' ? 'Couldn’t share. Try again' : t('share')}
          </button>
        )}
      </div>
    </section>
  );
}

export function SatsangCard({ onOpenVoice }: { onOpenVoice?: () => void }) {
  const t = useDharmaT();
  return (
    <section aria-label="Gita satsang" className="rounded-3xl border border-white/10 bg-white/5 p-4 flex flex-col gap-2">
      <p className="text-sm font-bold">{t('satsang')}</p>
      <p className="text-xs text-white/70">A suggestion for this World: gather in the voice room on Sunday evenings, read one chapter together and talk about what it means to each of you.</p>
      {onOpenVoice
        ? <button type="button" onClick={onOpenVoice} className="self-start min-h-10 px-4 rounded-full border border-white/15 text-sm flex items-center gap-1"><Mic className="w-4 h-4" /> {t('voice_room')}</button>
        : <p className="text-xs text-white/50">Join this World to use its voice room.</p>}
    </section>
  );
}
