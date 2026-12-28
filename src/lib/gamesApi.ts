/**
 * src/lib/gamesApi.ts
 *
 * Real score persistence for Discover's solo games (Snake, Emoji Guess) —
 * skrimchat-signaling's src/gamesRegistry.ts / src/services/gamesService.ts
 * (confirmed by reading both directly). Mirrors gameChallengesApi.ts's/
 * worldVoiceApi.ts's exact conventions (getSignalingHttpUrl(), an
 * access-token Authorization: Bearer header, a typed error class, no
 * localStorage fallback).
 *
 * HONEST SCOPING NOTE, carried over from the server's own doc comment:
 * anti-cheat here is a basic per-game sanity ceiling
 * (gamesSchemas.ts's SCORE_SANITY_CEILING — 5,000 for snake, 10,000 for
 * emoji_guess), NOT full server-authoritative gameplay simulation. What
 * IS real and load-bearing: a score can only be submitted once per
 * session — POST /games/:gameType/start issues a fresh, short-lived
 * session token, and submit-score consumes it exactly once — so there is
 * no unlimited/free replay of the same "proof of play."
 *
 * Only "snake"/"emoji_guess" have this real backend today — see
 * REAL_SCORE_GAME_TYPES / hasRealScoreBacking below, mirroring
 * gamesSchemas.ts's own GAME_TYPES exactly.
 */

import { getSignalingHttpUrl } from "./getSignalingUrl";
import { useAuthStore } from "../store/authStore";

