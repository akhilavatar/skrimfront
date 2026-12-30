/**
 * Chandrayaan Rover Run — the game's own text in English, with Hindi,
 * Telugu, Tamil and Kannada in i18nLangs.ts (for a native speaker to check).
 * The shared buttons and panels come from the arcade kit (lib/arcade/i18n.ts),
 * already in all five languages.
 */
import { makeText, type Row } from '../arcade/i18n';
import { LANG_ROWS } from './i18nLangs';
import { NEW_ROWS } from './textNew';

const OWN: Record<string, Row> = {
  title: ['Chandrayaan Rover Run'],
  tagline: ['Drive a small rover across the Moon, pick up samples and get home before the battery runs out.'],
  madeUp: ['Inspired by India\'s Moon missions. This is not an official ISRO game; the rover, lander, craters and place names are made up.'],
  level: ['Drive {n}'],
  play: ['Start drive {n}'],
  map: ['All drives'],
  next: ['Next drive'],
  notReady: ['This drive isn\'t ready yet.'],
  locked: ['Opens after drive {n} of the region before'],
  part: ['Region {n}'],
  part_1: ['Landing plain'], part_2: ['Small craters'], part_3: ['Boulder field'], part_4: ['Long slopes'], part_5: ['Shadow edges'],
  part_6: ['Ice crater rims'], part_7: ['Night is coming'], part_8: ['Dust and soft ground'], part_9: ['Steep ridges'], part_10: ['The deep south crater'],
  partLine_1: ['Learn to drive: turn, go, pick up samples and come home.'],
  partLine_2: ['Steep little craters: go round them.'],
  partLine_3: ['Boulders everywhere: find the gaps.'],
  partLine_4: ['Cross the slopes slowly, or the rover tips.'],
  partLine_5: ['Cold shadows drain the battery fast.'],
  partLine_6: ['Ice hides in the shadows by the crater edges.'],
  partLine_7: ['The Sun is setting: get home before dark.'],
  partLine_8: ['Soft dust slows the wheels.'],
  partLine_9: ['Ridges, craters and slopes all at once.'],
  partLine_10: ['The hardest ground, the coldest shadows.'],
  help1: ['Hold ◀ or ▶ to turn (the rover can turn on the spot). Hold GO to drive and STOP to brake or back up.'],
  help2: ['Drive over each flag to pick up its sample, then come back to the green ring round the lander.'],
  help3: ['Boulders stop you, and steep craters or fast slope crossings tip the rover. It rolls over gently and the drive starts again: the rover is never broken.'],
  helpOk: ['Ready to drive'],
  goal_battery: ['Get home with {n}% battery'],
  goal_time: ['Get home within the time to beat'],
  goal_short: ['Drive {n} m or less'],
  thing_more: ['More samples'], thing_far: ['Samples further out'], thing_rocks: ['Boulders'], thing_craters: ['Steep craters'], thing_slopes: ['Slopes to cross slowly'],
  thing_shadow: ['Cold shadow with ice'], thing_night: ['Night is coming'], thing_dust: ['Soft dust'], thing_lowbat: ['A smaller battery'],
  pick_body: ['Rover body'], body_white: ['White'], body_gold: ['Gold foil'], body_saffron: ['Saffron'], body_silver: ['Silver'], body_green: ['Green'], body_black: ['Black'],
  pick_panel: ['Solar panel'], panel_blue: ['Blue'], panel_black: ['Black'], panel_teal: ['Teal'], panel_purple: ['Purple'], panel_copper: ['Copper'],
  pick_wheel: ['Wheels'], wheel_grey: ['Grey'], wheel_black: ['Black'], wheel_silver: ['Silver'], wheel_orange: ['Orange'], wheel_blue: ['Blue'],
  go: ['GO'], stop: ['STOP'],
  draft: ['Draft: not yet checked by an expert'],
  battery: ['Battery'], speed: ['{n} m/s'], samplesLeft: ['{n} left'], homeNow: ['All samples: head home'],
  dark: ['Dark in {n} s'], slowHere: ['Slope: go slowly'], cold: ['Cold shadow'],
  mapCam: ['Map view'], chaseCam: ['Behind the rover'],
  keysHint: ['Keys: ← → turn, ↑ or W go, ↓ or S stop, C changes the camera.'],
  won: ['Home safe!'], perfect: ['Perfect drive!'],
  tip: ['The rover tipped over gently'], tipTip: ['Go round steep craters, and cross orange slope rings slowly.'],
  bump: ['You stopped against a boulder'], bumpTip: ['Turn on the spot first, then drive through the gap.'],
  empty: ['The battery ran out'], emptyTip: ['Take the shorter way, keep out of cold shadow, and stand in sunlight to charge.'],
  late: ['Night fell before you got home'], lateTip: ['Pick up the nearest samples first and head straight home.'],
  away: ['You drove too far from the lander'], awayTip: ['Keep the lander in sight.'],
  samplesLine: ['{n} samples'], batteryLine: ['{n}% battery left'], metresLine: ['{n} m driven'], timeLine: ['{s} s · time to beat {p} s'],
  cardLine: ['{n} samples home in {s} s'],
  clipWon: ['Home safe!'],
  clipFail: ['Gently over!'],
  beatText: ['Can you drive it faster? I scored {n} in Chandrayaan Rover Run.'],
  groupText: ['Group challenge in Chandrayaan Rover Run: drive this route and add your score to the board.'],
  xText: ['{n} s'],
};

for (const [k, row] of Object.entries(LANG_ROWS)) if (OWN[k]) OWN[k] = [OWN[k][0], ...row];
// the look round's rows replace older rows with the same key, and add new ones
for (const [k, row] of Object.entries(NEW_ROWS)) OWN[k] = row;

export const { T, tr, useT } = makeText(OWN);
