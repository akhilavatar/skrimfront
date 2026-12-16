/**
 * CON-I09 — per-chat drafts kept on this device. Keys start with
 * `skrimchat_` so sign-out stashes them with the account (accountLocalData).
 * Drafts are plain text the user typed; they never leave the device.
 */
const PREFIX = 'skrimchat_chat_draft_';
export const CHAT_DRAFTS_EVENT = 'skrimchat:chat-drafts-changed';
const MAX_DRAFT_CHARS = 4000;

function store(): Storage | null {
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; }
}

function notify(chatId: string) {
  try {
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(CHAT_DRAFTS_EVENT, { detail: { chatId } }));
  } catch { /* ignore */ }
}

export function getChatDraft(chatId: string | null | undefined): string {
  if (!chatId) return '';
  const s = store();
  if (!s) return '';
  try { return s.getItem(PREFIX + chatId) || ''; } catch { return ''; }
}

/** Saves the draft; an empty or whitespace-only draft removes it. */
export function setChatDraft(chatId: string | null | undefined, text: string): void {
  if (!chatId) return;
  const s = store();
  if (!s) return;
  const prev = getChatDraft(chatId);
  try {
    if (!text || !text.trim()) {
      if (prev) { s.removeItem(PREFIX + chatId); notify(chatId); }
      return;
    }
    const next = text.slice(0, MAX_DRAFT_CHARS);
    if (next === prev) return;
    s.setItem(PREFIX + chatId, next);
    notify(chatId);
  } catch { /* storage full or blocked: drafts are best effort */ }
}

export function clearChatDraft(chatId: string | null | undefined): void {
  setChatDraft(chatId, '');
}

/** One-line preview for the chat list: "Draft: …". */
export function draftPreview(text: string, max = 60): string {
  const oneLine = text.replace(/\s+/g, ' ').trim();
  return oneLine.length > max ? oneLine.slice(0, max - 1) + '…' : oneLine;
}
