/**
 * Vikram aur Betaal — game text. English now; Hindi, Telugu, Tamil and
 * Kannada are added in round 5. The language is the same one picked in the
 * other games (one choice for all).
 */
import { useEffect, useState } from 'react';
import { getLang, LANGS, setLang, type Lang } from '../awaaz/i18n';

export { getLang, setLang, LANGS, type Lang };

/** [English, Hindi, Telugu, Tamil, Kannada]; a missing language falls back to English. */
type Row = string[];
export const T: Record<string, Row> = {
  title: ['Vikram aur Betaal'],
  tagline: ['One riddle every night. One try. Keep Betaal on your shoulder.'],
  back: ['Back'],
  tonight: ['Tonight’s riddle'],
  riddleNo: ['Riddle {n}'],
  answer: ['Answer'],
  pick: ['Pick one answer. You get one try.'],
  sure: ['Answer with “{a}”?'],
  right: ['Right! Betaal stays on your shoulder.'],
  wrong: ['Wrong! Betaal laughs and flies back to the tree.'],
  saved: ['Your second chance for this week kept your streak going.'],
  theAnswer: ['The answer: {a}'],
  streak: ['{n}-night streak'],
  streak1: ['1-night streak'],
  best: ['Best: {n}'],
  noStreak: ['Start a streak tonight'],
  secondChance: ['Second chance ready this week'],
  secondUsed: ['Second chance used this week'],
  coins: ['+{n} coins'],
  coinLimit: ['That’s the most coins this game pays today. More tomorrow!'],
  nextIn: ['Next riddle in {h}h {m}m'],
  nextInShort: ['Next riddle in {m}m {s}s'],
  newRiddle: ['A new riddle is here!'],
  loadNew: ['Open the new riddle'],
  loading: ['Betaal is waking up…'],
  offline: ['Betaal can’t be reached right now. Check your connection and try again.'],
  signin: ['Sign in to answer tonight’s riddle.'],
  tryAgain: ['Try again'],
  englishOnly: ['This riddle isn’t in your language yet, so it’s in English.'],
  sending: ['Betaal is listening…'],
  tabTonight: ['Tonight'],
  tabTales: ['Tales'],
  tales: ['All tales'],
  taleNo: ['Tale {n}'],
  next: ['Next'],
  question: ['Betaal’s question'],
  kingSays: ['King Vikram says:'],
  agree: ['You think like the king!'],
  disagree: ['The king saw it differently.'],
  silent: ['Nobody can answer this one, not even the king.'],
  lockedTale: ['Finish the tale before it to hear this one'],
  again: ['Read again'],
};

const IDX: Record<Lang, number> = { en: 0, hi: 1, te: 2, ta: 3, kn: 4 };

export function tr(lang: Lang, key: string, vars: Record<string, string | number> = {}): string {
  const row = T[key];
  let s = row ? (row[IDX[lang] ?? 0] || row[0]) : key;
  for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

export function useBetaalT() {
  const [lang, setL] = useState<Lang>(getLang);
  useEffect(() => {
    const on = (e: Event) => setL((e as CustomEvent).detail as Lang);
    window.addEventListener('awaaz-lang', on);
    return () => window.removeEventListener('awaaz-lang', on);
  }, []);
  return { lang, t: (key: string, vars?: Record<string, string | number>) => tr(lang, key, vars) };
}
