/**
 * Gully Cricket Super Over — game text. English for now; Hindi, Telugu,
 * Tamil and Kannada come in the languages round. The language is the same
 * one picked in the other games (one choice for all).
 */
import { useEffect, useState } from 'react';
import { getLang, LANGS, setLang, type Lang } from '../awaaz/i18n';

export { getLang, setLang, LANGS, type Lang };

/** [English, Hindi, Telugu, Tamil, Kannada]; a missing language falls back to English. */
type Row = string[];
export const T: Record<string, Row> = {
  title: ['Gully Cricket Super Over'],
  tagline: ['Six balls. One target. Gully rules.'],
  back: ['Back'],
  over: ['Over {n}'],
  play: ['Play'],
  replay: ['Try again'],
  next: ['Next over'],
  map: ['Overs'],
  locked: ['Win the over before it to open this one.'],
  gullyLocked: ['Win over {n} of the gully before to open this one.'],
  moreSoon: ['More overs soon'],
  noOver: ['This over isn’t here yet.'],
  nextUp: ['Next up: over {n}'],
  stars: ['{n} stars'],
  sound: ['Sound'],
  gully_1: ['Housing society lane'],
  gully_2: ['Chawl courtyard'],
  gully_3: ['Village ground'],
  gully_4: ['Building terrace'],
  gully_5: ['Beach at evening'],
  gully_6: ['Railway colony ground'],
  gully_7: ['Monsoon lane'],
  gully_8: ['Hill town slope'],
  gully_9: ['School ground'],
  gully_10: ['Festival night ground'],
  target: ['Target {n}'],
  need: ['Need {r} from {b}'],
  wickets: ['Wickets {w}/{max}'],
  bowler: ['{name} bowls'],
  ball_tape: ['Tape ball'],
  ball_rubber: ['Rubber ball'],
  ball_tennis: ['Tennis ball'],
  ball_plastic: ['Plastic ball'],
  tapToStart: ['Tap to face the first ball'],
  ready: ['Get ready…'],
  tapHint: ['Tap to swing. Hold, then let go, for a lofted shot.'],
  keysHint: ['Space or a click works too.'],
  howTitle: ['Gully rules'],
  rule_four: ['Along the ground into the end wall: 4'],
  rule_six: ['In the air onto the end house roof: 6'],
  rule_wall: ['In the air over a side wall into a house: out'],
  rule_window: ['Break a window: out'],
  rule_tip: ['Off a side wall into a kid’s hand: out (one tip, one hand)'],
  rule_catch: ['Caught before it lands: out'],
  rule_timing: ['Swing early to send it left, late to send it right. Perfect timing goes straight.'],
  rule_wkts: ['Lose 2 wickets and the over ends.'],
  gotIt: ['Let’s play'],
  how_miss: ['Missed'],
  how_bowled: ['Bowled!'],
  how_edge: ['Just an edge'],
  how_ground: ['{r} run(s)'],
  how_side: ['Off the side wall, {r} run(s)'],
  how_four: ['FOUR! Into the end wall'],
  how_six: ['SIX! On the roof'],
  how_wallFull: ['FOUR! Hit the wall on the full'],
  how_overWall: ['Out! Into the neighbour’s house'],
  how_window: ['Out! Broken window'],
  how_oneTip: ['Out! One tip, one hand: {name}'],
  how_caught: ['Out! Caught by {name}'],
  how_short: ['Fell short, {r} run(s)'],
  early: ['A bit early'],
  late: ['A bit late'],
  perfect: ['Perfect timing'],
  won: ['You won the over!'],
  lost: ['Not this time'],
  allOut: ['Two wickets down'],
  runsOf: ['{r} of {t}'],
  spare: ['{n} ball(s) to spare'],
  noWicket: ['No wicket lost'],
  score: ['Score {n}'],
  coins: ['+{n} Skrim coins'],
  saving: ['Saving…'],
  saveFailed: ['Couldn’t save. Try again.'],
  retry: ['Retry'],
  gullyDone: ['Gully won! The next gully is open.'],
  starWin: ['Win the over'],
  starSpare: ['Win with a ball to spare'],
  starClean: ['Win without losing a wicket'],
  leaderboard: ['Leaderboard'],
  challenge: ['Challenge over'],
  boss: ['Boss bowler'],
  finale: ['Gully final'],
};

const IDX: Record<Lang, number> = { en: 0, hi: 1, te: 2, ta: 3, kn: 4 };

export function tr(lang: Lang, key: string, vars: Record<string, string | number> = {}): string {
  const row = T[key];
  let s = row ? (row[IDX[lang] ?? 0] || row[0]) : key;
  for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

export function useGullyT() {
  const [lang, setL] = useState<Lang>(getLang);
  useEffect(() => {
    const on = (e: Event) => setL((e as CustomEvent).detail as Lang);
    window.addEventListener('awaaz-lang', on);
    return () => window.removeEventListener('awaaz-lang', on);
  }, []);
  return { lang, t: (key: string, vars?: Record<string, string | number>) => tr(lang, key, vars) };
}
