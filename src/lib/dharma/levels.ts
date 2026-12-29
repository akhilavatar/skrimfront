/**
 * Dharmakshetra — the levels. Part 1 (Hastinapur) has 40 hand-made levels
 * that teach each brother and the armies, about 13 hand-made story levels,
 * and trial levels from the level maker (maker.ts) for the rest. The
 * number of levels is never shown to players.
 */
import type { LevelDef, Wave } from './engine';
import type { Fish, LevelDef as TeerLevel } from '../archery/sim';

import { makeLevel, PART_SIZE } from './maker';
import { YAKSHA_QUESTIONS } from './yaksha';
export { PART_SIZE };
/** Parts made so far (10 when the game is complete). */
export const PARTS_MADE = 10;
const w = (...g: Wave[]): Wave[] => g;
const lvl = (id: number, waves: Wave[][], time: number, o: Partial<LevelDef> = {}): LevelDef => ({
  id, part: 1, seed: id, brother: 'bhima', waves, time, arenaR: 9, kind: id % 10 === 0 ? 'challenge' : 'normal', ...o,
});

/** The practice field at Hastinapur: straw targets first, then practice soldiers, then shields. */
export const HAND_MADE: LevelDef[] = [
  lvl(1, [w({ kind: 'dummy', count: 3 })], 25),
  lvl(2, [w({ kind: 'dummy', count: 4 }), w({ kind: 'dummy', count: 3 })], 35),
  lvl(3, [w({ kind: 'soldier', count: 1 })], 20),
  lvl(4, [w({ kind: 'soldier', count: 2 })], 25),
  lvl(5, [w({ kind: 'dummy', count: 2 }, { kind: 'soldier', count: 1 }), w({ kind: 'soldier', count: 2 })], 35),
  lvl(6, [w({ kind: 'soldier', count: 3 })], 30),
  lvl(7, [w({ kind: 'shield', count: 1 })], 25),
  lvl(8, [w({ kind: 'soldier', count: 2 }), w({ kind: 'shield', count: 1 }, { kind: 'soldier', count: 1 })], 40),
  lvl(9, [w({ kind: 'soldier', count: 3 }), w({ kind: 'soldier', count: 3 })], 40),
  lvl(10, [w({ kind: 'soldier', count: 2 }, { kind: 'shield', count: 1 }), w({ kind: 'shield', count: 2 }, { kind: 'soldier', count: 2 })], 50),
];

/** Archery at the turning fish target, with the archery shot's rules (lib/archery): look at its reflection in the bowl and hit the eye. */
export function fishTarget(id: number, fish: Fish[], o: Partial<TeerLevel> = {}): TeerLevel {
  return { id, arena: 1, seed: id, fish, flight: 0.4, wind: { x: 0, y: 0 }, ripple: 0.1, arrows: 3, time: 40, kind: 'challenge', ...o };
}
const arjuna = (id: number, waves: Wave[][], time: number, o: Partial<LevelDef> = {}) => lvl(id, waves, time, { brother: 'arjuna', ...o });

/** Arjuna's bow at the same field: still targets, then moving ones, then soldiers who come at him. */
HAND_MADE.push(
  arjuna(11, [w({ kind: 'dummy', count: 4 })], 25),
  arjuna(12, [w({ kind: 'target', count: 3 })], 30),
  arjuna(13, [w({ kind: 'dummy', count: 3 }), w({ kind: 'target', count: 4 })], 40),
  arjuna(14, [w({ kind: 'soldier', count: 1 })], 25),
  arjuna(15, [w({ kind: 'soldier', count: 2 })], 30),
  arjuna(16, [w({ kind: 'target', count: 3 }, { kind: 'soldier', count: 1 })], 35),
  arjuna(17, [w({ kind: 'shield', count: 1 })], 30),
  arjuna(18, [w({ kind: 'soldier', count: 2 }), w({ kind: 'soldier', count: 1 }, { kind: 'shield', count: 1 })], 45),
  arjuna(19, [w({ kind: 'target', count: 5 }), w({ kind: 'soldier', count: 3 })], 50),
  arjuna(20, [], 40, { kind: 'challenge', title: 'fisheye', fisheye: fishTarget(20, [{ radius: 0.5, start: 0, motion: { kind: 'steady', speed: 0.45 }, length: 0.34 }]) }),
);

const as = (b: 'yudhishthira' | 'nakula' | 'sahadeva') => (id: number, waves: Wave[][], time: number, o: Partial<LevelDef> = {}) => lvl(id, waves, time, { brother: b, ...o });
const yud = as('yudhishthira'), nak = as('nakula'), sah = as('sahadeva');

