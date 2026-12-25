/**
 * Local Train Rush — game text. English now; Hindi, Telugu, Tamil and Kannada
 * join in round 7 (for a native speaker to check). The language is the same
 * one picked in the other games (one choice for all).
 */
import { useEffect, useState } from 'react';
import { getLang, LANGS, setLang, type Lang } from '../awaaz/i18n';

export { getLang, setLang, LANGS, type Lang };

/** [English, Hindi, Telugu, Tamil, Kannada]; a missing language falls back to English. */
type Row = string[];
export const T: Record<string, Row> = {
  title: ['Local Train Rush'],
  tagline: ['The doors are open for a few seconds. Get fully inside, kindly.'],
  madeUp: ['The city, its lines and stations are made up.'],
  back: ['Back'],
  station: ['Station {n}'],
  play: ['Board at station {n}'],
  next: ['Next station'],
  again: ['Try again'],
  map: ['All stations'],
  line: ['Line {n}'],
  locked: ['Opens after station {n} of the line before'],
  totalStars: ['{n} ⭐ in all'],
  goal_in: ['Get fully inside before the doors close'],
  goal_timeLeft: ['Get inside with {n} seconds to spare'],
  goal_kind: ['Let everyone who needs it board first, then get in'],
  doorsIn: ['Doors open in a moment'],
  doorsOpen: ['Doors open: {n} s'],
  doorsClosing: ['Doors closing'],
  letOff: ['Let people get off first'],
  moveHint: ['Drag to move. Tap to squeeze.'],
  keysHint: ['Arrow keys move. Space squeezes.'],
  squeeze: ['Squeeze'],
  won: ['You\'re in!'],
  door: ['The doors closed with you in the doorway'],
  doorTip: ['Never ride in the doorway or on the footboard. You stepped back safely: wait for the next train.'],
  missed: ['You missed this train'],
  missedTip: ['Another train comes soon. Try again.'],
  pushes: ['{n} hard pushes'],
  kindness: ['Kindness: {k} of {n} let on first'],
  timeLeft: ['{n} s to spare'],
  score: ['Score {n}'],
  coins: ['+{n} Skrim coins'],
  saving: ['Saving…'],
  saveFailed: ['Couldn\'t save the score.'],
  helpTitle: ['How to play'],
  help1: ['The train pulls in and the doors open for a few seconds. Let the people getting off come out first.'],
  help2: ['Drag to walk to the door, and tap to squeeze through a gap. Get fully inside before the doors close.'],
  help3: ['Stars: get in, don\'t push hard, and meet the goal. Letting a grandparent, a parent with a child or someone with a big load board first earns a kindness bonus.'],
  helpOk: ['Board the train'],
  challenge: ['Challenge station: the doors close sooner'],
  leaderboard: ['Leaderboard'],
  sound: ['Sound'],
  noStation: ['This station isn\'t ready yet.'],
  popPush: ['Oof! A hard push'],
  popKind: ['Kind! +300'],
  popSnag: ['Bag stuck!'],
  justMadeIt: ['Just made it!'],
  goal_seat: ['Get in and reach a seat at the far side'],
  goal_window: ['Get in and reach a window spot'],
  goal_tiffin: ['Get in with your tiffin box unbroken: no squeezing'],
  boss: ['Festival-day crowd: the busiest platform yet.'],
  finale: ['The line finale: everything at once.'],
  newGoal: ['New: {g}'],
  newThing: ['New on the platform: {w}'],
  thing_pillar: ['A pillar to go round'],
  thing_tea: ['A tea stall'],
  thing_puddle: ['A puddle that slows you down'],
  dailyTitle: ['Today\'s rush'],
  dailyLine: ['The same station for everyone today. Your moves are checked on the server.'],
  dailyBest: ['Your best today: {s} · rank {r} of {n}'],
  dailyChecking: ['Checking your run…'],
  dailyChecked: ['Checked! You\'re rank {r} of {n} today.'],
  dailyNotWon: ['Counted as a try. Get in to be on today\'s board.'],
  dailyOffline: ['You\'re offline, so this run wasn\'t checked.'],
  dailySignin: ['Sign in to put today\'s rush on the board.'],
};

const IDX: Record<string, number> = { en: 0, hi: 1, te: 2, ta: 3, kn: 4 };
export function tr(lang: Lang, key: string, vars: Record<string, string | number> = {}): string {
  const row = T[key];
  let s = row ? (row[IDX[lang] ?? 0] || row[0]) : key;
  for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}
export function useTrainT() {
  const [lang, setL] = useState<Lang>(getLang);
  useEffect(() => {
    const on = (e: Event) => setL((e as CustomEvent).detail as Lang);
    window.addEventListener('awaaz-lang', on);
    return () => window.removeEventListener('awaaz-lang', on);
  }, []);
  return { lang, t: (key: string, vars?: Record<string, string | number>) => tr(lang, key, vars) };
}