function authHeaders(): Record<string, string> {
  const accessToken = useAuthStore.getState().accessToken;
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

export class GamesApiError extends Error {
  code: "network" | "rate_limited" | "unknown";
  constructor(message: string, code: GamesApiError["code"]) {
    super(message);
    this.code = code;
  }
}

function requireBaseUrl(): string {
  const baseUrl = getSignalingHttpUrl();
  if (!baseUrl) {
    throw new GamesApiError("Games aren't configured on this device yet (no signaling server URL).", "network");
  }
  return baseUrl;
}

async function parseJson(res: Response): Promise<any> {
  return res.json().catch(() => ({}));
}

/** The server's real, fixed GAME_TYPES enum (gamesSchemas.ts) — the only two Discover games with a real, persisted score/leaderboard/coin-payout backend today. */
// Every solo game has real server scores now (matches the server's GAME_TYPES).
export const REAL_SCORE_GAME_TYPES = [
  "snake", "emoji_guess",
  "gilli", "kancha", "lagori", "kabaddi", "ludo", "snakesladders", "tictactoe",
  "quiz", "wordchain", "bluff", "bubble", "mafia", "truthdare",
  // Awaaz Uchhal (voice game): played by voice, by touch, the daily run, and Lambi Daud (the endless run).
  "awaaz_voice", "awaaz_touch", "awaaz_daily", "awaaz_endless",
  // Vanara Veer (monkey platformer): levels, and the daily level.
  "vanara_play", "vanara_daily", "vanara_speed",
  // Mitti (farming game): a season, the daily farm, the weekly region challenge, the soil-health board.
  "mitti_play", "mitti_daily", "mitti_weekly", "mitti_soil",
  // Swayamvar Teer (archery): a level, the daily shot, the weekly arena challenge.
  "teer_play", "teer_daily", "teer_weekly",
  // Vikram aur Betaal: a puzzle path level, the daily riddle streak, the weekly riddle (the last two scored by the server).
  "betaal_puzzle", "betaal_daily", "betaal_weekly",
  // Vanik (trading strategy): a scenario, the daily scenario, the weekly region challenge.
  "vanik_play", "vanik_daily", "vanik_weekly",
  // UPI Scam Buster (spot the fake message): a round, the daily round, the weekly family challenge.
  "scam_play", "scam_daily", "scam_weekly",
  // Gully Cricket Super Over (one-tap batting): an over, the daily super over, the weekly group challenge.
  "gully_play", "gully_daily", "gully_weekly",
  "dharma_play", "dharma_daily", "dharma_weekly", "dharma_chakra",
  // Sanjeevani: Bharat Reborn (zombie survival): a mission, the daily outbreak, the weekly horde.
  "sanj_play", "sanj_daily", "sanj_weekly",
  // India Unbound (Crime Branch cases): a case, the daily case, the weekly city challenge.
  "unbound_play", "unbound_daily", "unbound_weekly",
  // Shaadi Plate Stack: a plate, the daily plate, the weekly group challenge.
  "plate_play", "plate_daily", "plate_weekly",
  // Local Train Rush: a station, the daily rush, the weekly group challenge.
  "train_play", "train_daily", "train_weekly",
  // The nine games on the arcade kit (a level, the daily level, the weekly challenge each).
  "bullet_play", "bullet_daily", "bullet_weekly",
  "ride_play", "ride_daily", "ride_weekly",
  "auto_play", "auto_daily", "auto_weekly",
  "park_play", "park_daily", "park_weekly",
  "chai_play", "chai_daily", "chai_weekly",
  "indus_play", "indus_daily", "indus_weekly",
  "dock_play", "dock_daily", "dock_weekly",
  "rover_play", "rover_daily", "rover_weekly",
  "city_play", "city_daily", "city_weekly",
] as const;
export type RealScoreGameType = (typeof REAL_SCORE_GAME_TYPES)[number];

/** Whether `gameId` (any of Discover's client-side game ids) is one of the two real-score-backed types above. */
export function hasRealScoreBacking(gameId: string): gameId is RealScoreGameType {
  return (REAL_SCORE_GAME_TYPES as readonly string[]).includes(gameId);
}

/**
 * Maps Discover's various client-side game ids onto the server's real
 * GAME_TYPES, for the two games with a real backend. Different client
 * surfaces use slightly different ids for the same two games
 * (SkrimGamesSection.tsx's GAMES array uses "emoji"; constants/games.ts's
 * AVAILABLE_GAMES / GameChallengePicker.tsx uses "emoji_guess") — this
 * single shared map covers both rather than duplicating it per file.
 */
export const CLIENT_GAME_ID_TO_REAL_TYPE: Record<string, RealScoreGameType> = {
  snake: "snake",
  emoji: "emoji_guess",
  emoji_guess: "emoji_guess",
  gilli: "gilli", gillidanda: "gilli",
  kancha: "kancha", lagori: "lagori", kabaddi: "kabaddi", ludo: "ludo",
  snakesladders: "snakesladders", snakes_ladders: "snakesladders",
  tictactoe: "tictactoe", tic_tac_toe: "tictactoe",
  quiz: "quiz", wordchain: "wordchain",
  bluff: "bluff", bluffquiz: "bluff",
  bubble: "bubble", bubbleshooter: "bubble",
  mafia: "mafia", truthdare: "truthdare",
  awaaz: "awaaz_touch", awaazvoice: "awaaz_voice",
  vanara: "vanara_play", vanaradaily: "vanara_daily", vanaraspeed: "vanara_speed",
  mitti: "mitti_play", mittidaily: "mitti_daily", mittiweekly: "mitti_weekly", mittisoil: "mitti_soil",
  teer: "teer_play", teerdaily: "teer_daily", teerweekly: "teer_weekly",
  betaal: "betaal_puzzle", betaaldaily: "betaal_daily", betaalweekly: "betaal_weekly",
  vanik: "vanik_play", vanikdaily: "vanik_daily", vanikweekly: "vanik_weekly",
  scambuster: "scam_play", scambusterdaily: "scam_daily", scambusterweekly: "scam_weekly",
  gully: "gully_play", gullydaily: "gully_daily", gullyweekly: "gully_weekly",
  dharmakshetra: "dharma_play", dharmakshetradaily: "dharma_daily", dharmakshetraweekly: "dharma_weekly", dharmachakra: "dharma_chakra",
  unbound: "unbound_play", unbounddaily: "unbound_daily", unboundweekly: "unbound_weekly",
  platestack: "plate_play", platedaily: "plate_daily", plateweekly: "plate_weekly",
  localtrain: "train_play", traindaily: "train_daily", trainweekly: "train_weekly",
  bullettrain: "bullet_play", bulletdaily: "bullet_daily", bulletweekly: "bullet_weekly",
  ghatroad: "ride_play", ridedaily: "ride_daily", rideweekly: "ride_weekly",
  autowala: "auto_play", autodaily: "auto_daily", autoweekly: "auto_weekly",
  gaadipark: "park_play", parkdaily: "park_daily", parkweekly: "park_weekly",
  chaitapri: "chai_play", chaidaily: "chai_daily", chaiweekly: "chai_weekly",
  indusseal: "indus_play", indusdaily: "indus_daily", indusweekly: "indus_weekly",
  gaganyaan: "dock_play", dockdaily: "dock_daily", dockweekly: "dock_weekly",
  chandrayaan: "rover_play", roverdaily: "rover_daily", roverweekly: "rover_weekly",
  bharat2047: "city_play", citydaily: "city_daily", cityweekly: "city_weekly",
  sanjeevani: "sanj_play", sanjeevanidaily: "sanj_daily", sanjeevaniweekly: "sanj_weekly",
};

export interface GameSession {
  sessionToken: string;
  gameType: RealScoreGameType;
  startedAt: string;
  expiresAt: string;
}

/** POST /games/:gameType/start — call right before real gameplay begins; hold the returned sessionToken for the whole run, submit it exactly once via submitScore below. */
export async function startGameSession(gameType: RealScoreGameType): Promise<GameSession> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/games/${encodeURIComponent(gameType)}/start`, {
    method: "POST",
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (res.status === 429) {
    throw new GamesApiError(data?.error || "Too many requests — try again in a moment.", "rate_limited");
  }
  if (!res.ok || !data?.success) {
    throw new GamesApiError(data?.error || `POST /games/${gameType}/start failed: HTTP ${res.status}`, "unknown");
  }
  return data.session;
}

export interface SubmitScoreRecord {
  id: string;
  userId: string;
  gameType: RealScoreGameType;
  score: number;
  createdAt: string;
}

export interface CoinBalance {
  balance: number;
  totalEarned: number;
  totalSpent: number;
}

export type SubmitScoreResult =
  | { ok: true; score: SubmitScoreRecord; coinsAwarded: number; balance: CoinBalance; pulseScore: number; challengesWon: string[]; rewardRule: string | null; limitReached: boolean }
  | {
      ok: false;
      reason: "not_found" | "forbidden" | "invalid" | "session_expired" | "session_already_used";
      message: string;
    };

/** Improvement round 3 (GAM-I03): the server's coin rule for the last saved game, for the result screen. */
export interface LastGameReward { gameType: RealScoreGameType; coinsAwarded: number; rule: string | null; limitReached: boolean; at: number }
let lastGameReward: LastGameReward | null = null;
export function getLastGameReward(maxAgeMs = 5 * 60 * 1000): LastGameReward | null {
  return lastGameReward && Date.now() - lastGameReward.at <= maxAgeMs ? lastGameReward : null;
}

function notifyScoreSubmitted(gameType: RealScoreGameType, coinsAwarded: number) {
  try {
    window.dispatchEvent(new CustomEvent("skrimchat_game_score_submitted", { detail: { gameType } }));
    if (coinsAwarded > 0) window.dispatchEvent(new Event("skrimchat_coins_updated"));
  } catch {
    // ignore — non-browser environment or dispatch failure, purely a UI-refresh nicety
  }
}

/**
 * POST /games/:gameType/submit-score — consumes sessionToken exactly once.
 * Honest, EXPECTED rejections (an expired/already-used session, or a score
 * outside the sanity ceiling) come back as a typed `{ ok: false }` result,
 * never thrown — the most common real-world case is a session that
 * expired because the game ran unusually long, and callers should show
 * that clearly rather than treating it as an unexpected crash. A genuine
 * network/server failure still throws GamesApiError.
 */
export async function submitScore(
  gameType: RealScoreGameType,
  sessionToken: string,
  score: number,
  levelInfo?: { level: number; won: boolean },
): Promise<SubmitScoreResult> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/games/${encodeURIComponent(gameType)}/submit-score`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    // Low round 9 (GAM-D01): a level game sends its level and result, and the
    // server pays that level's fixed reward for a win.
    body: JSON.stringify({ sessionToken, score, ...(levelInfo ? { level: levelInfo.level, won: levelInfo.won } : {}) }),
  });
  const data = await parseJson(res);
  if (res.status === 404) {
    return { ok: false, reason: "not_found", message: data?.error || "No game session found for this run." };
  }
  if (res.status === 403) {
    return { ok: false, reason: "forbidden", message: data?.error || "This game session doesn't belong to you." };
  }
  if (res.status === 400) {
    return { ok: false, reason: "invalid", message: data?.error || "That score couldn't be accepted." };
  }
  if (res.status === 409) {
    const expired = data?.code === "SESSION_EXPIRED";
    return {
      ok: false,
      reason: expired ? "session_expired" : "session_already_used",
      message:
        data?.error ||
        (expired
          ? "This game session expired (it ran too long) — your score wasn't saved."
          : "A score was already submitted for this session."),
    };
  }
  if (res.status === 429) {
    throw new GamesApiError(data?.error || "Too many requests — try again in a moment.", "rate_limited");
  }
  if (!res.ok || !data?.success) {
    throw new GamesApiError(data?.error || `POST /games/${gameType}/submit-score failed: HTTP ${res.status}`, "unknown");
  }
  const coinsAwarded = typeof data.coinsAwarded === "number" ? data.coinsAwarded : 0;
  const rewardRule = typeof data.rewardRule === "string" && data.rewardRule.trim() ? data.rewardRule.trim().slice(0, 200) : null;
  const limitReached = data.limitReached === true;
  lastGameReward = { gameType, coinsAwarded, rule: rewardRule, limitReached, at: Date.now() };
  notifyScoreSubmitted(gameType, coinsAwarded);
  return {
    ok: true,
    score: data.score,
    coinsAwarded,
    balance: data.balance,
    pulseScore: data.pulseScore,
    challengesWon: data.challengesWon || [],
    rewardRule,
    limitReached,
  };
}

