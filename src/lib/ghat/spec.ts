/**
 * Ghat Road Rider on the arcade kit: its rides, text, scores and Play view,
 * for the shared game screen (components/arcade/ArcadeGame.tsx). Since the
 * road-dash round it is an Indian road dash through real states, cities and
 * districts (lib/ghat/dash/); the old hill-ride files are no longer used.
 */
import type { ArcadeSpec } from '../arcade/spec';
import { makeProgress, kindAt } from '../arcade/progress';
import { makeShare } from '../arcade/share';
import { getDash, levelsAvailable, REGION_SIZE, REGIONS_MADE } from './dash/levels';
import { dailyDash, weeklyDash } from './dash/daily';
import { unlockText } from './dash/unlocks';
import { BIKE_GROUP, HELMET_GROUP, JACKET_GROUP, gearOf } from './gear';
import { drawCard } from './clip';
import { makeDashClip } from './dash/clip';
import { ROUTE_COLOR } from './routes';
import { useT } from './i18n';
import type { DashLevel } from './dash/sim';
import { DashPlay } from '../../components/ghat/DashPlay';

export const GHAT: ArcadeSpec<DashLevel> = {
  key: 'ride',
  id: 'ghatroad',
  route: '/games/ghatroad',
  emoji: '🏍️',
  accent: '#84cc16',
  bg: ['#14532d', '#111113'],
  useT,
  progress: makeProgress('ride_r'),
  share: makeShare('/games/ghatroad', 'ride', 999),
  partColor: (n) => ROUTE_COLOR[(n - 1) % 10],
  levelsAvailable,
  getLevel: getDash,
  dailyLevel: (day) => dailyDash(day, REGIONS_MADE),
  weeklyLevel: (week) => weeklyDash(week, REGIONS_MADE),
  unlockText,
  kindOf: (l) => kindAt(((l.id - 1) % REGION_SIZE) + 1),
  goalText: (t, l) => (l.goal.kind === 'chai' || l.goal.kind === 'near' ? t(`goal_${l.goal.kind}`, { n: l.goal.n }) : t(`goal_${l.goal.kind}`)),
  helpKeys: ['help1', 'help2', 'help3'],
  madeUpKey: 'madeUp',
  Play: DashPlay,
  settingsKey: 'ride_settings_v1',
  picks: [BIKE_GROUP, HELMET_GROUP, JACKET_GROUP],
  cardArt: (g, S, _l, _r, s) => drawCard(g, S, gearOf(s.picks)),
  clip: makeDashClip,
  xText: (t, x) => t('xText', { n: x.toFixed(1) }),
  xMax: 999,
  scoreTypes: { play: 'ride_play', weekly: 'ride_weekly' },
};
