/**
 * Vanik — game text. English now; Hindi, Telugu, Tamil and Kannada are added
 * in round 9. The language is the same one picked in the other games (one
 * choice for all). Town names are fictional.
 */
import { useEffect, useState } from 'react';
import { getLang, LANGS, setLang, type Lang } from '../awaaz/i18n';

export { getLang, setLang, LANGS, type Lang };

/** [English, Hindi, Telugu, Tamil, Kannada]; a missing language falls back to English. */
type Row = string[];
export const T: Record<string, Row> = {
  title: ['Vanik'],
  tagline: ['Grow a trading house from one bullock cart. Win by good name, not just money.'],
  back: ['Back'],
  playMoney: ['All money in Vanik is play ₹. It is never real money.'],
  region1: ['Deccan plateau'],
  scenario: ['Scenario {n}'],
  locked: ['Finish the scenario before this one to open it.'],
  more: ['More scenarios are on the way.'],
  loading: ['Loading the map…'],
  howTo: ['How to play'],
  howToBody: ['Each season you take 2 actions: build a workshop, build a cart road, or sell goods at a haat. Workshops make goods at the end of every season. Far towns pay more. Serve many towns, keep your promises, give to guild works and keep the rivers clean to grow your Pratishtha (good name).'],
  gotIt: ['Got it'],
  season: ['Season {n} of {m}'],
  actionsLeft: ['{n} actions left'],
  actionLeft: ['1 action left'],
  money: ['₹{n}'],
  yourTurn: ['Your turn'],
  botTurn: ['{name} is playing…'],
  tapTown: ['Tap a town on the map, or pick one below.'],
  inNet: ['Your carts reach this town.'],
  notInNet: ['Build a road to reach this town.'],
  wants: ['The haat here buys'],
  nothingWanted: ['This haat buys nothing this season.'],
  makes: ['Workshops here can make'],
  makesNone: ['No workshops can be built here.'],
  full: ['This town has no room for another workshop.'],
  buildWorkshop: ['Build a {good} workshop · ₹{cost}'],
  buildRoad: ['Cart road to {town} · ₹{cost}'],
  buildBoat: ['River boat to {town} · ₹{cost}'],
  sellTo: ['Sell {n} {good} at {town} · +₹{money}'],
  pass: ['Rest this action'],
  workshopsHere: ['Workshops here'],
  stock: ['{n} waiting'],
  yours: ['yours'],
  goal: ['Goal'],
  goalMoney: ['Finish with ₹{n}'],
  goalTowns: ['Sell to {n} different towns'],
  goalPratishtha: ['Reach {n} Pratishtha'],
  goalWorkshops: ['Build {n} workshops'],
  goalBeat: ['Beat the rival by {n} Pratishtha'],
  now: ['now {n}'],
  pratishtha: ['Pratishtha'],
  pTowns: ['Towns served'],
  pJobs: ['Workshops (jobs)'],
  pTrade: ['Trade'],
  won: ['Goal reached!'],
  lost: ['Goal not reached this time'],
  score: ['Score {n}'],
  coins: ['+{n} coins'],
  coinLimit: ['That’s the most coins Vanik pays today. More tomorrow!'],
  next: ['Next scenario'],
  again: ['Play again'],
  map: ['Scenarios'],
  you: ['You'],
  rivalMadhav: ['Madhav Seth'],
  rivalRatna: ['Ratna Akka'],
  rivalKesav: ['Kesav Anna'],
  rivalSarala: ['Sarala Amma'],
  style_careful: ['The careful one: keeps money back and never rushes.'],
  style_builder: ['The fast builder: puts up workshops early.'],
  style_baron: ['The river baron: loves cart roads and river boats.'],
  style_guild: ['The guild leader: wants to serve every town.'],
  level_easy: ['easy'],
  level_medium: ['medium'],
  level_hard: ['hard'],
  rivals: ['Your rivals'],
  noRivals: ['No rivals this time. Learn the roads in peace.'],
  start: ['Start trading'],
  age1: ['Age 1 · Haat to Bandar'],
  age2: ['Age 2 · Rail and Mill'],
  age3: ['Age 3 · Digital Bharat'],
  oil: ['groundnut oil'],
  buildMill: ['Turn your {good} workshop into a mill · ₹{cost}'],
  millNote: ['A mill makes twice the goods, but in a river town it dirties the water.'],
  buildRail: ['Railway to {town} · ₹{cost}'],
  buildWarehouse: ['Build a warehouse · ₹{cost}'],
  buildSolar: ['Build a solar park · ₹{cost}'],
  digital: ['Digital orders'],
  onlineTo: ['Send {n} {good} to {town} by digital order · +₹{money}'],
  mill: ['mill'],
  logMill: ['turned a {good} workshop in {town} into a mill'],
  logRail: ['laid a railway from {a} to {b}'],
  logWarehouse: ['built a warehouse in {town}'],
  logSolar: ['built a solar park in {town}'],
  logOnline: ['sent {n} {good} to {town} by digital order for ₹{money}'],
  hundi: ['Hundi'],
  hundiTake: ['Take a hundi: +₹{n} now, pay ₹{owed} by season {due}'],
  hundiOwe: ['You owe ₹{owed} by season {due}.'],
  hundiRepay: ['Pay back the hundi · ₹{owed}'],
  hundiNote: ['Pay on time to raise your trust: the next hundi costs less. A missed hundi costs good name.'],
  trust: ['Trust {n}'],
  guildWorks: ['Guild works here'],
  workProgress: ['{work}: ₹{have} of ₹{cost}'],
  workDone: ['{work}: built'],
  give: ['Give ₹{n} to the {work}'],
  dirty: ['The river here is dirty from dye. A clean-water works would fix it.'],
  happy: ['Happiness {n}'],
  w_stepwell: ['stepwell'],
  w_dharamshala: ['dharamshala'],
  w_school: ['school'],
  w_bridge: ['bridge'],
  w_clinic: ['clinic'],
  w_cleanwater: ['clean-water works'],
  pGuild: ['Guild works'],
  pPromises: ['Promises kept'],
  pHappy: ['Happy towns'],
  pRivers: ['Dirty rivers'],
  logHundi: ['took a hundi of ₹{money}'],
  logRepay: ['paid back a hundi of ₹{money}'],
  logBroken: ['missed a hundi payment'],
  logFund: ['gave ₹{money} to the {work} in {town}'],
  logWorkDone: ['finished the {work} in {town} with the guild'],
  logSold: ['sold {n} {good} at {town} for ₹{money}'],
  logWorkshop: ['built a {good} workshop in {town}'],
  logRoad: ['built a cart road from {a} to {b}'],
  logBoat: ['started a river boat from {a} to {b}'],
  logPass: ['rested'],
  kapas: ['cotton'],
  jowar: ['jowar'],
  handloom: ['handloom cloth'],
  tKapaspur: ['Kapaspur'],
  tJowarwadi: ['Jowarwadi'],
  tNeelgaon: ['Neelgaon'],
  tGhatpalli: ['Ghatpalli'],
  tPattupeta: ['Pattupeta'],
  tBhimnagar: ['Bhimnagar'],
  tSonapet: ['Sonapet'],
  tKalyaniHaat: ['Kalyani Haat'],
  notAllowed: ['That move isn’t allowed now.'],
  mGood: ['Good monsoon: cotton and jowar workshops make 1 more this season.'],
  mLate: ['Late monsoon: cotton and jowar workshops make 1 less this season.'],
  mHeavy: ['Heavy monsoon: rivers are flooded, so river boats can’t sail this season.'],
  mDry: ['Dry season: farm workshops make 1 less, and every haat wants more jowar.'],
  mGoodShort: ['Good monsoon'],
  mLateShort: ['Late monsoon'],
  mHeavyShort: ['Heavy monsoon'],
  mDryShort: ['Dry season'],
  boost_fair: ['{town} has a fair: it wants {n} more {good} (+₹{p} each).'],
  boost_wedding: ['Wedding season in {town}: it wants {n} more {good} (+₹{p} each).'],
  boost_festival: ['A festival order in {town}: it wants {n} more {good} (+₹{p} each).'],
  priceFalls: ['Prices fall a little as a haat fills up.'],
  newSeason: ['Season {n} begins'],
  noWebgl: ['This phone shows a flat map.'],
};

const IDX: Record<Lang, number> = { en: 0, hi: 1, te: 2, ta: 3, kn: 4 };

export function tr(lang: Lang, key: string, vars: Record<string, string | number> = {}): string {
  const row = T[key];
  let s = row ? (row[IDX[lang] ?? 0] || row[0]) : key;
  for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

export function useVanikT() {
  const [lang, setL] = useState<Lang>(getLang);
  useEffect(() => {
    const on = (e: Event) => setL((e as CustomEvent).detail as Lang);
    window.addEventListener('awaaz-lang', on);
    return () => window.removeEventListener('awaaz-lang', on);
  }, []);
  return { lang, t: (key: string, vars?: Record<string, string | number>) => tr(lang, key, vars) };
}

/** Indian-style number: 1,00,000. */
export const inr = (n: number) => Math.round(n).toLocaleString('en-IN');
