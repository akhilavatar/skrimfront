/**
 * Speaking Krishna round 1: the verse read aloud by the phone's voice, with
 * each word lighting up as it is said (karaoke), in whichever script the
 * reader picked. Play one verse, or the whole chapter (it moves on by itself
 * and keeps the screen on). Pause, speed, and switches for the Sanskrit
 * voice and the meaning voice. The words are always on screen, so it works
 * with the sound off too.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Pause, Play, ListMusic, Square } from 'lucide-react';
import { buildVerseSegments, createVersePlayer, loadVoices, meaningWords, pickVoice, canSpeak, type Highlight, type PlayerState, type VersePlayer, type VoiceKind } from '../../lib/dharma/voice';
import { findRecitation } from '../../lib/dharma/recitation';
import { RATES, useVoicePrefs, type GitaVoicePrefs } from '../../lib/dharma/voicePrefs';
import { quiet, sendSpeaking } from '../../lib/dharma/speakingBus';
import { toIast, toScript, type SanskritScript } from '../../lib/dharma/script';
import { useWakeLock } from '../../lib/calling/useWakeLock';
import { ambience } from '../../lib/dharma/kuru/ambience';
import type { GitaVerse } from '../../lib/dharma/gita/types';

export interface VerseVoice {
  state: PlayerState;
  highlight: Highlight | null;
  /** Parts that had no voice on this phone (words still light up). */
  noVoice: Set<VoiceKind>;
  /** True while a whole chapter is playing. */
  chapterMode: boolean;
  playVerse: () => void;
  playChapter: () => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
}

/**
 * Drives the player for the verse on screen. onVerseEnd runs when a verse
 * finishes in chapter mode; return false when there is no next verse.
 */
export function useVerseVoice(verse: GitaVerse | undefined, chapter: number, onVerseEnd: () => boolean): VerseVoice {
  const [prefs] = useVoicePrefs();
  const [state, setState] = useState<PlayerState>('idle');
  const [highlight, setHighlight] = useState<Highlight | null>(null);
  const [noVoice, setNoVoice] = useState<Set<VoiceKind>>(new Set());
  const [chapterMode, setChapterMode] = useState(false);
  const player = useRef<VersePlayer | null>(null);
  const live = useRef({ verse, chapter, prefs, chapterMode, onVerseEnd });
  live.current = { verse, chapter, prefs, chapterMode, onVerseEnd };
  const autoNext = useRef(false);

  if (!player.current) {
    player.current = createVersePlayer({
      onWord: setHighlight,
      onState: (s) => { setState(s); if (s !== 'playing') sendSpeaking({ mouth: 0 }); ambience().duck(s === 'playing'); },
      onMouth: (m) => { if (live.current.prefs.lips) sendSpeaking({ mouth: m }); },
      onNoVoice: (k) => setNoVoice((old) => new Set(old).add(k)),
      onDone: () => {
        quiet();
        if (!live.current.chapterMode) return;
        const more = live.current.onVerseEnd();
        if (more) autoNext.current = true;
        else setChapterMode(false);
      },
    });
  }

  // Voices arrive late on some phones; check early so the "no Hindi voice" note is right.
  useEffect(() => {
    let alive = true;
    void loadVoices().then((vs) => {
      if (!alive) return;
      const missing = new Set<VoiceKind>();
      if (!canSpeak() || !pickVoice(vs, 'sa')) missing.add('sa');
      if (!canSpeak()) missing.add('en');
      setNoVoice(missing);
    });
    return () => { alive = false; };
  }, []);

  const start = useCallback(async () => {
    const { verse: v, chapter: c, prefs: p } = live.current;
    if (!v) return;
    sendSpeaking({ speaker: v.sp, kind: null, mouth: 0 });
    // Round 4: the sound of the field starts with the first tap (phones need a tap for sound).
    if (p.ambience) {
      const amb = ambience();
      amb.start();
      if (c === 1 && v.n >= 12 && v.n <= 19) amb.conch(v.n);
    }
    const segs = buildVerseSegments(v, { sanskrit: p.sanskrit, meaning: p.meaning });
    const rec = p.sanskrit ? await findRecitation(c, v.n) : null;
    player.current!.setRate(p.rate);
    player.current!.play(segs, rec);
  }, []);

  // A new verse: carry on in chapter mode, otherwise stop what was playing.
  useEffect(() => {
    if (autoNext.current) {
      autoNext.current = false;
      const t = setTimeout(() => { void start(); }, 900);
      return () => clearTimeout(t);
    }
    player.current?.stop();
    setChapterMode(false);
    quiet();
    return undefined;
  }, [verse, chapter, start]);

  useEffect(() => { player.current?.setRate(prefs.rate); }, [prefs.rate]);
  useEffect(() => () => { player.current?.stop(); quiet(); ambience().stop(); }, []);
  useEffect(() => { if (!prefs.ambience) ambience().stop(); }, [prefs.ambience]);
  useWakeLock(chapterMode && state !== 'idle');

  return {
    state,
    highlight,
    noVoice,
    chapterMode,
    playVerse: () => { setChapterMode(false); void start(); },
    playChapter: () => { setChapterMode(true); live.current.chapterMode = true; void start(); },
    pause: () => player.current?.pause(),
    resume: () => player.current?.resume(),
    stop: () => { setChapterMode(false); player.current?.stop(); quiet(); },
  };
}