/** The other three brothers train at the same field: Yudhishthira's spear, Nakula's sword on horseback, Sahadeva's sword and foresight. */
HAND_MADE.push(
  yud(21, [w({ kind: 'dummy', count: 4 })], 25),
  yud(22, [w({ kind: 'soldier', count: 2 })], 30),
  yud(23, [w({ kind: 'soldier', count: 2 }), w({ kind: 'shield', count: 1 }, { kind: 'soldier', count: 1 })], 45),
  nak(24, [w({ kind: 'target', count: 4 })], 30),
  nak(25, [w({ kind: 'soldier', count: 3 })], 30),
  nak(26, [w({ kind: 'soldier', count: 2 }), w({ kind: 'soldier', count: 2 }, { kind: 'shield', count: 1 })], 45),
  sah(27, [w({ kind: 'soldier', count: 2 })], 30),
  sah(28, [w({ kind: 'shield', count: 2 })], 40),
  sah(29, [w({ kind: 'soldier', count: 3 }), w({ kind: 'soldier', count: 2 }, { kind: 'shield', count: 1 })], 55),
  lvl(30, [w({ kind: 'soldier', count: 3 }), w({ kind: 'shield', count: 2 }, { kind: 'soldier', count: 2 })], 60),
);

/** Mock battles with the practice troops of Hastinapur's army: archers, chariots and elephants, in formations. */
HAND_MADE.push(
  lvl(31, [w({ kind: 'archer', count: 2 })], 35),
  lvl(32, [w({ kind: 'soldier', count: 4, form: 'line' })], 40),
  lvl(33, [w({ kind: 'soldier', count: 3, form: 'wedge' }), w({ kind: 'archer', count: 2, form: 'line' })], 55),
  lvl(34, [w({ kind: 'chariot', count: 1 })], 45),
  arjuna(35, [w({ kind: 'archer', count: 3, form: 'line' }), w({ kind: 'soldier', count: 3, form: 'wedge' })], 55),
  lvl(36, [w({ kind: 'elephant', count: 1 })], 50),
  arjuna(37, [w({ kind: 'chariot', count: 1 }), w({ kind: 'archer', count: 2 }, { kind: 'shield', count: 2, form: 'line' })], 60),
  yud(38, [w({ kind: 'shield', count: 4, form: 'block' })], 55),
  nak(39, [w({ kind: 'archer', count: 4 }), w({ kind: 'chariot', count: 1 }, { kind: 'soldier', count: 2 })], 70),
  // a story duel: the mace display at the tournament of skill, stopped before anyone is hurt (the duel ends when his guard breaks)
  lvl(40, [w({ kind: 'champion', count: 1 })], 75, { kind: 'story', title: 'duel_tournament', duel: { name: 'duryodhana', style: 'mace', hp: 14, dmg: 1 } }),
);

/**
 * Part 1's story levels, made by hand (story text for them is a draft until a
 * scholar checks it; the titles are short and neutral). Troops in them are
 * unnamed; the named heroes are Duryodhana at the tournament and Drupada in
 * the finale, and both step back when beaten.
 */
const story = (id: number, brother: LevelDef['brother'], waves: Wave[][], time: number, title: string, o: Partial<LevelDef> = {}): LevelDef =>
  ({ id, part: 1, seed: id, brother, waves, time, arenaR: 9, kind: 'story', title, ...o });
export const STORY: Record<number, LevelDef> = {
  60: story(60, 'arjuna', [w({ kind: 'dummy', count: 5 }), w({ kind: 'target', count: 4 })], 45, 'drona_school'),
  120: story(120, 'arjuna', [w({ kind: 'dummy', count: 1 })], 12, 'bird_eye'),
  180: story(180, 'arjuna', [w({ kind: 'target', count: 6 })], 40, 'night_archery', { night: true }),
  250: story(250, 'yudhishthira', [w({ kind: 'soldier', count: 3, form: 'line' }), w({ kind: 'shield', count: 2 }, { kind: 'soldier', count: 2 })], 60, 'five_at_school'),
  320: story(320, 'nakula', [w({ kind: 'soldier', count: 3 }), w({ kind: 'shield', count: 2, form: 'line' })], 55, 'twins_sword'),
  400: story(400, 'bhima', [w({ kind: 'soldier', count: 3 }), w({ kind: 'elephant', count: 1 })], 65, 'bhima_mace'),
  480: story(480, 'arjuna', [w({ kind: 'dummy', count: 4 }), w({ kind: 'target', count: 6 })], 45, 'tournament_archery'),
  560: story(560, 'yudhishthira', [w({ kind: 'chariot', count: 1 }), w({ kind: 'chariot', count: 1 }, { kind: 'soldier', count: 2 })], 75, 'tournament_chariots'),
  800: story(800, 'bhima', [w({ kind: 'soldier', count: 4, form: 'line' }), w({ kind: 'soldier', count: 3, form: 'wedge' }, { kind: 'archer', count: 2 })], 75, 'panchala_march'),
  880: story(880, 'arjuna', [w({ kind: 'archer', count: 3, form: 'line' }), w({ kind: 'chariot', count: 1 }, { kind: 'archer', count: 2 })], 75, 'panchala_gates'),
  940: story(940, 'bhima', [w({ kind: 'elephant', count: 1 }), w({ kind: 'elephant', count: 1 }, { kind: 'soldier', count: 2, form: 'line' })], 90, 'panchala_elephants'),
  // the finale: Drona's teaching fee; Arjuna faces Drupada, who yields and is brought to Drona
  1000: story(1000, 'arjuna', [w({ kind: 'soldier', count: 3, form: 'line' }, { kind: 'archer', count: 2 }), w({ kind: 'champion', count: 1 })], 100, 'finale_1', { kind: 'finale', duel: { name: 'drupada', style: 'bow', hp: 16 } }),
};

