/**
 * src/lib/couplesGames/couplesApi.ts
 *
 * Couples round 2: play a Couples game with your partner online (signaling's
 * src/couplesGamesRegistry.ts). You invite the other person in a 1:1 chat;
 * once they accept, each phone's moves go through the server to the other
 * phone, in order (seq). Moves arrive live as a "couples-move" push on the
 * app's callEngine connection, and the phones also ask for anything newer
 * every few seconds, so a missed push is caught up.
 */
import { getSignalingHttpUrl } from "../getSignalingUrl";
import { useAuthStore } from "../../store/authStore";
import { callEngine } from "../e2e/calling/callEngine";

export type { CouplesSessionStatus, CouplesPerson, CouplesSession, CouplesMove } from "./sessionHelpers";
import type { CouplesSessionStatus, CouplesSession, CouplesMove } from "./sessionHelpers";

export class CouplesApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const base = getSignalingHttpUrl();
  if (!base) throw new CouplesApiError("Not connected to the server.", 0);
  const token = useAuthStore.getState().accessToken;
  let res: Response;
  try {
    res = await fetch(`${base}${path}`, {
      method,
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body !== undefined ? { "Content-Type": "application/json" } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new CouplesApiError("Couldn't reach the server. Check your connection.", 0);
  }
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok || data?.success === false) {
    const message = typeof data?.error === "string" ? data.error
      : res.status === 404 && data?.error?.code === "NOT_FOUND" ? "The server doesn't have Couples online play yet. Update the server and restart it."
      : res.status === 404 ? "This game isn't available any more."
      : `Request failed (HTTP ${res.status})`;
    throw new CouplesApiError(message, res.status);
  }
  return data as T;
}

/** gameRef: a creator game's id, or "skrim:<id>" for one of Skrim's own Couples games. */
export const inviteToCouplesGame = async (gameRef: string, conversationId: string) =>
  (await call<{ session: CouplesSession }>("POST", "/couples-sessions", { gameRef, conversationId })).session;

export const listCouplesSessions = async () => {
  const d = await call<{ invites?: CouplesSession[]; playing?: CouplesSession[]; sent?: CouplesSession[] }>("GET", "/couples-sessions");
  return { invites: d.invites ?? [], playing: d.playing ?? [], sent: d.sent ?? [] };
};

export const getCouplesSession = async (sessionId: string) =>
  (await call<{ session: CouplesSession }>("GET", `/couples-sessions/${encodeURIComponent(sessionId)}`)).session;

export const acceptCouplesSession = async (sessionId: string) =>
  (await call<{ session: CouplesSession }>("POST", `/couples-sessions/${encodeURIComponent(sessionId)}/accept`)).session;

export const declineCouplesSession = (sessionId: string) =>
  call<{ success: true }>("POST", `/couples-sessions/${encodeURIComponent(sessionId)}/decline`).then(() => undefined);

export const leaveCouplesSession = (sessionId: string) =>
  call<{ success: true }>("POST", `/couples-sessions/${encodeURIComponent(sessionId)}/leave`).then(() => undefined);

export const sendCouplesMove = async (sessionId: string, move: unknown) =>
  (await call<{ seq: number }>("POST", `/couples-sessions/${encodeURIComponent(sessionId)}/moves`, { move })).seq;

export const listCouplesMoves = async (sessionId: string, after: number) => {
  const d = await call<{ moves?: CouplesMove[]; status?: CouplesSessionStatus }>("GET", `/couples-sessions/${encodeURIComponent(sessionId)}/moves?after=${after}`);
  return { moves: d.moves ?? [], status: d.status ?? "playing" };
};

export { couplesSessionPath, partnerName } from "./sessionHelpers";

export type CouplesEvent =
  | { type: "couples-invite"; session: CouplesSession }
  | { type: "couples-session"; event: "accepted" | "declined" | "left"; session: CouplesSession }
  | { type: "couples-move"; sessionId: string; seq: number; move: unknown };

/** Live pushes, on the same app-lifetime callEngine connection as game challenges. Returns an unsubscribe. */
export function onCouplesEvent(handler: (event: CouplesEvent) => void): () => void {
  return callEngine.on("unhandledMessage", (data: any) => {
    if (data?.type === "couples-invite" && data.session) handler({ type: "couples-invite", session: data.session });
    else if (data?.type === "couples-session" && data.session && (data.event === "accepted" || data.event === "declined" || data.event === "left")) {
      handler({ type: "couples-session", event: data.event, session: data.session });
    } else if (data?.type === "couples-move" && typeof data.sessionId === "string" && typeof data.seq === "number") {
      handler({ type: "couples-move", sessionId: data.sessionId, seq: data.seq, move: data.move });
    }
  });
}
