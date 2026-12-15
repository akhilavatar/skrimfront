import { verifyVeilPinOnServer, saveVeilPinOnServer, saveVeilDecoyPinOnServer, getVeilAccount } from './veilAccountApi';
/**
 * src/lib/veilLock.ts
 *
 * Veil's own PIN gate — decided device-local, matching chatLock.ts's
 * existing "secret vault" pattern (PBKDF2-hashed PIN, session-only unlock
 * state) rather than any server-side verification. Reasoning: this PIN
 * exists to stop someone who has physical access to an already-logged-in
 * device from seeing WHO has messaged this account in Veil — it is a UI
 * privacy gate on top of an account that's already authenticated (real
 * auth is Cognito, handled elsewhere), not a second real auth boundary.
 * A server round-trip would add latency and a network dependency to what
 * is fundamentally "is the person holding this unlocked phone allowed to
 * see this list" — a question only the device itself needs to answer.
 * Kept as its OWN module/storage (not a shared vault with chatLock.ts)
 * since Veil is a conceptually separate secret surface from the main
 * app's per-chat lock, even though the underlying hashing mechanism is
 * intentionally identical.
 *
 * Unlike chatLock.ts (one PIN gates every locked chat), Veil supports an
 * optional SECOND "decoy" PIN — the pre-existing VeilAuthScreen.tsx UI
 * already had a full decoy-mode concept wired through (onSuccess(isDecoy)),
 * previously backed by a hardcoded plaintext comparison
 * ("111111"/"000000"). This module makes both PINs real, hashed the same
 * way, and distinguishable on verify.
 */

const REAL_PIN_HASH_KEY = 'skrimchat_veil_pin_hash';
const REAL_PIN_SALT_KEY = 'skrimchat_veil_pin_salt';
const DECOY_PIN_HASH_KEY = 'skrimchat_veil_decoy_pin_hash';
const DECOY_PIN_SALT_KEY = 'skrimchat_veil_decoy_pin_salt';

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

export function hasVeilPin(): boolean {
  try {
    return !!localStorage.getItem(REAL_PIN_HASH_KEY);
  } catch {
    return false;
  }
}

export function hasVeilDecoyPin(): boolean {
  try {
    return !!localStorage.getItem(DECOY_PIN_HASH_KEY);
  } catch {
    return false;
  }
}

// The real PIN last entered correctly in this session (memory only, never
// stored) — the server needs it to allow changing the PIN or decoy PIN.
let lastVerifiedRealPin: string | null = null;

async function storeRealPinLocally(pin: string): Promise<void> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const saltB64 = bytesToBase64(salt.buffer);
  const hash = await hashPin(pin, saltB64);
  localStorage.setItem(REAL_PIN_SALT_KEY, saltB64);
  localStorage.setItem(REAL_PIN_HASH_KEY, hash);
}

async function storeDecoyPinLocally(pin: string): Promise<void> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const saltB64 = bytesToBase64(salt.buffer);
  const hash = await hashPin(pin, saltB64);
  localStorage.setItem(DECOY_PIN_SALT_KEY, saltB64);
  localStorage.setItem(DECOY_PIN_HASH_KEY, hash);
}

/** Sets (or replaces) Veil's real PIN — on this phone and on your account (so a new phone can use it). */
export async function setVeilPin(pin: string): Promise<void> {
  await storeRealPinLocally(pin);
  const current = lastVerifiedRealPin && lastVerifiedRealPin !== pin ? lastVerifiedRealPin : undefined;
  lastVerifiedRealPin = pin;
  saveVeilPinOnServer(pin, current).catch((err) => console.warn('[Veil] Could not save PIN to your account', err));
}

/** Sets (or replaces) Veil's optional decoy PIN. Pass null to remove it. */
export async function setVeilDecoyPin(pin: string | null): Promise<void> {
  if (pin === null) {
    localStorage.removeItem(DECOY_PIN_HASH_KEY);
    localStorage.removeItem(DECOY_PIN_SALT_KEY);
  } else {
    await storeDecoyPinLocally(pin);
  }
  saveVeilDecoyPinOnServer(pin, lastVerifiedRealPin ?? undefined).catch((err) => console.warn('[Veil] Could not save decoy PIN to your account', err));
}

