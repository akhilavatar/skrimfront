/**
 * Kheti Duniya — words on screen. Each row is [English, Hindi, Telugu, Tamil,
 * Kannada]; a missing language falls back to English. The language is the one
 * picked in the other games (one choice for all).
 *
 * Lessons and farming notes are not here: they stay in English until an
 * agriculture expert has checked them, and are translated after that.
 */
import { useEffect, useState } from 'react';
import { getLang, LANGS, setLang, type Lang } from '../awaaz/i18n';

export { getLang, setLang, LANGS, type Lang };

type Row = string[];

export const T: Record<string, Row> = {
  title: ['Kheti Duniya'],
  tagline: ['A village where you keep learning farming'],
  back: ['Back'],
  settings: ['Settings'],
  loading: ['Opening the village…'],
  quality: ['Picture'],
  q_auto: ['Automatic'],
  q_low: ['Simple (2D)'],
  q_high: ['Detailed'],
  close: ['Close'],
  goIn: ['Go in'],
  walkHint: ['Tap a place to walk there. On a computer, use the arrow keys and Enter.'],
  welcome_title: ['Welcome to the village'],
  welcome_body: ['This little village is yours to explore. You have a plot of land by your home, and the people here will teach you farming as you go. There are no levels and no race: take your time and keep learning.'],
  welcome_go: ['Start exploring'],
  soon: ['Opening soon in the village.'],
  // places
  spot_home: ['Your home'], about_home: ['Your family home. Your seeds and your harvest are kept here.'],
  spot_plot: ['Your plot'], about_plot: ['Your own plot of land: 24 small beds to prepare, sow, water and harvest.'],
  spot_well: ['The well'], about_well: ['The village well. Its board shows what to sow now.'],
  spot_pathshala: ['Kheti Pathshala'], about_pathshala: ['The farm school hall. Lessons you have learned can be read again here.'],
  spot_seedKeeper: ["Seed keeper's house"], about_seedKeeper: ['The seed keeper saves native seeds and teaches about them.'],
  spot_mandi: ['Mandi'], about_mandi: ['The market where farmers sell their harvest.'],
  spot_busStand: ['Bus stand'], about_busStand: ['From here a bus goes to farms in other parts of India.'],
  spot_cowshed: ['Cowshed'], about_cowshed: ['Where the cow and the goats live.'],
  spot_bees: ['Bee boxes'], about_bees: ['Honey bees that help crops set seed.'],
  spot_compost: ['Compost pit'], about_compost: ['Crop waste and dung slowly turn into compost here.'],
  spot_pond: ['Farm pond'], about_pond: ['A pond that catches rain for the dry months.'],
  spot_trials: ['Try-it plots'], about_trials: ['Small side-by-side beds to test a farming idea and see the difference.'],
};

const IDX: Record<string, number> = { en: 0, hi: 1, te: 2, ta: 3, kn: 4 };

export function tr(lang: Lang, key: string, vars: Record<string, string | number> = {}): string {
  const row = T[key];
  let s = row ? (row[IDX[lang] ?? 0] || row[0]) : key;
  for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

export type Tf = (key: string, vars?: Record<string, string | number>) => string;

export function useKhetiT(): { lang: Lang; t: Tf } {
  const [lang, setL] = useState<Lang>(getLang);
  useEffect(() => {
    const on = (e: Event) => setL((e as CustomEvent).detail as Lang);
    window.addEventListener('awaaz-lang', on);
    return () => window.removeEventListener('awaaz-lang', on);
  }, []);
  return { lang, t: (key, vars) => tr(lang, key, vars) };
}
