// Improvements round 11: shared pieces for the games (GAM-I01 .. GAM-I11).
import { useEffect, useRef } from 'react';
import { getSignalingHttpUrl } from '../getSignalingUrl';
import { useAuthStore } from '../../store/authStore';

// ---------------------------------------------------------------- GAM-I02 level map

/** Props for the level you play next: a glow and a marker to scroll to. */
export function currentLevelProps(isCurrent: boolean): { 'data-current-level'?: 'true'; 'aria-current'?: 'step' } {
  return isCurrent ? { 'data-current-level': 'true', 'aria-current': 'step' } : {};
}

/** Scrolls the level map so the next level is in view when the map opens. */
export function useScrollToCurrentLevel(): void {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const id = window.requestAnimationFrame(() => {
      const el = document.querySelector('[data-current-level="true"]') as HTMLElement | null;
      if (el && typeof el.scrollIntoView === 'function') {
        const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        el.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
      }
    });
    return () => window.cancelAnimationFrame(id);
  }, []);
}

// ---------------------------------------------------------------- GAM-I01 quick play

const LAST_GAME_KEY = 'skrim_games_last_played';

export function rememberLastGame(gameId: string): void {
  try { localStorage.setItem(LAST_GAME_KEY, JSON.stringify({ id: gameId, at: Date.now() })); } catch { /* ignore */ }
}
export function lastGame(): string | null {
  try {
    const v = JSON.parse(localStorage.getItem(LAST_GAME_KEY) || 'null');
    return v && typeof v.id === 'string' ? v.id : null;
  } catch { return null; }
}

/** Where a one-tap "Play" goes: straight into the next level for level
 *  games (no map, no second START), or the game itself otherwise. */
export function quickPlayPath(gameId: string, nextLevel: number | null): string {
  if (nextLevel && nextLevel > 0) return `/games/${gameId}?level=${nextLevel}&quick=1`;
  return `/games/${gameId}`;
}

/** Games that have a "play with friends" view. */
export const FRIEND_GAMES: Record<string, string> = {
  tictactoe: '/games/tictactoe?friends=1',
  truthdare: '/games/truthdare?friends=1',
  bluffquiz: '/games/bluffquiz?friends=1',
  wordchain: '/games/wordchain?friends=1',
};

/** Picks a game for "Quick play": the last one, else a short easy one. */
export function pickQuickGame(last: string | null, available: string[]): string {
  if (last && available.includes(last)) return last;
  return available.includes('tictactoe') ? 'tictactoe' : available[0];
}

// ---------------------------------------------------------------- GAM-I06 party rooms

const ROOM_SETTINGS_KEY = 'skrim_games_room_settings';

export function loadRoomSettings<T extends Record<string, unknown>>(game: string, fallback: T): T {
  try {
    const all = JSON.parse(localStorage.getItem(ROOM_SETTINGS_KEY) || '{}');
    const saved = all?.[game];
    return saved && typeof saved === 'object' ? { ...fallback, ...saved } : fallback;
  } catch { return fallback; }
}
export function saveRoomSettings(game: string, settings: Record<string, unknown>): void {
  try {
    const all = JSON.parse(localStorage.getItem(ROOM_SETTINGS_KEY) || '{}') || {};
    all[game] = settings;
    localStorage.setItem(ROOM_SETTINGS_KEY, JSON.stringify(all));
  } catch { /* ignore */ }
}

export function roomJoinLink(origin: string, gamePath: string, code: string): string {
  const sep = gamePath.includes('?') ? '&' : '?';
  return `${origin.replace(/\/$/, '')}${gamePath}${sep}join=${encodeURIComponent(code)}`;
}
export function whatsAppShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
export function joinCodeFromSearch(search: string): string | null {
  try {
    const v = new URLSearchParams(search).get('join');
    return v && /^[A-Za-z0-9]{4,12}$/.test(v) ? v.toUpperCase() : null;
  } catch { return null; }
}

/** "Ravi left" lines for the room feed. */
export function leftLine(name: string, reason?: 'left' | 'disconnected' | 'removed'): string {
  if (reason === 'disconnected') return `${name} lost connection`;
  if (reason === 'removed') return `${name} was removed`;
  return `${name} left`;
}

// ---------------------------------------------------------------- GAM-I07 invites

