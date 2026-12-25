/**
 * Auto Wala on the arcade kit: its shifts, text, scores and Play view, for
 * the shared game screen (components/arcade/ArcadeGame.tsx).
 */
import type { ArcadeSpec } from '../arcade/spec';
import { makeProgress, kindAt } from '../arcade/progress';
import { makeShare } from '../arcade/share';
import { getShift, levelsAvailable, CITY_SIZE, CITIES_MADE } from './levels';
import { dailyShift, weeklyShift } from './daily';
import { unlockText } from './unlocks';
import { PAINT_GROUP, SEAT_GROUP, TOY_GROUP, looksOf } from './looks';
import { drawCard, makeAutoClip } from './clip';
import { CITY_COLOR } from './routes';
import { useT } from './i18n';
import type { AutoLevel } from './sim';
import { AutoPlay } from '../../components/auto/AutoPlay';

export const AUTO: ArcadeSpec<AutoLevel> = {
  key: 'auto',
  id: 'autowala',
  route: '/games/autowala',
  emoji: '🛺',
  accent: '#facc15',
  bg: ['#14532d', '#111113'],
  useT,
  progress: makeProgress('auto_c'),
  share: makeShare('/games/autowala', 'auto', 999),
  partColor: (n) => CITY_COLOR[(n - 1) % 10],
  levelsAvailable,
  getLevel: getShift,
  dailyLevel: (day) => dailyShift(day, CITIES_MADE),
  weeklyLevel: (week) => weeklyShift(week, CITIES_MADE),
  unlockText,
  kindOf: (l) => kindAt(((l.id - 1) % CITY_SIZE) + 1),
  goalText: (t, l) => t(`goal_${l.goal.kind}`),
  helpKeys: ['help1', 'help2', 'help3'],
  madeUpKey: 'madeUp',
  Play: AutoPlay,
  settingsKey: 'auto_settings_v1',
  picks: [PAINT_GROUP, SEAT_GROUP, TOY_GROUP],
  cardArt: (g, S, l, _r, s) => drawCard(g, S, l, looksOf(s.picks).bike),
  clip: makeAutoClip,
  xText: (t, x) => t('xText', { n: x.toFixed(1) }),
  xMax: 999,
  scoreTypes: { play: 'auto_play', weekly: 'auto_weekly' },
};
