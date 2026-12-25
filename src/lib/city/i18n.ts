/**
 * Bharat 2047 City Builder — the game's own text in English, with Hindi,
 * Telugu, Tamil and Kannada in i18nLangs.ts (for a native speaker to
 * check). The shared buttons and panels come from the arcade kit
 * (lib/arcade/i18n.ts), already in all five languages.
 */
import { makeText, type Row } from '../arcade/i18n';
import { LANG_ROWS } from './i18nLangs';

const OWN: Record<string, Row> = {
  title: ['Bharat 2047 City Builder'],
  tagline: ['Plan a clean, green city of the future: put homes, schools, clinics, parks and more where they help people most.'],
  madeUp: ['Every city here is made up. The game names no party, leader or real government scheme, and nobody is ever moved out of their home for points.'],
  level: ['City {n}'],
  play: ['Start city {n}'],
  map: ['All cities'],
  next: ['Next city'],
  notReady: ['This city isn\'t ready yet.'],
  locked: ['Opens after city {n} of the region before'],
  part: ['Region {n}'],
  part_1: ['Small town'], part_2: ['River city'], part_3: ['Coastal city'], part_4: ['Desert city'], part_5: ['Hill city'],
  part_6: ['Old city with narrow lanes'], part_7: ['Factory city'], part_8: ['Island city'], part_9: ['Metro city'], part_10: ['The 2047 capital'],
  partLine_1: ['Learn the blocks: homes near a school, then clinics, parks and more.'],
  partLine_2: ['Keep homes off the flood-prone river banks.'],
  partLine_3: ['The sea and storms: build back from the shore.'],
  partLine_4: ['Water is scarce: every home needs a water plant in reach.'],
  partLine_5: ['Green hills stay green: build round them.'],
  partLine_6: ['Old homes stay where they are: bring services to them.'],
  partLine_7: ['Keep homes away from the factory, and add parks and solar.'],
  partLine_8: ['Little land, lots of sea: every tile counts.'],
  partLine_9: ['Many homes: the metro station matters.'],
  partLine_10: ['Everything at once, for the city of 2047.'],
  help1: ['Pick a block from the tray, then tap an open tile to place it. Tap a block you placed to pick it up again.'],
  help2: ['Every home, old or new, scores on travel (school, clinic, metro close by), air (away from the factory, near green, on solar), water (a water plant in reach, not on flood land) and happiness (a park and a place of worship near).'],
  help3: ['Place every block, then tap Finish. Beat the planner\'s best city for 3 stars. Old homes always stay: nobody is moved out for points.'],
  helpOk: ['Start building'],
  goal_cat: ['Get {c} to {n} or more'],
  goal_time: ['Finish within the time to beat'],
  thing_clinic: ['A clinic'], thing_park: ['Parks'], thing_water: ['A water plant'], thing_solar: ['Solar roofs'], thing_metro: ['A metro station'], thing_worship: ['A place of worship'],
  thing_more: ['More homes'], thing_bigger: ['A bigger map'], thing_river: ['A river with flood-prone banks'], thing_sea: ['The sea'], thing_dry: ['Dry land: water plants reach less far'],
  thing_hills: ['Green hills that stay green'], thing_old: ['Old homes that stay'], thing_factory: ['A factory'], thing_island: ['An island'], thing_crowd: ['A crowded city'],
  cat_travel: ['Travel'], cat_air: ['Clean air'], cat_water: ['Clean water'], cat_happy: ['Happiness'],
  blk_h: ['Home'], blk_s: ['School'], blk_c: ['Clinic'], blk_p: ['Park'], blk_e: ['Solar roofs'], blk_m: ['Metro station'], blk_w: ['Water plant'], blk_t: ['Place of worship'],
  toBeat: ['Score to beat: {n}'], yourScore: ['City score'], finish: ['Finish city'], placeAll: ['Place every block to finish'],
  cantBuild: ['You can\'t build here'], picked: ['Picked up'],
  keysHint: ['Tap a block in the tray, then a tile. Tap your own block to pick it up.'],
  freeTitle: ['Your free city'], freeMapLine: ['Keep building with every block you have opened. No clock, nothing to beat.'],
  freeLine: ['Tap a tile to build, tap a building to take it away. Saved as you go.'], freeCount: ['{a} of {b} blocks'], freeFull: ['You can place {n} blocks for now. Earn stars for more.'],
  pick_home: ['Homes'], home_kerala: ['Kerala tile roofs'], home_rajasthan: ['Rajasthani sandstone'], home_himalaya: ['Himalayan slate'], home_bengal: ['Bengal curved roofs'], home_goa: ['Goa bright walls'], home_northeast: ['North-east bamboo on stilts'],
  pick_faith: ['Place of worship'], faith_mix: ['A mix of every faith'], faith_temple: ['Temple'], faith_mosque: ['Mosque'], faith_church: ['Church'], faith_gurdwara: ['Gurdwara'], faith_stupa: ['Stupa'], faith_jain: ['Jain temple'], faith_agiary: ['Fire temple'],
  won: ['City finished!'], perfect: ['Best city!'], beyond: ['Better than the planner!'],
  late: ['Time ran out'], lateTip: ['Place the services first, then the homes round them.'],
  totalLine: ['City score {n} · to beat {p}'], catLine: ['Travel {a} · Air {b} · Water {c} · Happiness {d}'], homesLine: ['{n} homes'],
  cardLine: ['City score {n}'],
  beatText: ['Can you plan a better city? I scored {n} in Bharat 2047 City Builder.'],
  groupText: ['Group challenge in Bharat 2047 City Builder: plan this city and add your score to the board.'],
  xText: ['{n} pts'],
};

for (const [k, row] of Object.entries(LANG_ROWS)) if (OWN[k]) OWN[k] = [OWN[k][0], ...row];

export const { T, tr, useT } = makeText(OWN);
