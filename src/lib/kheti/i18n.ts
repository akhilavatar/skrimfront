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
  // farming (round 2)
  tool_till: ['Prepare'], tool_sow: ['Sow'], tool_water: ['Water'], tool_weed: ['Weed'], tool_harvest: ['Harvest'],
  toolHint: ['Pick a job, then tap the beds.'],
  pickSeed: ['Pick a seed to sow'], noSeeds: ['No seeds left. Harvest a crop to save seed, or visit the seed keeper.'],
  seeds: ['Seeds'], store: ['Store room'], storeEmpty: ['Nothing harvested yet.'], packets: ['{n} packets'], kg: ['{n} kg'],
  bed: ['Bed {n}'], bed_empty: ['Empty'], bed_tilled: ['Ready to sow'], growth: ['Grown {pct}%'], ripe: ['Ripe: harvest it'],
  soilWater: ['Soil water'], weeds: ['Weeds'], thirsty: ['Thirsty: it has stopped growing'], health: ['Health'],
  nextDay: ['Next world day in {t}'], worldDay: ['World day {n}'], caughtUp: ['While you were away, {n} world days passed on your farm.'],
  timeNote: ['Crops grow with real time: a world day is 4 hours. Nothing dies while you are away.'],
  r_hasPlant: ['Something is growing here.'], r_alreadyTilled: ['This bed is ready.'], r_tilled: ['Bed prepared.'],
  r_tillFirst: ['Prepare the bed first.'], r_noSeed: ['No seed of that crop.'], r_sown: ['{crop} sown.'],
  r_wetEnough: ['The soil is wet enough.'], r_watered: ['Watered.'], r_noWeeds: ['No weeds here.'], r_weeded: ['Weeds pulled.'],
  r_nothing: ['Nothing to harvest.'], r_notRipe: ['Not ripe yet ({pct}%).'], r_harvested: ['{kg} kg of {crop} in the store, and 2 seed packets saved.'],
  r_pickSeed: ['Pick a seed first.'],
  // the calendar (round 3)
  season_kharif: ['Kharif (monsoon crop)'], season_rabi: ['Rabi (winter crop)'], season_zaid: ['Zaid (summer crop)'],
  months_kharif: ['June to October'], months_rabi: ['November to March'], months_zaid: ['April and May'],
  sowBoard: ['What to sow now'], boardSeason: ['It is {season} season: {months}.'],
  boardNow: ['Good to sow now in {region}'], boardLater: ['Their season comes later'], boardNone: ['Nothing of this region is sown this season. Prepare the soil and wait, or try a pulse.'],
  boardNote: ['The village follows today\'s date in India. A crop sown out of its season grows slower and weaker.'],
  forecast: ['Weather'], wx_today: ['Now'], wx_in: ['In {h} hours'],
  wx_rain: ['Rain'], wx_storm: ['Heavy rain'], wx_heat: ['Heat wave'], wx_clear: ['Dry and clear'],
  offSeason: ['{crop} is out of season now. It will grow slower and weaker.'],
  inSeasonTag: ['In season'],
  // lessons and teachers (round 4)
  draft: ['Draft: waiting for an expert check'], l_what: ['What farmers do'], l_why: ['Why it helps'], l_science: ['What scientists say'],
  l_check: ['Take the 3-question check'], l_checkAgain: ['Take the check again'], l_passed: ['Passed'], l_q: ['Question {n} of 3'],
  l_tryAgain: ['Not quite. Read again or try another answer.'], l_readAgain: ['Read the lesson'], l_done: ['All {n} right!'],
  l_reward: ['2 seed packets added to your home.'], l_coins: ['+{n} coins'],
  newLesson: ['New lesson'], taught: ['Lessons from {name}'], noNewLesson: ['Nothing new from me for now. Keep farming, and come back later.'],
  lessonsWaiting: ['Lessons are being checked by an agriculture expert. Come back soon.'],
  talkTo: ['Talk to {name}'], hallCount: ['You have met {n} of {total} lessons.'], hallEmpty: ['No lessons yet. Talk to the people of the village.'],
  lessonOpened: ['New lesson: {title}'],
  t_dadi: ['Dadi'], role_dadi: ['Your grandmother. She has farmed all her life.'],
  t_officer: ['Officer Asha'], role_officer: ['From the Krishi Vigyan Kendra (the farm science centre).'],
  t_seedKeeper: ['Kamala'], role_seedKeeper: ['The seed keeper. She saves native seeds.'],
  t_vet: ['Dr Iqbal'], role_vet: ['The village vet.'],
  t_beekeeper: ['Bhola'], role_beekeeper: ['The beekeeper.'],
  t_trader: ['Lakshmi'], role_trader: ['A trader at the mandi.'],
  say_dadi: ['Beta, the soil remembers how you treat it.'], say_officer: ['Ask questions. A good farmer is always learning.'],
  say_seedKeeper: ['A seed saved is a season saved.'], say_vet: ['Healthy animals, healthy farm.'],
  say_beekeeper: ['No bees, no seeds. Be gentle with them.'], say_trader: ['Dry grain sells better, and keeps better.'],
  // the Kheti Diary (round 5)
  diary: ['Kheti Diary'], streak: ['Learning streak: {n} days'], streakBest: ['Best {n}'], streakHow: ['Learn something each day to keep it.'],
  tab_paths: ['Paths'], tab_diary: ['Diary'], tab_notes: ['My notes'], allPaths: ['All paths'],
  path_soil: ['Soil'], path_water: ['Water'], path_seeds: ['Seeds'], path_pests: ['Pests and friends'], path_animals: ['Animals'],
  path_crops: ['Crops'], path_tools: ['Tools'], path_weather: ['Weather'], path_harvest: ['Harvest and storage'], path_mandi: ['Mandi'],
  pathCount: ['{passed} of {total} checked'], notChecked: ['check not taken'], learnFrom: ['from {name}'], learnTravel: ['on a trip'],
  pathHidden: ['{n} more lessons are waiting for an expert check.'], diaryEmpty: ['Your diary fills as you learn, try and harvest.'],
  noteHint: ['Write what you noticed today (only you can read it).'], noteSave: ['Save note'],
  d_met: ['Learned about: {title}'], d_passed: ['Passed the check: {title}'], d_tried: ['First time: {job}'], d_harvest: ['Harvested {kg} kg of {crop}'],
  job_till: ['prepared a bed'], job_sow: ['sowed a crop'], job_water: ['watered'], job_weed: ['pulled weeds'], job_harvest: ['harvested'],
  // try-it plots (round 6)
  trialsIntro: ['Set up a small test: two beds of the same crop with one thing different. Watch them for 12 world days (about 2 real days).'],
  trialSlot: ['Test {n}'], trialDays: ['Day {n} of {total}'], trialDone: ['Done. Compare the two beds:'],
  trialClear: ['Clear the beds'], trialStop: ['Stop this test'], trialNote: ['This is how the village works, not a field result.'],
  growthWord: ['Growth'], buckets: ['Water used (buckets)'], soilFood: ['Soil food'], kgSoFar: ['Harvest so far'],
  trial_mulch: ['Mulch or bare soil'], trialA_mulch: ['mulched'], trialB_mulch: ['bare'], trialWhy_mulch: ['Same crop, same water: does covering the soil keep more water in?'],
  trial_drip: ['Drip or flood'], trialA_drip: ['drip'], trialB_drip: ['flood'], trialWhy_drip: ['A little water at the roots every day, or a big flood now and then: which uses less water?'],
  trial_mixed: ['Crops together or alone'], trialA_mixed: ['with tur'], trialB_mixed: ['alone'], trialWhy_mixed: ['Bajra with rows of tur, or bajra alone: what happens to the soil and the pests?'],
  trial_treated: ['Treated seed or not'], trialA_treated: ['treated'], trialB_treated: ['untreated'], trialWhy_treated: ['Seed treated with beejamrut, or plain seed, through a dry spell in the middle.'],
  d_trial: ['Finished a test: {ref}'],
  // soil, water, pests and animals (round 7)
  tool_mulch: ['Mulch'], tool_compost: ['Compost'], tool_jeevamrut: ['Jeevamrut'], tool_neem: ['Neem'], tool_bund: ['Bund'], tool_drip: ['Drip'],
  moreJobs: ['More jobs'], fewerJobs: ['Fewer jobs'],
  stalks: ['Crop waste'], dung: ['Dung'], compostReady: ['Compost'], jeevamrutDoses: ['Jeevamrut'], neemDoses: ['Neem spray'], rupees: ['Play ₹'],
  r_hasMulch: ['Already mulched.'], r_noStalks: ['No crop waste left. Harvest crops to get some.'], r_mulched: ['Mulch spread.'],
  r_noCompost: ['No compost ready. Fill the compost pit.'], r_composted: ['Compost spread: the soil is fed.'],
  r_noJeevamrut: ['No jeevamrut ready. Make some in the drum at the cowshed.'], r_jeevamrut: ['Jeevamrut poured: soil life wakes up.'], r_jeevamrutDry: ['Poured, but the soil is dry: it works better in moist soil.'],
  r_noNeem: ['No neem spray. Make some at home.'], r_neem: ['Neem sprayed: the pests leave.'], r_hasBund: ['This bed has a bund.'], r_bund: ['Mud bund built: it holds rain in.'],
  r_hasDrip: ['This bed has a drip line.'], r_drip: ['Drip line fitted: a little water every day.'], r_noMoney: ['You need ₹{n} (play money). Sell some harvest at the mandi.'],
  r_wellLow: ['The well is low for now. Use the pond, mulch, or wait for the next world day.'], r_wateredPond: ['Watered from the farm pond.'],
  c_neemTomorrow: ['Pick more leaves next world day'], c_neemMade: ['3 doses of neem spray made.'], c_brewing: ['Fermenting: ready in {n} world days.'],
  c_needDung: ['You need {n} dung. Bring a cow or goats to the cowshed.'], c_brewStarted: ['Jeevamrut is fermenting in the drum.'],
  c_pitBusy: ['The pit is full and rotting.'], c_pitNeed: ['Put in at least 2 crop waste or dung.'], c_pitFilled: ['Compost pit filled: {n} compost in 8 world days.'],
  c_treated: ['Next 4 seed packets you sow are treated.'], c_haveAnimal: ['Already on your farm.'], c_perchesFull: ['3 perches are enough.'], c_perch: ['Bird perch put up at your plot.'],
  c_nothingToSell: ['Nothing to sell.'], c_sold: ['Sold {kg} kg of {crop} for ₹{n} (play money).'],
  c_adopt_cow: ['Gauri the desi cow joins your farm.'], c_adopt_goats: ['Two goats join your farm.'], c_adopt_hens: ['Hens join your farm. They pick pests.'], c_adopt_bees: ['Bhola sets up bee boxes for you.'],
  an_cow: ['Desi cow'], anWhy_cow: ['Eats crop waste, gives dung for jeevamrut and compost.'], an_goats: ['Goats'], anWhy_goats: ['Graze on their own and give manure.'],
  an_hens: ['Hens'], anWhy_hens: ['Peck pests off the plot.'], an_bees: ['Honey bees'], anWhy_bees: ['Help flowering crops set seed.'],
  onFarm: ['On your farm'], bring: ['Bring'], cowHungry: ['Gauri had no fodder. Harvest crops to get crop waste.'],
  drum: ['Jeevamrut drum'], drumHow: ['2 dung with jaggery, pulse flour and soil from your farm. Ready in 3 world days, 4 doses.'], brew: ['Make jeevamrut'],
  beesHow: ['Bees visit flowers like mustard, til, marigold and pulses. Keep them away from sprays.'],
  pitIntro: ['Crop waste and dung rot here into compost that feeds the soil.'], pitFill: ['Fill the pit'], pitRotting: ['Rotting: {n} compost ready in {d} world days.'],
  pitHow: ['If you have a cow, 2 crop waste are kept back as her fodder.'],
  pondIntro: ['The pond fills with rain. Watering takes from the pond first, then from the well.'], pondLevel: ['The pond is {n}% full.'], wellLeft: ['Well buckets left now: {n} of {total}.'],
  mandiIntro: ['Lakshmi buys your harvest. You have ₹{n} (play money).'], priceToday: ['₹{n} per kg today'], sell1: ['Sell 1 kg'], sellAll: ['Sell all'],
  buy: ['Buy for the farm'], dripHow: ['Drip lines are fitted on a bed with the Drip job at your plot (₹{n} each).'], perchBuy: ['Bird perch ₹{n} ({have} of {max})'], put: ['Put up'],
  playMoney: ['All money in Kheti Duniya is play money. Nothing is real.'],
  beejamrutTitle: ['Beejamrut seed treatment'], beejamrutHow: ['Kamala helps you coat seed with beejamrut (1 dung for 4 packets). Treated packets waiting: {n}.'], treat: ['Treat seed'],
  neemTitle: ['Neem spray'], neemHow: ['Leaves from the neem tree, crushed and soaked: 3 doses, once a world day.'], neemMake: ['Make neem spray'],
  job_mulch: ['spread mulch'], job_compost: ['spread compost'], job_jeevamrut: ['poured jeevamrut'], job_neem: ['sprayed neem'], job_bund: ['built a bund'], job_drip: ['fitted a drip line'],
  job_pond: ['watered from the pond'], job_makeNeem: ['made neem spray'], job_brew: ['made jeevamrut'], job_beejamrut: ['treated seed'], job_cow: ['brought a cow'],
  job_goats: ['brought goats'], job_hens: ['brought hens'], job_bees: ['set up bee boxes'], job_perch: ['put up a bird perch'], job_sell: ['sold at the mandi'],
  pestsHere: ['Pests on this bed: spray neem'], soilLife: ['Soil life'],
  // trips (rounds 8 and 9)
  region_1: ['Deccan dryland'], region_2: ['Godavari delta'], region_3: ['Gangetic plain'], region_4: ['Kerala coast'], region_5: ['Thar desert'],
  region_6: ['Himalayan hills'], region_7: ['Northeast hills'], region_8: ['Western Ghats and Konkan'], region_9: ['Central India forest farms'], region_10: ['Punjab plains'],
  busIntro: ['The bus goes to farms in other parts of India. Each farmer shows you round and teaches what farming is like there.'],
  takeBus: ['Take the bus'], goingTo: ['Going to {region}…'], goingHome: ['Going home…'], busHome: ['Take the bus home'],
  visiting: ['Visiting {region}'], visitOnly: ['This is {host}\'s farm. Talk to {host} by the plot, or take the bus home.'],
  visited: ['Visited'], tripGift: ['{host} gives you seed: 2 packets of {a} and 2 of {b}.'],
  makeHome: ['Make {region} my home region'], isHome: ['This is your home region.'], homeMoved: ['Your village now follows the rain and crops of {region}.'],
  homeNote: ['Your home region sets the rain in your village and the crops on the well\'s board.'],
  waterSystem: ['Water'], festival: ['Harvest festival'], regionCrops: ['Crops here'], d_visit: ['Visited a farm in {ref}'],
  host_1: ['Ramulu'], farm_1: ['A red-soil farm below the village tank, in Telangana'],
  water_1: ['The village tank (cheruvu) catches the monsoon run-off; its water and the wells it fills carry the farm through the dry months.'],
  fest_1: ['Sankranti in January, and Bathukamma, a flower festival of Telangana, in September or October.'],
  host_2: ['Satyavathi'], farm_2: ['A paddy farm by the canals of the Godavari delta, in Andhra Pradesh'],
  water_2: ['Canals from the Godavari bring water across the delta; drains carry it away again when floods and cyclones come.'],
  fest_2: ['Sankranti in January, when the new rice is cooked and shared.'],
  host_3: ['Rampal'], farm_3: ['Wheat and mustard fields on the wide Gangetic plain, in Uttar Pradesh'],
  water_3: ['Canals and tube wells water the plain; in south Bihar, old ahar and pyne channels and ponds still catch the rain.'],
  fest_3: ['Makar Sankranti in January, with khichdi made from the new harvest.'],
  host_4: ['Mariamma'], farm_4: ['A home garden of coconut, pepper and banana, in Kerala'],
  water_4: ['Rain is plenty for half the year; ponds and wells keep water for the dry months.'],
  fest_4: ['Onam, the harvest festival of Kerala, in August or September.'],
  host_5: ['Bhanwari'], farm_5: ['A bajra and moth bean farm among khejri trees, in the Thar of Rajasthan'],
  water_5: ['Tankas (covered rain tanks) and johads (small earthen ponds) catch every bit of the little rain.'],
  fest_5: ['Akha Teej in April or May, when farmers wish for a good sowing season.'],
  host_6: ['Hira Devi'], farm_6: ['Terraced fields on a hillside, in Uttarakhand'],
  water_6: ['Guhls, small channels dug along the hillside, lead stream water to the terraces; springs (naula) give drinking water.'],
  fest_6: ['Harela in July, when seedlings are sown and trees are planted for the monsoon.'],
  host_7: ['Vimeno'], farm_7: ['Hill rice fields below a forest and ponds, in Nagaland'],
  water_7: ['In the zabo system, ponds on the slope catch rain and send it down to the rice; in Meghalaya, bamboo channels bring stream water to the crops. Jhum, shifting farming with long rests for the land, is part of the hills\' history.'],
  fest_7: ['Bihu in Assam, in April, January and October, follows the farming year.'],
  host_8: ['Sakharam'], farm_8: ['Rice terraces and a mango and cashew orchard on the wet slopes of the Konkan, in Maharashtra'],
  water_8: ['Very heavy rain for four months; trenches and bunds along the slope catch it, and small check dams hold some for later.'],
  fest_8: ['Puttari, the new-rice harvest festival of Kodagu in the Western Ghats, around November or December.'],
  host_9: ['Sukhmati'], farm_9: ['Small millet fields at the edge of the forest, in Chhattisgarh'],
  water_9: ['Small ponds and earth bunds catch the monsoon; the forest above keeps the streams flowing.'],
  fest_9: ['Nuakhai in August or September, when the first grain of the new crop is eaten, and Pola, when bullocks are honoured.'],
  host_10: ['Gurpreet'], farm_10: ['Wheat and rice fields on the flat Punjab plains'],
  water_10: ['Canals and tube wells; so much groundwater has been pumped that the water table is falling.'],
  fest_10: ['Lohri in January and Baisakhi in April, when the wheat harvest begins.'],
  // every week (round 10)
  weekTitle: ['This week in the village'], weekIntro: ['Officer Asha pins three lessons for the season each week.'],
  weekProgress: ['{n} of {total} checks passed this week'], weekClaim: ['Collect 3 seed packets'], weekClaimed: ['Collected this week. New lessons next Monday.'],
  weekGift: ['3 packets of {crop} for finishing this week\'s lessons.'],
  ask: ['Ask the village'], askHint: ['Type a question, like "how to save water"'], askNone: ['Nobody here knows that yet. Try other words.'],
  festNow: ['{name} season'], festGift: ['Collect festival seed'], festGot: ['2 packets of {crop} for {name}.'], festDone: ['Festival seed collected this year.'],
  festLunar: ['The exact day follows the lunar calendar and moves each year.'], d_festival: ['Celebrated {ref}'],
  fest_lohri: ['Lohri'], festAbout_lohri: ['A winter festival of Punjab around 13 January, with a bonfire, songs, and sugarcane, sesame and peanuts from the harvest.'],
  fest_sankranti: ['Sankranti and Pongal'], festAbout_sankranti: ['Around 14 January, as the sun turns north, many parts of India celebrate the winter harvest: Makar Sankranti, Pongal in Tamil Nadu, Magh Bihu in Assam. New rice, sesame and jaggery are cooked and shared.'],
  fest_baisakhi: ['Baisakhi'], festAbout_baisakhi: ['Around 13 April in Punjab, when the wheat is ready to cut: fairs, bhangra and thanks for the harvest.'],
  fest_bihu: ['Rongali Bihu'], festAbout_bihu: ['Around 14 April in Assam, the spring Bihu marks the new year and the start of the sowing season, with dances and new clothes.'],
  fest_harela: ['Harela'], festAbout_harela: ['In Uttarakhand in July, families sow seeds in small baskets days before, and on Harela the green shoots are offered and trees are planted for the monsoon.'],
  fest_onam: ['Onam'], festAbout_onam: ['The harvest festival of Kerala in the month of Chingam (August or September): flower carpets (pookalam), boat races and the big Onam sadya meal on a banana leaf.'],
  fest_nuakhai: ['Nuakhai'], festAbout_nuakhai: ['In western Odisha and nearby, the first grain of the new rice crop is offered and then eaten together by the family, in August or September.'],
  fest_puttari: ['Puttari'], festAbout_puttari: ['The new-rice festival of Kodagu (Coorg), around November or December: the first sheaves of paddy are cut and brought home with music.'],
  // friends (round 11)
  friends: ['Friends'], ftab_friends: ['Friends\' farms'], ftab_share: ['Share'],
  friendsIntro: ['Visit the farms of friends who follow you back. You can leave them seed or help water, once a day.'],
  noFriends: ['None of your friends has a farm open to visits yet.'], visitFarm: ['Visit'],
  atFriend: ['{name}\'s farm'], friendStats: ['{learned} lessons passed · {streak}-day streak · {visited} regions visited'],
  giveSeed: ['Give 2 seed packets'], helpWater: ['Help water'], goHome: ['Go home'], pickGift: ['Pick a seed to give'],
  gaveSeed: ['You left 2 packets of {crop} for {name}.'], gaveWater: ['You helped water {name}\'s plot.'],
  giftsIn: ['Gifts from friends: {list}'], giftSeed: ['{from} left you 2 packets of {crop}'], giftWater: ['{from} helped water your plot'], someone: ['A friend'],
  d_gift: ['{ref}'],
  shareIntro: ['A picture of your plot and how far you have come.'], shareCard: ['Share'], saveCard: ['Save'], toVibes: ['Post on Vibes'], sendChat: ['Send in a chat'],
  shareText: ['My farm in Kheti Duniya on SkrimChat: {n} lessons learned.'], cardFooter: ['Kheti Duniya · SkrimChat'],
  cardLearned: ['{n} lessons passed'], cardStreak: ['{n}-day learning streak'], cardVisited: ['{n} regions visited'],
  savedInstead: ['Sharing isn\'t available here, so the picture was saved.'], saved: ['Picture saved.'], sent: ['Sent.'],
  potChallenge: ['Pot challenge'], potChallengeLine: ['Grow methi or tulsi in a pot at home, and post a photo on Vibes as it grows.'], potChallengeGo: ['Open Vibes'],
  openFarm: ['Friends may visit my farm'], openFarmNote: ['Friends who follow you back see your plot and how many lessons you have passed. Never your notes or diary.'],
  // places
  spot_home: ['Your home'], about_home: ['Your family home. Your seeds and your harvest are kept here.'],
  spot_plot: ['Your plot'], about_plot: ['Your own plot of land: 24 small beds to prepare, sow, water and harvest.'],
  spot_well: ['The well'], about_well: ['The village well. Its board shows what to sow now and the weather.'],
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