export type VeilPinVerifyResult = 'real' | 'decoy' | 'invalid';

/**
 * Verifies a PIN attempt: on this phone first, then (if it doesn't match
 * here, e.g. a new phone or a PIN changed on another phone) against your
 * account. A match from the account is then remembered on this phone.
 * A correct PIN that your account doesn't have yet is uploaded.
 */
export async function verifyVeilPin(pin: string): Promise<VeilPinVerifyResult> {
  const local = await verifyVeilPinLocally(pin);
  if (local !== 'invalid') {
    if (local === 'real') lastVerifiedRealPin = pin;
    void uploadIfMissing(pin, local);
    return local;
  }
  try {
    const remote = await verifyVeilPinOnServer(pin);
    if (remote === 'real') {
      await storeRealPinLocally(pin);
      lastVerifiedRealPin = pin;
      return 'real';
    }
    if (remote === 'decoy') {
      await storeDecoyPinLocally(pin);
      return 'decoy';
    }
  } catch {
    // offline — the answer on this phone stands
  }
  return 'invalid';
}

async function uploadIfMissing(pin: string, kind: 'real' | 'decoy'): Promise<void> {
  try {
    const acc = await getVeilAccount();
    if (kind === 'real' && !acc.hasPin) await saveVeilPinOnServer(pin);
    if (kind === 'decoy' && acc.hasPin && !acc.hasDecoy) await saveVeilDecoyPinOnServer(pin, lastVerifiedRealPin ?? undefined);
  } catch {
    // try again next unlock
  }
}

async function verifyVeilPinLocally(pin: string): Promise<VeilPinVerifyResult> {
  const realSalt = localStorage.getItem(REAL_PIN_SALT_KEY);
  const realHash = localStorage.getItem(REAL_PIN_HASH_KEY);
  if (realSalt && realHash) {
    const hash = await hashPin(pin, realSalt);
    if (hash === realHash) return 'real';
  }

  const decoySalt = localStorage.getItem(DECOY_PIN_SALT_KEY);
  const decoyHash = localStorage.getItem(DECOY_PIN_HASH_KEY);
  if (decoySalt && decoyHash) {
    const hash = await hashPin(pin, decoySalt);
    if (hash === decoyHash) return 'decoy';
  }

  return 'invalid';
}

/** Removes both PINs entirely (used if the user resets/disables Veil setup). */
export function clearVeilPins(): void {
  localStorage.removeItem(REAL_PIN_HASH_KEY);
  localStorage.removeItem(REAL_PIN_SALT_KEY);
  localStorage.removeItem(DECOY_PIN_HASH_KEY);
  localStorage.removeItem(DECOY_PIN_SALT_KEY);
  lastVerifiedRealPin = null;
  lockVeilForSession();
}

// Session-only unlock state, same rationale as chatLock.ts: reloading the
// page re-locks Veil, since there's no way for this module to know how
// long a shared/unattended device sits open.
let veilUnlocked = false;

export function isVeilUnlockedThisSession(): boolean {
  return veilUnlocked;
}

export function unlockVeilForSession(): void {
  veilUnlocked = true;
  window.dispatchEvent(new Event('skrimchat_veil_unlocked'));
}

export function lockVeilForSession(): void {
  veilUnlocked = false;
  window.dispatchEvent(new Event('skrimchat_veil_locked'));
}

// A panic lock in one tab locks Veil in every other open tab of this app too.
const VEIL_TAB_CHANNEL = 'skrimchat_veil';
let veilTabChannel: BroadcastChannel | null = null;

function getVeilTabChannel(): BroadcastChannel | null {
  if (veilTabChannel) return veilTabChannel;
  try {
    if (typeof BroadcastChannel === 'undefined') return null;
    veilTabChannel = new BroadcastChannel(VEIL_TAB_CHANNEL);
    veilTabChannel.onmessage = (e: MessageEvent) => {
      if (e.data?.type !== 'panic-lock') return;
      lockVeilForSession();
      window.dispatchEvent(new CustomEvent('veil_lock', { detail: { type: 'panic' } }));
    };
    return veilTabChannel;
  } catch {
    return null;
  }
}

