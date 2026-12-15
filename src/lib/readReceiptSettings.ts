/**
 * src/lib/readReceiptSettings.ts
 *
 * Phase 4e: per-chat override for whether THIS device sends real
 * "message-read" receipts to the peer in a given chat. The global default
 * lives in settingsStore.ts (readReceiptsEnabled); this module only tracks
 * chats that explicitly deviate from it. Absence of an entry means "use
 * the global default" — mirrors chatLock.ts/chatFolders.ts's localStorage
 * + change-event pattern.
 */

const OVERRIDES_KEY = 'skrimchat_read_receipt_overrides';
export const READ_RECEIPT_OVERRIDES_CHANGED_EVENT = 'skrimchat_read_receipt_overrides_changed';

function readAll(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(OVERRIDES_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeAll(map: Record<string, boolean>): void {
  localStorage.setItem(OVERRIDES_KEY, JSON.stringify(map));
  window.dispatchEvent(new Event(READ_RECEIPT_OVERRIDES_CHANGED_EVENT));
}

/** Medium round 11 (SET-B06): every per-chat choice, for saving to the account. */
export function getAllReadReceiptOverrides(): Record<string, boolean> {
  return readAll();
}

/** Puts the account's saved per-chat choices on this phone (no change event, so it isn't sent back). */
export function replaceAllReadReceiptOverrides(map: Record<string, boolean>): void {
  try { localStorage.setItem(OVERRIDES_KEY, JSON.stringify(map)); } catch { /* storage unavailable */ }
}

/** null means "no override — use the global default". */
export function getChatReadReceiptOverride(chatId?: string | null): boolean | null {
  if (!chatId) return null;
  const map = readAll();
  return chatId in map ? map[chatId] : null;
}

export function setChatReadReceiptOverride(chatId: string, value: boolean | null): void {
  const map = readAll();
  if (value === null) {
    delete map[chatId];
  } else {
    map[chatId] = value;
  }
  writeAll(map);
}

export function isReadReceiptsEnabledForChat(chatId: string | undefined | null, globalDefault: boolean): boolean {
  const override = getChatReadReceiptOverride(chatId);
  return override === null ? globalDefault : override;
}
