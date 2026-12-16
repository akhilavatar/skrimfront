/**
 * Low round 4 (SET-B16): remembers, per chat, which incoming messages this
 * device already sent a read receipt for, so opening the chat again doesn't
 * send them all a second time. Only message ids are kept (no content), at
 * most the newest 500 per chat.
 */
const KEY_PREFIX = 'skrimchat_read_sent:';
const MAX_IDS = 500;

export function loadSentReadIds(chatId: string): Set<string> {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY_PREFIX + chatId) || '[]');
    return new Set(Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

export function saveSentReadIds(chatId: string, ids: Set<string>): void {
  try {
    localStorage.setItem(KEY_PREFIX + chatId, JSON.stringify([...ids].slice(-MAX_IDS)));
  } catch { /* storage full or blocked: receipts may repeat, nothing else breaks */ }
}