/**
 * Part 2's story levels: the house of lac at Varanavata, the escape through
 * the tunnel, the forest, Ekachakra, and the road to Panchala. Hidimba and
 * Bakasura are rakshasas of the story: beaten, they kneel and fade into light
 * like everyone else. The Gandharva Angaraparna yields and becomes a friend.
 */
const s2 = (id: number, brother: LevelDef['brother'], waves: Wave[][], time: number, title: string, o: Partial<LevelDef> = {}): LevelDef =>
  ({ id, part: 2, seed: id, brother, waves, time, arenaR: 9, kind: 'story', title, ...o });
Object.assign(STORY, {
  1040: s2(1040, 'yudhishthira', [w({ kind: 'soldier', count: 3 }), w({ kind: 'shield', count: 2 })], 55, 'varanavata_welcome'),
  1060: s2(1060, 'bhima', [w({ kind: 'sentry', count: 4 })], 45, 'tunnel_escape', { goal: 'reach', night: true }),
  1120: s2(1120, 'bhima', [w({ kind: 'soldier', count: 3 }), w({ kind: 'archer', count: 2 }, { kind: 'soldier', count: 2 })], 45, 'forest_night', { goal: 'survive', par: 8, night: true }),
  1200: s2(1200, 'bhima', [w({ kind: 'champion', count: 1 })], 80, 'hidimba_duel', { duel: { name: 'hidimba', style: 'mace', hp: 20, dmg: 1, speed: 2.2, fades: true } }),
  1300: s2(1300, 'arjuna', [w({ kind: 'target', count: 6 }), w({ kind: 'target', count: 5 })], 45, 'forest_archery'),
  1420: s2(1420, 'yudhishthira', [w({ kind: 'soldier', count: 3 }), w({ kind: 'soldier', count: 3 })], 60, 'ekachakra_watch', { goal: 'protect' }),
  1500: s2(1500, 'bhima', [w({ kind: 'sentry', count: 5 })], 50, 'bakasura_road', { goal: 'reach' }),
  1600: s2(1600, 'bhima', [w({ kind: 'champion', count: 1 })], 85, 'bakasura_duel', { duel: { name: 'bakasura', style: 'mace', hp: 24, dmg: 1, speed: 2, fades: true } }),
  1700: s2(1700, 'bhima', [w({ kind: 'soldier', count: 4 }), w({ kind: 'soldier', count: 3, form: 'wedge' })], 50, 'baka_followers', { goal: 'survive', par: 9 }),
  1800: s2(1800, 'arjuna', [w({ kind: 'sentry', count: 3 }, { kind: 'archer', count: 2 })], 50, 'river_road', { goal: 'reach', night: true }),
  1900: s2(1900, 'nakula', [w({ kind: 'soldier', count: 3 }), w({ kind: 'chariot', count: 1 })], 60, 'road_guard'),
  2000: s2(2000, 'arjuna', [w({ kind: 'archer', count: 2 }), w({ kind: 'champion', count: 1 })], 100, 'finale_2', { kind: 'finale', night: true, duel: { name: 'angaraparna', style: 'bow', hp: 18 } }),
});

/**
 * Part 3's story levels: Draupadi's swayamvara at Panchala (the turning fish,
 * played with the archery shot's rules), the kings who object, Karna and Shalya
 * (both step back), the return, Indraprastha, and Arjuna's journey to the
 * holy waters, where he frees five apsaras held there by a curse.
 */
const s3 = (id: number, brother: LevelDef['brother'], waves: Wave[][], time: number, title: string, o: Partial<LevelDef> = {}): LevelDef =>
  ({ id, part: 3, seed: id, brother, waves, time, arenaR: 9, kind: 'story', title, ...o });
Object.assign(STORY, {
  2040: s3(2040, 'nakula', [w({ kind: 'soldier', count: 3 }), w({ kind: 'shield', count: 2 })], 55, 'panchala_arrival'),
  2100: s3(2100, 'arjuna', [w({ kind: 'dummy', count: 4 }), w({ kind: 'target', count: 6 })], 45, 'bow_practice'),
  2200: s3(2200, 'arjuna', [], 45, 'swayamvara_fisheye', { fisheye: fishTarget(2200, [{ radius: 0.55, start: 0.5, motion: { kind: 'steady', speed: 0.8 }, length: 0.3 }], { arena: 3, arrows: 5, time: 45, ripple: 0.25 }) }),
  2260: s3(2260, 'bhima', [w({ kind: 'soldier', count: 3 }), w({ kind: 'soldier', count: 2 }, { kind: 'archer', count: 1 })], 70, 'kings_object', { goal: 'protect' }),
  2320: s3(2320, 'arjuna', [w({ kind: 'champion', count: 1 })], 90, 'karna_swayamvara', { duel: { name: 'karna', style: 'bow', hp: 20 } }),
  2400: s3(2400, 'bhima', [w({ kind: 'champion', count: 1 })], 85, 'shalya_swayamvara', { duel: { name: 'shalya', style: 'mace', hp: 20 } }),
  2550: s3(2550, 'yudhishthira', [w({ kind: 'soldier', count: 3, form: 'line' }), w({ kind: 'chariot', count: 1 })], 65, 'hastinapur_return'),
  2650: s3(2650, 'sahadeva', [w({ kind: 'soldier', count: 3 }), w({ kind: 'shield', count: 2 }, { kind: 'archer', count: 1 })], 60, 'indraprastha_practice'),
  2750: s3(2750, 'arjuna', [w({ kind: 'sentry', count: 3 }, { kind: 'archer', count: 1 })], 50, 'journey_road', { goal: 'reach' }),
  2850: s3(2850, 'nakula', [w({ kind: 'chariot', count: 1 }), w({ kind: 'soldier', count: 3, form: 'wedge' })], 65, 'twins_drill'),
  2950: s3(2950, 'arjuna', [w({ kind: 'target', count: 5 }), w({ kind: 'target', count: 5 })], 45, 'five_waters'),
  3000: s3(3000, 'arjuna', [w({ kind: 'target', count: 5 }), w({ kind: 'target', count: 5 }), w({ kind: 'target', count: 5 })], 60, 'finale_3', { kind: 'finale' }),
});

