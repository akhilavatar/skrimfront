import { describe, it, expect, vi, afterEach } from 'vitest';
import { aksharaCount, latinSyllables, wordsOf, wordAt, sentencesOf, buildVerseSegments, estimateWordTimes, meaningWords, pickVoice, createVersePlayer } from './voice';
import { validTimings } from './recitation';
import ch01 from './gita/data/ch01';

describe('speaking Krishna: text', () => {
  it('counts Sanskrit syllables', () => {
    expect(aksharaCount('धर्मक्षेत्रे')).toBe(4); // dhar-ma-kṣe-tre
    expect(aksharaCount('कुरुक्षेत्रे')).toBe(4); // ku-ru-kṣe-tre
    expect(aksharaCount('समवेता')).toBe(4);
    expect(aksharaCount('युयुत्सवः')).toBe(4);
  });
  it('counts English syllables roughly', () => {
    expect(latinSyllables('Arjuna')).toBe(3);
    expect(latinSyllables('the')).toBe(1);
  });
  it('finds words and their starts', () => {
    const w = wordsOf('धर्मक्षेत्रे कुरुक्षेत्रे समवेता युयुत्सवः');
    expect(w.words).toHaveLength(4);
    expect(wordAt(w.offsets, 0)).toBe(0);
    expect(wordAt(w.offsets, w.offsets[2] + 1)).toBe(2);
    expect(wordAt(w.offsets, 999)).toBe(3);
  });
  it('splits the meaning into sentences and keeps word numbers across them', () => {
    expect(sentencesOf('One. Two words! Three?')).toEqual(['One.', 'Two words!', 'Three?']);
    const segs = buildVerseSegments({ sa: ['क ख', 'ग'], en: 'A b. C d e.' }, { sanskrit: true, meaning: true });
    expect(segs.map((s) => s.kind)).toEqual(['sa', 'sa', 'en', 'en']);
    expect(segs[3].base).toBe(2);
    expect(meaningWords('A b. C d e.')).toHaveLength(5);
  });
  it('leaves out what is switched off', () => {
    const v = { sa: ['क ख'], en: 'A b.' };
    expect(buildVerseSegments(v, { sanskrit: false, meaning: true }).every((s) => s.kind === 'en')).toBe(true);
    expect(buildVerseSegments(v, { sanskrit: true, meaning: false }).every((s) => s.kind === 'sa')).toBe(true);
  });
  it('estimates word times that grow and slow down at lower speed', () => {
    const words = wordsOf(ch01[0].sa[0]).words;
    const a = estimateWordTimes(words, 'sa', 1);
    const b = estimateWordTimes(words, 'sa', 0.75);
    expect(a.starts[0]).toBe(0);
    expect(a.starts).toEqual([...a.starts].sort((x, y) => x - y));
    expect(b.total).toBeGreaterThan(a.total);
  });
  it('every Gita verse of chapter 1 gives Sanskrit and meaning parts', () => {
    for (const v of ch01) {
      const segs = buildVerseSegments(v, { sanskrit: true, meaning: true });
      expect(segs.some((s) => s.kind === 'sa')).toBe(true);
      expect(segs.some((s) => s.kind === 'en')).toBe(true);
    }
  });
});

describe('speaking Krishna: voices', () => {
  const v = (lang: string, localService = true) => ({ lang, localService, name: lang, voiceURI: lang, default: false }) as SpeechSynthesisVoice;
  it('picks Hindi for Sanskrit and Indian English for the meaning', () => {
    const list = [v('en-US'), v('hi-IN'), v('en-IN')];
    expect(pickVoice(list, 'sa')?.lang).toBe('hi-IN');
    expect(pickVoice(list, 'en')?.lang).toBe('en-IN');
  });
  it('has no Sanskrit voice when no Devanagari voice is installed', () => {
    expect(pickVoice([v('en-US'), v('fr-FR')], 'sa')).toBeNull();
    expect(pickVoice([v('en-US')], 'en')?.lang).toBe('en-US');
  });
  it('checks reciter timing files', () => {
    expect(validTimings([[0, 0, 0], [0, 1, 0.6]])).toBe(true);
    expect(validTimings([[0, 0, 1], [0, 1, 0.5]])).toBe(false);
    expect(validTimings([])).toBe(false);
    expect(validTimings([[0, 0]])).toBe(false);
  });
});

