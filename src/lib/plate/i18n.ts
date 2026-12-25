/**
 * Shaadi Plate Stack — game text and dish names in English, Hindi, Telugu,
 * Tamil and Kannada (the four joined in round 7, for a native speaker to
 * check: i18nLangs.ts). The language is the same one picked in the other
 * games (one choice for all).
 */
import { useEffect, useState } from 'react';
import { getLang, LANGS, setLang, type Lang } from '../awaaz/i18n';
import { LANG_ROWS } from './i18nLangs';
import { DISHES, PLATES, type DishKind, type PlateKind } from './dishes';
import { WEDDINGS } from './weddings';
import { OUTFITS } from './gear';

export { getLang, setLang, LANGS, type Lang };

/** [English, Hindi, Telugu, Tamil, Kannada]; a missing language falls back to English. */
type Row = string[];
export const T: Record<string, Row> = {
  title: ['Shaadi Plate Stack'],
  tagline: ['Pile your buffet plate as high as you dare, then carry it to your table.'],
  back: ['Back'],
  settings: ['Settings'],
  plate: ['Plate {n}'],
  play: ['Play plate {n}'],
  next: ['Next plate'],
  again: ['Try again'],
  map: ['All plates'],
  wedding: ['Wedding {n}'],
  locked: ['Opens after plate {n} of the wedding before'],
  stars: ['{n} stars'],
  totalStars: ['{n} ⭐ in all'],
  goal_count: ['Carry {n} dishes to your table'],
  goal_height: ['Carry a tower {n} cm tall'],
  goal_set: ['Get one of each: {d}'],
  goal_sweets: ['Carry {n} sweets'],
  goal_exact: ['A guest asked for exactly: {d}. Nothing extra.'],
  tapDrop: ['Tap when a dish is over your plate'],
  walkHint: ['Drag left and right to keep the tower up'],
  keysHint: ['Space drops a dish. Arrow keys balance.'],
  drop: ['Drop'],
  phaseBuffet: ['The buffet'],
  phaseWalk: ['To your table'],
  won: ['You made it to the table!'],
  lost: ['The plate didn\'t make it'],
  lostGoal: ['You reached the table, but the goal wasn\'t met.'],
  onPlate: ['{n} on the plate'],
  height: ['{n} cm tall'],
  spilled: ['{n} spilled'],
  missed: ['{n} missed'],
  score: ['Score {n}'],
  coins: ['+{n} Skrim coins'],
  coinsLimit: ['Today\'s Shaadi Plate Stack coins are used up. Come back tomorrow.'],
  saving: ['Saving…'],
  saveFailed: ['Couldn\'t save the score.'],
  helpTitle: ['How to play'],
  help1: ['Dishes slide along the buffet. Tap when one is over your plate to drop it on.'],
  help2: ['Then you walk to your table. Kids run past and bump you: drag left and right to keep the tower standing.'],
  help3: ['Stars: reach the table with the goal, spill nothing, and miss no dish.'],
  helpOk: ['Let\'s eat'],
  veg: ['Veg'],
  nonVeg: ['Non-veg'],
  challenge: ['Challenge plate: a longer walk'],
  leaderboard: ['Leaderboard'],
  sound: ['Sound'],
  on: ['On'],
  off: ['Off'],
  noPlate: ['This plate isn\'t ready yet.'],
  justMadeIt: ['Just made it!'],
  gearTitle: ['Plate, outfit and food'],
  vegOnly: ['Veg only'],
  vegOnlyLine: ['Every non-veg dish becomes a veg dish of the same size, so plates play the same.'],
  plates: ['Your plate'],
  outfits: ['Your outfit'],
  opensAfter: ['Opens after {n} plates'],
  dailySteel: ['Today\'s plate always uses the steel plate, so everyone plays it the same way.'],
  boss: ['Mega buffet: 30 dishes come past. Take only what holds.'],
  finale: ['The wedding finale: the longest buffet and the busiest hall.'],
  newDish: ['New on the buffet: {d}'],
  newHall: ['New in the hall: {w}'],
  dailyTitle: ['Today\'s plate'],
  dailyLine: ['The same plate for everyone today. Your taps are checked on the server.'],
  dailyBest: ['Your best today: {s} · rank {r} of {n}'],
  dailyChecking: ['Checking your plate…'],
  dailyChecked: ['Checked! You\'re rank {r} of {n} today.'],
  dailyNotWon: ['Counted as a try. Win it to get on today\'s board.'],
  dailyOffline: ['You\'re offline, so this plate wasn\'t checked.'],
  dailySignin: ['Sign in to put today\'s plate on the board.'],
  quality: ['Picture quality'],
  qualityLine: ['On a slow phone, pick "Light": fewer things are drawn and the game runs smoothly.'],
  q_auto: ['Auto'],
  q_low: ['Light'],
  q_medium: ['Medium'],
  q_high: ['Best'],
  language: ['Language'],
  nativeNote: ['The Hindi, Telugu, Tamil and Kannada text is still being checked.'],
  weeklyTitle: ['This week\'s challenge'],
  weeklyLine: ['A long challenge plate, the same for everyone this week. Beat your friends on the leaderboard.'],
  groupTitle: ['Group challenge'],
  groupLine: ['Everyone in the chat plays this same plate. Group challenges pay no coins.'],
  friendLine: ['A friend sent you this plate. Friend challenges pay no coins and save nothing.'],
  beatTarget: ['Score to beat: {n}'],
  beatWon: ['You beat it!'],
  beatLost: ['Not quite: {n} to beat.'],
  beatText: ['Can you carry this plate? I scored {n} in Shaadi Plate Stack.'],
  groupText: ['Group challenge in Shaadi Plate Stack: play this plate and add your score to the board.'],
  groupBoard: ['The group\'s board'],
  groupFrom: ['A group challenge from your chat'],
  groupFromLine: ['{n} played so far. Top score: {s}.'],
  groupStart: ['Play the plate'],
  groupBad: ['This group challenge link can\'t be read.'],
  startGroup: ['Start a group challenge'],
  sendBoard: ['Send the board back to the chat'],
  yourName: ['Your name on the board'],
  share: ['Share'],
  shareTitle: ['Share your plate'],
  shareLine: ['Send a link to a chat, or make a picture or a clip for chats, Vibes and status.'],
  sendChat: ['Send to a chat'],
  scoreCard: ['Score card picture'],
  makeCard: ['Make the picture'],
  makeClip: ['Make the clip'],
  clipTowerTitle: ['Clip of your walk to the table'],
  clipCollapseTitle: ['Clip of your best collapse'],
  clipTower: ['Made it!'],
  clipCollapse: ['Oops!'],
  making: ['Making the clip… {n}%'],
  postVibes: ['Post to Vibes'],
  save: ['Save'],
  close: ['Close'],
  sent: ['Sent'],
  savedInstead: ['Sharing isn\'t possible here, so it was saved instead.'],
  cardFailed: ['The picture couldn\'t be made.'],
  clipFailed: ['The clip couldn\'t be made on this phone.'],
  cardLine: ['{n} dishes · {h} cm tall'],
  who_kid: ['Running kids'],
  who_waiter: ['A waiter with a tray'],
  who_aunty: ['An aunty with one more sweet'],
  who_photographer: ['The photographer stepping back'],
  who_dancer: ['The dance floor'],
  who_drummer: ['The dhol player'],
  who_cousin: ['The cousin who films everything'],
  who_step: ['The mandapam step'],
};

