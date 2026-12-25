/**
 * Indus Seal Decoder on the arcade kit: its puzzles, text, scores and Play
 * view, for the shared game screen (components/arcade/ArcadeGame.tsx).
 */
import type { ArcadeSpec } from '../arcade/spec';
import { makeProgress, kindAt } from '../arcade/progress';
import { makeShare } from '../arcade/share';
import { getPuzzle, levelsAvailable, PLACE_SIZE, PLACES_MADE, weeklyPuzzle } from './levels';
import { dailyPuzzle } from './daily';
import { unlockText } from './unlocks';
import { WORLD_COLOR } from './worlds';
import { useT } from './i18n';
import type { IndusLevel } from './sim';
import { IndusPlay } from '../../components/indus/IndusPlay';
import { drawCard } from './card';

export const INDUS: ArcadeSpec<IndusLevel> = {
  key: 'indus',
  id: 'indusseal',
  route: '/games/indusseal',
  emoji: '🏺',
  accent: '#b45309',
  bg: ['#7c2d12', '#111113'],
  useT,
  progress: makeProgress('indus_w'),
  share: makeShare('/games/indusseal', 'indus', 9_999),
  partColor: (n) => WORLD_COLOR[(n - 1) % 10],
  levelsAvailable,
  getLevel: getPuzzle,
  weeklyLevel: weeklyPuzzle,
  dailyLevel: (day) => dailyPuzzle(day, PLACES_MADE),
  unlockText,
  kindOf: (l) => kindAt(((l.id - 1) % PLACE_SIZE) + 1),
  goalText: (t, l) => t(`goal_${l.goal.kind}`),
  helpKeys: ['help1', 'help2', 'help3'],
  madeUpKey: 'madeUp',
  Play: IndusPlay,
  settingsKey: 'indus_settings_v1',
  cardArt: (g, S, l, r) => drawCard(g, S, l, r),
  xText: (t, x) => t('xText', { n: Math.round(x) }),
  xMax: 9_999,
  scoreTypes: { play: 'indus_play', weekly: 'indus_weekly' },
};
