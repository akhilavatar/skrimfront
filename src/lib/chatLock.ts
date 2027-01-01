/**
 * src/lib/chatLock.ts
 *
 * Phase 4b: "secret vault" / per-chat lock. This is a UI-level access
 * control ONLY, layered on top of Phase 3's already-decrypted message
 * state — it decides whether ChatThreadScreen/ConnectScreen are allowed
 * to RENDER a given chat's (already-decrypted) content, nothing more.
 *
 * It is completely separate from src/lib/e2e/keyStorage.ts's real key
 * management: the vault PIN is hashed (PBKDF2) purely so it isn't sitting
 * in localStorage as cleartext, but that hash is used ONLY to verify a PIN
 * attempt here — it is never used to derive, wrap, or gate any X3DH/Double
 * Ratchet key. Keys in keyStorage.ts stay non-extractable in IndexedDB
 * regardless of vault state, and this module never imports from e2e/*.
 *
 * One vault PIN gates every locked chat (mirrors WhatsApp's "Chat Lock":
 * unlocking once unlocks all locked chats for the rest of this browser
 * session). The unlocked flag is deliberately NOT persisted anywhere —
 * reloading the page re-locks everything, since there's no way for this
 * module to know how long a shared/unattended device sits open.
 *
 * Connect & Veil round 1 (Jan 2027): Connect's chat lock is retired. Hidden,
 * locked chats are Veil's job now, so Connect stays the open, social side.
 * `retireChatLock()` runs once: it removes the old PIN and the locked list
 * from this phone, so every locked chat is back in the normal list, and
 * leaves a one-time notice count for the Connect screen. `isChatLocked` and
 * `getLockedChatIds` now always answer "not locked". The PIN helpers stay
 * only for the old gate component.
 */

const PIN_HASH_KEY = 'skrimchat_vault_pin_hash';
const PIN_SALT_KEY = 'skrimchat_vault_pin_salt';
const LOCKED_CHATS_KEY = 'skrimchat_locked_chat_ids';

function bytesToBase64(bytes: ArrayBuffer): string {
  const arr = new Uint8Array(bytes);
  let binary = '';
  for (let i = 0; i < arr.length; i++) binary += String.fromCharCode(arr[i]);
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function hashPin(pin: string, saltB64: string): Promise<string> {
  const salt = base64ToBytes(saltB64);
  const keyMaterial = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 100_000, hash: 'SHA-256' }, keyMaterial, 256);
  return bytesToBase64(bits);
}

export function hasVaultPin(): boolean {
  try {
    return !!localStorage.getItem(PIN_HASH_KEY);
  } catch {
    return false;
  }
}

/** Sets (or replaces) the single vault PIN used to gate every locked chat. */
export async function setVaultPin(pin: string): Promise<void> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const saltB64 = bytesToBase64(salt.buffer);
  const hash = await hashPin(pin, saltB64);
  localStorage.setItem(PIN_SALT_KEY, saltB64);
  localStorage.setItem(PIN_HASH_KEY, hash);
}

export async function verifyVaultPin(pin: string): Promise<boolean> {
  const saltB64 = localStorage.getItem(PIN_SALT_KEY);
  const storedHash = localStorage.getItem(PIN_HASH_KEY);
  if (!saltB64 || !storedHash) return false;
  const hash = await hashPin(pin, saltB64);
  return hash === storedHash;
}

/** Removes the vault PIN entirely and unlocks every chat (there's no PIN left to gate them with). */
export function clearVaultPin(): void {
  localStorage.removeItem(PIN_HASH_KEY);
  localStorage.removeItem(PIN_SALT_KEY);
  localStorage.removeItem(LOCKED_CHATS_KEY);
  lockVaultForSession();
  window.dispatchEvent(new Event('skrimchat_locked_chats_changed'));
}

function readLockedIds(): string[] {
  try {
    const raw = localStorage.getItem(LOCKED_CHATS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeLockedIds(ids: string[]): void {
  localStorage.setItem(LOCKED_CHATS_KEY, JSON.stringify(ids));
  window.dispatchEvent(new Event('skrimchat_locked_chats_changed'));
}

/** Chat lock is retired (round 1), so no Connect chat is ever locked. */
export function isChatLocked(_chatId?: string | null): boolean {
  return false;
}

const LOCK_MOVED_NOTICE_KEY = 'skrimchat_chat_lock_moved_notice';

/**
 * Runs once per phone: removes the old chat-lock PIN and locked list, and
 * remembers how many chats were locked so Connect can say so once.
 * Returns that number (0 when nothing was locked).
 */
export function retireChatLock(): number {
  try {
    const count = readLockedIds().length;
    const hadPin = !!localStorage.getItem(PIN_HASH_KEY);
    if (!count && !hadPin) return 0;
    localStorage.removeItem(PIN_HASH_KEY);
    localStorage.removeItem(PIN_SALT_KEY);
    localStorage.removeItem(LOCKED_CHATS_KEY);
    if (count > 0) localStorage.setItem(LOCK_MOVED_NOTICE_KEY, String(count));
    window.dispatchEvent(new Event('skrimchat_locked_chats_changed'));
    return count;
  } catch {
    return 0;
  }
}

/** The one-time "chat lock moved to Veil" notice: how many chats came back (0 = no notice). Used once. */
export function takeChatLockMovedNotice(): number {
  try {
    const n = Number(localStorage.getItem(LOCK_MOVED_NOTICE_KEY) || '0');
    localStorage.removeItem(LOCK_MOVED_NOTICE_KEY);
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

export function setChatLocked(chatId: string, locked: boolean): void {
  const ids = readLockedIds();
  if (locked && !ids.includes(chatId)) {
    writeLockedIds([...ids, chatId]);
  } else if (!locked && ids.includes(chatId)) {
    writeLockedIds(ids.filter(id => id !== chatId));
  }
}

/** Chat lock is retired (round 1): there are no locked chats. */
export function getLockedChatIds(): string[] {
  return [];
}

// Session-only unlock state — see module doc comment for why this is
// deliberately in-memory only, not persisted.
let vaultUnlocked = false;

export function isVaultUnlockedThisSession(): boolean {
  return vaultUnlocked;
}

export function unlockVaultForSession(): void {
  vaultUnlocked = true;
  window.dispatchEvent(new Event('skrimchat_vault_unlocked'));
}

export function lockVaultForSession(): void {
  vaultUnlocked = false;
  window.dispatchEvent(new Event('skrimchat_vault_locked'));
}