// names from the game's data (English), then the four languages on top
for (const d of Object.values(DISHES)) T[`dish_${d.kind}`] = [d.name];
for (const w of WEDDINGS) T[`wed_${w.n}`] = [w.name];
for (const p of Object.values(PLATES)) { T[`plt_${p.kind}`] = [p.name]; T[`pltnote_${p.kind}`] = [p.note]; }
for (const o of OUTFITS) T[`out_${o.id}`] = [o.name];
for (const [k, row] of Object.entries(LANG_ROWS)) if (T[k]) T[k] = [T[k][0], ...row];

const IDX: Record<string, number> = { en: 0, hi: 1, te: 2, ta: 3, kn: 4 };
export function tr(lang: Lang, key: string, vars: Record<string, string | number> = {}): string {
  const row = T[key];
  let s = row ? (row[IDX[lang] ?? 0] || row[0]) : key;
  for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

export const dishName = (lang: Lang, k: DishKind) => tr(lang, `dish_${k}`);
export const plateName = (lang: Lang, k: PlateKind) => tr(lang, `plt_${k}`);

export function usePlateT() {
  const [lang, setL] = useState<Lang>(getLang);
  useEffect(() => {
    const on = (e: Event) => setL((e as CustomEvent).detail as Lang);
    window.addEventListener('awaaz-lang', on);
    return () => window.removeEventListener('awaaz-lang', on);
  }, []);
  return { lang, t: (key: string, vars?: Record<string, string | number>) => tr(lang, key, vars) };
}
