import { useCallback, useEffect, useRef, useState } from "react";
import {
  MultiplayerGameType,
  MultiplayerRoom,
  Seat,
  joinQueue,
  leaveQueue,
  getRoomState,
  submitMove as apiSubmitMove,
  forfeit as apiForfeit,
  onMultiplayerGameEvent,
  leaveQueueOnExit,
  forfeitOnExit,
} from "../lib/multiplayerGamesApi";

/** How often the phone renews its place in the queue while waiting (the server drops entries after 2 minutes). */
const QUEUE_RENEW_MS = 45_000;
import { resolveMyUserId } from "../lib/mock/skrimAlgorithm";

export type MultiplayerRoomPhase =
  | { kind: "idle" }
  | { kind: "queueing" }
  | { kind: "connecting" }
  | { kind: "in_room"; room: MultiplayerRoom }
  | { kind: "ended"; room: MultiplayerRoom; opponentLeft: boolean }
  | { kind: "error"; message: string };

export interface UseMultiplayerRoomResult {
  phase: MultiplayerRoomPhase;
  myUserId: string;
  mySeat: Seat | null;
  opponentUserId: string | null;
  /** True only while the room is 'active' AND it's genuinely this player's turn (always false for Quiz Battle, which has no turn concept — never trust this for non-turn-based games). */
  isMyTurn: boolean;
  /** Join anonymous matchmaking. The eventual match may arrive synchronously in the response (another player was already waiting) or later via the live "multiplayer:matched" push. */
  startQueue: () => Promise<void>;
  cancelQueue: () => Promise<void>;
  /** Attach directly to an already-known room (e.g. one created via startFromChallenge, or a deep link) — skips the queue entirely. */
  attachRoom: (roomId: string) => Promise<void>;
  /** Silent re-fetch of the current room — see the implementation's doc comment for why this exists (Quiz Battle's deadline nudge). */
  refresh: () => Promise<void>;
  submitMove: (move: Record<string, unknown>) => Promise<{ ok: boolean; message?: string }>;
  /** Deliberately give up an active match — awards the win to the opponent. */
  giveUp: () => Promise<void>;
  reset: () => void;
}

/**
 * Shared real-multiplayer wiring for Discover's three server-authoritative
 * 2-player games (Tic Tac Toe, Snakes & Ladders, Quiz Battle) — see
 * multiplayerGamesApi.ts's module doc comment. The server is authoritative
 * for all game logic; this hook only relays real REST calls and real WS
 * pushes, it never computes win/turn/board logic itself. Each screen reads
 * `phase.room.state` typed for its own game's shape and renders it as-is.
 */
