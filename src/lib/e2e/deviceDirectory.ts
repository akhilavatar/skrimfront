/**
 * src/lib/e2e/deviceDirectory.ts
 *
 * Phase 6: device-roster lookups backing per-device E2E fan-out. Two
 * confirmed real skrimchat-signaling endpoints:
 *   - GET /devices            — caller's OWN devices (JWT-scoped), paginated,
 *                                includes non-active statuses (filter here).
 *   - GET /devices/:userId    — a PEER's devices, active-only already,
 *                                not paginated (server-capped at 100).
 *
 * Deliberately NO time-based caching of the device LISTS: a stale cache
 * would silently widen the "message sent right after a new device
 * registers doesn't reach it" window Phase 6 is explicitly trying to
 * minimize. Only in-flight requests are de-duplicated (never re-issue an
 * identical lookup that's already in flight), so every call gets data at
 * most one network round trip old. This device's OWN deviceId, by
 * contrast, IS safe to cache indefinitely — it never changes once created
 * (see keyStorage.ts's getOrCreateDeviceIdentity doc comment).
 */

import { getSignalingHttpUrl } from "../getSignalingUrl";
import { useAuthStore } from "../../store/authStore";
import { webKeyStorage } from "./keyStorage";
import { shareRecent } from "../shareRecent";
import { observeDeviceList } from "./contactKeys";
import type { DeviceKeys } from "./safetyNumber";

/**
 * FIX (Phase 8 part 2 prep): this used to send `idToken`. skrimchat-signaling's
 * requireJwtAuth verifies the `client_id` claim, which only exists on Cognito
 * ACCESS tokens — an ID token has no `client_id` claim, so every call through
 * this function was failing server-side auth with `invalid_audience` before
 * this fix. Same class of bug as the Phase 10 WS-path fix
 * (getSignalingUrl's `?token=`); this HTTP call site was a known, unfixed gap
 * at the time and is fixed now, alongside the identical fix in
 * deviceRegistration.ts.
 */
