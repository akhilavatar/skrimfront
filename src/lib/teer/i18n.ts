/**
 * Swayamvar Teer — game text. English now; Hindi, Telugu, Tamil and Kannada
 * come in round 5 (each row gets its other four lines then). The language is
 * the same one picked in the other games (one choice for all of them).
 */
import { useEffect, useState } from 'react';
import { getLang, LANGS, setLang, type Lang } from '../awaaz/i18n';

export { getLang, setLang, LANGS, type Lang };

/** [English, Hindi, Telugu, Tamil, Kannada]; a missing language falls back to English. */
type Row = string[];
export const T: Record<string, Row> = {
  title: ['Swayamvar Teer'],
  tagline: ['Hit the fish’s eye. Look only at the water.'],
  back: ['Back'],
  level: ['Level {n}'],
  levels: ['Levels'],
  play: ['Play'],
  replay: ['Try again'],
  next: ['Next level'],
  map: ['Levels'],
  locked: ['Clear the level before it to open this one.'],
  arenaLocked: ['Clear level {n} of the arena before to open this one.'],
  moreSoon: ['More levels soon'],
  arrows: ['Arrows'],
  timeLeft: ['{s}s'],
  challenge: ['Challenge'],
  boss: ['Boss shot'],
  wind: ['Wind'],
  calm: ['Calm'],
  hit_eye: ['The eye! 🎯'],
  hit_head: ['Head!'],
  hit_fish: ['Hit the fish'],
  hit_miss: ['Missed'],
  won: ['Level cleared'],
  lost: ['Not this time'],
  lostLine: ['Hit the fish with one of your arrows to clear the level.'],
  score: ['Score {n}'],
  coins: ['+{n} Skrim coins'],
  saving: ['Saving…'],
  help1: ['The fish turns high above you. Don’t look up: watch its reflection in the water.'],
  help2: ['Press and hold to draw the bow, move to aim, let go to shoot.'],
  help3: ['The arrow takes a moment to fly, so aim a little ahead of the fish.'],
  help4: ['The flag shows the wind. It pushes the arrow a little.'],
  help5: ['Keys: arrows aim, hold Space to draw, let go to shoot, B holds your breath. U looks up.'],
  help6: ['Hold the bow drawn too long and your arms shake. Hold 🫁 to hold your breath and steady them for a moment.'],
  breath: ['Hold breath'],
  shaky: ['Your arms are shaking'],
  watchShot: ['Watch the shot again'],
  replay_on: ['Replay'],
  sound: ['Sound'],
  daily: ['Today’s shot'],
  dailyLine: ['One shot for everyone in India today'],
  weekly: ['This week’s challenge'],
  weeklyLine: ['A hard shot, the same for everyone this week'],
  doneToday: ['done'],
  gear: ['Gear'],
  gearTitle: ['Your bow and gear'],
  gearLine: ['Something new every 10 levels. Every level can be won with the bamboo bow.'],
  tab_bow: ['Bows'],
  tab_arrow: ['Arrows'],
  tab_ring: ['Rings'],
  tab_clothes: ['Clothes'],
  tab_wrap: ['Extras'],
  wonAt: ['Level {n}'],
  carry: ['Carry'],
  carrying: ['Carrying'],
  newGear: ['New gear won'],
  bowDraw: ['Draw {s}s'],
  bowSteady: ['Steady {s}s'],
  ringBreath: ['Breath {s}s'],
  noExtras: ['Extras come every 10 levels between the bigger prizes.'],
  none: ['None'],
  close: ['Close'],
  gotIt: ['Start'],
  lookUp: ['Look up'],
  lookUpLine: ['Too bright to see. Look in the water.'],
  tapToStart: ['Hold anywhere on the water to draw the bow.'],
  board: ['Top archers'],
  loading: ['Setting up the courtyard…'],
  noLevel: ['This level isn’t ready yet.'],
};

const IDX: Record<Lang, number> = { en: 0, hi: 1, te: 2, ta: 3, kn: 4 };

export function tr(lang: Lang, key: string, vars: Record<string, string | number> = {}): string {
  const row = T[key];
  let s = row ? (row[IDX[lang] ?? 0] || row[0]) : key;
  for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

export function useTeerT() {
  const [lang, setL] = useState<Lang>(getLang);
  useEffect(() => {
    const on = (e: Event) => setL((e as CustomEvent).detail as Lang);
    window.addEventListener('awaaz-lang', on);
    return () => window.removeEventListener('awaaz-lang', on);
  }, []);
  return { lang, t: (key: string, vars?: Record<string, string | number>) => tr(lang, key, vars) };
}
