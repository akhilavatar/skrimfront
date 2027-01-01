import { useCallback, useEffect, useRef, useState } from "react";
import {
  getCouplesSession, listCouplesMoves, sendCouplesMove, leaveCouplesSession, acceptCouplesSession, declineCouplesSession,
  onCouplesEvent, type CouplesSession, type CouplesMove,
} from "./couplesApi";
import { takeReadyMoves, type MoveOrderState } from "./sessionHelpers";

/**
 * Couples round 2: keeps one online session going on this phone.
 *
 * Moves from both phones share one numbering (seq 1, 2, 3 …). A partner's
 * move is handed to onPartnerMove only once every earlier move is known, so
 * the game always sees them in order. Pushes are the fast path; asking the
 * server for anything newer every POLL_MS catches up a missed push.
 */
const POLL_MS = 2500;

export function useCouplesSession(sessionId: string | null, onPartnerMove: (move: unknown, seq: number) => void) {
  const [session, setSession] = useState<CouplesSession | null>(null);
  const [error, setError] = useState<string | null>(null);
  const order = useRef<MoveOrderState>({ lastSeq: 0, pending: new Map() });
  const onMoveRef = useRef(onPartnerMove);
  onMoveRef.current = onPartnerMove;
  const status = session?.status ?? null;

  const take = useCallback((moves: CouplesMove[]) => {
    for (const m of takeReadyMoves(order.current, moves)) {
      try { onMoveRef.current(m.move, m.seq); } catch { /* the game's problem, not ours */ }
    }
  }, []);

  const catchUp = useCallback(async () => {
    if (!sessionId) return;
    try {
      const r = await listCouplesMoves(sessionId, order.current.lastSeq);
      take(r.moves);
      if (r.status !== "playing") setSession((s) => (s ? { ...s, status: r.status } : s));
    } catch { /* try again next time */ }
  }, [sessionId, take]);

  // Load the session.
  useEffect(() => {
    if (!sessionId) { setSession(null); return; }
    let active = true;
    order.current = { lastSeq: 0, pending: new Map() };
    getCouplesSession(sessionId)
      .then((s) => { if (active) setSession(s); })
      .catch((e) => { if (active) setError(e?.message || "Couldn't open this game."); });
    return () => { active = false; };
  }, [sessionId]);

  // Live pushes.
  useEffect(() => {
    if (!sessionId) return;
    return onCouplesEvent((ev) => {
      if (ev.type === "couples-move" && ev.sessionId === sessionId) {
        take([{ seq: ev.seq, fromMe: false, move: ev.move }]);
        if (order.current.pending.size > 0) void catchUp();
      } else if (ev.type === "couples-session" && ev.session.sessionId === sessionId) {
        setSession(ev.session);
      }
    });
  }, [sessionId, take, catchUp]);

  // Waiting for the partner: check now and then (a push usually gets there first).
  useEffect(() => {
    if (!sessionId || status !== "invited") return;
    const t = window.setInterval(() => {
      getCouplesSession(sessionId).then(setSession).catch(() => {});
    }, POLL_MS + 500);
    return () => window.clearInterval(t);
  }, [sessionId, status]);

  // Playing: catch up on anything a push missed.
  useEffect(() => {
    if (!sessionId || status !== "playing") return;
    void catchUp();
    const t = window.setInterval(() => { void catchUp(); }, POLL_MS);
    return () => window.clearInterval(t);
  }, [sessionId, status, catchUp]);

  const send = useCallback(async (move: unknown): Promise<boolean> => {
    if (!sessionId) return false;
    try {
      const seq = await sendCouplesMove(sessionId, move);
      take([{ seq, fromMe: true, move }]);
      if (order.current.pending.size > 0) void catchUp();
      return true;
    } catch (e) {
      setError((e as Error)?.message || "Your move didn't go through.");
      void getCouplesSession(sessionId).then(setSession).catch(() => {});
      return false;
    }
  }, [sessionId, take, catchUp]);

  const leave = useCallback(async () => {
    if (!sessionId) return;
    await leaveCouplesSession(sessionId).catch(() => {});
    setSession((s) => (s ? { ...s, status: "ended" } : s));
  }, [sessionId]);

  const accept = useCallback(async () => {
    if (!sessionId) return;
    try { setSession(await acceptCouplesSession(sessionId)); } catch (e) { setError((e as Error)?.message || "Couldn't join."); }
  }, [sessionId]);

  const decline = useCallback(async () => {
    if (!sessionId) return;
    await declineCouplesSession(sessionId).catch(() => {});
    setSession((s) => (s ? { ...s, status: "declined" } : s));
  }, [sessionId]);

  return { session, status, error, send, leave, accept, decline };
}
