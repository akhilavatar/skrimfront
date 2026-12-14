/**
 * src/lib/messageOutbox.ts
 *
 * Phase 4d: local persistence for two kinds of not-yet-delivered messages:
 *  - "offline": composed while the chat socket was disconnected, waiting
 *    to flush on reconnect, in original (createdAt) order.
 *  - "scheduled": composed now, meant to fire at a future time.
 *
 * This module ONLY persists queue records (localStorage, mirrors
 * chatFolders.ts/chatLock.ts's pattern) — it does not encrypt or send
 * anything itself. Actual encryption (via src/lib/e2e/session.ts) and
 * ws.send() happen in ChatThreadScreen.tsx at ACTUAL flush/fire time,
 * against whatever the current Double Ratchet state is then — never at
 * compose/enqueue time. See sessionSendLock.ts for why every flush must
 * be serialized per session.
 */

export interface OutboxItem {
  id: string;
  chatId: string;
  peerUserId: string;
  isGroupChat: boolean;
  text: string;
  viewOnce: boolean;
  kind: 'offline' | 'scheduled';
  scheduledFor?: number; // epoch ms, only meaningful for kind === 'scheduled'
  createdAt: number;
  // Ties an 'offline' item back to the optimistic Message already shown in
  // the thread (status 'queued') so flushing updates it in place instead
  // of appending a duplicate. 'scheduled' items have no visible Message
  // until they actually fire.
  localMessageId?: string;
}

const OUTBOX_KEY = 'skrimchat_message_outbox';
export const MESSAGE_OUTBOX_CHANGED_EVENT = 'skrimchat_message_outbox_changed';

function readAll(): OutboxItem[] {
  try {
    const raw = localStorage.getItem(OUTBOX_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeAll(items: OutboxItem[]): void {
  localStorage.setItem(OUTBOX_KEY, JSON.stringify(items));
  window.dispatchEvent(new Event(MESSAGE_OUTBOX_CHANGED_EVENT));
}

export function getOutboxForChat(chatId: string): OutboxItem[] {
  return readAll().filter(i => i.chatId === chatId);
}

function newId(): string {
  return `outbox_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
}

export function enqueueOffline(item: Omit<OutboxItem, 'id' | 'kind' | 'createdAt'>): OutboxItem {
  const entry: OutboxItem = { ...item, id: newId(), kind: 'offline', createdAt: Date.now() };
  writeAll([...readAll(), entry]);
  return entry;
}

export function enqueueScheduled(item: Omit<OutboxItem, 'id' | 'kind' | 'createdAt'> & { scheduledFor: number }): OutboxItem {
  const entry: OutboxItem = { ...item, id: newId(), kind: 'scheduled', createdAt: Date.now() };
  writeAll([...readAll(), entry]);
  return entry;
}

export function removeOutboxItem(id: string): void {
  writeAll(readAll().filter(i => i.id !== id));
}

/** Edits a scheduled item's text and/or fire time before it has fired. */
export function updateScheduledItem(id: string, updates: { text?: string; scheduledFor?: number }): void {
  writeAll(readAll().map(i => (i.id === id ? { ...i, ...updates } : i)));
}
