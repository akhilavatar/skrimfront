/**
 * Group Info → chat hand-off, and Group Info's view of the chat history.
 *
 * Announcements and polls are REAL chat items: an announcement is an
 * end-to-end-encrypted group message flagged `announcement` (only shown as
 * one when its sender is an admin or the owner — every receiver checks);
 * a poll is the chat's real server poll ("poll-start"). Both can only be
 * sent from the chat screen (it holds the live, joined connection), so the
 * Group Info screen queues the action here and opens the chat, which sends
 * it as soon as it has joined the room.
 *
 * Group Info lists them from this device's saved chat history plus its own
 * index (`skrimchat_group_items_<chatId>`, up to 200), so older ones stay.
 */
import type { Message } from '../types';

export type PendingGroupAction =
  | { kind: 'announcement'; text: string }
  | { kind: 'poll'; question: string; options: string[] };

const key = (chatId: string) => `skrimchat_pending_group_action_${chatId}`;

export function queueGroupAction(chatId: string, action: PendingGroupAction): void {
  try { sessionStorage.setItem(key(chatId), JSON.stringify(action)); } catch { /* ignore */ }
}

/** Returns and clears the queued action (each action is sent at most once). */
export function takeGroupAction(chatId: string): PendingGroupAction | null {
  try {
    const raw = sessionStorage.getItem(key(chatId));
    if (!raw) return null;
    sessionStorage.removeItem(key(chatId));
    const a = JSON.parse(raw);
    if (a?.kind === 'announcement' && typeof a.text === 'string' && a.text.trim()) return { kind: 'announcement', text: a.text.trim().slice(0, 2000) };
    if (a?.kind === 'poll' && typeof a.question === 'string' && Array.isArray(a.options)) {
      const options = a.options.map((o: unknown) => String(o).trim()).filter(Boolean).slice(0, 10);
      if (a.question.trim() && options.length >= 2) return { kind: 'poll', question: a.question.trim().slice(0, 300), options };
    }
  } catch { /* ignore */ }
  return null;
}

export function readChatHistory(chatId: string): Message[] {
  try {
    const list = JSON.parse(localStorage.getItem(`skrimchat_messages_${chatId}`) || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

// Group Info keeps its own index of announcements & polls per group, so they
// stay listed after scrolling out of the chat's saved last-100 messages.
const itemsKey = (chatId: string) => `skrimchat_group_items_${chatId}`;
const MAX_ITEMS = 200;

function readItems(chatId: string): Message[] {
  try {
    const list = JSON.parse(localStorage.getItem(itemsKey(chatId)) || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

const isAnnouncement = (m: Message) => m.type === 'text' && !!(m as any).announcement;
const isPoll = (m: Message) => m.type === 'poll' && !!(m as any).poll?.pollId;

/** Called by the chat whenever its messages change: updates the index (newer copies win). */
export function rememberGroupItems(chatId: string, messages: Message[]): void {
  const relevant = messages.filter(m => isAnnouncement(m) || isPoll(m));
  if (!relevant.length) return;
  const byId = new Map<string, Message>(readItems(chatId).map(m => [m.id, m]));
  for (const m of relevant) byId.set(m.id, m);
  const all = Array.from(byId.values())
    .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))
    .slice(-MAX_ITEMS);
  try { localStorage.setItem(itemsKey(chatId), JSON.stringify(all)); } catch { /* ignore */ }
}

/** Index + current history, newest copy of each item, newest first. */
function collect(chatId: string, pick: (m: Message) => boolean): Message[] {
  const byId = new Map<string, Message>();
  for (const m of readItems(chatId)) if (pick(m)) byId.set(m.id, m);
  for (const m of readChatHistory(chatId)) if (pick(m)) byId.set(m.id, m);
  return Array.from(byId.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

/** Real announcements in this chat, newest first. */
export function listAnnouncements(chatId: string): Message[] {
  return collect(chatId, m => isAnnouncement(m) && !m.recalled);
}

/** Real polls in this chat, newest first. */
export function listPolls(chatId: string): Message[] {
  return collect(chatId, isPoll);
}
