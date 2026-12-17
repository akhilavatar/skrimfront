// Improvements round 4 (CON-I22): when your message was sent, delivered and
// read. The ticks only say the latest state, so this phone notes the time it
// first saw each state change. Kept per account, last 2,000 messages.
import { accountScopedKey, getCurrentLocalAccountId } from '../localAccountScope';

export interface MessageTimes { sentAt?: number; deliveredAt?: number; readAt?: number }

const BASE = 'skrim_message_times';
const MAX_ENTRIES = 2000;
const RANK: Record<string, number> = { sending: 0, queued: 0, failed: 0, sent: 1, delivered: 2, read: 3 };

function key(): string { return accountScopedKey(BASE, getCurrentLocalAccountId()); }

function readAll(): Record<string, MessageTimes> {
  try { return JSON.parse(localStorage.getItem(key()) || '{}') || {}; } catch { return {}; }
}

/** Pure: the times after seeing `status` at `now`. Later states fill earlier ones that were missed. */
export function nextTimes(prev: MessageTimes | undefined, status: string | undefined, now: number, createdAt?: number): MessageTimes {
  const out: MessageTimes = { ...(prev || {}) };
  const rank = RANK[status || ''] ?? 0;
  // An old message first seen already delivered or read: the real time is
  // unknown, so leave it blank rather than show "now".
  const fresh = !!prev || !createdAt || now - createdAt < 2 * 60_000;
  if (rank >= 1 && !out.sentAt) out.sentAt = createdAt || now;
  if (fresh && rank >= 2 && !out.deliveredAt) out.deliveredAt = now;
  if (fresh && rank >= 3 && !out.readAt) out.readAt = now;
  return out;
}

/** Notes state changes for your own messages. Returns true when anything was saved. */
export function recordMessageTimes(messages: { id: string; sender: string; status?: string; createdAt?: number }[], now = Date.now()): boolean {
  const all = readAll();
  let changed = false;
  for (const m of messages) {
    if (m.sender !== 'me' || !m.status) continue;
    const before = all[m.id];
    const after = nextTimes(before, m.status, now, m.createdAt);
    if (!before || before.sentAt !== after.sentAt || before.deliveredAt !== after.deliveredAt || before.readAt !== after.readAt) {
      all[m.id] = after;
      changed = true;
    }
  }
  if (!changed) return false;
  const ids = Object.keys(all);
  if (ids.length > MAX_ENTRIES) {
    ids.sort((x, y) => (all[x].sentAt || 0) - (all[y].sentAt || 0)).slice(0, ids.length - MAX_ENTRIES).forEach((id) => delete all[id]);
  }
  try { localStorage.setItem(key(), JSON.stringify(all)); } catch { /* full */ }
  return true;
}

export function getMessageTimes(messageId: string): MessageTimes {
  return readAll()[messageId] || {};
}
