/**
 * src/lib/chatLocalMarks.ts
 *
 * Small per-chat lists this device keeps for the signed-in account:
 *  - "Delete for me" ids (CON-B51): a deleted message stays gone even after
 *    a reload or a history sync brings it back.
 *  - Pinned message ids (CON-B47): pins survive a reload, and the pin bar
 *    always shows the message's current text (so a recalled or edited
 *    message isn't shown with its old words).
 * Both keys start with `skrimchat_`, so they move with the account on
 * sign-out (see accountLocalData.ts).
 */

const DELETED_PREFIX = 'skrimchat_deleted_for_me_';
const PINNED_PREFIX = 'skrimchat_pinned_ids_';
const MAX_IDS = 500;

function readIds(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function writeIds(key: string, ids: string[]): void {
  try {
    if (ids.length === 0) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(ids.slice(-MAX_IDS)));
  } catch {
    /* storage full or blocked: the in-memory state still applies */
  }
}

export function getDeletedForMe(chatId: string): Set<string> {
  return new Set(readIds(DELETED_PREFIX + chatId));
}

export function markDeletedForMe(chatId: string, messageId: string): void {
  const ids = readIds(DELETED_PREFIX + chatId);
  if (!ids.includes(messageId)) writeIds(DELETED_PREFIX + chatId, [...ids, messageId]);
}

export function getPinnedIds(chatId: string): string[] {
  return readIds(PINNED_PREFIX + chatId);
}

export function setPinnedIds(chatId: string, ids: string[]): void {
  writeIds(PINNED_PREFIX + chatId, Array.from(new Set(ids)));
}
