/**
 * Chai Tapri Tycoon on the arcade kit: its rush hours, text, scores and Play
 * view, for the shared game screen (components/arcade/ArcadeGame.tsx).
 */
import type { ArcadeSpec } from '../arcade/spec';
import { makeProgress, kindAt } from '../arcade/progress';
import { makeShare } from '../arcade/share';
import { getRush, levelsAvailable, PLACE_SIZE, PLACES_MADE, weeklyRush } from './levels';
import { dailyRush } from './daily';
import { unlockText } from './unlocks';
import { UPGRADE_GROUPS, applyStall } from './stall';
import { LOOK_GROUPS } from './looks';
import { drawCard, makeChaiClip } from './clip';
import { PLACE_COLOR } from './places';
import { useT } from './i18n';
import type { ChaiLevel } from './sim';
import { ChaiPlay } from '../../components/chai/ChaiPlay';

export const CHAI: ArcadeSpec<ChaiLevel> = {
  key: 'chai',
  id: 'chaitapri',
  route: '/games/chaitapri',
  emoji: '☕',
  accent: '#d97706',
  bg: ['#78350f', '#111113'],
  useT,
  progress: makeProgress('chai_c'),
  share: makeShare('/games/chaitapri', 'chai', 99_999),
  partColor: (n) => PLACE_COLOR[(n - 1) % 10],
  levelsAvailable,
  getLevel: getRush,
  weeklyLevel: weeklyRush,
  dailyLevel: (day) => dailyRush(day, PLACES_MADE),
  unlockText,
  kindOf: (l) => kindAt(((l.id - 1) % PLACE_SIZE) + 1),
  goalText: (t, l) => (l.goal.kind === 'perfect' || l.goal.kind === 'earn' ? t(`goal_${l.goal.kind}`, { n: l.goal.n }) : t(`goal_${l.goal.kind}`)),
  helpKeys: ['help1', 'help2', 'help3'],
  madeUpKey: 'madeUp',
  Play: ChaiPlay,
  settingsKey: 'chai_settings_v1',
  picks: [...UPGRADE_GROUPS, ...LOOK_GROUPS],
  applySettings: applyStall,
  cardArt: (g, S, l, r, s) => drawCard(g, S, l, r, s),
  clip: makeChaiClip,
  xText: (t, x) => t('xText', { n: Math.round(x) }),
  xMax: 99_999,
  scoreTypes: { play: 'chai_play', weekly: 'chai_weekly' },
};
