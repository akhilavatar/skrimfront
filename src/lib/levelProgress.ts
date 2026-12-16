/**
 * Level progress for level-based games (Bubble Shooter, Snake): saved on the
 * server (survives a new phone) and cached on this device so the level map
 * opens instantly and works offline. Stars are a digit string,
 * index = level - 1 ('0' = not done).
 */
import { getSignalingHttpUrl } from './getSignalingUrl';
import { useAuthStore } from '../store/authStore';

function notifySaveFailed(kind: 'offline' | 'not_saved') {
  try { window.dispatchEvent(new CustomEvent('skrimchat_game_save_failed', { detail: { kind } })); } catch { /* not in a browser */ }
}

export interface Progress { highestLevel: number; stars: string; totalStars: number; bestScore: number }

/** `game` = the server's game id, `KEY` = this device's cache key. */
export function levelProgress(GAME: string, KEY: string) {
  function cachedProgress(): Progress {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (v && typeof v.highestLevel === 'number') return v;
    } catch { /* ignore */ }
    return { highestLevel: 0, stars: '', totalStars: 0, bestScore: 0 };
  }
  function cache(p: Progress) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* ignore */ } }

  /** Merge two progress records — never lose a level or a star. */
  function merge(a: Progress, b: Progress): Progress {
    const len = Math.max(a.stars.length, b.stars.length);
    let stars = '';
    for (let i = 0; i < len; i++) stars += String(Math.max(Number(a.stars[i] || 0), Number(b.stars[i] || 0)));
    return {
      highestLevel: Math.max(a.highestLevel, b.highestLevel), stars,
      totalStars: stars.split('').reduce((t, c) => t + Number(c), 0), bestScore: Math.max(a.bestScore, b.bestScore),
    };
  }

  async function call(method: string, path: string, body?: unknown): Promise<Progress | null> {
    const base = getSignalingHttpUrl();
    const token = useAuthStore.getState().accessToken;
    if (!base || !token) return null;
    const res = await fetch(`${base}${path}`, {
      method, headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success) { const e: any = new Error(data?.error || `HTTP ${res.status}`); e.status = res.status; throw e; }
    return data.progress as Progress;
  }

  // Low round 9 (GAM-B13): the map and the level screen often ask at the
  // same moment; they share one request, and a fresh answer is reused briefly.
  let loading: Promise<Progress> | null = null;
  let loadedAt = 0;
  function loadProgress(): Promise<Progress> {
    if (loading) return loading;
    if (Date.now() - loadedAt < 2000) return Promise.resolve(cachedProgress());
    loading = loadProgressOnce().finally(() => { loading = null; loadedAt = Date.now(); });
    return loading;
  }
  async function loadProgressOnce(): Promise<Progress> {
    const local = cachedProgress();
    try {
      const server = await call('GET', `/games/${GAME}/levels`);
      if (!server) return local;
      const merged = merge(local, server);
      cache(merged);
      // this phone got further while offline: catch the server up (in order)
      if (local.highestLevel > server.highestLevel) void syncUp(merged, server.highestLevel);
      return merged;
    } catch {
      notifySaveFailed('offline');
      return local;
    }
  }

  async function syncUp(p: Progress, from: number) {
    for (let lvl = from + 1; lvl <= p.highestLevel; lvl++) {
      try { await call('POST', `/games/${GAME}/levels/${lvl}/complete`, { stars: Math.max(1, Number(p.stars[lvl - 1] || 1)) }); } catch { return; }
    }
  }

  /** Record a cleared level (locally at once, then on the server). */
  async function saveLevel(level: number, stars: 1 | 2 | 3, score: number): Promise<Progress> {
    const local = cachedProgress();
    const s = local.stars.padEnd(level, '0').split('');
    s[level - 1] = String(Math.max(Number(s[level - 1]), stars));
    const updated = merge(local, { highestLevel: Math.max(local.highestLevel, level), stars: s.join(''), totalStars: 0, bestScore: score });
    cache(updated);
    try {
      const server = await call('POST', `/games/${GAME}/levels/${level}/complete`, { stars, score });
      if (server) { const m = merge(updated, server); cache(m); return m; }
    } catch (e: any) {
      // server is behind (e.g. levels finished offline): catch it up, then retry once
      if (e?.status === 409) { await loadProgressOnce(); }
      else notifySaveFailed('not_saved');
    }
    return updated;
  }

  return { cachedProgress, loadProgress, saveLevel };
}

export const starsOf = (p: Progress, level: number) => Number(p.stars[level - 1] || 0);
