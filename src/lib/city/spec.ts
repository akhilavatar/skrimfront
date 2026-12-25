/**
 * Bharat 2047 City Builder on the arcade kit: its city puzzles, text,
 * scores and Play view, for the shared game screen
 * (components/arcade/ArcadeGame.tsx).
 */
import type { ArcadeSpec } from '../arcade/spec';
import { makeProgress, kindAt } from '../arcade/progress';
import { makeShare } from '../arcade/share';
import { getCity, levelsAvailable, PLACE_SIZE, PLACES_MADE, weeklyCity } from './levels';
import { dailyCity } from './daily';
import { unlockText } from './unlocks';
import { REGION_COLOR } from './regions';
import { LOOK_GROUPS } from './looks';
import { drawCard, lastGridFor, makeCityClip } from './clip';
import { useT } from './i18n';
import type { CityLevel } from './sim';
import { CityPlay } from '../../components/city/CityPlay';

export const CITY: ArcadeSpec<CityLevel> = {
  key: 'city',
  id: 'bharat2047',
  route: '/games/bharat2047',
  emoji: '🏙️',
  accent: '#16a34a',
  bg: ['#0f766e', '#0c4a6e'],
  useT,
  progress: makeProgress('city_r'),
  share: makeShare('/games/bharat2047', 'city', 999),
  partColor: (n) => REGION_COLOR[(n - 1) % 10],
  levelsAvailable,
  getLevel: getCity,
  weeklyLevel: weeklyCity,
  dailyLevel: (day) => dailyCity(day, PLACES_MADE),
  unlockText,
  kindOf: (l) => kindAt(((l.id - 1) % PLACE_SIZE) + 1),
  goalText: (t, l) => (l.goal.kind === 'cat' ? t('goal_cat', { c: t(`cat_${l.goal.cat}`), n: l.goal.n }) : t('goal_time')),
  helpKeys: ['help1', 'help2', 'help3'],
  madeUpKey: 'madeUp',
  Play: CityPlay,
  settingsKey: 'city_settings_v1',
  picks: LOOK_GROUPS,
  cardArt: (g, S, l) => drawCard(g, S, l, lastGridFor(l)),
  clip: makeCityClip,
  extra: { route: '/games/bharat2047/free', emoji: '🏗️', titleKey: 'freeTitle', lineKey: 'freeMapLine' },
  xText: (t, x) => t('xText', { n: Math.round(x) }),
  xMax: 999,
  scoreTypes: { play: 'city_play', weekly: 'city_weekly' },
};
