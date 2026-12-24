/**
 * Dharmakshetra — game text. English now; Hindi, Telugu, Tamil and Kannada
 * join in round 9 (for a native speaker to check). The language is the same
 * one picked in the other games (one choice for all).
 */
import { useEffect, useState } from 'react';
import { getLang, LANGS, setLang, type Lang } from '../awaaz/i18n';

export { getLang, setLang, LANGS, type Lang };

/** [English, Hindi, Telugu, Tamil, Kannada]; a missing language falls back to English. */
type Row = string[];
export const T: Record<string, Row> = {
  title: ['Dharmakshetra'],
  tagline: ['Train with the Pandavas. Fight with dharma.'],
  ageNote: ['12+'],
  back: ['Back'],
  level: ['Level {n}'],
  play: ['Play'],
  replay: ['Try again'],
  next: ['Next level'],
  map: ['Levels'],
  locked: ['Clear the level before it to open this one.'],
  partLocked: ['Clear level {n} of the part before to open this one.'],
  moreSoon: ['More levels soon'],
  noLevel: ['This level isn’t here yet.'],
  sound: ['Sound'],
  settings: ['Settings'],
  part_1: ['Hastinapur'],
  part_2: ['Varanavata'],
  part_3: ['Panchala'],
  part_4: ['Indraprastha'],
  part_5: ['Virata'],
  part_6: ['Upaplavya'],
  part_7: ['Kurukshetra: the first days'],
  part_8: ['Kurukshetra: the Chakravyuha'],
  part_9: ['Kurukshetra: the last days'],
  part_10: ['After the war'],
  part_1_line: ['The practice field of the young princes'],
  brother_bhima: ['Bhima'],
  brother_arjuna: ['Arjuna'],
  brother_yudhishthira: ['Yudhishthira'],
  brother_nakula: ['Nakula'],
  brother_sahadeva: ['Sahadeva'],
  weapon_bhima: ['Gada (mace)'],
  kind_challenge: ['Challenge'],
  kind_boss: ['Duel'],
  kind_finale: ['Final battle'],
  foes: ['{n} to beat'],
  wave: ['Wave {w} of {n}'],
  timeLeft: ['{s}s'],
  hearts: ['Hearts'],
  tapToStart: ['Tap to start'],
  attack: ['Strike'],
  dodge: ['Roll'],
  special: ['Smash'],
  specialReady: ['Smash ready!'],
  combo3: ['Ground smash!'],
  blocked: ['Blocked: wait till he lowers his shield, or use the third strike'],
  won: ['Victory!'],
  lost: ['Not this time'],
  outOfTime: ['Out of time'],
  starWin: ['Win'],
  starHearts: ['Lose at most one heart'],
  starTime: ['Win within {s} seconds'],
  score: ['Score {n}'],
  saving: ['Saving…'],
  saveFailed: ['Couldn’t save.'],
  retry: ['Try again'],
  coins: ['+{n} coins'],
  howTitle: ['How to fight'],
  how1: ['Move with the joystick (or the arrow keys / WASD).'],
  how2: ['Strike with the gada. Three strikes in a row end with a ground smash that hits all round you.'],
  how3: ['A red ring under a soldier means he is about to strike: roll away.'],
  how4: ['A shield blocks your strikes from the front. Strike after he swings, or use the third strike.'],
  how5: ['Smash (when it glows) hits every foe near you and makes them dizzy.'],
  how6: ['Nobody is hurt here: a beaten soldier kneels and steps out of the practice.'],
  keysHint: ['Keys: J or Space strike, K or Shift roll, L smash.'],
  gotIt: ['Got it'],
  newTitle: ['New here'],
  intro_soldier: ['Practice soldiers fight back. Watch for the red ring and roll away.'],
  intro_shield: ['Shield soldiers block strikes from the front. Wait for them to swing, then strike, or use your third strike.'],
  trial: ['Practice trial'],
};

const IDX: Record<Lang, number> = { en: 0, hi: 1, te: 2, ta: 3, kn: 4 };

export function tr(lang: Lang, key: string, vars: Record<string, string | number> = {}): string {
  const row = T[key];
  let s = row ? (row[IDX[lang] ?? 0] || row[0]) : key;
  for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

export function useDharmaT() {
  const [lang, setL] = useState<Lang>(getLang);
  useEffect(() => {
    const on = (e: Event) => setL((e as CustomEvent).detail as Lang);
    window.addEventListener('awaaz-lang', on);
    return () => window.removeEventListener('awaaz-lang', on);
  }, []);
  return { lang, t: (key: string, vars?: Record<string, string | number>) => tr(lang, key, vars) };
}
