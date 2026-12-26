import { useState, useEffect } from 'react';
import { useVoiceRoomStore } from '../store/voiceRoomStore';
import * as worldsApi from '../lib/worldsApi';
import { WorldsApiError } from '../lib/worldsApi';
import { friendlyError } from '../lib/friendlyError';

/**
 * Phase 14 wiring pass — every function below used to try apiClient
 * against a backend that never had these routes, catch the resulting
 * exception, and silently fall back to localStorage mock state. That
 * backend (skrimchat-signaling's real `worlds`/`world_members`/
 * `world_join_requests` tables, src/worldsRegistry.ts) now exists and is
 * live-verified (see worldsApi.ts's doc comment) — the mock fallback is
 * removed. A real failure now throws and must be handled by the caller;
 * see WorldDetailScreen.tsx's try/catch wiring around every call here.
 */

export async function getCommunities(): Promise<any[]> {
  return worldsApi.listCommunities();
}

export interface PendingRequest {
  id: string;
  name: string;
  requestedAt: number;
}

export async function getPendingRequests(worldId: string): Promise<PendingRequest[]> {
  return worldsApi.listPendingRequests(worldId);
}

export async function requestJoinPrivateWorld(worldId: string): Promise<void> {
  await worldsApi.requestJoinWorld(worldId);
  window.dispatchEvent(new Event('worlds_updated'));
}

export async function cancelJoinRequest(worldId: string): Promise<void> {
  await worldsApi.cancelJoinRequest(worldId);
  window.dispatchEvent(new Event('worlds_updated'));
}

/** owner/admin only — a 403 (WorldsApiError code 'forbidden') propagates to the caller. */
export async function approveJoinRequest(worldId: string, requesterId: string): Promise<void> {
  await worldsApi.approveJoinRequest(worldId, requesterId);
  window.dispatchEvent(new Event('worlds_updated'));
}

/** owner/admin only — a 403 (WorldsApiError code 'forbidden') propagates to the caller. */
export async function denyJoinRequest(worldId: string, requesterId: string): Promise<void> {
  await worldsApi.denyJoinRequest(worldId, requesterId);
  window.dispatchEvent(new Event('worlds_updated'));
}

/** owner/admin only — a 403 (WorldsApiError code 'forbidden') propagates to the caller. */
export async function updateWorldAtmosphere(worldId: string, atmosphereId: string, lobbyTheme?: string): Promise<void> {
  await worldsApi.updateWorldAtmosphere(worldId, atmosphereId, lobbyTheme);
  window.dispatchEvent(new Event('worlds_updated'));
}

/**
 * owner/admin only — a 403 (WorldsApiError code 'forbidden') propagates to
 * the caller, as does the 409 sole-owner-demotion case
 * (WorldsApiError.serverCode === 'last_owner') — see worldsApi.changeRole's
 * doc comment. Callers should check `serverCode` before falling back to
 * `err.message` for a generic toast.
 */
export async function changeRole(worldId: string, userId: string, role: string): Promise<void> {
  await worldsApi.changeRole(worldId, userId, role);
  window.dispatchEvent(new Event('worlds_updated'));
}

export function useWorlds() {
  const [communities, setCommunities] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const handleUpdate = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getCommunities();
      setCommunities(data);
      setLoading(false);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to load worlds");
      setLoading(false);
    }
  };

  useEffect(() => {
    handleUpdate();
    window.addEventListener('worlds_updated', handleUpdate);
    return () => window.removeEventListener('worlds_updated', handleUpdate);
  }, []);

  return { communities, loading, error, refresh: handleUpdate };
}

/**
 * Low round 5 (WLD-B09): a World card already has its status from the list,
 * so it passes `seed` and no separate /status call is made for it. The
 * list refreshes after every join or leave, which updates the seed.
 */
export interface MembershipSeed {
  joined: boolean;
  pending?: boolean;
  role?: worldsApi.MembershipStatus["role"] | string | null;
}