export type InviteState = 'sending' | 'delivered' | 'accepted' | 'declined' | 'expired' | 'failed';
export function inviteStateLabel(s: InviteState): string {
  switch (s) {
    case 'sending': return 'Sending…';
    case 'delivered': return 'Sent';
    case 'accepted': return 'Accepted';
    case 'declined': return 'Declined';
    case 'expired': return 'Expired';
    default: return "Couldn't send";
  }
}

// ---------------------------------------------------------------- GAM-I09 best scores

/** Merges two score maps, keeping the higher score for each game. */
export function mergeBestScores(a: Record<string, number>, b: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = { ...a };
  for (const [k, v] of Object.entries(b)) {
    if (typeof v !== 'number' || !Number.isFinite(v)) continue;
    out[k] = Math.max(out[k] ?? -Infinity, v);
  }
  return out;
}
export function isNewBest(score: number, best: number | null | undefined): boolean {
  return score > 0 && (best == null || score > best);
}

// ---------------------------------------------------------------- GAM-I10 pauses

/** A countdown that can be skipped: seconds left, never below zero. */
export function secondsLeft(startedAt: number, totalMs: number, now = Date.now()): number {
  return Math.max(0, Math.ceil((startedAt + totalMs - now) / 1000));
}

/** GAM-I01: opened from a one-tap Play ("quick=1"), the level starts by itself,
 *  so there is no second START screen. */
export function useQuickStart(begin: () => void): void {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let quick = false;
    try { quick = new URLSearchParams(window.location.search).get('quick') === '1'; } catch { /* ignore */ }
    if (!quick) return;
    const t = window.setTimeout(begin, 400);
    return () => window.clearTimeout(t);
    // begin only once, when the level opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

/** GAM-I06: says "Ravi left" in the room when a player leaves. */
export function useLeftNotices(players: { userId: string; name: string; left: boolean }[] | undefined, say: (text: string, tone?: string) => void): void {
  const seen = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!players) return;
    const leftNow = new Set(players.filter((p) => p.left).map((p) => p.userId));
    if (seen.current) {
      for (const p of players) if (p.left && !seen.current.has(p.userId)) say(`👋 ${leftLine(p.name)}`, 'text-amber-200');
    }
    seen.current = leftNow;
    // say is a fresh function each render; only the players matter here
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [players]);
}

// ---------------------------------------------------------------- GAM-I09 cloud bests

export const CLASSIC_BEST_GAMES = ['tictactoe', 'truthdare', 'snakesladders', 'quiz'] as const;
export type ClassicBestGame = (typeof CLASSIC_BEST_GAMES)[number];
export const NEW_BEST_EVENT = 'skrim:new-best';

function bestsBase(): { base: string; headers: Record<string, string> } | null {
  const base = getSignalingHttpUrl();
  const token = useAuthStore.getState().accessToken;
  if (!base || !token) return null;
  return { base, headers: { Authorization: `Bearer ${token}` } };
}

/** Saves a new best to the account (the server keeps the higher one) and shows the "New best" glow. */
export function pushClassicBest(game: ClassicBestGame, score: number): void {
  try { window.dispatchEvent(new CustomEvent(NEW_BEST_EVENT, { detail: { game, score } })); } catch { /* tests */ }
  const b = bestsBase();
  if (!b || score <= 0) return;
  void fetch(`${b.base}/games/classic-bests`, {
    method: 'PUT',
    headers: { ...b.headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ bests: { [game]: Math.floor(score) } }),
  }).catch(() => {});
}

/**
 * On opening a classic game: the higher of this phone's best and the account's
 * best wins on both sides, so a best set on another phone shows here too.
 */
export function useCloudBest(game: ClassicBestGame, storageKey: string, setBest: (n: number) => void): void {
  useEffect(() => {
    const b = bestsBase();
    if (!b) return;
    let alive = true;
    fetch(`${b.base}/games/classic-bests`, { headers: b.headers })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!alive || !data?.success) return;
        const local = parseInt(localStorage.getItem(storageKey) || '0', 10) || 0;
        const merged = mergeBestScores({ [game]: local }, data.bests || {})[game] ?? 0;
        if (merged > local) {
          localStorage.setItem(storageKey, String(merged));
          setBest(merged);
        } else if (local > (data.bests?.[game] ?? 0)) {
          void fetch(`${b.base}/games/classic-bests`, {
            method: 'PUT',
            headers: { ...b.headers, 'Content-Type': 'application/json' },
            body: JSON.stringify({ bests: { [game]: local } }),
          }).catch(() => {});
        }
      })
      .catch(() => {});
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game, storageKey]);
}
