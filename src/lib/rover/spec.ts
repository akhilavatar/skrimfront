/**
 * Chandrayaan Rover Run on the arcade kit: its drives, text, scores and Play
 * view, for the shared game screen (components/arcade/ArcadeGame.tsx).
 */
import type { ArcadeSpec } from '../arcade/spec';
import { makeProgress, kindAt } from '../arcade/progress';
import { makeShare } from '../arcade/share';
import { getDrive, levelsAvailable, PLACE_SIZE, PLACES_MADE, weeklyDrive } from './levels';
import { dailyDrive } from './daily';
import { unlockText } from './unlocks';
import { REGION_COLOR } from './regions';
import { LOOK_GROUPS, looksOf } from './looks';
import { drawCard, makeRoverClip } from './clip';
import { useT } from './i18n';
import type { RoverLevel } from './sim';
import { RoverPlay } from '../../components/rover/RoverPlay';

export const ROVER: ArcadeSpec<RoverLevel> = {
  key: 'rover',
  id: 'chandrayaan',
  route: '/games/chandrayaan',
  emoji: '🌕',
  accent: '#f59e0b',
  bg: ['#1f2937', '#030712'],
  useT,
  progress: makeProgress('rover_r'),
  share: makeShare('/games/chandrayaan', 'rover', 999),
  partColor: (n) => REGION_COLOR[(n - 1) % 10],
  levelsAvailable,
  getLevel: getDrive,
  weeklyLevel: weeklyDrive,
  dailyLevel: (day) => dailyDrive(day, PLACES_MADE),
  unlockText,
  kindOf: (l) => kindAt(((l.id - 1) % PLACE_SIZE) + 1),
  goalText: (t, l) => (l.goal.kind === 'battery' ? t('goal_battery', { n: l.goal.n }) : l.goal.kind === 'short' ? t('goal_short', { n: l.goal.n }) : t('goal_time')),
  helpKeys: ['help1', 'help2', 'help3'],
  madeUpKey: 'madeUp',
  Play: RoverPlay,
  settingsKey: 'rover_settings_v1',
  picks: LOOK_GROUPS,
  cardArt: (g, S, l, r, s) => drawCard(g, S, l, r, looksOf(s.picks).body),
  clip: makeRoverClip,
  xText: (t, x) => t('xText', { n: Math.round(x) }),
  xMax: 999,
  scoreTypes: { play: 'rover_play', weekly: 'rover_weekly' },
};
