/**
 * Gaganyaan Docking on the arcade kit: its dockings, text, scores and Play
 * view, for the shared game screen (components/arcade/ArcadeGame.tsx).
 */
import type { ArcadeSpec } from '../arcade/spec';
import { makeProgress, kindAt } from '../arcade/progress';
import { makeShare } from '../arcade/share';
import { getDocking, levelsAvailable, PLACE_SIZE, PLACES_MADE, weeklyDocking } from './levels';
import { dailyDocking } from './daily';
import { unlockText } from './unlocks';
import { LOOK_GROUPS, looksOf } from './looks';
import { drawCard, makeDockClip } from './clip';
import { MISSION_COLOR } from './missions';
import { useT } from './i18n';
import type { DockLevel } from './sim';
import { DockPlay } from '../../components/dock/DockPlay';

export const DOCK: ArcadeSpec<DockLevel> = {
  key: 'dock',
  id: 'gaganyaan',
  route: '/games/gaganyaan',
  emoji: '🛰️',
  accent: '#f97316',
  bg: ['#0c1445', '#030712'],
  useT,
  progress: makeProgress('dock_m'),
  share: makeShare('/games/gaganyaan', 'dock', 999),
  partColor: (n) => MISSION_COLOR[(n - 1) % 10],
  levelsAvailable,
  getLevel: getDocking,
  weeklyLevel: weeklyDocking,
  dailyLevel: (day) => dailyDocking(day, PLACES_MADE),
  unlockText,
  kindOf: (l) => kindAt(((l.id - 1) % PLACE_SIZE) + 1),
  goalText: (t, l) => (l.goal.kind === 'fuel' ? t('goal_fuel', { n: l.goal.n }) : t(`goal_${l.goal.kind}`)),
  helpKeys: ['help1', 'help2', 'help3'],
  madeUpKey: 'madeUp',
  Play: DockPlay,
  settingsKey: 'dock_settings_v1',
  picks: LOOK_GROUPS,
  cardArt: (g, S, _l, r, s) => { const lk = looksOf(s.picks); drawCard(g, S, r, lk.paint, lk.band); },
  clip: makeDockClip,
  xText: (t, x) => t('xText', { n: Math.round(x) }),
  xMax: 999,
  scoreTypes: { play: 'dock_play', weekly: 'dock_weekly' },
};