function authHeaders(): Record<string, string> {
  const accessToken = useAuthStore.getState().accessToken;
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

let cachedMyDeviceId: string | null = null;

/** This device's own stable deviceId — safe to cache forever, unlike the device LISTS below. */
export async function getMyDeviceId(): Promise<string> {
  if (cachedMyDeviceId) return cachedMyDeviceId;
  const identity = await webKeyStorage.getOrCreateDeviceIdentity();
  cachedMyDeviceId = identity.deviceId;
  return cachedMyDeviceId;
}

const inFlight = new Map<string, Promise<string[]>>();

function dedupe(key: string, fn: () => Promise<string[]>): Promise<string[]> {
  const existing = inFlight.get(key);
  if (existing) return existing;
  const p = fn().finally(() => inFlight.delete(key));
  inFlight.set(key, p);
  return p;
}

interface SelfDevice {
  deviceId: string;
  status: "active" | "revoked" | "deactivated" | string;
}

/**
 * This account's OTHER active devices (excludes the device making the
 * call). Paginated server-side — walks every page defensively (capped at
 * 20 pages / up to 2000 devices) rather than assuming one page covers it.
 */
export async function getMyOtherActiveDeviceIds(): Promise<string[]> {
  return dedupe("self", async () => {
    const myDeviceId = await getMyDeviceId();
    const all: SelfDevice[] = [];
    let page = 1;
    const pageSize = 100;
    for (; page <= 20; page++) {
      const res = await fetch(`${getSignalingHttpUrl()}/devices?page=${page}&pageSize=${pageSize}`, {
        headers: { ...authHeaders() }
      });
      if (!res.ok) throw new Error(`GET /devices failed: HTTP ${res.status}`);
      const data = await res.json();
      const devices: SelfDevice[] = Array.isArray(data.devices) ? data.devices : [];
      all.push(...devices);
      const total = typeof data.total === "number" ? data.total : all.length;
      if (devices.length === 0 || all.length >= total) break;
    }
    return all.filter(d => d.status === "active" && d.deviceId !== myDeviceId).map(d => d.deviceId);
  });
}

interface PeerDeviceEntry {
  deviceId: string;
  signingIdentityPublicKey?: string | null;
  identityPublicKey?: string | null;
}

const inFlightKeys = new Map<string, Promise<DeviceKeys[]>>();

/**
 * Safety numbers round 1: a user's active devices WITH their public keys
 * (GET /devices/:userId returns them since skrimback's safety-numbers
 * round 1). Every call also updates this phone's key memory
 * (contactKeys.ts), so a new or changed device is noticed on the very send
 * that would reach it. Devices without keys (older server) come back with
 * empty key strings and are ignored by the key memory.
 */
export function getPeerDeviceKeys(peerUserId: string): Promise<DeviceKeys[]> {
  const existing = inFlightKeys.get(peerUserId);
  if (existing) return existing;
  const p = (async () => {
    const res = await fetch(`${getSignalingHttpUrl()}/devices/${encodeURIComponent(peerUserId)}`, {
      headers: { ...authHeaders() }
    });
    if (!res.ok) throw new Error(`GET /devices/:userId failed: HTTP ${res.status}`);
    const data = await res.json();
    const raw: PeerDeviceEntry[] = Array.isArray(data.devices) ? data.devices : [];
    const devices: DeviceKeys[] = raw
      .filter(d => d && typeof d.deviceId === "string")
      .map(d => ({
        deviceId: d.deviceId,
        signingIdentityPublicKey: typeof d.signingIdentityPublicKey === "string" ? d.signingIdentityPublicKey : "",
        identityPublicKey: typeof d.identityPublicKey === "string" ? d.identityPublicKey : "",
      }));
    try {
      await observeDeviceList(peerUserId, devices);
    } catch (err) {
      console.warn("[E2E] Could not update key memory for", peerUserId, err);
    }
    return devices;
  })().finally(() => inFlightKeys.delete(peerUserId));
  inFlightKeys.set(peerUserId, p);
  return p;
}

/** A peer's active devices — the server already filters to active-only and caps the list, so this is a single request. */
export async function getPeerActiveDeviceIds(peerUserId: string): Promise<string[]> {
  return dedupe(`peer:${peerUserId}`, async () => {
    const devices = await getPeerDeviceKeys(peerUserId);
    return devices.map(d => d.deviceId);
  });
}

/**
 * Phase 7: session/device security UI. Full per-device metadata for THIS
 * account's own devices (name/type/platform/registered/last-seen/status) —
 * the same GET /devices route getMyOtherActiveDeviceIds already uses, just
 * surfacing the fields that Phase 6 didn't need and so never read. Not
 * deduped through the shared `inFlight` map like the two lookups above:
 * those are internal to the hot send path and keyed to stay cheap under
 * repeated calls, while this is a user-initiated screen load where always
 * getting a fresh network round trip (e.g. right after a revoke) matters
 * more than de-duplication.
 */
export interface DeviceRecord {
  deviceId: string;
  deviceName: string;
  deviceType: string;
  platform: string;
  registeredAt: string;
  lastSeenAt: string;
  status: "active" | "revoked" | "deactivated" | string;
}

const sharedDeviceList = shareRecent(fetchMyDevices);

/** All of this account's devices. Calls close together share one request (SET-B17). */
export function listMyDevices(): Promise<DeviceRecord[]> {
  return sharedDeviceList.get();
}

async function fetchMyDevices(): Promise<DeviceRecord[]> {
  const all: DeviceRecord[] = [];
  let page = 1;
  const pageSize = 100;
  for (; page <= 20; page++) {
    const res = await fetch(`${getSignalingHttpUrl()}/devices?page=${page}&pageSize=${pageSize}`, {
      headers: { ...authHeaders() }
    });
    if (!res.ok) throw new Error(`GET /devices failed: HTTP ${res.status}`);
    const data = await res.json();
    const devices: DeviceRecord[] = Array.isArray(data.devices) ? data.devices : [];
    all.push(...devices);
    const total = typeof data.total === "number" ? data.total : all.length;
    if (devices.length === 0 || all.length >= total) break;
  }
  return all;
}

/**
 * Phase 7: revokes one of THIS account's own devices via the confirmed-real
 * POST /devices/revoke (src/keyRegistry.ts in skrimchat-signaling, E1 work).
 * The server derives the acting user from the JWT, not from the `userId`
 * field below — but `deviceRevokeSchema` still requires that field to be
 * present and syntactically valid to pass validation, so it's sent anyway.
 *
 * KNOWN GAP (verified against the signaling source, not assumed): this only
 * flips the device's DB status to "revoked", which future fan-out lookups
 * (this file's own getMyOtherActiveDeviceIds/getPeerActiveDeviceIds) then
 * filter out. It does NOT close that device's live WebSocket connection,
 * invalidate its JWT, or purge its Double Ratchet/prekey material — the WS
 * relay layer never checks device status (see server.ts's resolveDeviceId
 * doc comment: "Not a security boundary"), and auth/revocation.ts's
 * TokenRevocationChecker is still a Phase-1 no-op. A revoked device that is
 * still connected keeps working until its session naturally ends. Fixing
 * that requires signaling-repo changes and is out of this phase's scope.
 */
export async function revokeDevice(deviceId: string, reason?: string): Promise<void> {
  const authUser = useAuthStore.getState().user;
  const userId = authUser?.id || authUser?.username || "me";
  const res = await fetch(`${getSignalingHttpUrl()}/devices/revoke`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ userId, deviceId, reason }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data?.error || `POST /devices/revoke failed: HTTP ${res.status}`);
  }  sharedDeviceList.clear();
}