/**
 * Part 4's story levels: Jarasandha, the four brothers' journeys before the
 * Rajasuya, and the forest years after the dice game (told, never played):
 * Kirmira, the boar, the Nivatakavachas for Indra, Kubera's lake, Jatasura,
 * Jayadratha (spared), the lake where the brothers fall, and the Yaksha's
 * questions. Rakshasas and danavas kneel and fade into light.
 */
const s4 = (id: number, brother: LevelDef['brother'], waves: Wave[][], time: number, title: string, o: Partial<LevelDef> = {}): LevelDef =>
  ({ id, part: 4, seed: id, brother, waves, time, arenaR: 9, kind: 'story', title, ...o });
Object.assign(STORY, {
  3050: s4(3050, 'bhima', [w({ kind: 'champion', count: 1 })], 90, 'jarasandha_duel', { duel: { name: 'jarasandha', style: 'mace', hp: 24, dmg: 1, fades: true } }),
  3100: s4(3100, 'arjuna', [w({ kind: 'archer', count: 3, form: 'line' }), w({ kind: 'soldier', count: 4, form: 'wedge' })], 65, 'journey_north'),
  3150: s4(3150, 'bhima', [w({ kind: 'soldier', count: 4, form: 'line' }), w({ kind: 'elephant', count: 1 }, { kind: 'soldier', count: 2 })], 75, 'journey_east'),
  3200: s4(3200, 'sahadeva', [w({ kind: 'soldier', count: 3 }), w({ kind: 'shield', count: 3, form: 'line' })], 65, 'journey_south'),
  3250: s4(3250, 'nakula', [w({ kind: 'chariot', count: 1 }), w({ kind: 'soldier', count: 3 }, { kind: 'archer', count: 2 })], 70, 'journey_west'),
  3320: s4(3320, 'bhima', [w({ kind: 'champion', count: 1 })], 85, 'kirmira_duel', { night: true, duel: { name: 'kirmira', style: 'mace', hp: 22, dmg: 1, fades: true } }),
  3400: s4(3400, 'arjuna', [w({ kind: 'target', count: 1 }), w({ kind: 'target', count: 2 })], 30, 'the_boar'),
  3500: s4(3500, 'arjuna', [w({ kind: 'soldier', count: 4 }), w({ kind: 'archer', count: 3 }, { kind: 'shield', count: 2 }), w({ kind: 'soldier', count: 4, form: 'block' })], 100, 'nivatakavacha'),
  3600: s4(3600, 'bhima', [w({ kind: 'sentry', count: 3 }, { kind: 'soldier', count: 2 })], 60, 'kubera_lake', { goal: 'reach' }),
  3700: s4(3700, 'bhima', [w({ kind: 'champion', count: 1 })], 85, 'jatasura_duel', { duel: { name: 'jatasura', style: 'mace', hp: 22, dmg: 1, fades: true } }),
  3800: s4(3800, 'bhima', [w({ kind: 'soldier', count: 3 }, { kind: 'archer', count: 2 }), w({ kind: 'champion', count: 1 })], 90, 'jayadratha_chase', { duel: { name: 'jayadratha', style: 'sword', hp: 14 } }),
  3900: s4(3900, 'nakula', [w({ kind: 'target', count: 4 }), w({ kind: 'dummy', count: 4 })], 45, 'the_lake'),
  // the finale: the Yaksha's questions (if the scholar hasn't cleared the text yet, a battle at the lake instead)
  4000: s4(4000, 'yudhishthira', [w({ kind: 'soldier', count: 3 }), w({ kind: 'shield', count: 2 }, { kind: 'archer', count: 2 })], 80, 'finale_4', { kind: 'finale', riddle: { id: 'yaksha', questions: YAKSHA_QUESTIONS, need: 4 } }),
});

/**
 * Part 5's story levels: the year in hiding at King Virata's court (Kichaka is
 * told, never played), the wrestler Jimuta, Susharma's raid and King Virata
 * freed, and the cattle raid, where Arjuna as Brihannala faces the Kuru
 * champions. Everyone at the cattle raid yields; nobody dies.
 */
const s5 = (id: number, brother: LevelDef['brother'], waves: Wave[][], time: number, title: string, o: Partial<LevelDef> = {}): LevelDef =>
  ({ id, part: 5, seed: id, brother, waves, time, arenaR: 9, kind: 'story', title, ...o });
