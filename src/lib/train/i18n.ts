/**
 * Local Train Rush — game text in English, Hindi, Telugu, Tamil and Kannada
 * (the four joined in round 7, for a native speaker to check: i18nLangs.ts). The language is the same
 * one picked in the other games (one choice for all).
 */
import { useEffect, useState } from 'react';
import { getLang, LANGS, setLang, type Lang } from '../awaaz/i18n';
import { LANG_ROWS } from './i18nLangs';
import { LINES } from './lines';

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
  thing_goat: ['A goat wandering up and down'],
  gearTitle: ['Moves, bag and outfit'],
  moves: ['Your moves'],
  move_squeeze: ['Squeeze (tap)'],
  move_squeezeLine: ['Narrower and pushier for a moment, to slip through a gap.'],
  move_dip: ['Shoulder dip'],
  move_dipLine: ['Swipe up (or E): a quick dip forward towards the door.'],
  move_step: ['Side step'],
  move_stepLine: ['Swipe sideways (or Z): slip quickly to the side.'],
  move_wave: ['"Excuse me" wave'],
  move_waveLine: ['Q: people near you part a little. Polite and kind.'],
  bags: ['Your bag'],
  bag_tiffin: ['Tiffin box'],
  bag_tiffinLine: ['Small and easy.'],
  bag_backpack: ['Backpack'],
  bag_backpackLine: ['Can snag on the door post.'],
  bag_guitar: ['Guitar'],
  bag_guitarLine: ['Snags on the door post: line up straight.'],
  bag_pot: ['Big cooking pot'],
  bag_potLine: ['Heavier, so people move for you, but you walk slower.'],
  dailyTiffin: ['Today\'s rush always uses the tiffin box, so everyone plays it the same way.'],
  outfits: ['Your outfit'],
  out_office: ['Office shirt'],
  out_college: ['College hoodie'],
  out_salwar: ['Salwar kameez'],
  out_raincoat: ['Monsoon raincoat'],
  out_kurta: ['Cotton kurta'],
  out_saree: ['Green saree'],
  out_jersey: ['Cricket jersey (no team)'],
  out_sherwani: ['Wedding sherwani'],
  opensAfter: ['Opens after {n} stations'],
  quality: ['Picture quality'],
  q_auto: ['Auto'],
  q_low: ['Light'],
  q_medium: ['Medium'],
  q_high: ['Best'],
  dip: ['Dip'],
  step: ['Step'],
  wave: ['Wave'],
  qualityLine: ['On a slow phone, pick "Light": fewer things are drawn and the game runs smoothly.'],
  language: ['Language'],
  nativeNote: ['The Hindi, Telugu, Tamil and Kannada text is still being checked.'],
  announce: ['Station announcements'],
  announceLine: ['The station name and "stand clear of the doors", in your phone\'s own voice.'],
  ann_arrive: ['Next station: {s}. Doors will open on the platform side.'],
  ann_closing: ['Please stand clear of the doors.'],
  dailyTitle: ['Today\'s rush'],
  dailyLine: ['The same station for everyone today. Your moves are checked on the server.'],
  dailyBest: ['Your best today: {s} · rank {r} of {n}'],
  dailyChecking: ['Checking your run…'],
  dailyChecked: ['Checked! You\'re rank {r} of {n} today.'],
  dailyNotWon: ['Counted as a try. Get in to be on today\'s board.'],
  dailyOffline: ['You\'re offline, so this run wasn\'t checked.'],
  dailySignin: ['Sign in to put today\'s rush on the board.'],
};

for (const l of LINES) T[`lt_${l.n}`] = [l.time];
for (const [k, row] of Object.entries(LANG_ROWS)) if (T[k]) T[k] = [T[k][0], ...row];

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
