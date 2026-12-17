// Improvement round 3 (PUL-P-I02): this phone's copy of the Hidden Words list,
// so posts that were already on screen (or saved on the phone) when a word
// was hidden fold into a "Hidden post · Show" strip. The server already
// leaves such posts out of new feed pages.
import { useEffect, useState } from 'react';
import { getHiddenWords } from './privacyApi';

const EVENT = 'skrim_hidden_words_changed';
let cache: string[] | null = null;
let inFlight: Promise<string[]> | null = null;

function normalise(words: string[]): string[] {
  return Array.from(new Set(words.map((w) => w.trim().toLowerCase()).filter(Boolean)));
}

export function loadHiddenWords(): Promise<string[]> {
  if (cache) return Promise.resolve(cache);
  if (!inFlight) {
    inFlight = getHiddenWords()
      .then((w) => { cache = normalise(w); return cache; })
      .catch(() => [] as string[])
      .finally(() => { inFlight = null; });
  }
  return inFlight;
}

/** Call after adding or removing a hidden word, so open screens update. */
export function setHiddenWordsLocal(words: string[]): void {
  cache = normalise(words);
  try { window.dispatchEvent(new CustomEvent(EVENT, { detail: cache })); } catch { /* ignore */ }
}

export function addHiddenWordLocal(word: string): void {
  setHiddenWordsLocal([...(cache || []), word]);
}

export function removeHiddenWordLocal(word: string): void {
  const w = word.trim().toLowerCase();
  setHiddenWordsLocal((cache || []).filter((x) => x !== w));
}

export function isHiddenWordListed(word: string, words: string[] | null = cache): boolean {
  return !!words && words.includes(word.trim().toLowerCase());
}

/** The text a feed item shows, for matching. */
export function postMatchText(post: any): string {
  if (!post) return '';
  const own = [post.caption, post.text, post.content].filter((x) => typeof x === 'string').join(' ');
  const inner = post.originalPost ? postMatchText(post.originalPost) : '';
  return `${own} ${inner}`.toLowerCase();
}

/** The hidden word this post contains, if any (same substring rule as the server). */
export function matchedHiddenWord(post: any, words: string[]): string | null {
  if (!words.length) return null;
  const text = postMatchText(post);
  if (!text.trim()) return null;
  return words.find((w) => text.includes(w)) || null;
}

export function useHiddenWords(): string[] {
  const [words, setWords] = useState<string[]>(cache || []);
  useEffect(() => {
    let alive = true;
    loadHiddenWords().then((w) => { if (alive) setWords(w); });
    const on = (e: Event) => setWords(((e as CustomEvent).detail as string[]) || []);
    window.addEventListener(EVENT, on);
    return () => { alive = false; window.removeEventListener(EVENT, on); };
  }, []);
  return words;
}