const hlClass = 'bg-amber-300/90 text-black rounded px-0.5 -mx-0.5';

/** The Sanskrit, one half-line per row, the word being said lit up. */
export function KaraokeSanskrit({ verse, script, highlight, className }: { verse: GitaVerse; script: SanskritScript; highlight: Highlight | null; className?: string }) {
  return (
    <div lang="sa" className={className}>
      {verse.sa.map((line, k) => {
        const words = line.split(/\s+/).filter(Boolean);
        return (
          <p key={k}>
            {words.map((w, j) => (
              <span key={j} className={`transition-colors duration-150 ${highlight?.kind === 'sa' && highlight.line === k && highlight.word === j ? hlClass : ''}`}>
                {toScript(w, script)}{j < words.length - 1 ? ' ' : ''}
              </span>
            ))}
            {' '}{k === verse.sa.length - 1 ? '॥' : '।'}
          </p>
        );
      })}
    </div>
  );
}

/** The Roman transliteration, following the same word. */
export function KaraokeIast({ verse, highlight, className }: { verse: GitaVerse; highlight: Highlight | null; className?: string }) {
  return (
    <div lang="sa-Latn" className={className}>
      {verse.sa.map((line, k) => {
        const words = line.split(/\s+/).filter(Boolean);
        return (
          <p key={k}>
            {words.map((w, j) => (
              <span key={j} className={highlight?.kind === 'sa' && highlight.line === k && highlight.word === j ? 'text-amber-200 not-italic font-semibold' : ''}>
                {toIast(w)}{j < words.length - 1 ? ' ' : ''}
              </span>
            ))}
          </p>
        );
      })}
    </div>
  );
}

/** The meaning, the word being read lit up. */
export function KaraokeMeaning({ text, highlight, className }: { text: string; highlight: Highlight | null; className?: string }) {
  const words = meaningWords(text);
  return (
    <p className={className}>
      {words.map((w, j) => (
        <span key={j} className={highlight?.kind === 'en' && highlight.word === j ? 'bg-amber-200/25 rounded' : ''}>
          {w}{j < words.length - 1 ? ' ' : ''}
        </span>
      ))}
    </p>
  );
}

/** The line being said, shown over the 3D scene like a film caption. */
export function SceneCaption({ verse, script, highlight }: { verse: GitaVerse; script: SanskritScript; highlight: Highlight | null }) {
  if (!highlight) return null;
  let body: ReactNode;
  if (highlight.kind === 'sa') {
    const words = (verse.sa[highlight.line] ?? '').split(/\s+/).filter(Boolean);
    body = (
      <span lang="sa">
        {words.map((w, j) => (
          <span key={j} className={j === highlight.word ? 'text-amber-300' : 'text-white/85'}>{toScript(w, script)}{j < words.length - 1 ? ' ' : ''}</span>
        ))}
      </span>
    );
  } else {
    const words = meaningWords(verse.en);
    const from = Math.max(0, highlight.word - 5);
    const to = Math.min(words.length, from + 12);
    body = (
      <span>
        {from > 0 ? '… ' : ''}
        {words.slice(from, to).map((w, j) => (
          <span key={j} className={from + j === highlight.word ? 'text-amber-200' : 'text-white/85'}>{w}{' '}</span>
        ))}
        {to < words.length ? '…' : ''}
      </span>
    );
  }
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-2 bottom-2 flex justify-center">
      <p className="max-w-full rounded-xl bg-black/55 px-3 py-1.5 text-center text-sm leading-snug backdrop-blur-sm">{body}</p>
    </div>
  );
}

