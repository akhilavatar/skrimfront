// Improvements round 4 (CON-I23): star a message (an address, a UPI id, a
// ticket) and find it again in a Starred list. Kept on this phone only,
// per signed-in account, like saved posts; the message itself stays
// end-to-end encrypted on the server side.
import { accountScopedKey, getCurrentLocalAccountId } from '../localAccountScope';

export interface StarredMessage {
  chatId: string;
  messageId: string;
  chatName: string;
  senderName: string;
  /** A short copy of what the message said, so the list reads without opening the chat. */
  preview: string;
  starredAt: number;
  sentAt?: number;
}

export const STARRED_LIMIT = 500;
const BASE = 'skrim_starred_messages';
const EVENT = 'skrim_starred_changed';

function storageKey(): string {
  return accountScopedKey(BASE, getCurrentLocalAccountId());
}

export function readStarred(): StarredMessage[] {
  try {
    const raw = localStorage.getItem(storageKey());
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter((s) => s && s.chatId && s.messageId) : [];
  } catch {
    return [];
  }
}

function write(list: StarredMessage[]): void {
  try { localStorage.setItem(storageKey(), JSON.stringify(list.slice(0, STARRED_LIMIT))); } catch { /* storage full */ }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(EVENT));
}

export function isStarred(chatId: string, messageId: string, list = readStarred()): boolean {
  return list.some((s) => s.chatId === chatId && s.messageId === messageId);
}

/** Stars or unstars; returns true when the message is now starred. */
export function toggleStarred(entry: Omit<StarredMessage, 'starredAt'>, now = Date.now()): boolean {
  const list = readStarred();
  if (isStarred(entry.chatId, entry.messageId, list)) {
    write(list.filter((s) => !(s.chatId === entry.chatId && s.messageId === entry.messageId)));
    return false;
  }
  write([{ ...entry, preview: entry.preview.slice(0, 280), starredAt: now }, ...list]);
  return true;
}

export function removeStarred(chatId: string, messageId: string): void {
  write(readStarred().filter((s) => !(s.chatId === chatId && s.messageId === messageId)));
}

export function starredForChat(chatId: string, list = readStarred()): StarredMessage[] {
  return list.filter((s) => s.chatId === chatId);
}

export const STARRED_EVENT = EVENT;

/** What a message shows in the Starred list. */
export function starPreview(m: any): string {
  if (!m) return '';
  if (m.type === 'text') return m.viewOnce ? 'View-once message' : String(m.text || '');
  if (m.type === 'photo') return m.photo?.caption ? `📷 ${m.photo.caption}` : '📷 Photo';
  if (m.type === 'video') return '🎥 Video';
  if (m.type === 'voice') return '🎤 Voice message';
  if (m.type === 'poll') return `📊 ${m.poll?.question || 'Poll'}`;
  if (m.type === 'location') return '📍 Location';
  if (m.type === 'contact_share') return `👤 ${m.contact?.displayName || 'Contact'}`;
  if (m.type === 'file') return `📄 ${m.file?.name || m.fileName || 'File'}`;
  if (m.type === 'image' || m.type === 'gif') return m.type === 'gif' ? 'GIF' : '📷 Photo';
  if (m.type === 'sticker') return 'Sticker';
  if (m.type === 'song') return '🎵 Song';
  return 'Message';
}
