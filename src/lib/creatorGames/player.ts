/**
 * Creator round 5: pure helpers for the creator game player.
 *
 * Where a game opens from: the server gives either a full https address on
 * the games' own domain (production) or a path on the server itself
 * (/creator-games-files/…, Docker on your computer), which we put after the
 * server's address.
 *
 * How locked the frame is: always `allow-scripts allow-pointer-lock`, never
 * forms, popups, top navigation or downloads. `allow-same-origin` (so a
 * game can keep its own saves) is added ONLY when the game is on a domain
 * that is neither the app's nor the server's — otherwise the game could act
 * as that site.
 */
export function resolvePlayUrl(playUrl: string, serverBase: string | null): string | null {
  if (!playUrl) return null;
  if (/^https:\/\//i.test(playUrl)) return playUrl;
  if (playUrl.startsWith("/creator-games-files/") && serverBase) return `${serverBase.replace(/\/+$/, "")}${playUrl}`;
  return null;
}

function originOf(url: string | null | undefined): string | null {
  if (!url) return null;
  try { return new URL(url).origin; } catch { return null; }
}

export function sandboxFor(resolvedUrl: string, appOrigin: string, serverBase: string | null): string {
  const base = "allow-scripts allow-pointer-lock";
  const gameOrigin = originOf(resolvedUrl);
  const ownOrigins = [appOrigin, originOf(serverBase)].filter(Boolean);
  const separateDomain = !!gameOrigin && resolvedUrl.startsWith("https://") && !ownOrigins.includes(gameOrigin);
  return separateDomain ? `${base} allow-same-origin` : base;
}

/**
 * Messages a game may send (see public/skrim-games-sdk.js):
 *   { skrimGame: 1, type: "ready" }
 *   { skrimGame: 1, type: "score", score: <whole number ≥ 0> }
 *   { skrimGame: 1, type: "gameOver", score?: <whole number ≥ 0> }
 *   { skrimGame: 1, type: "passPhone", text?: <up to 80 characters> }   (Couples round 1: same-phone games)
 *   { skrimGame: 1, type: "move", move: <any JSON up to MAX_MOVE_BYTES> }   (Couples round 2: online games)
 * Anything else is ignored. Scores above MAX_SCORE are ignored too.
 *
 * Messages the app sends to the game (Couples round 1):
 *   { skrimGame: 1, type: "start", mode: "solo" | "same_phone" | "online", seat: 0 | 1 }   after "ready"
 *   { skrimGame: 1, type: "passed" }   the partner has the phone now and tapped "I'm ready"
 *   { skrimGame: 1, type: "move", move, seq }   a move from the partner's phone (round 2), in order
 *   { skrimGame: 1, type: "partner", event: "joined" | "left" }   (round 2)
 */
export const MAX_SCORE = 1_000_000_000;
export const MAX_PASS_TEXT = 80;
/** Matches the server's COUPLES_GAMES_MAX_MOVE_BYTES default. */
export const MAX_MOVE_BYTES = 8192;
export type PlayMode = "solo" | "same_phone" | "online";
export type GameMessage =
  | { type: "ready" }
  | { type: "score"; score: number }
  | { type: "gameOver"; score: number | null }
  | { type: "passPhone"; text: string | null }
  | { type: "move"; move: unknown };

function cleanScore(v: unknown): number | null {
  return typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= MAX_SCORE ? v : null;
}

export function parseGameMessage(data: unknown): GameMessage | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  if (d.skrimGame !== 1 || typeof d.type !== "string") return null;
  if (d.type === "ready") return { type: "ready" };
  if (d.type === "score") {
    const score = cleanScore(d.score);
    return score === null ? null : { type: "score", score };
  }
  if (d.type === "gameOver") return { type: "gameOver", score: cleanScore(d.score) };
  if (d.type === "passPhone") {
    const text = typeof d.text === "string" ? d.text.replace(/\s+/g, " ").trim().slice(0, MAX_PASS_TEXT) : "";
    return { type: "passPhone", text: text || null };
  }
  if (d.type === "move") {
    let text: string;
    try { text = JSON.stringify(d.move === undefined ? null : d.move); } catch { return null; }
    if (typeof text !== "string" || new TextEncoder().encode(text).length > MAX_MOVE_BYTES) return null;
    return { type: "move", move: JSON.parse(text) as unknown };
  }
  return null;
}

/**
 * Couples round 1: which way a game starts. A game that supports one phone
 * starts on one phone unless there's an online session; a one-player game is
 * always solo.
 */
export function startModeFor(twoPlayer: string | undefined, online: boolean): PlayMode {
  if (online && (twoPlayer === "online" || twoPlayer === "both")) return "online";
  if (twoPlayer === "same_phone" || twoPlayer === "both") return "same_phone";
  return "solo";
}