const chip = (on: boolean) => `min-h-9 px-3 rounded-full text-xs border ${on ? 'bg-amber-300 text-black border-amber-300 font-bold' : 'border-white/15 text-white/80'}`;

/** Play, pause, chapter mode, speed and the two voice switches. */
export function VoiceBar({ voice }: { voice: VerseVoice }) {
  const [prefs, setPrefs] = useVoicePrefs();
  const playing = voice.state === 'playing';
  const paused = voice.state === 'paused';
  const nothing = !prefs.sanskrit && !prefs.meaning;
  const toggle = (k: keyof GitaVoicePrefs) => { voice.stop(); setPrefs({ [k]: !prefs[k] }); };

  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
      <div className="flex flex-wrap items-center gap-2">
        {playing ? (
          <button type="button" onClick={voice.pause} className="min-h-11 px-4 rounded-full font-bold text-black bg-amber-300 flex items-center gap-1.5">
            <Pause className="w-4 h-4" /> Pause
          </button>
        ) : paused ? (
          <button type="button" onClick={voice.resume} className="min-h-11 px-4 rounded-full font-bold text-black bg-amber-300 flex items-center gap-1.5">
            <Play className="w-4 h-4" /> Carry on
          </button>
        ) : (
          <button type="button" disabled={nothing} onClick={voice.playVerse} className="min-h-11 px-4 rounded-full font-bold text-black bg-amber-300 flex items-center gap-1.5 disabled:opacity-40">
            <Play className="w-4 h-4" /> Play verse
          </button>
        )}
        {voice.state === 'idle' ? (
          <button type="button" disabled={nothing} onClick={voice.playChapter} className="min-h-11 px-4 rounded-full border border-white/20 text-sm flex items-center gap-1.5 disabled:opacity-40">
            <ListMusic className="w-4 h-4" /> Play chapter
          </button>
        ) : (
          <button type="button" onClick={voice.stop} className="min-h-11 px-4 rounded-full border border-white/20 text-sm flex items-center gap-1.5">
            <Square className="w-3.5 h-3.5" /> Stop{voice.chapterMode ? ' chapter' : ''}
          </button>
        )}
        <div role="radiogroup" aria-label="Speed" className="flex items-center gap-1 ml-auto">
          {RATES.map((r) => (
            <button key={r} type="button" role="radio" aria-checked={prefs.rate === r} onClick={() => setPrefs({ rate: r })} className={chip(prefs.rate === r)}>
              {r === 1 ? '1×' : `${r}×`}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <button type="button" aria-pressed={prefs.sanskrit} onClick={() => toggle('sanskrit')} className={chip(prefs.sanskrit)}>Sanskrit voice</button>
        <button type="button" aria-pressed={prefs.meaning} onClick={() => toggle('meaning')} className={chip(prefs.meaning)}>Meaning voice</button>
        <button type="button" aria-pressed={prefs.lips} onClick={() => setPrefs({ lips: !prefs.lips })} className={chip(prefs.lips)} title="Krishna’s lips move gently with the voice in the 3D view">Lips move</button>
        <button
          type="button"
          aria-pressed={prefs.ambience}
          onClick={() => { const on = !prefs.ambience; setPrefs({ ambience: on }); if (on) ambience().start(); else ambience().stop(); }}
          className={chip(prefs.ambience)}
          title="Wind, the far armies, a soft tanpura and the conches. Off for calm."
        >
          Sound of the field
        </button>
      </div>
      {prefs.sanskrit && voice.noVoice.has('sa') && (
        <p className="text-[11px] text-white/55">
          This phone has no Hindi voice, so the Sanskrit lights up word by word without sound. To hear it, add a Hindi voice: on Android in Settings, Text-to-speech; on iPhone in Settings, Accessibility, Spoken Content, Voices.
        </p>
      )}
      {voice.noVoice.has('en') && (
        <p className="text-[11px] text-white/55">This browser can’t speak, so the words light up without sound.</p>
      )}
      <p className="text-[11px] text-white/40">Read by your phone’s own voice. It reads the Sanskrit carefully but can’t chant it; a reciter’s recording will replace it when one is added.</p>
    </div>
  );
}