/** One real leaderboard row. The server never sends account ids: `isMe` marks your own row and `username` opens a player's profile. */
export interface LeaderboardEntry {
  rank: number;
  isMe: boolean;
  hasProfile: boolean;
  displayName: string | null;
  username: string | null;
  avatarUrl: string | null;
  score: number;
  achievedAt: string;
}

/** GET /games/:gameType/leaderboard — real top scores, one row per distinct player (their own best for this game type). */
export async function getLeaderboard(gameType: RealScoreGameType, opts?: { limit?: number; offset?: number; window?: "daily" | "week" }): Promise<LeaderboardEntry[]> {
  const baseUrl = requireBaseUrl();
  const params = new URLSearchParams();
  if (opts?.limit) params.set("limit", String(opts.limit));
  // daily: only scores since the latest 6 AM India time; week: since Monday 6 AM (Vanara Veer speed run)
  if (opts?.window) params.set("window", opts.window);
  if (opts?.offset) params.set("offset", String(opts.offset));
  const qs = params.toString();
  const res = await fetch(`${baseUrl}/games/${encodeURIComponent(gameType)}/leaderboard${qs ? `?${qs}` : ""}`, {
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new GamesApiError(data?.error || `GET /games/${gameType}/leaderboard failed: HTTP ${res.status}`, "unknown");
  }
  return data.leaderboard || [];
}

/** Vanara Veer: you and the people you follow on one level (each person's best), highest first. */
export interface VanaraFriendEntry { rank: number; isMe: boolean; displayName: string | null; username: string | null; avatarUrl: string | null; score: number }
export async function getVanaraLevelFriends(level: number): Promise<VanaraFriendEntry[]> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/games/vanara/levels/${encodeURIComponent(String(level))}/friends`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) throw new GamesApiError(data?.error || `GET /games/vanara/levels/${level}/friends failed: HTTP ${res.status}`, "unknown");
  return data.friends || [];
}

/** Low round 9 (GAM-B25): the Overall board (every game added up) in one request. */
export async function getOverallLeaderboard(window: "today" | "week" | "all" = "all"): Promise<LeaderboardEntry[]> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/games/overall/leaderboard?limit=50&window=${window}`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new GamesApiError(data?.error || "Couldn't load the leaderboard.", "unknown");
  }
  return data.leaderboard || [];
}

/** GET /games/:gameType/my-best — null for a user with no real score submission yet, never a fabricated 0. */
/** GET /games/my-bests — every game's personal best in ONE request: {gameType: best}; never-played games are absent. */
export async function getMyBests(): Promise<Partial<Record<RealScoreGameType, number>>> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/games/my-bests`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new GamesApiError(data?.error || `GET /games/my-bests failed: HTTP ${res.status}`, "unknown");
  }
  const out: Partial<Record<RealScoreGameType, number>> = {};
  for (const [k, v] of Object.entries(data.bests || {})) {
    const n = Number(v);
    if (Number.isFinite(n)) out[k as RealScoreGameType] = n;
  }
  return out;
}

export async function getMyBest(gameType: RealScoreGameType): Promise<number | null> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/games/${encodeURIComponent(gameType)}/my-best`, {
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new GamesApiError(data?.error || `GET /games/${gameType}/my-best failed: HTTP ${res.status}`, "unknown");
  }
  return data.best === null || data.best === undefined ? null : Number(data.best);
}
