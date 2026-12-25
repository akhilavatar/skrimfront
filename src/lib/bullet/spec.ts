/**
 * Bullet Train Sprint on the arcade kit: its levels, text, scores and Play
 * view, for the shared game screen (components/arcade/ArcadeGame.tsx).
 */
import type { ArcadeSpec } from '../arcade/spec';
import { makeProgress, kindAt } from '../arcade/progress';
import { makeShare } from '../arcade/share';
import { getLine, levelsAvailable, LINE_SIZE } from './levels';
import { lineLook } from './lines';
import { useT } from './i18n';
import type { LineDef } from './sim';
import { BulletPlay } from '../../components/bullet/BulletPlay';

export const BULLET: ArcadeSpec<LineDef> = {
  key: 'bullet',
  id: 'bullettrain',
  route: '/games/bullettrain',
  emoji: '🚄',
  accent: '#38bdf8',
  bg: ['#0c4a6e', '#111113'],
  useT,
  progress: makeProgress('bullet_l'),
  share: makeShare('/games/bullettrain', 'bullet', 10),
  partColor: (n) => lineLook(n).color,
  levelsAvailable,
  getLevel: getLine,
  // a challenge station from the first line until the maker comes (round 3)
  weeklyLevel: () => getLine(Math.min(levelsAvailable(), 10)),
  kindOf: (l) => kindAt(((l.id - 1) % LINE_SIZE) + 1),
  goalText: (t, l) => (l.goal.kind === 'near' ? t('goal_near', { n: l.goal.m }) : t(`goal_${l.goal.kind}`)),
  helpKeys: ['help1', 'help2', 'help3'],
  madeUpKey: 'madeUp',
  Play: BulletPlay,
  settingsKey: 'bullet_settings_v1',
  xText: (t, x) => t('xText', { n: x.toFixed(1) }),
  xMax: 10,
  scoreTypes: { play: 'bullet_play', weekly: 'bullet_weekly' },
};