describe('speaking Krishna: player without a voice', () => {
  afterEach(() => vi.useRealTimers());
  it('still lights up every word in order and finishes', () => {
    vi.useFakeTimers();
    const seen: string[] = [];
    let done = false;
    let noVoice: string[] = [];
    const p = createVersePlayer({
      onWord: (h) => { if (h) seen.push(`${h.kind}${h.line}:${h.word}`); },
      onDone: () => { done = true; },
      onNoVoice: (k) => { noVoice.push(k); },
    }, { synth: null });
    p.play(buildVerseSegments({ sa: ['क ख', 'ग'], en: 'A b. C.' }, { sanskrit: true, meaning: true }));
    expect(p.state).toBe('playing');
    vi.advanceTimersByTime(30000);
    expect(seen).toEqual(['sa0:0', 'sa0:1', 'sa1:0', 'en0:0', 'en0:1', 'en0:2']);
    expect(done).toBe(true);
    expect(p.state).toBe('idle');
    expect(noVoice).toEqual(['sa', 'en']);
  });
  it('pauses and resumes from the same line', () => {
    vi.useFakeTimers();
    const seen: string[] = [];
    const p = createVersePlayer({ onWord: (h) => { if (h) seen.push(`${h.kind}${h.line}:${h.word}`); } }, { synth: null });
    p.play(buildVerseSegments({ sa: ['क ख', 'ग घ'], en: 'A.' }, { sanskrit: true, meaning: false }));
    vi.advanceTimersByTime(100);
    p.pause();
    expect(p.state).toBe('paused');
    const at = seen.length;
    vi.advanceTimersByTime(10000);
    expect(seen.length).toBe(at);
    p.resume();
    vi.advanceTimersByTime(10000);
    expect(seen.slice(-2)).toEqual(['sa1:0', 'sa1:1']);
    expect(p.state).toBe('idle');
  });
});

describe('speaking Krishna: player with a phone voice', () => {
  afterEach(() => vi.useRealTimers());
  it('follows the words the phone reports', () => {
    vi.useFakeTimers();
    const spoken: any[] = [];
    const synth = { speak: (u: any) => spoken.push(u), cancel: () => undefined, getVoices: () => [] } as unknown as SpeechSynthesis;
    const voices = () => [{ lang: 'hi-IN', localService: true }, { lang: 'en-IN', localService: true }] as SpeechSynthesisVoice[];
    const seen: string[] = [];
    let done = false;
    const p = createVersePlayer({ onWord: (h) => { if (h) seen.push(`${h.kind}:${h.word}`); }, onDone: () => { done = true; } }, { synth, voices, makeUtterance: (t) => ({ text: t } as any) });
    p.play(buildVerseSegments({ sa: ['क ख'], en: 'Ab cd.' }, { sanskrit: true, meaning: true }));
    vi.advanceTimersByTime(100);
    const u = spoken[0];
    expect(u.lang).toBe('hi-IN');
    u.onstart();
    u.onboundary({ name: 'word', charIndex: 2 });
    u.onend();
    vi.advanceTimersByTime(1000);
    const e = spoken[1];
    expect(e.lang).toBe('en-IN');
    e.onstart();
    e.onboundary({ name: 'word', charIndex: 3 });
    e.onend();
    expect(seen).toEqual(['sa:0', 'sa:1', 'en:0', 'en:1']);
    expect(done).toBe(true);
  });
});
