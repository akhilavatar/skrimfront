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
  tabPuzzles: ["Puzzles"],
  lockedPuzzles: ["Solve {n} puzzles to hear this tale"],
  treeLocked: ["Solve puzzle {n} of the tree before to open this one."],
  puzzleNext: ["Next puzzle: {n}"],
  puzzleNo: ["Puzzle {n}"],
  allPuzzles: ["All puzzles"],
  nextPuzzle: ["Next puzzle"],
  challengePuzzle: ["Challenge"],
  bigPuzzle: ["Big puzzle"],
  hint: ["Hint ({n} left)"],
  hintCost: ["Each hint adds {s} seconds."],
  hint2Used: ["Two wrong answers are crossed out."],
  oneMoreTry: ["Not that one. One more try!"],
  solved: ["Solved!"],
  notSolved: ["Two wrong tries. Betaal flies back to the tree. Try again!"],
  points: ["{n} points"],
  newLook: ["New look: {name}"],
  looks: ["Lanterns, robes and faces"],
  looksLine: ["A new one opens every 10 puzzles."],
  look_lantern: ["Vikram’s lantern"],
  look_robe: ["Vikram’s robe"],
  look_face: ["Betaal’s face"],
  hour1: ["1 hour"],
  hours: ["{n} hours"],
  day_0: ["Sunday"],
  day_1: ["Monday"],
  day_2: ["Tuesday"],
  day_3: ["Wednesday"],
  day_4: ["Thursday"],
  day_5: ["Friday"],
  day_6: ["Saturday"],
  pz_seq: ["Which number comes next?"],
  pz_balance: ["The scales balance. How many {c} weigh the same as one {a}?"],
  pz_odd: ["Which number is the odd one out?"],
  pz_calendar: ["The 1st of the month is a {first}. What day is the {n}th?"],
  pz_clock: ["A train leaves at {at}. The trip takes {h} h {m} min. When does it arrive?"],
  pz_thali: ["Each thali has {per} rotis, and {people} people each eat one thali. How many rotis are eaten?"],
  pz_thali_extra: ["Each thali has {per} rotis, and {people} people each eat one thali. The cook also makes {extra} more rotis. How many rotis are made in all?"],
  pz_truth_one: ["Someone broke the pot. 👉 means “they did it” and 🙅 means “they didn’t”. Only one of them tells the truth. Who broke it?"],
  pz_truth_onelie: ["Someone broke the pot. 👉 means “they did it” and 🙅 means “they didn’t”. Only one of them is lying. Who broke it?"],
  pz_river: ["{n} villagers must cross the river. The boat carries {k} people, and someone must row it back each time. How many crossings does it take?"],
  pz_rangoli: ["This rangoli is the same on its left and right sides. Which colour goes where the ❓ is?"],
  pz_trains: ["Two trains are {dist} km apart and run towards each other at {v1} km and {v2} km an hour. How long until they meet?"],
  h_seq_add: ["Look at how much it changes from one number to the next."],
  h_seq_mul: ["Each number is a few times the one before."],
  h_seq_alt: ["It adds two different amounts, one after the other."],
  h_seq_square: ["Think of 1×1, 2×2, 3×3 … and then a little extra."],
  h_seq_grow: ["The jump gets bigger by the same amount each time."],
  h_seq_fib: ["Add the two numbers before it."],
  h_balance: ["First work out how many {b} one of them is worth."],
  h_odd_even: ["Three of them can be split into two equal halves."],
  h_odd_m3: ["Three of them are in the 3 times table."],
  h_odd_m4: ["Three of them are in the 4 times table."],
  h_odd_m5: ["Three of them are in the 5 times table."],
  h_odd_m7: ["Three of them are in the 7 times table."],
  h_odd_square: ["Three of them are a number times itself."],
  h_odd_prime: ["Three of them can only be divided by 1 and themselves."],
  h_calendar: ["The same day comes back every 7 days: the 8th, the 15th, the 22nd and the 29th."],
  h_clock: ["Add the hours first, then the minutes."],
  h_thali: ["Multiply the rotis by the people, then add any extra."],
  h_truth: ["Pretend each person did it, and count how many statements would be true."],
  h_river: ["Each trip across and back moves only a few people over, because one must row back."],
  h_rangoli: ["Look at the square on the other side, the same distance from the middle."],
  h_trains: ["Add the two speeds: that is how fast the gap between them closes."],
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
