/**
 * Gaadi Park Karo on the arcade kit: its spots, text, scores and Play view,
 * for the shared game screen (components/arcade/ArcadeGame.tsx).
 */
import type { ArcadeSpec } from '../arcade/spec';
import { makeProgress, kindAt } from '../arcade/progress';
import { makeShare } from '../arcade/share';
import { getSpot, levelsAvailable, PLACE_SIZE, PLACES_MADE, weeklySpot } from './levels';
import { dailySpot } from './daily';
import { PLACE_COLOR } from './places';
import { useT } from './i18n';
import { unlockText } from './unlocks';
import { PAINT_GROUP, DECOR_GROUP, looksOf } from './looks';
import { drawCard, makeParkClip } from './clip';
import type { ParkLevel } from './sim';
import { ParkPlay } from '../../components/park/ParkPlay';

export const PARK: ArcadeSpec<ParkLevel> = {
  key: 'park',
  id: 'gaadipark',
  route: '/games/gaadipark',
  emoji: '🚗',
  accent: '#f97316',
  bg: ['#7c2d12', '#111113'],
  useT,
  progress: makeProgress('park_p'),
  share: makeShare('/games/gaadipark', 'park', 999),
  partColor: (n) => PLACE_COLOR[(n - 1) % 10],
  levelsAvailable,
  getLevel: getSpot,
  weeklyLevel: weeklySpot,
  dailyLevel: (day) => dailySpot(day, PLACES_MADE),
  unlockText,
  kindOf: (l) => kindAt(((l.id - 1) % PLACE_SIZE) + 1),
  goalText: (t, l) => (l.goal.kind === 'moves' ? t('goal_moves', { n: l.goal.n }) : t(`goal_${l.goal.kind}`)),
  helpKeys: ['help1', 'help2', 'help3'],
  madeUpKey: 'madeUp',
  Play: ParkPlay,
  settingsKey: 'park_settings_v1',
  picks: [PAINT_GROUP, DECOR_GROUP],
  cardArt: (g, S, l, r, s) => drawCard(g, S, l, r, looksOf(s.picks).paint),
  clip: makeParkClip,
  xText: (t, x) => t('xText', { n: Math.round(x) }),
  xMax: 999,
  scoreTypes: { play: 'park_play', weekly: 'park_weekly' },
};
