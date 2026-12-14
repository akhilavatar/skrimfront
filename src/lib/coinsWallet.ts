// Skrim Coins — earned by playing Discover games, purchasable for real
// money (Razorpay, via signalingPayments.ts), redeemable as ad budget in
// Promote.
//
// Balance/history/earn now hit skrimchat-signaling's real
// `/skrimchat-coins/*` registry directly (`getSignalingHttpUrl()` + an
// access-token `Authorization: Bearer` header — the same
// requireJwtAuth-based convention every other real backend client in this
// app uses, e.g. signalingPayments.ts/calendarApi.ts/savedItemsApi.ts),
// NOT `apiClient` (`config.apiBaseUrl`, a separate, unverified third
// backend + the wrong Cognito token type) — the same class of "silently
// never actually reaching the real backend" bug already found and fixed
// for savedStore.ts. There is deliberately NO localStorage fallback for
// balance/history/earn anymore: a coin_pack purchase is now credited for
// real, server-side, the instant `POST /payments/verify` succeeds
// (signalingPayments.ts), so the balance shown here must always be the
// server's own number — optimistically incrementing a local copy risked
// silently diverging from it (double-counting, or masking a purchase that
// actually failed to credit). A failed fetch now throws and callers must
// show a real error/loading state instead.
//
// `spendCoins`/`spendCoinsLocal` (Promote's ad-budget redemption) are
// untouched by this — out of scope for the coin-wallet-purchase fix above.

import { apiClient } from './apiClient';
import { getSignalingHttpUrl } from './getSignalingUrl';
import { useAuthStore } from '../store/authStore';

const COINS_KEY = "skrimchat_coins";
const COINS_LOG_KEY = "skrimchat_coins_log"; // recent earn/spend history, for the "Coins" screen

export interface CoinsLogEntry {
  id: string;
  type: "earn" | "spend";
  amount: number;
  reason: string; // e.g. "Snake — new high score" or "Redeemed for ad budget"
  timestamp: number;
}

// 1 rupee of ad budget per 100,000 coins, as requested. Kept as a named
// constant (not buried in StepBudget) so the rate only ever needs to
// change in one place.
export const COINS_PER_RUPEE = 100_000;

export function coinsToRupees(coins: number): number {
  return coins / COINS_PER_RUPEE;
}

export function rupeesToCoins(rupees: number): number {
  return Math.round(rupees * COINS_PER_RUPEE);
}

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // ignore — storage disabled or quota exceeded; coins just won't persist
  }
}

export class CoinsApiError extends Error {
  code: "network" | "unauthorized" | "rate_limited" | "unknown";
  constructor(message: string, code: CoinsApiError["code"]) {
    super(message);
    this.code = code;
  }
}

