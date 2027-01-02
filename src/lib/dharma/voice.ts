/**
 * Speaking Krishna round 1: the phone's own voice reads each Gita verse.
 * The Sanskrit is read by a Hindi voice straight from the Devanagari, and
 * the meaning by an Indian English voice. Words light up as they are said:
 * exactly where the phone reports each spoken word, otherwise from timing
 * worked out from syllable counts. No AI, nothing sent anywhere.
 *
 * Reciter-ready: when a recorded recitation of a verse exists (see
 * recitation.ts), the recording plays instead of the Hindi voice and the
 * words follow its timing file.
 *
 * Other parts of the app (the 3D scene's lips, in round 4) listen through
 * the events given to createVersePlayer; nothing here knows about 3D.
 */
import type { GitaVerse } from './gita/types';

export type VoiceKind = 'sa' | 'en';

/** One thing to say: a Sanskrit half-line, or one sentence of the meaning. */
export interface VoiceSegment {
  kind: VoiceKind;
  /** Sanskrit: which half-line. Meaning: always 0. */
  line: number;
  text: string;
  words: string[];
  /** Where each word starts in text (for the phone's word reports). */
  offsets: number[];
  /** Meaning only: the index of this sentence's first word in the whole meaning. */
  base: number;
}

/** Which word is being said: Sanskrit half-line and word, or the meaning's word number. */
export interface Highlight { kind: VoiceKind; line: number; word: number }

export type PlayerState = 'idle' | 'playing' | 'paused';

/* ------------------------------------------------------------------ text */

/** Words of a text and where each starts. */
export function wordsOf(text: string): { words: string[]; offsets: number[] } {
  const words: string[] = [];
  const offsets: number[] = [];
  const re = /\S+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) { words.push(m[0]); offsets.push(m.index); }
  return { words, offsets };
}

const DEVA_CONS = /[\u0915-\u0939\u0958-\u095F\u0933]/;
const DEVA_VOWEL = /[\u0905-\u0914\u0960\u0961]/;
const VIRAMA = '\u094D';

/** Syllables (aksharas) in a Devanagari word: each vowel letter, and each consonant that isn't joined to the next by a virama. */
export function aksharaCount(word: string): number {
  const chars = [...word];
  let n = 0;
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    if (DEVA_VOWEL.test(c)) n++;
    else if (DEVA_CONS.test(c)) {
      let j = i + 1;
      while (chars[j] === '\u093C') j++;
      if (chars[j] !== VIRAMA) n++;
    }
  }
  return Math.max(1, n);
}

/** Rough syllables in an English word (vowel groups), at least one. */
export function latinSyllables(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return 1;
  const groups = w.replace(/e$/, '').match(/[aeiouy]+/g);
  return Math.max(1, groups ? groups.length : 1);
}

/** About how fast the phone voices talk at speed 1 (syllables a second). */
const SYLLABLES_PER_SECOND: Record<VoiceKind, number> = { sa: 5.2, en: 4.4 };

/**
 * When each word starts (ms from the start of the segment) and how long the
 * whole segment takes, at the given speed. Used when the phone doesn't
 * report words, and for silent reading when there is no voice.
 */
export function estimateWordTimes(words: string[], kind: VoiceKind, rate = 1): { starts: number[]; total: number } {
  const per = 1000 / (SYLLABLES_PER_SECOND[kind] * Math.max(0.3, rate));
  const starts: number[] = [];
  let t = 0;
  for (const w of words) {
    starts.push(Math.round(t));
    const syl = kind === 'sa' ? aksharaCount(w) : latinSyllables(w);
    // A small pause after each word, and a longer one after a comma or full stop.
    const pause = /[,;:]$/.test(w) ? 2 : /[.!?]$/.test(w) ? 3 : 0.4;
    t += (syl + pause) * per;
  }
  return { starts, total: Math.round(t) };
}

/** The word a character position falls in (for the phone's word reports). */
export function wordAt(offsets: number[], charIndex: number): number {
  let k = 0;
  for (let i = 0; i < offsets.length; i++) { if (offsets[i] <= charIndex) k = i; else break; }
  return k;
}

