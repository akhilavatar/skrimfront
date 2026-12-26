/**
 * src/hooks/useUserStats.ts
 *
 * Real-data hooks over userStatsApi.ts, replacing
 * src/lib/mock/achievementEngine.ts's useTrackingStats/useAchievements/
 * useDailyMissions for every display this app renders of Pulse Score,
 * Blaze Run, badges, or Daily Missions (the sidebar identity strip,
 * IdentityScreen.tsx's own stats grid + badges + DailyMissionsCard).
 *
 * No push/WS channel exists for these (same "diff-on-fetch, not realtime"
 * limitation this app already documents for Orbit's request polling and
 * Phase 7's device-session watcher) — fetched on mount, refreshed on a
 * 30s poll, and refreshed on demand via refreshUserStats() (called after
 * a mission claim, so the sidebar/profile update immediately in the same
 * session rather than waiting for the next poll tick or a reload).
 */

import { useCallback, useEffect, useState } from "react";
import { preloadChest } from '../lib/three/chestLoader';
import { getMyStats, getDailyMissions, claimMission as claimMissionApi, UserStatsSummary, MissionProgress, ClaimMissionResult } from "../lib/userStatsApi";

const REFRESH_EVENT = "skrimchat_user_stats_refresh";
const POLL_MS = 30000;

/** Forces every mounted useUserStats()/useDailyMissionsReal() instance to refetch immediately — call after any action that could have changed real Pulse Score/Blaze Run/badges/mission progress (e.g. a mission claim). */
export function refreshUserStats() {
  window.dispatchEvent(new Event(REFRESH_EVENT));
}

export function useUserStats() {
  const [stats, setStats] = useState<UserStatsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const s = await getMyStats();
      setStats(s);
      setError(null);
    } catch (err: any) {
      setError(err?.message || "Couldn't load your stats.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const intv = setInterval(load, POLL_MS);
    window.addEventListener(REFRESH_EVENT, load);
    return () => {
      clearInterval(intv);
      window.removeEventListener(REFRESH_EVENT, load);
    };
  }, [load]);

  return { stats, loading, error, refresh: load };
}

export function useDailyMissionsReal() {
  const [missions, setMissions] = useState<MissionProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const m = await getDailyMissions();
      setMissions(m);
      // 3D round C1: a mission is ready to claim, so start loading the chest now.
      if (m.some((x) => x.completed && !x.claimed)) preloadChest();
      setError(null);
    } catch (err: any) {
      setError(err?.message || "Couldn't load today's missions.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const intv = setInterval(load, POLL_MS);
    window.addEventListener(REFRESH_EVENT, load);
    return () => {
      clearInterval(intv);
      window.removeEventListener(REFRESH_EVENT, load);
    };
  }, [load]);

  return { missions, loading, error, refresh: load };
}

/**
 * Wraps userStatsApi.ts's claimMission with the two real, cross-cutting
 * side effects a successful claim needs: refreshing every mounted stats/
 * missions hook (so Pulse Score display isn't touched by this — coins are
 * a separate ledger from Pulse Score — but the mission's own
 * completed/claimed state updates immediately), and telling the Coin
 * Wallet screen (coinsWallet.ts's own `skrimchat_coins_updated` listener)
 * that its balance just changed server-side, in case it's open in another
 * tab/screen this session.
 */
export async function claimDailyMission(missionKey: string): Promise<ClaimMissionResult> {
  const result = await claimMissionApi(missionKey);
  if (result.ok) {
    refreshUserStats();
    window.dispatchEvent(new Event("skrimchat_coins_updated"));
  }
  return result;
}
