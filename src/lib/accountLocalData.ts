/**
 * src/lib/accountLocalData.ts
 *
 * Fix round 4 (PUL-B06, SIG-B05, GAM-B04): data this browser keeps for one
 * account (Pulse drafts and scheduled posts, notifications and their unread
 * count, game levels and mid-level saves, and the other `skrimchat_*`
 * keys) used to be shared by every account on the device, so the next
 * person to sign in saw the last person's drafts and inherited their game
 * levels.
 *
 * Now each account's keys belong to it:
 *  - Signing out puts them away under that account (`skrimchat_acct:<id>:<key>`).
 *  - Signing in brings back that account's own copy, and nothing else.
 *  - If a different account signs in without signing out first, the old
 *    account's keys are put away and the page reloads, so nothing it had in
 *    memory is shown either.
 *
 * Encryption state is left exactly where it is: it belongs to this device's
 * encryption keys. Saved chat messages and the unsent-message outbox are the
 * account's own (CON-B59): they are put away on sign-out like the rest, so
 * the next person on this device can't read them and can't send the last
 * person's queued messages.
 */

const OWNER_KEY = "skrimchat_account_owner";
const STASH_PREFIX = "skrimchat_acct:";
/** The first account seen after this update owns the device copies saved before it (see mediaStorage.ts). */
export const LEGACY_MEDIA_OWNER_KEY = "skrimchat_media_legacy_owner";

/**
 * Kept for whoever uses this device: the Terms accepted before signing in,
 * device settings, and the PIN locks that protect the chat data below (the
 * locks must stay with what they lock).
 */
const DEVICE_KEYS = new Set([
  OWNER_KEY,
  LEGACY_MEDIA_OWNER_KEY,
  "skrimchat_radial_hint_seen",
  "skrimchat_reaction_hint_seen",
  "skrimchat_vibe_language",
  "skrimchat_accepted_terms_v1",
  "skrimchat_terms_accepted",
  "skrimchat_terms_country",
  "skrimchat_locked_chat_ids",
]);

/** Chat, encryption and lock state: not moved here (see the module comment). */
const CHAT_PREFIXES = [
  STASH_PREFIX,
  "skrimchat_e2e_",
  "skrimchat_known_device_ids",
  "skrimchat_inbox_seen",
  "skrimchat_fallback_db_",
  "skrimchat_history_synced_",
  "skrimchat_group_events_cursor_",
  "skrimchat_group_items_",
  "skrimchat_group_reads_",
  "skrimchat_pending_group_action_",
  "skrimchat_vault_",
  "skrimchat_veil_",
  "skrimchat_retention_",
];

/** Game level progress and mid-level saves, e.g. `bubble_progress_v2`, `ludo_save_v1`. */
const GAME_KEY_RE = /^[a-z]+_(progress|save)_v\d+$/;

export function isAccountKey(key: string): boolean {
  if (DEVICE_KEYS.has(key)) return false;
  if (CHAT_PREFIXES.some((p) => key.startsWith(p))) return false;
  // Medium round 6 (ORB-B06): Orbit's settings and blocked list belong to
  // the account too, so the next person on this phone doesn't inherit them.
  // Medium round 11 (SET-B06): chat themes belong to the account too.
  return key.startsWith("skrimchat_") || key.startsWith("orbit_") || key.startsWith("chat_theme_") || GAME_KEY_RE.test(key);
}

function storage(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

function allKeys(s: Storage): string[] {
  const keys: string[] = [];
  for (let i = 0; i < s.length; i++) {
    const k = s.key(i);
    if (k !== null) keys.push(k);
  }
  return keys;
}

const stashKey = (userId: string, key: string) => `${STASH_PREFIX}${userId}:${key}`;

/** Moves every live account key into `userId`'s own store on this device. */
export function stashAccountData(userId: string): void {
  const s = storage();
  if (!s || !userId) return;
  for (const key of allKeys(s).filter(isAccountKey)) {
    const value = s.getItem(key);
    try {
      if (value !== null) s.setItem(stashKey(userId, key), value);
    } catch {
      // Storage full: dropping the key still keeps it from the next account.
    }
    s.removeItem(key);
  }
}

/** Brings back `userId`'s own keys, if this device kept any. */
export function restoreAccountData(userId: string): void {
  const s = storage();
  if (!s || !userId) return;
  const prefix = `${STASH_PREFIX}${userId}:`;
  for (const key of allKeys(s).filter((k) => k.startsWith(prefix))) {
    const value = s.getItem(key);
    try {
      if (value !== null) s.setItem(key.slice(prefix.length), value);
    } catch {
      /* storage full: leave it stashed */
      continue;
    }
    s.removeItem(key);
  }
}

export function getDeviceAccountOwner(): string | null {
  return storage()?.getItem(OWNER_KEY) ?? null;
}

/**
 * Call when an account signs in or a saved session is found, before its
 * screens read anything. Returns true when another account's data was
 * live on this device; the caller should then reload the page so nothing
 * that account had in memory stays on screen.
 */
export function claimDeviceForAccount(userId: string): boolean {
  const s = storage();
  if (!s || !userId) return false;
  const owner = s.getItem(OWNER_KEY);
  if (!s.getItem(LEGACY_MEDIA_OWNER_KEY)) s.setItem(LEGACY_MEDIA_OWNER_KEY, owner || userId);
  if (owner === userId) return false;
  if (owner) stashAccountData(owner);
  restoreAccountData(userId);
  s.setItem(OWNER_KEY, userId);
  return owner !== null;
}

/** Call when `userId` signs out: their keys are put away for their next sign-in. */
export function releaseDeviceFromAccount(userId: string | null | undefined): void {
  const s = storage();
  if (!s) return;
  const owner = s.getItem(OWNER_KEY) || userId || null;
  if (owner) stashAccountData(owner);
  else for (const key of allKeys(s).filter(isAccountKey)) s.removeItem(key);
  s.removeItem(OWNER_KEY);
}