export function useWorldMembership(worldId: string, seed?: MembershipSeed) {
  const [joined, setJoined] = useState(seed?.joined ?? false);
  const [pending, setPending] = useState(seed?.pending ?? false);
  const [level, setLevel] = useState<string>('explorer');
  // Raw server role — `level` collapses 'owner' and 'admin' into the same
  // "admin" tier (mapRoleToLevel's own doc comment: main-app's UI has no
  // separate owner tier for MOST actions), but a few real actions (Phase
  // 17b's disable-paid-access, deleteWorldOnBackend) are owner-only
  // server-side and reject a plain admin with a real 403 — callers that
  // gate one of those need this, not `level`.
  const [role, setRole] = useState<worldsApi.MembershipStatus["role"]>(null);
  const [daysActive, setDaysActive] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchStatus = async () => {
    if (!worldId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const status = await worldsApi.getMembershipStatus(worldId);
      setJoined(status.joined);
      setPending(status.pending);
      setLevel(status.level || 'explorer');
      setRole(status.role ?? null);
      setDaysActive(status.daysActive || 0);
      setError(null);
    } catch (err: any) {
      console.error(`Failed to fetch membership status for ${worldId}`, err);
      setError(err.message || "Failed to load membership status");
    } finally {
      setLoading(false);
    }
  };

  const seeded = !!seed;
  const seedJoined = seed?.joined;
  const seedPending = seed?.pending;
  const seedRole = seed?.role;
  useEffect(() => {
    if (seeded) {
      setJoined(!!seedJoined);
      setPending(!!seedPending && !seedJoined);
      const r = (seedRole ?? null) as worldsApi.MembershipStatus["role"];
      setRole(r);
      setLevel(r === 'owner' || r === 'admin' ? 'admin' : r === 'moderator' ? 'moderator' : seedJoined ? 'member' : 'explorer');
      setLoading(false);
      return;
    }
    fetchStatus();
    window.addEventListener('worlds_updated', fetchStatus);
    return () => window.removeEventListener('worlds_updated', fetchStatus);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [worldId, seeded, seedJoined, seedPending, seedRole]);

  const requestJoin = async () => {
    setError(null);
    try {
      const result = await worldsApi.requestJoinWorld(worldId);
      if (result.joined) {
        setJoined(true);
        setPending(false);
      } else {
        setPending(true);
      }
      window.dispatchEvent(new Event('worlds_updated'));
    } catch (err: any) {
      setError(friendlyError(err, "Could not send the join request. Check your connection."));
      throw err;
    }
  };

  const cancelRequest = async () => {
    setError(null);
    try {
      await worldsApi.cancelJoinRequest(worldId);
      setPending(false);
      window.dispatchEvent(new Event('worlds_updated'));
    } catch (err: any) {
      setError(err.message || "Failed to cancel join request");
      throw err;
    }
  };

  /**
   * Open worlds only — the server rejects a private world with a 409
   * (`WorldsApiError.serverCode === 'PRIVATE_WORLD_REQUIRES_REQUEST_JOIN'`).
   * Every real call site branches on `world.isPrivate` before choosing
   * join() vs requestJoin() (see WorldDetailScreen.tsx/WorldsScreen.tsx),
   * so this 409 should never fire from current UI — but a stale client
   * (privacy flipped after the card was rendered, a cached world object)
   * could still hit it. Rather than surface a confusing raw 409 in that
   * case, fall through to the real request-join flow instead of failing.
   */
  const join = async (): Promise<boolean> => {
    setError(null);
    try {
      const result = await worldsApi.joinWorld(worldId);
      setJoined(true);
      window.dispatchEvent(new Event('worlds_updated'));
      return result.isRejoin;
    } catch (err: any) {
      if (err instanceof WorldsApiError && err.serverCode === "PRIVATE_WORLD_REQUIRES_REQUEST_JOIN") {
        await requestJoin();
        return false;
      }
      setError(friendlyError(err, "Could not join. Check your connection."));
      throw err;
    }
  };

  const leave = async () => {
    setError(null);
    try {
      await worldsApi.leaveWorld(worldId);
      setJoined(false);
      window.dispatchEvent(new Event('worlds_updated'));
    } catch (err: any) {
      setError(err.message || "Failed to leave world");
      throw err;
    }
  };

  const deleteWorld = async () => {
    setError(null);
    try {
      await worldsApi.deleteWorldOnBackend(worldId);
    } catch (err: any) {
      setError(err.message || "Failed to delete world");
      throw err;
    }

    // Posts (CommunityFeed.tsx persists under this same key) and any
    // active mock voice-room state tagged to this world must not be
    // left orphaned once the world itself is gone. Voice rooms are still
    // fully mock/local (out of this pass's scope — see CLAUDE.md's Worlds
    // gap entry), so this cleanup stays local-only.
    localStorage.removeItem(`world_posts_${worldId || 'default'}`);
    const voiceRoomState = useVoiceRoomStore.getState();
    if (voiceRoomState.activeRoom?.worldId === worldId) {
      voiceRoomState.leaveRoom();
    }

    setJoined(false);
    window.dispatchEvent(new Event('worlds_updated'));
  };

  return { joined, join, leave, deleteWorld, level, role, daysActive, pending, requestJoin, cancelRequest, loading, error };
}