// -----------------------------------------------------------------------------
// Group messages Part 2: every member's active devices in one request
// (POST /devices/lookup), cached briefly so a burst of group messages doesn't
// re-ask each time. A device added in the last few seconds may miss a
// message — acceptable for a live-only chat, and far better than one HTTP
// call per member per message.
// -----------------------------------------------------------------------------

const DEVICE_CACHE_MS = 30_000;
const deviceCache = new Map<string, { ids: string[]; at: number }>();

/** Clears cached device lists (e.g. after a decrypt failure suggests a device changed). */
export function forgetCachedDevices(userId?: string): void {
  if (userId) deviceCache.delete(userId);
  else deviceCache.clear();
}

export async function lookupActiveDeviceIds(userIds: string[]): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>();
  const now = Date.now();
  const missing: string[] = [];
  for (const id of Array.from(new Set(userIds))) {
    const hit = deviceCache.get(id);
    if (hit && now - hit.at < DEVICE_CACHE_MS) out.set(id, hit.ids);
    else missing.push(id);
  }
  for (let i = 0; i < missing.length; i += 256) {
    const chunk = missing.slice(i, i + 256);
    const res = await fetch(`${getSignalingHttpUrl()}/devices/lookup`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({ userIds: chunk }),
    });
    if (!res.ok) throw new Error(`POST /devices/lookup failed: HTTP ${res.status}`);
    const data = await res.json();
    const devices: Record<string, string[]> = data?.devices || {};
    for (const id of chunk) {
      const ids = Array.isArray(devices[id]) ? devices[id] : [];
      deviceCache.set(id, { ids, at: Date.now() });
      out.set(id, ids);
    }
  }
  return out;
}

/**
 * Devices & Sessions: tell the server this device was used just now (once
 * per app open), so "Last seen" is real and unused devices get retired.
 * Best effort — never throws.
 */
export async function markThisDeviceSeen(): Promise<void> {
  try {
    const base = getSignalingHttpUrl();
    if (!base) return;
    const deviceId = await getMyDeviceId();
    await fetch(`${base}/devices/me/seen`, {
      method: "POST",
      headers: { ...authHeaders(), "Content-Type": "application/json" },
      body: JSON.stringify({ deviceId }),
    });
  } catch {
    /* ignore */
  }
}
