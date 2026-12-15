/**
 * Real online status.
 *
 *  - initOnlineTracking(): while you're using the app, checks in with the
 *    server every 30s (POST /presence/heartbeat) so others see you online;
 *    when you leave the tab / close the app you go offline. Your "Show
 *    activity status" setting is sent to the server, which hides you (and,
 *    like Instagram, hides others from you) when it's off.
 *  - useIsOnline(username): the real status from GET /presence, refreshed
 *    every minute. No guessing, no random toggling (the old fallback showed
 *    EVERYONE as online whenever you yourself had been active).
 */
import { useEffect, useState } from 'react';
import { getSignalingHttpUrl } from '../lib/getSignalingUrl';
import { useAuthStore } from '../store/authStore';
import { useSettingsStore } from '../store/settingsStore';
import { getProfileByUsername } from '../lib/userProfileApi';

const HEARTBEAT_MS = 30_000;
const POLL_MS = 60_000;

export type PresenceStatus = 'online' | 'away' | 'busy' | 'in_call' | 'offline' | 'hidden';
export interface PresenceView { status: PresenceStatus; lastActiveAt: string | null }

function authHeaders(): Record<string, string> {
  const t = useAuthStore.getState().accessToken;
  return { 'Content-Type': 'application/json', ...(t ? { Authorization: `Bearer ${t}` } : {}) };
}
const base = () => getSignalingHttpUrl();
const signedIn = () => !!useAuthStore.getState().accessToken;

async function heartbeat(active: boolean): Promise<void> {
  if (!signedIn() || !base()) return;
  try {
    await fetch(`${base()}/presence/heartbeat`, { method: 'POST', headers: authHeaders(), body: JSON.stringify({ active }), keepalive: !active });
  } catch { /* offline — try again next tick */ }
}

async function pushVisibility(visible: boolean): Promise<void> {
  if (!signedIn() || !base()) return;
  try { await fetch(`${base()}/presence/settings`, { method: 'PUT', headers: authHeaders(), body: JSON.stringify({ showActivityStatus: visible }) }); } catch { /* ignore */ }
}

/**
 * Medium round 11 (SET-B13): the server's value is the truth. A new phone
 * or browser reads it instead of sending its own default ("visible"), which
 * used to show a hidden person as online again.
 */
async function pullVisibility(): Promise<boolean | null> {
  if (!signedIn() || !base()) return null;
  try {
    const res = await fetch(`${base()}/presence/settings`, { headers: authHeaders() });
    const data = await res.json().catch(() => ({}));
    return res.ok && data?.success && typeof data.showActivityStatus === 'boolean' ? data.showActivityStatus : null;
  } catch {
    return null;
  }
}

let tracking = false;
export function initOnlineTracking() {
  if (typeof window === 'undefined' || tracking) return;
  tracking = true;
  let lastBeat = 0;
  const beatIfActive = () => {
    if (document.hidden || !useSettingsStore.getState().onlineStatusVisible) return;
    if (Date.now() - lastBeat < HEARTBEAT_MS - 2_000) return;
    lastBeat = Date.now();
    void heartbeat(true);
  };
  setInterval(beatIfActive, HEARTBEAT_MS);
  ['click', 'keydown', 'scroll', 'touchstart'].forEach(ev => document.addEventListener(ev, beatIfActive, { passive: true }));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { lastBeat = 0; void heartbeat(false); } else beatIfActive();
  });
  window.addEventListener('pagehide', () => { void heartbeat(false); });

  // Keep the server in step with your "Show activity status" setting:
  // read it when you sign in, send it only when you change it here.
  let lastVisible = useSettingsStore.getState().onlineStatusVisible;
  const adoptServerValue = async () => {
    const v = await pullVisibility();
    if (v === null) return;
    lastVisible = v;
    if (useSettingsStore.getState().onlineStatusVisible !== v) useSettingsStore.getState().setOnlineStatusVisible(v);
    if (!v) void heartbeat(false);
  };
  void adoptServerValue();
  useSettingsStore.subscribe((state: any) => {
    if (state.onlineStatusVisible === lastVisible) return;
    lastVisible = state.onlineStatusVisible;
    void pushVisibility(lastVisible);
    if (!lastVisible) void heartbeat(false); else { lastBeat = 0; beatIfActive(); }
  });
  // Sign-in after start-up: check in once the token arrives.
  let lastToken: string | null = useAuthStore.getState().accessToken;
  useAuthStore.subscribe((state: any) => {
    if (!state.accessToken || state.accessToken === lastToken) return;
    const firstToken = !lastToken;
    lastToken = state.accessToken;
    lastBeat = 0;
    beatIfActive();
    if (firstToken) void adoptServerValue();
  });
  beatIfActive();
}

/** The old random "mock users go online/offline" toggler — kept as a no-op so existing imports still work. */
export function initMockUsersOnlineToggle() {
  try { localStorage.removeItem('skrimchat_mock_online_statuses'); } catch { /* ignore */ }
}

// One lookup per username, shared by every avatar showing that person.
// A failed lookup (e.g. offline) isn't remembered, so it can retry later.
const idCache = new Map<string, Promise<string | null>>();
function userIdFor(username: string): Promise<string | null> {
  const u = username.replace('@', '').toLowerCase();
  const hit = idCache.get(u);
  if (hit) return hit;
  const p = getProfileByUsername(u).then(x => x?.userId || null).catch(() => { idCache.delete(u); return null; });
  idCache.set(u, p);
  return p;
}

/** Real statuses for up to 50 people. */
export async function fetchPresence(userIds: string[]): Promise<Record<string, PresenceView>> {
  if (!userIds.length || !signedIn() || !base()) return {};
  const res = await fetch(`${base()}/presence?userIds=${encodeURIComponent(userIds.slice(0, 50).join(','))}`, { headers: authHeaders() });
  const data = await res.json().catch(() => ({}));
  return res.ok && data?.success ? data.statuses || {} : {};
}

/** Full presence for one person (status + last active). */
export function usePresence(username?: string): PresenceView | null {
  const [view, setView] = useState<PresenceView | null>(null);
  useEffect(() => {
    if (!username) { setView(null); return; }
    let active = true;
    const load = async () => {
      const me = useAuthStore.getState().user as any;
      const isMe = me?.username && me.username.replace('@', '').toLowerCase() === username.replace('@', '').toLowerCase();
      if (isMe) {
        // Your own dot: online while you're here (and sharing your status).
        if (active) setView({ status: useSettingsStore.getState().onlineStatusVisible ? 'online' : 'hidden', lastActiveAt: new Date().toISOString() });
        return;
      }
      const id = await userIdFor(username);
      if (!id) { if (active) setView(null); return; }
      try { const s = await fetchPresence([id]); if (active) setView(s[id] || null); } catch { /* keep last */ }
    };
    void load();
    const t = window.setInterval(load, POLL_MS);
    return () => { active = false; window.clearInterval(t); };
  }, [username]);
  return view;
}

/** Green-dot boolean: true only when the person is really online (or in a call). */
export function useIsOnline(username?: string): boolean {
  const p = usePresence(username);
  return !!p && (p.status === 'online' || p.status === 'in_call');
}
