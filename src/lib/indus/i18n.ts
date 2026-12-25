/**
 * Indus Seal Decoder — the game's own text in English, with Hindi, Telugu,
 * Tamil and Kannada in i18nLangs.ts (for a native speaker to check). The
 * shared buttons and panels come from the arcade kit (lib/arcade/i18n.ts),
 * already in all five languages.
 */
import { makeText, type Row } from '../arcade/i18n';
import { LANG_ROWS } from './i18nLangs';

const OWN: Record<string, Row> = {
  title: ['Indus Seal Decoder'],
  tagline: ['Stamp the right seals on the clay tags so every bundle reaches the right trader.'],
  madeUp: ['The cities, seals and story are made up for this game. The real Indus script has never been read: these seals are not a translation.'],
  level: ['Puzzle {n}'],
  play: ['Solve puzzle {n}'],
  map: ['All puzzles'],
  next: ['Next puzzle'],
  notReady: ['This puzzle isn\'t ready yet.'],
  locked: ['Opens after puzzle {n} in the city before'],
  part: ['City {n}'],
  part_1: ['Mohenjo-daro market'], part_2: ['Harappa granaries'], part_3: ['Lothal dockyard'], part_4: ['Dholavira water tanks'], part_5: ['Kalibangan fields'],
  part_6: ['Rakhigarhi homes'], part_7: ['Chanhudaro bead makers'], part_8: ['Banawali streets'], part_9: ['Surkotada hill fort'], part_10: ['The great river festival'],
  partLine_1: ['Learn the traders\' rule: each seal once in every row and column.'],
  partLine_2: ['Grain sacks of different weights: use the balances.'],
  partLine_3: ['Boats unload along trade routes where seals rise in order.'],
  partLine_4: ['Bigger boards around the great water tanks.'],
  partLine_5: ['Fields in rows: balances everywhere.'],
  partLine_6: ['Busy homes, long trade routes.'],
  partLine_7: ['Tiny beads, heavy clues.'],
  partLine_8: ['Straight streets, six seals to every row.'],
  partLine_9: ['The fort\'s toughest traders.'],
  partLine_10: ['Everything at once, for the river festival.'],
  help1: ['Each row and each column gets every seal once. Tap a tag, then tap a seal to stamp it.'],
  help2: ['A balance sign between two tags points to the lighter one: the seal on the open side is heavier. The dots under each seal show its weight. A trade route\'s seals rise in weight along the arrow.'],
  help3: ['Every puzzle can be solved by thinking, never by guessing. Notes let you mark the seals a tag could still take. A hint stamps one tag for you, but costs a star.'],
  helpOk: ['Pick up the seals'],
  goal_nohint: ['Solve it without a hint'],
  goal_time: ['Solve it within the time to beat'],
  goal_clean: ['Never stamp a wrong seal'],
  thing_balance: ['balances between tags'], thing_route: ['trade routes'], thing_bigger: ['bigger boards with five seals'], thing_biggest: ['the biggest boards, six seals'], thing_fewer: ['fewer stamped tags to start with'],
  fictionTitle: ['Made up for this game'],
  draft: ['Draft: not yet checked by an expert'],
  storyFiction: ['This story is game fiction.'],
  hint: ['Hint'],
  notes: ['Notes'],
  undo: ['Undo'],
  clear: ['Clear'],
  timeLeft: ['{s} s · time to beat {p} s'],
  keysHint: ['Keys: arrows move, 1 to 6 stamp a seal, 0 clears, N notes, H hint, U undo.'],
  won: ['Every bundle reached its trader!'],
  perfect: ['Perfect solve!'],
  late: ['The market closed for the day'],
  lateTip: ['Try again: look for a row or column with only one empty tag first.'],
  timeLine: ['{s} s · time to beat {p} s'],
  hintsLine: ['{n} hints'],
  wrongLine: ['{n} wrong stamps'],
  cardLine: ['Solved in {s} s'],
  clipWon: ['Decoded!'],
  clipFail: ['So close!'],
  beatText: ['Can you solve it faster? I scored {n} in Indus Seal Decoder.'],
  groupText: ['Group challenge in Indus Seal Decoder: solve this puzzle and add your score to the board.'],
  xText: ['{n} s'],
};

for (const [k, row] of Object.entries(LANG_ROWS)) if (OWN[k]) OWN[k] = [OWN[k][0], ...row];

export const { T, tr, useT } = makeText(OWN);
