/**
 * Offline delivery (Part 3) — client for the encrypted inbox
 * (skrimchat-signaling src/inboxRegistry.ts).
 *
 * Every encrypted chat copy for THIS device is also kept on the server
 * until this device confirms ("acks") it. Live copies carry `inboxId`; a
 * chat that opens fetches whatever it missed. Acks are batched.
 * "Seen" ids are remembered locally so a copy that arrives both live and
 * from the inbox (or again after a reload before the ack landed) is only
 * processed once — a second decrypt of the same copy would fail.
 */
import { getSignalingHttpUrl } from './getSignalingUrl';
import { useAuthStore } from '../store/authStore';
import { getMyDeviceId } from './e2e/deviceDirectory';

export interface InboxEntry { inboxId: string; frame: any }

function headers(): Record<string, string> {
  const t = useAuthStore.getState().accessToken;
  return { 'Content-Type': 'application/json', ...(t ? { Authorization: `Bearer ${t}` } : {}) };
}

/** Everything waiting for this device in one chat room, oldest first (all pages). */
export async function fetchInbox(deviceId: string, roomId: string): Promise<InboxEntry[]> {
  const out: InboxEntry[] = [];
  let after: string | undefined;
  for (let page = 0; page < 20; page++) {
    const q = new URLSearchParams({ deviceId, roomId, ...(after ? { after } : {}) });
    const res = await fetch(`${getSignalingHttpUrl()}/inbox?${q}`, { headers: headers() });
    if (!res.ok) throw new Error(`GET /inbox failed: HTTP ${res.status}`);
    const data = await res.json();
    const entries: InboxEntry[] = Array.isArray(data?.entries) ? data.entries : [];
    out.push(...entries);
    if (!data?.more || entries.length === 0) break;
    after = entries[entries.length - 1].inboxId;
  }
  return out;
}

/** {roomId: count} waiting for this device — for "new messages" badges. */
export async function fetchInboxSummary(deviceId: string): Promise<Record<string, number>> {
  const res = await fetch(`${getSignalingHttpUrl()}/inbox/summary?deviceId=${encodeURIComponent(deviceId)}`, { headers: headers() });
  if (!res.ok) throw new Error(`GET /inbox/summary failed: HTTP ${res.status}`);
  return (await res.json())?.rooms || {};
}

// --- seen ids (local) --------------------------------------------------------

const SEEN_KEY = 'skrimchat_inbox_seen_v1';
const SEEN_MAX = 2000;
let seen: string[] | null = null;

function loadSeen(): string[] {
  if (!seen) {
    try { seen = JSON.parse(localStorage.getItem(SEEN_KEY) || '[]'); } catch { seen = []; }
    if (!Array.isArray(seen)) seen = [];
  }
  return seen;
}

export function isInboxSeen(id: string): boolean {
  return loadSeen().includes(String(id));
}

// --- acks (batched) ----------------------------------------------------------

let pending = new Set<string>();
let timer: ReturnType<typeof setTimeout> | null = null;

async function flushAcks(): Promise<void> {
  timer = null;
  const ids = Array.from(pending).slice(0, 500);
  if (!ids.length) return;
  ids.forEach(id => pending.delete(id));
  try {
    // SYS-B04: the server only deletes copies meant for THIS device.
    const deviceId = await getMyDeviceId();
    const res = await fetch(`${getSignalingHttpUrl()}/inbox/ack`, { method: 'POST', headers: headers(), body: JSON.stringify({ ids, deviceId }) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  } catch (err) {
    console.warn('[Inbox] ack failed, will retry:', err);
    ids.forEach(id => pending.add(id));
    if (!timer) timer = setTimeout(flushAcks, 5000);
    return;
  }
  if (pending.size && !timer) timer = setTimeout(flushAcks, 300);
}

/** Marks a copy as processed on this device: remembered locally and acked (batched). */
export function markInboxDone(id: string): void {
  const list = loadSeen();
  const key = String(id);
  if (!list.includes(key)) {
    list.push(key);
    if (list.length > SEEN_MAX) list.splice(0, list.length - SEEN_MAX);
    try { localStorage.setItem(SEEN_KEY, JSON.stringify(list)); } catch { /* ignore */ }
  }
  pending.add(key);
  if (!timer) timer = setTimeout(flushAcks, 800);
}
