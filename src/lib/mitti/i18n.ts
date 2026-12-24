/**
 * Mitti — game text. English now; Hindi, Telugu, Tamil and Kannada come in
 * round 9 (each row gets its other four lines then). The language is the same
 * one picked in Awaaz Uchhal and Vanara Veer (one choice for all three games).
 */
import { useEffect, useState } from 'react';
import { getLang, LANGS, setLang, type Lang } from '../awaaz/i18n';

export { getLang, setLang, LANGS, type Lang };

/** [English, Hindi, Telugu, Tamil, Kannada]; a missing language falls back to English. */
type Row = string[];
export const T: Record<string, Row> = {
  title: ['Mitti'],
  tagline: ['Grow food, keep the soil alive.'],
  play: ['Play'],
  season: ['Season'],
  seasons: ['Seasons'],
  stars: ['stars'],
  locked: ['Finish the season before it to open this one.'],
  regionLocked: ['Finish season {n} of the region before to open this one.'],
  moreSoon: ['More seasons soon'],
  back: ['Back'],
  day: ['Day {d} of {n}'],
  kharif: ['Kharif · monsoon'],
  rabi: ['Rabi · winter'],
  zaid: ['Zaid · summer'],
  goal: ['Goal'],
  goal_harvest: ['Harvest {kg} kg'],
  goal_harvestCrop: ['Harvest {kg} kg of {crop}'],
  goal_earn: ['Earn ₹{rs} at the mandi'],
  goal_variety: ['Harvest {crops} kinds of crop, {kg} kg in all'],
  goal_soil: ['Bring soil health to {soil} and harvest {kg} kg'],
  tool_mulch: ['Mulch'],
  tool_compost: ['Compost'],
  tool_jeevamrut: ['Jeevamrut'],
  brew: ['Make jeevamrut'],
  treat: ['Treat {crop} seed'],
  brewStarted: ['Jeevamrut is fermenting. Ready in {n} days.'],
  seedsTreated: ['Seeds treated with beejamrut. They will stand dry days better.'],
  inDays: ['in {n} days'],
  mulchLeft: ['Mulch'],
  afterPulse: ['Grain after a pulse: a bigger harvest.'],
  sameCrop: ['Same crop as last time: a smaller harvest.'],
  why_noDung: ['No cow dung left for jeevamrut.'],
  why_allTreated: ['All these seeds are treated already.'],
  why_noMulch: ['No crop waste left for mulch. Harvests give more.'],
  why_mulched: ['This plot is already mulched.'],
  why_noCompost: ['No compost left.'],
  why_fed: ['This soil is already well fed.'],
  why_brewing: ['Jeevamrut is still fermenting.'],
  why_noJeevamrut: ['No jeevamrut. Make some at the house first.'],
  why_tooDryForJeevamrut: ['Jeevamrut needs moist soil. Water first.'],
  help6: ['Mulch keeps water in and feeds soil life. You can sow straight into mulch without ploughing.'],
  help7: ['Jeevamrut (cow dung, urine, jaggery, pulse flour and soil, fermented) wakes up soil life. Beejamrut-treated seed comes up stronger.'],
  work: ['Work left today'],
  well: ['Well'],
  store: ['Harvest'],
  value: ['Worth'],
  tool_plough: ['Plough'],
  tool_sow: ['Sow'],
  tool_water: ['Water'],
  tool_harvest: ['Harvest'],
  nextDay: ['Next day'],
  pause: ['Pause'],
  resume: ['Resume'],
  faster: ['Faster'],
  start: ['Start the season'],
  ready_line: ['Pick a tool, then tap plots to use it. Plough, sow, water when the soil gets dry, and harvest when the crop turns golden.'],
  seeds: ['Seeds'],
  soil: ['Soil'],
  water: ['Water'],
  food: ['Food'],
  life: ['Life'],
  growth: ['Growth'],
  health: ['Health'],
  ripe: ['Ripe! Harvest it.'],
  withered: ['Withered. Plough it to clear the plot.'],
  emptyPlot: ['Empty plot'],
  notField: ['That isn\'t a field.'],
  pickPlot: ['Tap a field plot first.'],
  why_noWork: ['No work left today. Tap Next day.'],
  why_hasCrop: ['Something is growing here.'],
  why_ploughed: ['Already ploughed.'],
  why_ploughFirst: ['Plough this plot first.'],
  why_noSeed: ['No seeds of that crop left.'],
  why_wrongSeason: ['That crop doesn\'t grow in this season.'],
  why_wellDry: ['The well is nearly dry. Wait for rain.'],
  why_wet: ['The soil is already wet.'],
  why_notRipe: ['Not ripe yet.'],
  why_seasonOver: ['The season is over.'],
  why_notField: ['That isn\'t a field.'],
  raining: ['Raining today'],
  dryToday: ['Dry today'],
  seasonDone: ['Season over'],
  goalMet: ['Goal reached!'],
  goalMissed: ['Goal not reached'],
  sold: ['Sold at the mandi for ₹{rs}'],
  soilWas: ['Soil health {a} → {b}'],
  soilKeptStar: ['Keep the soil healthy for a second star.'],
  nextSeason: ['Next season'],
  tryAgain: ['Try again'],
  toSeasons: ['Seasons'],
  saving: ['Saving…'],
  saved: ['Saved'],
  coins: ['+{n} coins'],
  soilBoard: ['Soil board'],
  soilBoardLine: ['Farms ranked by healthy soil, not money.'],
  loading: ['Loading…'],
  noScores: ['No farms on the board yet.'],
  you: ['You'],
  close: ['Close'],
  gettingReady: ['Getting the farm ready…'],
  notHere: ['This season isn\'t here yet.'],
  daysLeft: ['{n} days left'],
  lastDay: ['Last day!'],
  sowWhich: ['Which seed?'],
  rs: ['₹{n}'],
  kg: ['{n} kg'],
  help: ['How to play'],
  help1: ['Plough a plot, then sow a seed in it.'],
  help2: ['Crops drink soil water every day. Water them from the well when the soil looks pale and dry.'],
  help3: ['When a crop turns golden it is ripe: harvest it before it spoils.'],
  help4: ['Each day you have 10 work. Tap Next day when you are done.'],
  help5: ['Tur (red gram) feeds the soil; millets use soil food. Mixing them keeps the soil healthy, which earns stars.'],
  tool_bund: ['Bund'],
  tool_drip: ['Drip'],
  tool_dig: ['Dig pond'],
  heatWave: ['Heat wave'],
  pond: ['Pond'],
  forecast: ['Forecast for the next days'],
  hasBund: ['Bund holds rain in.'],
  hasDrip: ['Drip line waters it daily.'],
  pondLine: ['Farm pond: catches rain for watering.'],
  grassLine: ['Grass. Dig a pond here to catch rain.'],
  why_digGrass: ['Dig ponds on grass, not on fields.'],
  why_bunded: ['This plot already has a bund.'],
  why_dripped: ['This plot already has a drip line.'],
  why_noDrip: ['No drip-line kits left.'],
  help9: ['Bunds hold rain in a plot. A farm pond on grass catches rain to water with. Drip lines water a plot every day with no work and less water.'],
  help10: ['Watch the forecast: water before heat waves; heavy rain can drown roots, but healthy, living soil drains it faster.'],
  help8: ['Rotate crops: the same crop on the same plot yields less; grain after a pulse yields more.'],
};

const IDX: Record<Lang, number> = { en: 0, hi: 1, te: 2, ta: 3, kn: 4 };

export function tr(lang: Lang, key: string, vars: Record<string, string | number> = {}): string {
  const row = T[key];
  let s = row ? (row[IDX[lang] ?? 0] || row[0]) : key;
  for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

export function useMittiT() {
  const [lang, setL] = useState<Lang>(getLang);
  useEffect(() => {
    const on = (e: Event) => setL((e as CustomEvent).detail as Lang);
    window.addEventListener('awaaz-lang', on);
    return () => window.removeEventListener('awaaz-lang', on);
  }, []);
  return { lang, t: (key: string, vars?: Record<string, string | number>) => tr(lang, key, vars) };
}
