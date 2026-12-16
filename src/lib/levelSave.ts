/**
 * A half-played level saved on the server, so it can be continued later on
 * any phone (GET/PUT/DELETE /games/:game/levels/save). Also kept on this
 * device, so it works offline; the newer of the two wins.
 */
import { getSignalingHttpUrl } from './getSignalingUrl';
import { useAuthStore } from '../store/authStore';

export interface LevelSave<T> { level: number; state: T; savedAt: number }

export function levelSave<T>(GAME: string, KEY: string) {
  function local(): LevelSave<T> | null {
    try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v && typeof v.level === 'number' && v.state) return v; } catch { /* ignore */ }
    return null;
  }
  async function call(method: string, body?: unknown): Promise<any> {
    const base = getSignalingHttpUrl();
    const token = useAuthStore.getState().accessToken;
    if (!base || !token) return null;
    const res = await fetch(`${base}/games/${GAME}/levels/save`, {
      method, headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success) throw new Error(data?.error || `HTTP ${res.status}`);
    return data;
  }

  /** The saved level (server or this phone, whichever is newer), or null.
   *  Low round 9 (GAM-B13): two screens asking at once share one request. */
  let loading: Promise<LevelSave<T> | null> | null = null;
  function load(): Promise<LevelSave<T> | null> {
    if (!loading) loading = loadOnce().finally(() => { loading = null; });
    return loading;
  }
  async function loadOnce(): Promise<LevelSave<T> | null> {
    const mine = local();
    try {
      const d = await call('GET');
      const sv = d?.save;
      if (!sv) return mine;
      const server: LevelSave<T> = { level: sv.level, state: sv.state.s as T, savedAt: Number(sv.state.at) || Date.parse(sv.updatedAt) || 0 };
      if (!server.state) return mine;
      return !mine || server.savedAt >= mine.savedAt ? server : mine;
    } catch {
      return mine;
    }
  }

  let last = 0, timer: ReturnType<typeof setTimeout> | null = null, pending: LevelSave<T> | null = null;
  async function flush() {
    timer = null;
    const p = pending; pending = null;
    if (!p) return;
    last = Date.now();
    try { await call('PUT', { level: p.level, state: { s: p.state, at: p.savedAt } }); } catch { /* offline: this phone still has it */ }
  }
  /** Save now on this phone; on the server at most every few seconds (or `now`). */
  function save(level: number, state: T, now = false) {
    const v: LevelSave<T> = { level, state, savedAt: Date.now() };
    try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* ignore */ }
    pending = v;
    if (now) { if (timer) clearTimeout(timer); void flush(); return; }
    if (timer) return;
    timer = setTimeout(flush, Math.max(0, 5000 - (Date.now() - last)));
  }
  /** The level ended (won, lost or restarted): forget the save everywhere. */
  function clear() {
    pending = null; if (timer) { clearTimeout(timer); timer = null; }
    try { localStorage.removeItem(KEY); } catch { /* ignore */ }
    void call('DELETE').catch(() => {});
  }
  return { load, save, clear, local };
}