/** Tells every other open tab to lock Veil now (this tab locks itself). */
export function broadcastVeilPanicLock(): void {
  try { getVeilTabChannel()?.postMessage({ type: 'panic-lock' }); } catch { /* ignore */ }
}

/** Starts listening for panic locks from other tabs (call once at app start). */
export function listenForVeilPanicLockFromOtherTabs(): void {
  getVeilTabChannel();
}

// Round 13 (VEL-B01): wrong-PIN tries and the lockout used to live only in
// the PIN screen's own state, so closing the screen or reloading the page
// gave unlimited tries. They are now kept on this device. Each lockout in
// a row lasts twice as long as the last one (5 minutes, then 10, up to an
// hour); a correct PIN clears it all.
export const VEIL_MAX_PIN_ATTEMPTS = 3;
const VEIL_LOCKOUT_BASE_SECONDS = 300;
const VEIL_LOCKOUT_MAX_SECONDS = 3600;
const PIN_FAILURES_KEY = 'skrimchat_veil_pin_failures';

type KeyValueStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

interface PinFailureState {
  attempts: number;
  lockouts: number;
  lockedUntil: number;
}

function defaultStore(): KeyValueStore | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

function readFailures(store: KeyValueStore | null): PinFailureState {
  const empty = { attempts: 0, lockouts: 0, lockedUntil: 0 };
  try {
    const raw = store?.getItem(PIN_FAILURES_KEY);
    if (!raw) return empty;
    const p = JSON.parse(raw);
    return {
      attempts: Number.isFinite(p.attempts) ? p.attempts : 0,
      lockouts: Number.isFinite(p.lockouts) ? p.lockouts : 0,
      lockedUntil: Number.isFinite(p.lockedUntil) ? p.lockedUntil : 0,
    };
  } catch {
    return empty;
  }
}

function writeFailures(store: KeyValueStore | null, state: PinFailureState): void {
  try {
    store?.setItem(PIN_FAILURES_KEY, JSON.stringify(state));
  } catch {
    // storage full or blocked: the in-screen count still applies
  }
}

export interface VeilPinLockoutState {
  /** Wrong tries since the last lockout ended. */
  attemptsUsed: number;
  /** Seconds left in the current lockout, 0 when not locked. */
  secondsLeft: number;
}

export function getVeilPinLockout(now = Date.now(), store: KeyValueStore | null = defaultStore()): VeilPinLockoutState {
  const s = readFailures(store);
  const secondsLeft = s.lockedUntil > now ? Math.ceil((s.lockedUntil - now) / 1000) : 0;
  return { attemptsUsed: secondsLeft > 0 ? 0 : s.attempts, secondsLeft };
}

/** Records one wrong PIN and starts a lockout on the last allowed try. */
export function recordVeilPinFailure(now = Date.now(), store: KeyValueStore | null = defaultStore()): VeilPinLockoutState {
  const s = readFailures(store);
  if (s.lockedUntil > now) return getVeilPinLockout(now, store);
  const attempts = s.attempts + 1;
  if (attempts >= VEIL_MAX_PIN_ATTEMPTS) {
    const seconds = Math.min(VEIL_LOCKOUT_BASE_SECONDS * 2 ** s.lockouts, VEIL_LOCKOUT_MAX_SECONDS);
    writeFailures(store, { attempts: 0, lockouts: s.lockouts + 1, lockedUntil: now + seconds * 1000 });
  } else {
    writeFailures(store, { attempts, lockouts: s.lockouts, lockedUntil: 0 });
  }
  return getVeilPinLockout(now, store);
}

export function clearVeilPinFailures(store: KeyValueStore | null = defaultStore()): void {
  try {
    store?.removeItem(PIN_FAILURES_KEY);
  } catch {
    // nothing to clear
  }
}