Object.assign(STORY, {
  4040: s5(4040, 'yudhishthira', [w({ kind: 'dummy', count: 4 }), w({ kind: 'soldier', count: 3 })], 50, 'new_names'),
  4100: s5(4100, 'bhima', [w({ kind: 'champion', count: 1 })], 85, 'jimuta_duel', { duel: { name: 'jimuta', style: 'mace', hp: 22 } }),
  4200: s5(4200, 'sahadeva', [w({ kind: 'soldier', count: 3 }), w({ kind: 'soldier', count: 2 })], 70, 'cowherd_watch', { goal: 'protect' }),
  4300: s5(4300, 'nakula', [w({ kind: 'chariot', count: 1 }), w({ kind: 'soldier', count: 3, form: 'line' })], 60, 'virata_stables'),
  4400: s5(4400, 'bhima', [w({ kind: 'soldier', count: 4 }), w({ kind: 'shield', count: 2 }, { kind: 'soldier', count: 2 })], 70, 'night_watch', { night: true, goal: 'survive' }),
  4500: s5(4500, 'bhima', [w({ kind: 'soldier', count: 3 }), w({ kind: 'soldier', count: 2 }, { kind: 'archer', count: 1 })], 75, 'susharma_raid', { goal: 'protect' }),
  4600: s5(4600, 'bhima', [w({ kind: 'champion', count: 1 })], 85, 'free_virata', { duel: { name: 'susharma', style: 'sword', hp: 20 } }),
  4700: s5(4700, 'arjuna', [w({ kind: 'sentry', count: 3 }, { kind: 'archer', count: 1 })], 55, 'shami_tree', { goal: 'reach' }),
  4800: s5(4800, 'arjuna', [w({ kind: 'target', count: 6 }), w({ kind: 'archer', count: 3, form: 'line' })], 55, 'gandiva_again'),
  4850: s5(4850, 'arjuna', [w({ kind: 'champion', count: 1 })], 90, 'karna_virata', { duel: { name: 'karna', style: 'bow', hp: 22 } }),
  4920: s5(4920, 'arjuna', [w({ kind: 'champion', count: 1 })], 90, 'drona_virata', { duel: { name: 'drona', style: 'bow', hp: 24 } }),
  5000: s5(5000, 'arjuna', [w({ kind: 'soldier', count: 4, form: 'wedge' }), w({ kind: 'archer', count: 3 }, { kind: 'chariot', count: 1 }), w({ kind: 'champion', count: 1 })], 110, 'finale_5', { kind: 'finale', duel: { name: 'bhishma', style: 'bow', hp: 26 } }),
});

/**
 * Part 6's story levels: before the war. Krishna's choice, Shalya on the
 * road, the peace mission, the armies gathering at Kurukshetra, and the field
 * after the Gita scene (level 5,990). From part 6 the brothers fight
 * together, and the player can switch between them.
 */
const ALL5: LevelDef['brothers'] = ['bhima', 'arjuna', 'yudhishthira', 'nakula', 'sahadeva'];
const s6 = (id: number, brother: LevelDef['brother'], waves: Wave[][], time: number, title: string, o: Partial<LevelDef> = {}): LevelDef =>
  ({ id, part: 6, seed: id, brother, waves, time, arenaR: 9, kind: 'story', title, ...o });
Object.assign(STORY, {
  5040: s6(5040, 'yudhishthira', [w({ kind: 'soldier', count: 3, form: 'line' }), w({ kind: 'shield', count: 2 }, { kind: 'soldier', count: 2 })], 60, 'upaplavya_council'),
  5100: s6(5100, 'arjuna', [w({ kind: 'soldier', count: 4, form: 'line' }), w({ kind: 'archer', count: 3 })], 60, 'narayani_drill'),
  5200: s6(5200, 'nakula', [w({ kind: 'chariot', count: 1 }), w({ kind: 'chariot', count: 1 }, { kind: 'soldier', count: 2 })], 70, 'shalya_road'),
  5300: s6(5300, 'sahadeva', [w({ kind: 'soldier', count: 3 }), w({ kind: 'soldier', count: 2 }, { kind: 'archer', count: 1 })], 70, 'envoy_escort', { goal: 'protect' }),
  5400: s6(5400, 'bhima', [w({ kind: 'soldier', count: 4, form: 'block' }), w({ kind: 'elephant', count: 1 }, { kind: 'soldier', count: 2 })], 80, 'army_gathers'),
  5500: s6(5500, 'arjuna', [w({ kind: 'soldier', count: 4, form: 'wedge' }), w({ kind: 'archer', count: 3 }, { kind: 'chariot', count: 1 })], 90, 'seven_armies', { brothers: ALL5 }),
  5600: s6(5600, 'yudhishthira', [w({ kind: 'soldier', count: 4, form: 'line' }), w({ kind: 'shield', count: 3 }, { kind: 'archer', count: 2 })], 90, 'senapati', { brothers: ALL5 }),
  5700: s6(5700, 'bhima', [w({ kind: 'soldier', count: 3 }), w({ kind: 'soldier', count: 3 }, { kind: 'archer', count: 1 })], 80, 'kurukshetra_camp', { goal: 'protect', brothers: ALL5 }),
  5800: s6(5800, 'sahadeva', [w({ kind: 'sentry', count: 3 }, { kind: 'soldier', count: 2 })], 60, 'night_before', { night: true, goal: 'reach' }),
  5900: s6(5900, 'arjuna', [w({ kind: 'target', count: 6 }), w({ kind: 'target', count: 6 })], 50, 'conch_shells'),
  5990: s6(5990, 'arjuna', [w({ kind: 'target', count: 5 }), w({ kind: 'dummy', count: 4 }), w({ kind: 'soldier', count: 3, form: 'line' })], 70, 'gita_resolve'),
  6000: s6(6000, 'arjuna', [w({ kind: 'soldier', count: 4, form: 'wedge' }), w({ kind: 'archer', count: 3 }, { kind: 'shield', count: 2 }), w({ kind: 'chariot', count: 1 }, { kind: 'elephant', count: 1 })], 120, 'finale_6', { kind: 'finale', brothers: ALL5 }),
});

