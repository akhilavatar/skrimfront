/**
 * Creator round 1: every SkrimChat account is a creator. There is no
 * creator sign-up, role or approval anywhere (server or app). Your creator
 * level comes only from your real Pulse Score (GET /user-stats/me), using
 * the same steps as the creator badges in lib/mock/mockBadges.ts
 * (SPARK 0, RISING 500, FLAME 2,000, BLAZE 5,000, NOVA 10,000, LEGEND 20,000).
 * Everyone starts at Spark.
 */
export interface CreatorLevel {
  id: 'spark' | 'rising' | 'flame_creator' | 'blaze_creator' | 'nova_creator' | 'legend';
  name: string;
  icon: string;
  color: string;
  minScore: number;
}

export const CREATOR_LEVELS: CreatorLevel[] = [
  { id: 'spark', name: 'Spark', icon: '✨', color: '#BBBBBB', minScore: 0 },
  { id: 'rising', name: 'Rising', icon: '💫', color: '#00F0FF', minScore: 500 },
  { id: 'flame_creator', name: 'Flame Creator', icon: '🔥', color: '#FF6B00', minScore: 2000 },
  { id: 'blaze_creator', name: 'Blaze Creator', icon: '⚡', color: '#B026FF', minScore: 5000 },
  { id: 'nova_creator', name: 'Nova Creator', icon: '🚀', color: '#FF2D87', minScore: 10000 },
  { id: 'legend', name: 'Legend', icon: '👑', color: '#FFD700', minScore: 20000 },
];

export interface CreatorLevelProgress {
  level: CreatorLevel;
  next: CreatorLevel | null;
  /** Pulse Score still needed to reach `next` (0 at the top level). */
  pointsToNext: number;
  /** 0–100, progress from this level's start to the next level. */
  percent: number;
}

export function creatorLevelFor(pulseScore: number): CreatorLevelProgress {
  const score = Number.isFinite(pulseScore) && pulseScore > 0 ? Math.floor(pulseScore) : 0;
  let index = 0;
  for (let i = 0; i < CREATOR_LEVELS.length; i++) {
    if (score >= CREATOR_LEVELS[i].minScore) index = i;
  }
  const level = CREATOR_LEVELS[index];
  const next = CREATOR_LEVELS[index + 1] ?? null;
  if (!next) return { level, next: null, pointsToNext: 0, percent: 100 };
  const span = next.minScore - level.minScore;
  const percent = Math.max(0, Math.min(100, Math.round(((score - level.minScore) / span) * 100)));
  return { level, next, pointsToNext: next.minScore - score, percent };
}