function authHeaders(): Record<string, string> {
  const accessToken = useAuthStore.getState().accessToken;
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

function requireSignalingBaseUrl(): string {
  const baseUrl = getSignalingHttpUrl();
  if (!baseUrl) {
    throw new CoinsApiError("Coin wallet isn't configured on this device yet (no signaling server URL).", "network");
  }
  return baseUrl;
}

async function parseJson(res: Response): Promise<any> {
  return res.json().catch(() => ({}));
}

function codeForStatus(status: number): CoinsApiError["code"] {
  if (status === 401 || status === 403) return "unauthorized";
  if (status === 429) return "rate_limited";
  return "unknown";
}

/** GET /skrimchat-coins/balance — real, server-side balance. Throws on any failure; never falls back to a locally-stored number. */
export async function getCoins(): Promise<number> {
  const baseUrl = requireSignalingBaseUrl();
  const res = await fetch(`${baseUrl}/skrimchat-coins/balance`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new CoinsApiError(data?.error || `GET /skrimchat-coins/balance failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return typeof data.balance === 'number' ? data.balance : 0;
}

/** Balance plus all-time earned/spent totals, straight from the server (history can be trimmed by Data Retention; these can't). */
export async function getCoinsSummary(): Promise<{ balance: number; totalEarned: number; totalSpent: number }> {
  const baseUrl = requireSignalingBaseUrl();
  const res = await fetch(`${baseUrl}/skrimchat-coins/balance`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new CoinsApiError(data?.error || `GET /skrimchat-coins/balance failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : Number(v) || 0);
  return { balance: n(data.balance), totalEarned: n(data.totalEarned), totalSpent: n(data.totalSpent) };
}

export function getCoinsLocal(): number {
  const raw = safeGet(COINS_KEY);
  const n = raw ? parseInt(raw, 10) : 0;
  return Number.isFinite(n) ? n : 0;
}

/** GET /skrimchat-coins/transactions — real, server-side earn/spend/purchase history. Throws on any failure; never falls back to the local log. */
export async function getCoinsLog(): Promise<CoinsLogEntry[]> {
  const baseUrl = requireSignalingBaseUrl();
  const res = await fetch(`${baseUrl}/skrimchat-coins/transactions`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  // The server replies with a plain array of entries; an older/other build
  // may wrap it as {success, transactions}. Accept both.
  if (res.ok && Array.isArray(data)) return data as CoinsLogEntry[];
  if (res.ok && data?.success) return Array.isArray(data.transactions) ? data.transactions : [];
  throw new CoinsApiError(data?.error || `GET /skrimchat-coins/transactions failed: HTTP ${res.status}`, codeForStatus(res.status));
}

export function getCoinsLogLocal(): CoinsLogEntry[] {
  const raw = safeGet(COINS_LOG_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function appendLog(entry: CoinsLogEntry) {
  // Kept generously long (not just the 50 shown in the Coins screen) so the
  // Data Retention engine has a real per-transaction ledger to expire
  // oldest-first, rather than only ever seeing the most recent 50.
  const log = [entry, ...getCoinsLogLocal()].slice(0, 2000);
  safeSet(COINS_LOG_KEY, JSON.stringify(log));
}

/**
 * Expires individual coin-log entries once they cross the configured
 * retention age, oldest-first, subtracting only that entry's amount from
 * the running balance rather than wiping the whole wallet at once.
 */
export function expireCoinTransactions(
  durationDays: number,
  now: number,
  isExpired: (createdAt: number | undefined | null, durationDays: any, now: number) => boolean
): void {
  const log = getCoinsLogLocal();
  if (log.length === 0) return;

  // Oldest first so earlier grants are pruned before more recent ones.
  const sortedOldestFirst = [...log].sort((a, b) => a.timestamp - b.timestamp);
  const expiredIds = new Set<string>();
  let balanceDelta = 0;

  for (const entry of sortedOldestFirst) {
    if (!isExpired(entry.timestamp, durationDays, now)) continue;
    expiredIds.add(entry.id);
    if (entry.type === 'earn') {
      balanceDelta -= entry.amount;
    }
  }

  if (expiredIds.size === 0) return;

  const remainingLog = log.filter(e => !expiredIds.has(e.id));
  safeSet(COINS_LOG_KEY, JSON.stringify(remainingLog));

  if (balanceDelta !== 0) {
    const next = Math.max(0, getCoinsLocal() + balanceDelta);
    safeSet(COINS_KEY, next.toString());
  }
  notify();
}

function notify() {
  window.dispatchEvent(new Event("skrimchat_coins_updated"));
}

/**
 * Adds coins (earning — e.g. a game score reward). Throws on any failure;
 * no local fallback. Real coin_pack PURCHASES never call this — those are
 * credited server-side by `POST /payments/verify`
 * (signalingPayments.ts) the instant a Razorpay payment is verified, and
 * the wallet UI re-fetches `getCoins()`/`getCoinsLog()` afterward instead
 * of calling this function, so a purchase can never be double-credited.
 */
export async function addCoins(amount: number, reason: string): Promise<number> {
  const baseUrl = requireSignalingBaseUrl();
  const res = await fetch(`${baseUrl}/skrimchat-coins/earn`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({ amount, reason }),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new CoinsApiError(data?.error || `POST /skrimchat-coins/earn failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  notify();
  return typeof data.balance === 'number' ? data.balance : await getCoins();
}

/** Spends coins if there's enough balance. */
export async function spendCoins(amount: number, reason: string): Promise<boolean> {
  try {
    const res = await apiClient.post<{ success: boolean }>('/skrimchat-coins/spend', { amount, reason });
    notify();
    return res.success;
  } catch (err) {
    console.warn("TODO: Real backend POST /skrimchat-coins/spend not ready. Returning local fallback.", err);
    return spendCoinsLocal(amount, reason);
  }
}

export function spendCoinsLocal(amount: number, reason: string): boolean {
  const amt = Math.round(amount);
  if (amt <= 0) return true;
  const current = getCoinsLocal();
  if (current < amt) return false;
  const next = current - amt;
  safeSet(COINS_KEY, next.toString());
  appendLog({ id: `c_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, type: "spend", amount: amt, reason, timestamp: Date.now() });
  notify();
  return true;
}

// ── Score → coins ────────────────────────────────────────────────────
// Raw scores aren't comparable across games (a Quiz score of 8 and a
// Snake score of 4,500 can represent similarly strong play), so coins are
// awarded based on how close the score is to that game's typical "great
// session" ceiling, then scaled into the requested 10,000–50,000-coin
// range for a strong run. A so-so run still earns something, just less.
const GAME_SCORE_CEILING: Record<string, number> = {
  gilli: 3000,
  lagori: 1200,
  kancha: 3000,
  kabaddi: 400,
  snake: 5000,
  tictactoe: 3000,
  ludo: 3000,
  snakesladders: 3000,
  truthdare: 2000,
  quiz: 3000,
  emoji: 3000,
  mafia: 1000,
  wordchain: 3000,
  bluffquiz: 5000,
  bubbleshooter: 5000,
};

const MIN_COINS_PER_GAME = 500; // floor, so even a rough first attempt earns something
const MAX_COINS_PER_GAME = 50_000; // ceiling for a standout run, per the requested 10k–50k range

/** Converts a raw game score into a coin award, normalized against that
 *  game's typical ceiling so every game's "great session" lands in the
 *  same 10k–50k coin neighborhood regardless of how big its raw numbers
 *  run. Unknown game IDs fall back to a flat mid-range award. */
export function coinsForScore(gameId: string, score: number): number {
  const ceiling = GAME_SCORE_CEILING[gameId];
  if (!ceiling || score <= 0) return MIN_COINS_PER_GAME;
  const ratio = Math.min(1, score / ceiling);
  const coins = MIN_COINS_PER_GAME + ratio * (MAX_COINS_PER_GAME - MIN_COINS_PER_GAME);
  return Math.round(coins);
}
