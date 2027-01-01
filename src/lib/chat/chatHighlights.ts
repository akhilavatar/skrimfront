// Connect & Veil round 8: chat highlights. Favourite moments in a 1:1 chat
// that BOTH people see. Adding or removing one is sent to the other person
// (and your other phones) as an end-to-end encrypted chat event, so the
// server never reads it; each phone keeps the list for that chat. Unlike
// "Starred" (only you, this phone), highlights are shared and meant to be
// kept — the opposite of Veil. Highlights stay inside the chat.

export interface ChatHighlight {
  messageId: string;
  preview: string;
  /** Who added it: 'me' or 'them'. */
  addedBy: 'me' | 'them';
  at: number;
}

export interface HighlightEvent {
  kind: 'attachment';
  attachmentType: 'highlight';
  action: 'add' | 'remove';
  messageId: string;
  preview?: string;
}

export const HIGHLIGHTS_EVENT = 'skrim_chat_highlights_changed';
export const MAX_HIGHLIGHTS = 200;
const PREVIEW_MAX = 200;
const key = (chatId: string) => `skrim_highlights_${chatId}`;

export function readHighlights(chatId: string): ChatHighlight[] {
  try {
    const raw = JSON.parse(localStorage.getItem(key(chatId)) || '[]');
    return Array.isArray(raw) ? raw.filter((h) => h && typeof h.messageId === 'string' && typeof h.preview === 'string') : [];
  } catch { return []; }
}

function writeHighlights(chatId: string, list: ChatHighlight[]): void {
  try {
    localStorage.setItem(key(chatId), JSON.stringify(list.slice(-MAX_HIGHLIGHTS)));
    window.dispatchEvent(new CustomEvent(HIGHLIGHTS_EVENT, { detail: { chatId } }));
  } catch { /* storage full */ }
}

/** Pure: the list after one add/remove. Newest last; adding one that's there only refreshes nothing. */
export function applyHighlight(list: ChatHighlight[], ev: { action: 'add' | 'remove'; messageId: string; preview?: string }, addedBy: 'me' | 'them', at: number): ChatHighlight[] {
  const id = String(ev.messageId || '').slice(0, 200);
  if (!id) return list;
  if (ev.action === 'remove') return list.filter((h) => h.messageId !== id);
  if (list.some((h) => h.messageId === id)) return list;
  const preview = String(ev.preview || '').replace(/\s+/g, ' ').trim().slice(0, PREVIEW_MAX) || 'Message';
  return [...list, { messageId: id, preview, addedBy, at }].slice(-MAX_HIGHLIGHTS);
}

/** Saves one add/remove (yours or the other person's) for this chat. */
export function saveHighlightChange(chatId: string, ev: { action: 'add' | 'remove'; messageId: string; preview?: string }, addedBy: 'me' | 'them', at = Date.now()): void {
  const before = readHighlights(chatId);
  const after = applyHighlight(before, ev, addedBy, at);
  if (after !== before) writeHighlights(chatId, after);
}

/** True for a well-formed highlight event read from a decrypted chat message. */
export function isHighlightEvent(p: any): p is HighlightEvent {
  return !!p && p.attachmentType === 'highlight' && (p.action === 'add' || p.action === 'remove') && typeof p.messageId === 'string' && p.messageId.length > 0 && p.messageId.length <= 200;
}

export function buildHighlightEvent(action: 'add' | 'remove', messageId: string, preview?: string): HighlightEvent {
  return { kind: 'attachment', attachmentType: 'highlight', action, messageId, ...(action === 'add' ? { preview: String(preview || '').slice(0, PREVIEW_MAX) } : {}) };
}