export function useMultiplayerRoom(gameType: MultiplayerGameType): UseMultiplayerRoomResult {
  const myUserId = resolveMyUserId();
  const [phase, setPhase] = useState<MultiplayerRoomPhase>({ kind: "idle" });
  const roomIdRef = useRef<string | null>(null);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const notifiedEndedRoomIdRef = useRef<string | null>(null);

  const applyFullRoom = useCallback(
    (room: MultiplayerRoom) => {
      roomIdRef.current = room.roomId;
      if (room.status === "completed" || room.status === "abandoned") {
        const opponentLeft = room.winnerUserId === myUserId && room.players.some((p) => p.userId !== myUserId && p.forfeit);
        setPhase({ kind: "ended", room, opponentLeft });
        // A win/draw credits real coins/Pulse Score server-side
        // (multiplayerGamesService.ts's payoutGameEnd) — nudge any open
        // Coin Wallet screen to refetch, same convention gamesApi.ts's
        // notifyScoreSubmitted already established for the solo games.
        // Guarded so a duplicate push/refetch for an already-ended room
        // doesn't re-fire this every time.
        if (notifiedEndedRoomIdRef.current !== room.roomId) {
          notifiedEndedRoomIdRef.current = room.roomId;
          try {
            window.dispatchEvent(new Event("skrimchat_coins_updated"));
          } catch {
            // non-browser environment — nothing to notify
          }
        }
      } else {
        setPhase({ kind: "in_room", room });
      }
    },
    [myUserId],
  );

  // Live "multiplayer:matched"/"multiplayer:state_update" push — see
  // multiplayerGamesApi.ts's onMultiplayerGameEvent doc comment for why
  // "state_update" triggers a full refetch once the room leaves 'active'
  // (the push itself omits players/forfeit flags, which opponent-left
  // detection above needs).
  useEffect(() => {
    return onMultiplayerGameEvent((event) => {
      if (event.gameType !== gameType) return;

      if (event.type === "multiplayer:matched") {
        if (roomIdRef.current === event.roomId) return; // already applied via our own startQueue()/attachRoom() response
        getRoomState(event.roomId)
          .then((result) => {
            if (result.ok) applyFullRoom(result.room);
          })
          .catch(() => {});
        return;
      }

      if (event.roomId !== roomIdRef.current) return;

      if (event.status === "completed" || event.status === "abandoned") {
        getRoomState(event.roomId)
          .then((result) => {
            if (result.ok) applyFullRoom(result.room);
          })
          .catch(() => {
            setPhase((prev) => {
              if (prev.kind !== "in_room" && prev.kind !== "ended") return prev;
              const merged: MultiplayerRoom = {
                ...prev.room,
                state: event.state,
                moveVersion: event.moveVersion,
                turnUserId: event.turnUserId,
                status: event.status,
                winnerUserId: event.winnerUserId,
              };
              return { kind: "ended", room: merged, opponentLeft: false };
            });
          });
        return;
      }

      setPhase((prev) => {
        if (prev.kind !== "in_room" && prev.kind !== "ended") return prev;
        if (event.moveVersion < prev.room.moveVersion) return prev; // stale/out-of-order push — ignore
        const merged: MultiplayerRoom = {
          ...prev.room,
          state: event.state,
          moveVersion: event.moveVersion,
          turnUserId: event.turnUserId,
          status: event.status,
          winnerUserId: event.winnerUserId,
        };
        return { kind: "in_room", room: merged };
      });
    });
  }, [gameType, applyFullRoom]);

  // Leaving the screen (Back, browser back) or closing the page: leave the
  // queue if still waiting, or give up an active match, so nobody is
  // matched with (or left waiting on) a player who is gone. Sent with
  // keepalive so it still goes out while the page closes.
  useEffect(() => {
    const leave = () => {
      const current = phaseRef.current;
      if (current.kind === "queueing") leaveQueueOnExit(gameType);
      else if (current.kind === "in_room" && current.room.status === "active") forfeitOnExit(current.room.roomId);
    };
    window.addEventListener("pagehide", leave);
    return () => {
      window.removeEventListener("pagehide", leave);
      leave();
    };
  }, [gameType]);

  // While waiting for an opponent, renew the place in the queue (the
  // server forgets a waiting player after 2 minutes without a renewal).
  useEffect(() => {
    if (phase.kind !== "queueing") return;
    const timer = setInterval(() => {
      joinQueue(gameType)
        .then((outcome) => {
          if (phaseRef.current.kind !== "queueing") return;
          if (outcome.outcome === "matched" || outcome.outcome === "already_in_room") applyFullRoom(outcome.room);
        })
        .catch(() => {});
    }, QUEUE_RENEW_MS);
    return () => clearInterval(timer);
  }, [phase.kind, gameType, applyFullRoom]);

  const startQueue = useCallback(async () => {
    setPhase({ kind: "queueing" });
    try {
      const outcome = await joinQueue(gameType);
      if (outcome.outcome === "matched" || outcome.outcome === "already_in_room") {
        applyFullRoom(outcome.room);
      }
      // else 'queued' — stay in 'queueing'; the eventual match arrives via the live push above.
    } catch (err: any) {
      setPhase({ kind: "error", message: err?.message || "Could not join matchmaking — check your connection and try again." });
    }
  }, [gameType, applyFullRoom]);

  const cancelQueue = useCallback(async () => {
    setPhase({ kind: "idle" });
    try {
      await leaveQueue(gameType);
    } catch {
      // best-effort — nothing meaningful to show the user for a cancelled queue leave
    }
  }, [gameType]);

  const attachRoom = useCallback(
    async (roomId: string) => {
      setPhase({ kind: "connecting" });
      try {
        const result = await getRoomState(roomId);
        // NOTE: `if (result.ok === false)` (not `if (!result.ok)`/`if (result.ok) {} else {}`)
        // is this codebase's established workaround for a TS narrowing quirk
        // with this discriminated-union shape — see e.g. the Orbit
        // reveal/conversations-api sections of CLAUDE.md.
        if (result.ok === false) {
          setPhase({ kind: "error", message: result.message });
          return;
        }
        applyFullRoom(result.room);
      } catch (err: any) {
        setPhase({ kind: "error", message: err?.message || "Couldn't load this match." });
      }
    },
    [applyFullRoom],
  );

  /**
   * Quietly re-fetch and apply the current room without flipping `phase`
   * to 'connecting' first (unlike attachRoom) — for Quiz Battle's
   * deadline-nudge case: the server only auto-resolves a timed-out round
   * lazily, on the next request that touches the room (see
   * multiplayerQuizBattleEngine.ts's maybeAutoResolve doc comment), so a
   * client waiting on an opponent who never answers needs to proactively
   * ask again shortly after its own countdown reaches zero. A visible
   * "Connecting…" flash for what's really just a background poll would be
   * a worse experience than silently updating the state in place.
   */
  const refresh = useCallback(async () => {
    const current = phaseRef.current;
    if (current.kind !== "in_room" && current.kind !== "ended") return;
    const result = await getRoomState(current.room.roomId).catch(() => null);
    if (result && result.ok === true) applyFullRoom(result.room);
  }, [applyFullRoom]);

  const submitMove = useCallback(
    async (move: Record<string, unknown>): Promise<{ ok: boolean; message?: string }> => {
      const current = phaseRef.current;
      if (current.kind !== "in_room") return { ok: false, message: "Not in an active match." };
      try {
        const result = await apiSubmitMove(current.room.roomId, current.room.moveVersion, move);
        if (result.ok === true) {
          applyFullRoom(result.room);
          return { ok: true };
        }
        if (result.reason === "state_out_of_date") {
          const fresh = await getRoomState(current.room.roomId).catch(() => null);
          if (fresh && fresh.ok === true) applyFullRoom(fresh.room);
        }
        return { ok: false, message: result.message };
      } catch (err: any) {
        return { ok: false, message: err?.message || "Couldn't submit that move — check your connection." };
      }
    },
    [applyFullRoom],
  );

  const giveUp = useCallback(async () => {
    const current = phaseRef.current;
    if (current.kind !== "in_room") return;
    try {
      const result = await apiForfeit(current.room.roomId);
      if (result.ok) applyFullRoom(result.room);
    } catch {
      // best-effort — the player is leaving either way
    }
  }, [applyFullRoom]);

  const reset = useCallback(() => {
    roomIdRef.current = null;
    setPhase({ kind: "idle" });
  }, []);

  const room = phase.kind === "in_room" || phase.kind === "ended" ? phase.room : null;
  const mySeatPlayer = room?.players.find((p) => p.userId === myUserId);
  const opponentPlayer = room?.players.find((p) => p.userId !== myUserId);

  return {
    phase,
    myUserId,
    mySeat: mySeatPlayer ? mySeatPlayer.seat : null,
    opponentUserId: opponentPlayer ? opponentPlayer.userId : null,
    isMyTurn: !!room && room.status === "active" && room.turnUserId === myUserId,
    startQueue,
    cancelQueue,
    attachRoom,
    refresh,
    submitMove,
    giveUp,
    reset,
  };
}
