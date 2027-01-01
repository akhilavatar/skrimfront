/**
 * Veil account on the server (skrimchat-signaling src/veilAccountRegistry.ts):
 * the Veil PIN, decoy PIN and Veil settings follow you to a new phone.
 * The server only keeps salted hashes of the PINs and limits PIN checks.
 */
import { getSignalingHttpUrl } from './getSignalingUrl';
import { useAuthStore } from '../store/authStore';

function headers(): Record<string, string> {
  const t = useAuthStore.getState().accessToken;
  return { 'Content-Type': 'application/json', ...(t ? { Authorization: `Bearer ${t}` } : {}) };
}

async function call(method: string, path: string, body?: unknown): Promise<{ ok: boolean; status: number; data: any }> {
  const res = await fetch(`${getSignalingHttpUrl()}${path}`, { method, headers: headers(), body: body === undefined ? undefined : JSON.stringify(body) });
  let data: any = null;
  try { data = await res.json(); } catch { /* empty */ }
  return { ok: res.ok && data?.success !== false, status: res.status, data };
}

export interface VeilAccount { hasPin: boolean; hasDecoy: boolean; settings: Record<string, any> | null; settingsUpdatedAt: string | null; veilName: string | null; veilAvatar: string | null; wipeAfterDays: number | null; lastWipedAt: string | null }

export async function getVeilAccount(): Promise<VeilAccount> {
  const r = await call('GET', '/veil/account');
  if (!r.ok) throw new Error(r.data?.error || `GET /veil/account failed: HTTP ${r.status}`);
  return { hasPin: !!r.data.hasPin, hasDecoy: !!r.data.hasDecoy, settings: r.data.settings ?? null, settingsUpdatedAt: r.data.settingsUpdatedAt ?? null, veilName: r.data.veilName ?? null, veilAvatar: r.data.veilAvatar ?? null, wipeAfterDays: typeof r.data.wipeAfterDays === 'number' ? r.data.wipeAfterDays : null, lastWipedAt: r.data.lastWipedAt ?? null };
}

/** 'real' | 'decoy' | null, or 'limited' when there were too many tries. */
export async function verifyVeilPinOnServer(pin: string): Promise<'real' | 'decoy' | null | 'limited'> {
  const r = await call('POST', '/veil/pin/verify', { pin });
  if (r.status === 429) return 'limited';
  if (!r.ok) throw new Error(r.data?.error || `PIN check failed: HTTP ${r.status}`);
  return r.data.match ?? null;
}

export async function saveVeilPinOnServer(pin: string, currentPin?: string): Promise<boolean> {
  return (await call('PUT', '/veil/pin', { pin, ...(currentPin ? { currentPin } : {}) })).ok;
}

export async function saveVeilDecoyPinOnServer(pin: string | null, currentPin?: string): Promise<boolean> {
  return (await call('PUT', '/veil/decoy-pin', { pin, ...(currentPin ? { currentPin } : {}) })).ok;
}

export async function saveVeilSettingsOnServer(settings: Record<string, any>): Promise<string | null> {
  const r = await call('PUT', '/veil/settings', { settings });
  return r.ok ? r.data.settingsUpdatedAt ?? null : null;
}

/**
 * Connect & Veil round 4: your Veil name and built-in avatar (null clears
 * both). Inside Veil, people see these instead of your real profile.
 */
export async function saveVeilIdentityOnServer(name: string | null, avatar: string | null): Promise<{ ok: true; veilName: string | null; veilAvatar: string | null } | { ok: false; message: string }> {
  const r = await call('PUT', '/veil/identity', { name, avatar });
  if (!r.ok) return { ok: false, message: r.status === 429 ? 'Too many changes. Try again in a few minutes.' : (r.data?.error || "Couldn't save your Veil name.") };
  return { ok: true, veilName: r.data.veilName ?? null, veilAvatar: r.data.veilAvatar ?? null, wipeAfterDays: typeof r.data.wipeAfterDays === 'number' ? r.data.wipeAfterDays : null, lastWipedAt: r.data.lastWipedAt ?? null };
}

/** Connect & Veil round 5: Veil was opened with the real PIN or passkey (never the decoy). Restarts the safety-wipe clock. */
export async function markVeilOpenedOnServer(): Promise<void> {
  await call('POST', '/veil/opened').catch(() => { /* offline: the next open counts */ });
}

/** Connect & Veil round 5: safety wipe after 3 / 7 / 14 / 30 days without opening Veil, or off (null). */
export async function saveSafetyWipeOnServer(days: number | null): Promise<boolean> {
  return (await call('PUT', '/veil/safety-wipe', { days })).ok;
}

/** "Clear all Veil data" on the server: ends every Veil chat, cancels invites, deletes waiting messages and the saved PIN/settings. */
export async function clearAllVeilDataOnServer(): Promise<void> {
  const r = await call('DELETE', '/veil-invites/all');
  if (!r.ok) throw new Error(r.data?.error || `Couldn't clear Veil data (HTTP ${r.status})`);
}