/**
 * Part 7's story levels: Kurukshetra, days 1 to 10, ending with Bhishma's
 * fall. Bhishma is faced in duels where he yields; the bed of arrows is told
 * in a scene, without blood.
 */
const s7 = (id: number, brother: LevelDef['brother'], waves: Wave[][], time: number, title: string, o: Partial<LevelDef> = {}): LevelDef =>
  ({ id, part: 7, seed: id, brother, waves, time, arenaR: 9.5, kind: 'story', title, ...o });
Object.assign(STORY, {
  6040: s7(6040, 'yudhishthira', [w({ kind: 'soldier', count: 4, form: 'line' }), w({ kind: 'archer', count: 3 }, { kind: 'shield', count: 2 })], 90, 'day1_lines', { brothers: ALL5 }),
  6100: s7(6100, 'bhima', [w({ kind: 'soldier', count: 3 }), w({ kind: 'elephant', count: 1 }, { kind: 'soldier', count: 2 }), w({ kind: 'elephant', count: 1 })], 90, 'kalinga_elephants'),
  6200: s7(6200, 'arjuna', [w({ kind: 'archer', count: 3 }), w({ kind: 'champion', count: 1 })], 100, 'krishna_wheel', { duel: { name: 'bhishma', style: 'bow', hp: 24 } }),
  6300: s7(6300, 'bhima', [w({ kind: 'soldier', count: 5, form: 'block' }), w({ kind: 'shield', count: 3 }, { kind: 'soldier', count: 3 })], 90, 'day4_bhima'),
  6400: s7(6400, 'nakula', [w({ kind: 'chariot', count: 1 }, { kind: 'soldier', count: 2 }), w({ kind: 'chariot', count: 2 })], 90, 'day5_chariots', { brothers: ALL5 }),
  6500: s7(6500, 'yudhishthira', [w({ kind: 'soldier', count: 4, form: 'wedge' }), w({ kind: 'archer', count: 3, form: 'line' }, { kind: 'shield', count: 2 })], 100, 'makara_krauncha', { brothers: ALL5 }),
  6600: s7(6600, 'bhima', [w({ kind: 'elephant', count: 1 }), w({ kind: 'elephant', count: 2 }, { kind: 'archer', count: 1 })], 100, 'supratika'),
  6700: s7(6700, 'arjuna', [w({ kind: 'archer', count: 4, form: 'line' }), w({ kind: 'chariot', count: 1 }, { kind: 'archer', count: 2 })], 90, 'day8_archers'),
  6800: s7(6800, 'arjuna', [w({ kind: 'soldier', count: 4 }), w({ kind: 'archer', count: 3 }, { kind: 'soldier', count: 3 }), w({ kind: 'soldier', count: 4, form: 'wedge' })], 70, 'bhishma_unstoppable', { goal: 'survive', brothers: ALL5 }),
  6900: s7(6900, 'yudhishthira', [w({ kind: 'sentry', count: 4 }, { kind: 'soldier', count: 1 })], 60, 'night_visit', { night: true, goal: 'reach' }),
  7000: s7(7000, 'arjuna', [w({ kind: 'soldier', count: 4, form: 'line' }), w({ kind: 'archer', count: 3 }, { kind: 'chariot', count: 1 }), w({ kind: 'champion', count: 1 })], 130, 'finale_7', { kind: 'finale', duel: { name: 'bhishma', style: 'bow', hp: 28 }, brothers: ALL5 }),
});

/**
 * Part 8's story levels: days 11 to 14 under Drona. The plan to capture
 * Yudhishthira, the Samsaptakas, Bhagadatta, the gate of the Chakravyuha
 * (Abhimanyu's fall is told, never played), Arjuna's vow, sunset and
 * Jayadratha, and the night battle (Ghatotkacha is told, never played).
 */
const s8 = (id: number, brother: LevelDef['brother'], waves: Wave[][], time: number, title: string, o: Partial<LevelDef> = {}): LevelDef =>
  ({ id, part: 8, seed: id, brother, waves, time, arenaR: 9.5, kind: 'story', title, ...o });
