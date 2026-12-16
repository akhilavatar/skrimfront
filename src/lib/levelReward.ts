/**
 * Low round 9 (GAM-D01): every level pays a fixed number of coins, shown
 * before you play. The server sets the rule (GET /skrimchat-coins/earn-rates,
 * `levelReward`) and pays exactly this number when a level is won, nothing
 * when it is lost.
 */
import { useEffect, useState } from 'react';
import { getCoinEarnRates } from './identityExtrasApi';

export interface LevelRewardRule { base: number; step: number; max: number }

export const DEFAULT_LEVEL_REWARD: LevelRewardRule = { base: 20, step: 2, max: 2000 };

let rule: LevelRewardRule = DEFAULT_LEVEL_REWARD;
let loading: Promise<LevelRewardRule> | null = null;

export function levelRewardCoins(level: number, r: LevelRewardRule = rule): number {
  const lvl = Math.max(1, Math.floor(level || 1));
  return Math.min(r.base + r.step * (lvl - 1), r.max);
}

export function loadLevelRewardRule(): Promise<LevelRewardRule> {
  if (!loading) {
    loading = getCoinEarnRates()
      .then((rates) => {
        const lr = (rates as { levelReward?: LevelRewardRule }).levelReward;
        if (lr && Number.isFinite(lr.base) && Number.isFinite(lr.step) && Number.isFinite(lr.max)) rule = lr;
        return rule;
      })
      .catch(() => { loading = null; return rule; });
  }
  return loading;
}

/** The coins this level pays, kept in step with the server's rule. */
export function useLevelReward(level: number): number {
  const [r, setR] = useState<LevelRewardRule>(rule);
  useEffect(() => { let alive = true; loadLevelRewardRule().then((x) => { if (alive) setR(x); }); return () => { alive = false; }; }, []);
  return levelRewardCoins(level, r);
}