/** Sentences of the meaning, so each is said separately (long speech gets cut off on some phones). */
export function sentencesOf(text: string): string[] {
  const parts = text.match(/[^.!?]+[.!?]+["'’”)]*\s*|[^.!?]+$/g);
  return (parts ?? [text]).map((s) => s.trim()).filter(Boolean);
}

/** What to say for one verse, in order: the Sanskrit half-lines, then the meaning. */
export function buildVerseSegments(verse: Pick<GitaVerse, 'sa' | 'en'>, opts: { sanskrit: boolean; meaning: boolean }): VoiceSegment[] {
  const out: VoiceSegment[] = [];
  if (opts.sanskrit) {
    verse.sa.forEach((line, i) => {
      const { words, offsets } = wordsOf(line);
      if (words.length) out.push({ kind: 'sa', line: i, text: line, words, offsets, base: 0 });
    });
  }
  if (opts.meaning) {
    let base = 0;
    for (const s of sentencesOf(verse.en)) {
      const { words, offsets } = wordsOf(s);
      if (!words.length) continue;
      out.push({ kind: 'en', line: 0, text: s, words, offsets, base });
      base += words.length;
    }
  }
  return out;
}

/** The meaning split into words the same way the player counts them. */
export function meaningWords(en: string): string[] {
  return sentencesOf(en).flatMap((s) => wordsOf(s).words);
}

/* ---------------------------------------------------------------- voices */

export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';

const WANT: Record<VoiceKind, string[]> = {
  // A Hindi voice reads Devanagari Sanskrit best; Marathi and Nepali voices read the same letters.
  sa: ['hi-IN', 'hi', 'mr-IN', 'mr', 'ne-NP', 'ne', 'sa-IN', 'sa'],
  en: ['en-IN', 'en-GB', 'en-US', 'en'],
};

/** The best installed voice for Sanskrit or for the meaning, or null. */
export function pickVoice(voices: SpeechSynthesisVoice[], kind: VoiceKind): SpeechSynthesisVoice | null {
  for (const want of WANT[kind]) {
    const exact = voices.filter((v) => v.lang.replace('_', '-').toLowerCase() === want.toLowerCase());
    const loose = want.includes('-') ? [] : voices.filter((v) => v.lang.toLowerCase().startsWith(`${want.toLowerCase()}-`) || v.lang.toLowerCase().startsWith(`${want.toLowerCase()}_`));
    const list = exact.length ? exact : loose;
    if (list.length) return list.find((v) => v.localService) ?? list[0];
  }
  return null;
}

/** Voices load late on some phones; this waits briefly for them. */
export function loadVoices(timeoutMs = 1500): Promise<SpeechSynthesisVoice[]> {
  if (!canSpeak()) return Promise.resolve([]);
  const now = window.speechSynthesis.getVoices();
  if (now.length) return Promise.resolve(now);
  return new Promise((resolve) => {
    const done = () => { window.speechSynthesis.removeEventListener?.('voiceschanged', done); resolve(window.speechSynthesis.getVoices()); };
    window.speechSynthesis.addEventListener?.('voiceschanged', done);
    setTimeout(done, timeoutMs);
  });
}

/* ---------------------------------------------------------------- player */

/** A recorded recitation of a verse's Sanskrit: the audio and when each word starts. */
export interface Recitation {
  url: string;
  /** [half-line, word, start in seconds], in order. */
  words: [number, number, number][];
}

export interface PlayerEvents {
  onWord?: (h: Highlight | null) => void;
  /** Mouth openness 0..1 while a voice is sounding (for the 3D lips in round 4). */
  onMouth?: (open: number) => void;
  onState?: (s: PlayerState) => void;
  /** The whole verse has been said. */
  onDone?: () => void;
  /** Sanskrit or meaning had no voice on this phone; the words still light up. */
  onNoVoice?: (kind: VoiceKind) => void;
}

export interface VersePlayer {
  play: (segments: VoiceSegment[], recitation?: Recitation | null) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  setRate: (rate: number) => void;
  readonly state: PlayerState;
}

interface Deps {
  synth?: SpeechSynthesis | null;
  makeUtterance?: (text: string) => SpeechSynthesisUtterance;
  voices?: () => SpeechSynthesisVoice[];
  makeAudio?: (url: string) => HTMLAudioElement;
}

/** Plays verses through the phone's voices (or a recording), reporting words as they are said. */
export function createVersePlayer(ev: PlayerEvents, deps: Deps = {}): VersePlayer {
  const synth = deps.synth !== undefined ? deps.synth : (canSpeak() ? window.speechSynthesis : null);
  const makeUtterance = deps.makeUtterance ?? ((t: string) => new SpeechSynthesisUtterance(t));
  const listVoices = deps.voices ?? (() => (synth ? synth.getVoices() : []));
  const makeAudio = deps.makeAudio ?? ((u: string) => new Audio(u));

  let state: PlayerState = 'idle';
  let rate = 1;
  let segs: VoiceSegment[] = [];
  let rec: Recitation | null = null;
  let idx = 0;
  let run = 0; // bumps on every start/stop so stale callbacks do nothing
  let timers: ReturnType<typeof setTimeout>[] = [];
  let audio: HTMLAudioElement | null = null;
  let raf = 0;
  const warned = new Set<VoiceKind>();

  const setState = (s: PlayerState) => { if (state !== s) { state = s; ev.onState?.(s); } };
  const clearTimers = () => { timers.forEach(clearTimeout); timers = []; if (raf) { cancelAnimationFrame(raf); raf = 0; } };
  const later = (fn: () => void, ms: number) => { timers.push(setTimeout(fn, ms)); };
  const word = (s: VoiceSegment, i: number) => ev.onWord?.({ kind: s.kind, line: s.line, word: s.base + i });

  /** Mouth pulses from syllable timing (estimated), while a voice sounds. */
  const mouthFor = (s: VoiceSegment, starts: number[], my: number) => {
    if (!ev.onMouth) return;
    s.words.forEach((w, i) => {
      const syl = s.kind === 'sa' ? aksharaCount(w) : latinSyllables(w);
      const next = starts[i + 1] ?? starts[i] + syl * 200;
      const per = Math.max(60, (next - starts[i]) / (syl + 0.4));
      for (let k = 0; k < syl; k++) {
        later(() => { if (run === my) ev.onMouth?.(0.55 + 0.35 * ((i + k) % 2)); }, starts[i] + k * per);
        later(() => { if (run === my) ev.onMouth?.(0.1); }, starts[i] + k * per + per * 0.6);
      }
    });
  };

  const finish = () => {
    clearTimers();
    ev.onWord?.(null);
    ev.onMouth?.(0);
    setState('idle');
    ev.onDone?.();
  };

  const nextSeg = (my: number) => {
    if (run !== my) return;
    ev.onMouth?.(0);
    const cur = segs[idx];
    idx++;
    if (idx >= segs.length) { finish(); return; }
    const gap = cur && segs[idx].kind !== cur.kind ? 650 : 220;
    later(() => { if (run === my) speakSeg(my); }, gap);
  };

  /** No voice: light the words up by estimated timing, silently. */
  const silent = (s: VoiceSegment, my: number) => {
    const { starts, total } = estimateWordTimes(s.words, s.kind, rate);
    starts.forEach((t, i) => later(() => { if (run === my) word(s, i); }, t));
    later(() => nextSeg(my), total);
  };

  const playRecitation = (my: number) => {
    if (!rec) return;
    const saSegs = segs.filter((x) => x.kind === 'sa');
    const a = makeAudio(rec.url);
    audio = a;
    a.playbackRate = rate;
    const words = rec.words;
    let k = 0;
    const step = () => {
      if (run !== my || audio !== a) return;
      const t = a.currentTime;
      while (k < words.length && words[k][2] <= t) {
        const [line, w] = words[k];
        ev.onWord?.({ kind: 'sa', line, word: w });
        ev.onMouth?.(0.6);
        later(() => { if (run === my) ev.onMouth?.(0.15); }, 120);
        k++;
      }
      raf = requestAnimationFrame(step);
    };
    a.onended = () => {
      if (run !== my) return;
      audio = null;
      idx = saSegs.length - 1;
      nextSeg(my);
    };
    a.onerror = () => {
      // The recording couldn't play: fall back to the phone's voice.
      if (run !== my) return;
      audio = null; rec = null; idx = 0; speakSeg(my);
    };
    void a.play().then(() => { raf = requestAnimationFrame(step); }).catch(() => a.onerror?.(new Event('error') as any));
  };

  const speakSeg = (my: number) => {
    if (run !== my) return;
    const s = segs[idx];
    if (!s) { finish(); return; }
    if (s.kind === 'sa' && rec && idx === segs.findIndex((x) => x.kind === 'sa')) { playRecitation(my); return; }
    const voice = synth ? pickVoice(listVoices(), s.kind) : null;
    if (!synth || (!voice && s.kind === 'sa')) {
      if (!warned.has(s.kind)) { warned.add(s.kind); ev.onNoVoice?.(s.kind); }
      silent(s, my);
      return;
    }
    const u = makeUtterance(s.text);
    u.lang = voice?.lang ?? (s.kind === 'sa' ? 'hi-IN' : 'en-IN');
    if (voice) u.voice = voice;
    u.rate = rate * (s.kind === 'sa' ? 0.9 : 1);
    u.pitch = 1;
    let heard = false;
    let fallback = false;
    u.onstart = () => {
      if (run !== my) return;
      word(s, 0);
      const { starts } = estimateWordTimes(s.words, s.kind, rate * (s.kind === 'sa' ? 0.9 : 1));
      mouthFor(s, starts, my);
      // If the phone doesn't report words within a moment, follow the estimate.
      later(() => {
        if (run !== my || heard) return;
        fallback = true;
        starts.forEach((t, i) => { if (i > 0) later(() => { if (run === my) word(s, i); }, Math.max(0, t - 700)); });
      }, 700);
    };
    u.onboundary = (e: SpeechSynthesisEvent) => {
      if (run !== my || fallback) return;
      if (e.name && e.name !== 'word') return;
      heard = true;
      word(s, wordAt(s.offsets, e.charIndex));
    };
    u.onend = () => nextSeg(my);
    u.onerror = (e: any) => {
      if (run !== my) return;
      if (e?.error === 'interrupted' || e?.error === 'canceled') return;
      // This voice failed: read the rest of this part silently.
      silent(s, my);
    };
    try {
      synth.speak(u);
    } catch {
      silent(s, my);
    }
  };

  const start = (from: number) => {
    run++;
    clearTimers();
    try { synth?.cancel(); } catch { /* ignore */ }
    idx = from;
    setState('playing');
    const my = run;
    // Some phones drop speech that starts right after cancel().
    later(() => speakSeg(my), 60);
  };

  return {
    play(segments, recitation) {
      segs = segments;
      rec = recitation && recitation.words.length ? recitation : null;
      if (!segs.length) { finish(); return; }
      start(0);
    },
    pause() {
      if (state !== 'playing') return;
      run++;
      clearTimers();
      try { synth?.cancel(); } catch { /* ignore */ }
      if (audio) audio.pause();
      ev.onMouth?.(0);
      setState('paused');
    },
    resume() {
      if (state !== 'paused') return;
      if (audio) {
        run++;
        const my = run;
        setState('playing');
        void audio.play().catch(() => undefined);
        const a = audio;
        const words = rec?.words ?? [];
        let k = words.findIndex((w) => w[2] > a.currentTime);
        if (k < 0) k = words.length;
        const step = () => {
          if (run !== my || audio !== a) return;
          while (k < words.length && words[k][2] <= a.currentTime) { ev.onWord?.({ kind: 'sa', line: words[k][0], word: words[k][1] }); k++; }
          raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
        return;
      }
      // Speech can't resume mid-line reliably on phones, so the current line starts again.
      start(idx);
    },
    stop() {
      run++;
      clearTimers();
      try { synth?.cancel(); } catch { /* ignore */ }
      if (audio) { audio.pause(); audio = null; }
      ev.onWord?.(null);
      ev.onMouth?.(0);
      setState('idle');
    },
    setRate(r) {
      rate = Math.max(0.5, Math.min(1.5, r));
      if (audio) audio.playbackRate = rate;
    },
    get state() { return state; },
  };
}