Object.assign(STORY, {
  7040: s8(7040, 'yudhishthira', [w({ kind: 'soldier', count: 4, form: 'wedge' }), w({ kind: 'archer', count: 3 }, { kind: 'shield', count: 2 })], 90, 'drona_commander', { brothers: ALL5 }),
  7100: s8(7100, 'yudhishthira', [w({ kind: 'soldier', count: 3 }), w({ kind: 'soldier', count: 3 }, { kind: 'archer', count: 2 }), w({ kind: 'shield', count: 3 })], 60, 'guard_the_king', { goal: 'survive' }),
  7200: s8(7200, 'arjuna', [w({ kind: 'soldier', count: 5, form: 'block' }), w({ kind: 'soldier', count: 4, form: 'line' }, { kind: 'archer', count: 2 }), w({ kind: 'soldier', count: 5, form: 'wedge' })], 110, 'samsaptakas'),
  7300: s8(7300, 'arjuna', [w({ kind: 'elephant', count: 1 }, { kind: 'archer', count: 2 }), w({ kind: 'champion', count: 1 })], 100, 'bhagadatta_duel', { duel: { name: 'bhagadatta', style: 'spear', hp: 24 } }),
  7400: s8(7400, 'bhima', [w({ kind: 'shield', count: 4, form: 'line' }), w({ kind: 'shield', count: 3, form: 'line' }, { kind: 'archer', count: 2 })], 60, 'chakravyuha_gate', { goal: 'survive', brothers: ALL5 }),
  7500: s8(7500, 'arjuna', [w({ kind: 'target', count: 6 }), w({ kind: 'target', count: 6 }), w({ kind: 'target', count: 6 })], 55, 'arjuna_vow'),
  7600: s8(7600, 'arjuna', [w({ kind: 'sentry', count: 4 }, { kind: 'archer', count: 2 })], 60, 'road_to_jayadratha', { goal: 'reach' }),
  7700: s8(7700, 'bhima', [w({ kind: 'soldier', count: 4, form: 'line' }), w({ kind: 'elephant', count: 1 }, { kind: 'soldier', count: 3 })], 90, 'bhima_follows'),
  7800: s8(7800, 'nakula', [w({ kind: 'chariot', count: 2 }), w({ kind: 'chariot', count: 1 }, { kind: 'archer', count: 2 })], 90, 'twins_hold_gate', { brothers: ALL5 }),
  7900: s8(7900, 'arjuna', [w({ kind: 'soldier', count: 3 }, { kind: 'archer', count: 2 }), w({ kind: 'champion', count: 1 })], 90, 'sunset_arrow', { duel: { name: 'jayadratha', style: 'sword', hp: 20, fades: true } }),
  7950: s8(7950, 'sahadeva', [w({ kind: 'soldier', count: 4 }), w({ kind: 'archer', count: 3 }, { kind: 'soldier', count: 2 })], 70, 'night_battle', { night: true, goal: 'survive', brothers: ALL5 }),
  8000: s8(8000, 'bhima', [w({ kind: 'soldier', count: 4, form: 'wedge' }), w({ kind: 'archer', count: 2 }, { kind: 'soldier', count: 2 }), w({ kind: 'elephant', count: 1 }, { kind: 'shield', count: 1 })], 130, 'finale_8', { kind: 'finale', night: true, brothers: ALL5 }),
});

/**
 * Part 9's story levels: days 15 to 17. Drona's fall and the Narayanastra,
 * Karna as commander, Bhima's vow against Duhshasana, and Arjuna and Karna.
 * Drona's and Karna's ends are told in scenes; Duhshasana and Karna kneel and
 * fade into light.
 */
const s9 = (id: number, brother: LevelDef['brother'], waves: Wave[][], time: number, title: string, o: Partial<LevelDef> = {}): LevelDef =>
  ({ id, part: 9, seed: id, brother, waves, time, arenaR: 9.5, kind: 'story', title, ...o });
Object.assign(STORY, {
  8040: s9(8040, 'arjuna', [w({ kind: 'archer', count: 4, form: 'line' }), w({ kind: 'soldier', count: 4, form: 'wedge' }, { kind: 'chariot', count: 1 })], 100, 'drona_storm', { brothers: ALL5 }),
  8100: s9(8100, 'bhima', [w({ kind: 'elephant', count: 1 }, { kind: 'soldier', count: 2 }), w({ kind: 'elephant', count: 2 })], 100, 'malava_elephants'),
  8200: s9(8200, 'yudhishthira', [w({ kind: 'archer', count: 3 }, { kind: 'soldier', count: 2 }), w({ kind: 'archer', count: 3, form: 'line' })], 50, 'narayanastra', { goal: 'survive', brothers: ALL5 }),
  8300: s9(8300, 'bhima', [w({ kind: 'soldier', count: 5, form: 'wedge' }), w({ kind: 'shield', count: 3 }, { kind: 'archer', count: 2 })], 100, 'karna_commander', { brothers: ALL5 }),
  8400: s9(8400, 'sahadeva', [w({ kind: 'soldier', count: 3, form: 'line' }), w({ kind: 'chariot', count: 1 }, { kind: 'soldier', count: 2 })], 80, 'shalya_drives'),
  8500: s9(8500, 'nakula', [w({ kind: 'soldier', count: 3 }), w({ kind: 'soldier', count: 2 }, { kind: 'archer', count: 1 })], 80, 'camp_of_the_king', { goal: 'protect' }),
  8600: s9(8600, 'bhima', [w({ kind: 'soldier', count: 3 }), w({ kind: 'champion', count: 1 })], 100, 'duhshasana_duel', { duel: { name: 'duhshasana', style: 'mace', hp: 24, fades: true } }),
  8700: s9(8700, 'arjuna', [w({ kind: 'archer', count: 4 }), w({ kind: 'chariot', count: 1 }, { kind: 'archer', count: 3 })], 90, 'karna_archers'),
  8800: s9(8800, 'yudhishthira', [w({ kind: 'soldier', count: 4, form: 'line' }), w({ kind: 'chariot', count: 1 }, { kind: 'elephant', count: 1 })], 100, 'kripa_kritavarma', { brothers: ALL5 }),
  8900: s9(8900, 'arjuna', [w({ kind: 'target', count: 7 }), w({ kind: 'target', count: 7 }), w({ kind: 'archer', count: 3, form: 'line' })], 70, 'arrow_rain'),
  9000: s9(9000, 'arjuna', [w({ kind: 'archer', count: 3 }, { kind: 'soldier', count: 3 }), w({ kind: 'chariot', count: 1 }, { kind: 'archer', count: 2 }), w({ kind: 'champion', count: 1 })], 140, 'finale_9', { kind: 'finale', duel: { name: 'karna', style: 'bow', hp: 30, fades: true } }),
});

