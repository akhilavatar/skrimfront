/**
 * Sanjeevani — game text. English now; Hindi, Telugu, Tamil and Kannada join
 * in round 9 (for a native speaker to check). The language is the same one
 * picked in the other games (one choice for all).
 */
import { useEffect, useState } from 'react';
import { getLang, LANGS, setLang, type Lang } from '../awaaz/i18n';

export { getLang, setLang, LANGS, type Lang };

/** [English, Hindi, Telugu, Tamil, Kannada]; a missing language falls back to English. */
type Row = string[];
export const T: Record<string, Row> = {
  title: ['Sanjeevani: Bharat Reborn'],
  tagline: ['Rescue people. Rebuild India. Find the cure.'],
  ageNote: ['16+'],
  madeUp: ['The disease, the herb and the cure in this game are made up. It names no real illness or medicine and gives no health advice.'],
  back: ['Back'],
  level: ['Mission {n}'],
  play: ['Play'],
  replay: ['Try again'],
  next: ['Next mission'],
  map: ['Missions'],
  locked: ['Finish the mission before it to open this one.'],
  regionLocked: ['Finish mission {n} of the region before to open this one.'],
  moreSoon: ['More missions soon'],
  noLevel: ['This mission isn’t here yet.'],
  sound: ['Sound'],
  region_1: ['Deccan Nagar'],
  region_2: ['Telangana villages'],
  region_3: ['Godavari delta'],
  region_4: ['Kerala backwaters'],
  region_5: ['Konkan and the Ghats'],
  region_6: ['Rajasthan desert'],
  region_7: ['Punjab and Haryana fields'],
  region_8: ['Bengal delta'],
  region_9: ['Assam and the Brahmaputra'],
  region_10: ['The Himalaya'],
  region_1_line: ['The old city lanes'],
  role_doctor: ['Doctor'],
  role_farmer: ['Farmer'],
  role_engineer: ['Engineer'],
  weapon_lathi: ['Lathi'],
  weapon_bat: ['Cricket bat'],
  weapon_kadhai: ['Kadhai'],
  weapon_gulel: ['Gulel'],
  weaponPick: ['Pick a weapon'],
  weaponNew: ['New weapon: {w}'],
  wdesc_lathi: ['Long reach. Every mission can be won with it.'],
  wdesc_bat: ['A wide swing that sends Khokhle flying.'],
  wdesc_kadhai: ['Short and slow, but heavy: it dents helmets and dazes.'],
  wdesc_gulel: ['Shoots stones from a distance. Light hits.'],
  cracker: ['Cracker'],
  tabMissions: ['Missions'],
  tabCamp: ['Camp'],
  campTitle: ['Your camp'],
  campSupplies: ['Supplies'],
  campPeople: ['People living here'],
  campHow: ['Each mission you win for the first time brings its rescued people and supply crates to the camp. Build to help on missions; every mission can still be won without any building.'],
  campLevel: ['Level {n}'],
  campBuild: ['Build'],
  campUpgrade: ['Improve'],
  campDone: ['Finished'],
  campNeedPeople: ['Needs {n} people living here'],
  campAdded: ['To the camp: {p} people, {s} supplies'],
  bld_kitchen: ['Kitchen'],
  bldDesc_kitchen: ['Hot food for everyone. The first building of a camp.'],
  bld_clinic: ['Clinic'],
  bldDesc_clinic: ['The doctor’s first aid charges faster on missions.'],
  bld_store: ['Store room'],
  bldDesc_store: ['One more firecracker on missions for each level.'],
  bld_workshop: ['Workshop'],
  bldDesc_workshop: ['The engineer takes one more bamboo trap for each level.'],
  bld_tower: ['Watchtower'],
  bldDesc_tower: ['Crawlers in the grass are seen from farther away.'],
  bld_tank: ['Water tank'],
  bldDesc_tank: ['Clean water for the camp.'],
  bld_farm: ['Farm'],
  bldDesc_farm: ['Rows of vegetables growing again.'],
  bld_school: ['School'],
  bldDesc_school: ['Classes start again for the children in the camp.'],
  bld_radio: ['Radio room'],
  bldDesc_radio: ['Listens for other survivors. Later it brings the daily outbreak.'],
  trap: ['Trap'],
  screamLine: ['A screamer! Nearby Khokhle are coming.'],
  clang: ['Clang! Use a heavy hit.'],
  goal_rescue: ['Rescue'],
  goal_supply: ['Supply run'],
  goal_clear: ['Clear the street'],
  goal_survive: ['Hold the gate'],
  goalLine_rescue: ['Walk to each person waving for help. They follow you. Lead them home to the chai stall.'],
  goalLine_supply: ['Pick up every crate, then come home to the chai stall.'],
  goalLine_clear: ['Clear the street so people can come back.'],
  goalLine_survive: ['Hold the gate until help comes.'],
  rescued: ['Safe {n}/{of}'],
  crates: ['Crates {n}/{of}'],
  timeLeft: ['{s}s'],
  hearts: ['Hearts'],
  attack: ['Swing'],
  dodge: ['Roll'],
  special: ['Special'],
  special_heal: ['First aid'],
  special_spin: ['Spin'],
  special_flare: ['Flare'],
  leadWith: ['Lead with the {name}'],
  downLine: ['A survivor is down. The doctor’s first aid gets them up.'],
  upLine: ['Back on their feet'],
  tapToStart: ['Tap to start'],
  won: ['Mission done!'],
  lost: ['Back to the stall'],
  outOfTime: ['Out of time'],
  starWin: ['Finish the mission'],
  starHearts: ['Lose at most 1 heart per survivor'],
  starTime: ['Finish within {s} seconds'],
  starSurvive: ['Lose no heart'],
  score: ['Score {n}'],
  saving: ['Saving…'],
  saveFailed: ['Couldn’t save.'],
  retry: ['Try again'],
  coins: ['+{n} Skrim coins'],
  kind_challenge: ['Challenge'],
  kind_boss: ['Big one'],
  kind_finale: ['Region finale'],
  howTitle: ['How to play'],
  how1: ['Move with the stick on the left (drag anywhere on the left half).'],
  how2: ['Swing your lathi. Three quick swings make a big swing that pushes Khokhle back.'],
  how3: ['A red ring under a Khokhla means it is about to grab: roll away.'],
  how4: ['Walk to people waving for help. They follow you. Lead them home to the chai stall.'],
  how5: ['When your special move is ready, use it: the doctor’s first aid, the farmer’s spin, the engineer’s flare.'],
  how7: ['Tap a portrait on the left (or Q) to lead with another survivor. The others follow you and help.'],
  how6: ['Beaten Khokhle crumble to dust. What counts is how many people you bring home.'],
  keysHint: ['Keys: arrows or WASD to move, J or Space to swing, K or Shift to roll, L to spin.'],
  gotIt: ['Got it'],
  newTitle: ['New here'],
  intro_farmer: ['The farmer joins your team. Their special move spins the lathi all round. Tap a portrait (or Q) to lead with them.'],
  intro_engineer: ['The engineer joins. Their flare dazes every Khokhla close by for a few seconds.'],
  intro_walker: ['Khokhle (the hollow ones) shuffle about until they see you, then follow slowly.'],
  intro_runner: ['Runners are quick but weak. Don’t let them catch the people following you.'],
  intro_supply: ['Supply runs: pick up every crate and bring it home.'],
  intro_crawler: ['Crawlers hide low in the grass. Watch for movement close by.'],
  intro_screamer: ['A screamer that sees you wakes every Khokhla nearby. Reach it first, or stay out of sight.'],
  intro_bloated: ['Bloated ones are slow and tough. When beaten they burst into dust that slows you down, so step out of it.'],
  intro_helmet: ['Helmeted ones wear a steel pot. Light hits just clang: use the third swing of a combo, a special move or a trap.'],
  intro_items: ['New: firecrackers. Throw one and nearby Khokhle walk to the noise, then it pops and dazes them. The engineer can also set bamboo traps.'],
  intro_survive: ['Hold the gate: more Khokhle come every few seconds. Stay standing until time runs out.'],
  scaredLine: ['A Khokhla gave someone a fright: go back for them.'],
  joined: ['They’re with you'],
  madeSafe: ['Safe!'],
  horde: ['More are coming'],
};

const IDX: Record<Lang, number> = { en: 0, hi: 1, te: 2, ta: 3, kn: 4 };

export function tr(lang: Lang, key: string, vars: Record<string, string | number> = {}): string {
  const row = T[key];
  let s = row ? (row[IDX[lang] ?? 0] || row[0]) : key;
  for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

export function useSanjT() {
  const [lang, setL] = useState<Lang>(getLang);
  useEffect(() => {
    const on = (e: Event) => setL((e as CustomEvent).detail as Lang);
    window.addEventListener('awaaz-lang', on);
    return () => window.removeEventListener('awaaz-lang', on);
  }, []);
  return { lang, t: (key: string, vars?: Record<string, string | number>) => tr(lang, key, vars) };
}
