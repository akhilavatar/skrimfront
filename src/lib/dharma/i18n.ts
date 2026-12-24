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
  weapon_arjuna: ['Bow'],
  bow: ['Bow'],
  bowHint: ['Hold Bow to draw, drag from it to aim, let go to shoot. A tap shoots the nearest foe.'],
  fullDraw: ['Full draw!'],
  intro_target: ['Moving targets go round the field. Lead them: shoot a little ahead.'],
  intro_bow: ['Arjuna shoots from afar. Hold Bow to draw; a full draw flies fastest and goes through a shield.'],
  intro_fisheye: ['The turning fish target: look only at its reflection in the water and hit the eye.'],
  how_arjuna: ['Arjuna: hold Bow to draw, drag from the button to aim, let go to shoot. Smash looses a fan of arrows.'],
  title_fisheye: ['Archery at the turning target'],
  fishTitle: ['The turning fish target'],
  fishHint: ['Press and hold to draw, move to aim in the water, let go to shoot.'],
  arrowsLeft: ['{n} arrows'],
  fish_eye: ['The eye!'],
  fish_head: ['The head'],
  fish_fish: ['On the fish'],
  fish_miss: ['Missed'],
  starEye: ['Hit the eye'],
  starHead: ['Hit the head'],
  starFish: ['Hit the fish'],
  weapon_yudhishthira: ['Spear'],
  weapon_nakula: ['Sword, on horseback'],
  weapon_sahadeva: ['Sword and foresight'],
  special_bhima: ['Smash'],
  special_arjuna: ['Fan'],
  special_yudhishthira: ['Calm'],
  special_nakula: ['Charge'],
  special_sahadeva: ['Foresee'],
  healed: ['A calm breath: one heart back'],
  foresightOn: ['Foresight: you see their next move'],
  switchTo: ['Switch to {name}'],
  intro_yudhishthira: ['Yudhishthira fights with a spear: the longest reach, but a narrow thrust. Calm gives back a heart and makes foes near him pause.'],
  intro_nakula: ['Nakula rides a horse and cuts quickly. Charge rides straight through the foes in front of him.'],
  intro_sahadeva: ['Sahadeva sees what is coming. Foresee shows every foe’s next move for a few seconds and slows their strikes.'],
  intro_switch: ['More than one brother can fight here. Tap a brother on the left to switch (a short wait between switches).'],
  how_yudhishthira: ['Yudhishthira: the spear reaches far but only straight ahead. Calm gives back a heart.'],
  how_nakula: ['Nakula: quick cuts and a fast horse. Charge rides through the foes ahead.'],
  kind_story: ['Story duel'],
  title_duel_tournament: ['The mace display at the tournament'],
  name_duryodhana: ['Duryodhana'],
  duelGuard: ['Break his guard: the duel stops there'],
  intro_archer: ['Archers keep their distance and shoot blunt practice arrows. Roll across an arrow’s path, then run them down.'],
  intro_chariot: ['A chariot lines up and charges straight. Step or roll to the side, then strike while it turns round.'],
  intro_elephant: ['A painted war elephant stamps all round it. Watch the wide red ring and stay out of it, then strike.'],
  intro_champion: ['A duel with a named hero from the story. He guards from the front and strikes twice in a row. Strike after his second blow.'],
  how_sahadeva: ['Sahadeva: Foresee shows violet rings under foes who will strike next, and slows them.'],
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