/**
 * Part 10's story levels: the eighteenth day and the peace. Shalya leads and
 * meets Yudhishthira, Sahadeva meets Shakuni, Duryodhana at the lake and the
 * mace duel, the night raid (told, never played), and after the war: the
 * crowning, Bhishma's teaching, the horse that wanders the land, and a last
 * day at the training field where the game began. It ends on peace.
 */
const s10 = (id: number, brother: LevelDef['brother'], waves: Wave[][], time: number, title: string, o: Partial<LevelDef> = {}): LevelDef =>
  ({ id, part: 10, seed: id, brother, waves, time, arenaR: 9.5, kind: 'story', title, ...o });
Object.assign(STORY, {
  9040: s10(9040, 'nakula', [w({ kind: 'soldier', count: 4, form: 'line' }), w({ kind: 'chariot', count: 1 }, { kind: 'archer', count: 2 })], 100, 'last_morning', { brothers: ALL5 }),
  9100: s10(9100, 'yudhishthira', [w({ kind: 'soldier', count: 3 }), w({ kind: 'champion', count: 1 })], 100, 'yudhishthira_shalya', { duel: { name: 'shalya', style: 'spear', hp: 26, fades: true } }),
  9200: s10(9200, 'sahadeva', [w({ kind: 'soldier', count: 3 }, { kind: 'archer', count: 1 }), w({ kind: 'champion', count: 1 })], 100, 'sahadeva_shakuni', { duel: { name: 'shakuni', style: 'sword', hp: 22, fades: true } }),
  9300: s10(9300, 'bhima', [w({ kind: 'soldier', count: 5, form: 'block' }), w({ kind: 'elephant', count: 1 }, { kind: 'soldier', count: 3 })], 110, 'last_army', { brothers: ALL5 }),
  9400: s10(9400, 'bhima', [w({ kind: 'sentry', count: 4 }, { kind: 'soldier', count: 1 })], 60, 'hidden_lake', { goal: 'reach' }),
  9500: s10(9500, 'bhima', [w({ kind: 'champion', count: 1 })], 120, 'mace_duel', { duel: { name: 'duryodhana', style: 'mace', hp: 32, dmg: 1, fades: true } }),
  9600: s10(9600, 'arjuna', [w({ kind: 'sentry', count: 3 }, { kind: 'archer', count: 2 })], 60, 'ashvatthama_chase', { goal: 'reach' }),
  9700: s10(9700, 'yudhishthira', [w({ kind: 'dummy', count: 5 }), w({ kind: 'target', count: 5 })], 50, 'hastinapur_gates'),
  9800: s10(9800, 'yudhishthira', [w({ kind: 'target', count: 6 }), w({ kind: 'dummy', count: 4 }, { kind: 'target', count: 3 })], 55, 'bhishma_teaching'),
  9900: s10(9900, 'arjuna', [w({ kind: 'sentry', count: 3 }, { kind: 'soldier', count: 2 })], 60, 'the_horse', { goal: 'reach' }),
  10000: s10(10000, 'bhima', [w({ kind: 'dummy', count: 5 }), w({ kind: 'target', count: 6 }), w({ kind: 'dummy', count: 5 }, { kind: 'target', count: 5 })], 90, 'finale_10', { kind: 'finale', brothers: ALL5 }),
});

/** How many levels exist so far (players never see this number). */
export function levelsAvailable(): number { return PARTS_MADE * PART_SIZE; }
export function getLevel(n: number): LevelDef {
  if (!Number.isInteger(n) || n < 1 || n > levelsAvailable()) throw new Error(`No level ${n}`);
  if (n <= HAND_MADE.length) return HAND_MADE[n - 1];
  if (STORY[n]) return STORY[n];
  const part = Math.ceil(n / PART_SIZE);
  return makeLevel(part, n - (part - 1) * PART_SIZE);
}
export const partOf = (n: number) => Math.ceil(n / PART_SIZE);
