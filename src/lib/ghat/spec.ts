/**
 * Ghat Road Rider on the arcade kit: its rides, text, scores and Play view,
 * for the shared game screen (components/arcade/ArcadeGame.tsx).
 */
import type { ArcadeSpec } from '../arcade/spec';
import { makeProgress, kindAt } from '../arcade/progress';
import { makeShare } from '../arcade/share';
import { getRide, levelsAvailable, ROUTE_SIZE, ROUTES_MADE } from './levels';
import { dailyRide, weeklyRide } from './daily';
import { unlockText } from './unlocks';
import { BIKE_GROUP, HELMET_GROUP, JACKET_GROUP, gearOf } from './gear';
import { drawCard, makeRideClip } from './clip';
import { ROUTE_COLOR } from './routes';
import { useT } from './i18n';
import type { RoadLevel } from '../road/sim';
import { RidePlay } from '../../components/ghat/RidePlay';

export const GHAT: ArcadeSpec<RoadLevel> = {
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
  getLevel: getRide,
  dailyLevel: (day) => dailyRide(day, ROUTES_MADE),
  weeklyLevel: (week) => weeklyRide(week, ROUTES_MADE),
  unlockText,
  kindOf: (l) => kindAt(((l.id - 1) % ROUTE_SIZE) + 1),
  goalText: (t, l) => (l.goal.kind === 'left' ? t('goal_left', { n: l.goal.pct }) : t(`goal_${l.goal.kind}`)),
  helpKeys: ['help1', 'help2', 'help3'],
  madeUpKey: 'madeUp',
  Play: RidePlay,
  settingsKey: 'ride_settings_v1',
  picks: [BIKE_GROUP, HELMET_GROUP, JACKET_GROUP],
  cardArt: (g, S, _l, _r, s) => drawCard(g, S, gearOf(s.picks)),
  clip: makeRideClip,
  xText: (t, x) => t('xText', { n: x.toFixed(1) }),
  xMax: 999,
  scoreTypes: { play: 'ride_play', weekly: 'ride_weekly' },
};
