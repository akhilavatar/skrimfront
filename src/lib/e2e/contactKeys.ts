/**
 * src/lib/e2e/contactKeys.ts
 *
 * Safety numbers round 1 (Jan 2027): this phone's memory of every contact's
 * device keys ("key memory"), kept in IndexedDB.
 *
 * Before this, a new key for a contact simply started a fresh session with
 * nobody noticing (session.ts heals itself). Now:
 *   - The first time we see someone's devices, we remember their public keys
 *     (trust on first use, like Signal and WhatsApp).
 *   - Later, a device we have never seen, or a known device with different
 *     keys, is recorded as a change. The chat shows a notice (round 3).
 *   - When the user has checked the safety number with that person
 *     ("verified") and a new, unchecked device appears, sending to them is
 *     paused until the user says OK or checks the code again (round 3).
 *
 * Keys come from three places, all checked here:
 *   - GET /devices/:userId (the device list used for every 1:1 send);
 *   - the prekey bundle used to start a session (session.ts, initiator);
 *   - the X3DH header on an incoming first message (session.ts, responder),
 *     which carries the sender device's X25519 identity key.
 *
 * Only PUBLIC keys are stored. Like session.ts, no IndexedDB connection is
 * kept open between calls (tests swap `globalThis.indexedDB` per simulated
 * device). Records are per signed-in account (`configureContactKeysOwner`),
 * so two accounts on one browser never share verified marks.
 */

import { deviceKeyId, normaliseDevices, type DeviceKeys } from "./safetyNumber";

export type KeyChangeKind = "new_device" | "keys_replaced";

export interface KeyChange {
  at: number;
  kind: KeyChangeKind;
  deviceId: string;
  /** Set once the chat has shown a notice for it (round 3). */
  shown?: boolean;
}

export interface StoredDevice {
  deviceId: string;
  /** '' when only learned from a message header (which has no signing key); filled in from the device list later. */
  signingIdentityPublicKey: string;
  identityPublicKey: string;
  firstSeenAt: number;
}

export interface ContactKeyRecord {
  userId: string;
  devices: StoredDevice[];
  /** Key pairs (deviceKeyId) the user confirmed by comparing the safety number. Empty = not verified. */
  verifiedKeyIds: string[];
  verifiedAt?: number;
  /** Newest last, at most MAX_CHANGES. */
  changes: KeyChange[];
  /** Set when a verified contact shows a device that wasn't checked; cleared by OK or a new check. */
  pausedSince?: number;
  /**
   * True once a FULL device list was seen. Until then (a record started from
   * one message header or one bundle) other devices showing up are just
   * learned, not reported as changes: they were probably there all along.
   */
  complete?: boolean;
  updatedAt: number;
}

export type VerificationState = "unverified" | "verified" | "changed";

const DB_NAME = "skrimchat-e2e-contact-keys";
const DB_VERSION = 1;
const STORE = "contacts";
const MAX_CHANGES = 20;
export const CONTACT_KEYS_EVENT = "skrim-contact-keys-changed";
/** Safety numbers round 3: fired when a send to a verified contact was held back. detail: { userId }. */
export const SEND_PAUSED_EVENT = "skrim-send-paused";

let ownerProvider: () => string = () => "";

/** Called once the signed-in user is known (deviceRegistration.ts). */
export function configureContactKeysOwner(provider: () => string): void {
  ownerProvider = provider;
}

function recordKey(userId: string): string {
  return `${ownerProvider() || "_"}|${userId}`;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Failed to open contact keys IndexedDB"));
  });
}

async function loadRaw(userId: string): Promise<ContactKeyRecord | undefined> {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const req = db.transaction(STORE, "readonly").objectStore(STORE).get(recordKey(userId));
      req.onsuccess = () => resolve(req.result as ContactKeyRecord | undefined);
      req.onerror = () => reject(req.error ?? new Error("Failed to read contact keys"));
    });
  } finally {
    db.close();
  }
}

async function saveRaw(record: ContactKeyRecord): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(record, recordKey(record.userId));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("Failed to save contact keys"));
    });
  } finally {
    db.close();
  }
}

function announce(userId: string): void {
  try {
    if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
      window.dispatchEvent(new CustomEvent(CONTACT_KEYS_EVENT, { detail: { userId } }));
    }
  } catch {
    /* no window (tests) */
  }
}

/** One contact's read-modify-write at a time (sends and receives can overlap). */
const queues = new Map<string, Promise<unknown>>();
function serialize<T>(userId: string, fn: () => Promise<T>): Promise<T> {
  const key = recordKey(userId);
  const prior = queues.get(key) || Promise.resolve();
  const next = prior.then(fn, fn);
  queues.set(key, next.catch(() => undefined));
  return next;
}

// -----------------------------------------------------------------------------
// Pure rules (exported for tests)
// -----------------------------------------------------------------------------

export function verificationState(record: ContactKeyRecord | undefined): VerificationState {
  if (!record || record.verifiedKeyIds.length === 0) return "unverified";
  const verified = new Set(record.verifiedKeyIds);
  const current = record.devices.filter((d) => d.signingIdentityPublicKey);
  // A device we only know from a message header (no signing key yet) can't be verified.
  if (record.devices.some((d) => !d.signingIdentityPublicKey)) return "changed";
  return current.every((d) => verified.has(deviceKeyId(d))) ? "verified" : "changed";
}

export interface DiffResult {
  record: ContactKeyRecord;
  changes: KeyChange[];
  firstTime: boolean;
}

/**
 * Compares a full device list with what we remember. Devices that left are
 * dropped quietly (signing out isn't a risk). Pure: returns the new record.
 */
export function diffDeviceList(
  userId: string,
  prev: ContactKeyRecord | undefined,
  incoming: DeviceKeys[],
  now: number,
): DiffResult {
  const list = normaliseDevices(incoming);
  if (!prev) {
    return {
      firstTime: true,
      changes: [],
      record: {
        userId,
        devices: list.map((d) => ({ ...pick(d), firstSeenAt: now })),
        verifiedKeyIds: [],
        changes: [],
        complete: true,
        updatedAt: now,
      },
    };
  }
  const learning = !prev.complete;
  const changes: KeyChange[] = [];
  const devices: StoredDevice[] = [];
  for (const d of list) {
    const old = prev.devices.find((s) => s.deviceId === d.deviceId);
    if (!old) {
      if (!learning) changes.push({ at: now, kind: "new_device", deviceId: d.deviceId });
      devices.push({ ...pick(d), firstSeenAt: now });
    } else if (old.identityPublicKey !== d.identityPublicKey || (old.signingIdentityPublicKey && old.signingIdentityPublicKey !== d.signingIdentityPublicKey)) {
      changes.push({ at: now, kind: "keys_replaced", deviceId: d.deviceId });
      devices.push({ ...pick(d), firstSeenAt: now });
    } else {
      // Same keys (maybe the signing key was unknown until now).
      devices.push({ ...old, signingIdentityPublicKey: d.signingIdentityPublicKey });
    }
  }
  return { firstTime: false, changes, record: applyChanges({ ...prev, devices, complete: true }, changes, now) };
}

/**
 * Checks one device's keys (from a prekey bundle or a message header).
 * `signingIdentityPublicKey` may be missing (headers don't carry it).
 */
export function diffOneDevice(
  userId: string,
  prev: ContactKeyRecord | undefined,
  device: { deviceId: string; identityPublicKey: string; signingIdentityPublicKey?: string },
  now: number,
): DiffResult {
  const entry: StoredDevice = {
    deviceId: device.deviceId,
    signingIdentityPublicKey: device.signingIdentityPublicKey || "",
    identityPublicKey: device.identityPublicKey,
    firstSeenAt: now,
  };
  if (!prev) {
    return { firstTime: true, changes: [], record: { userId, devices: [entry], verifiedKeyIds: [], changes: [], updatedAt: now } };
  }
  const old = prev.devices.find((s) => s.deviceId === device.deviceId);
  let change: KeyChange | null = null;
  let devices = prev.devices;
  if (!old) {
    if (prev.complete) change = { at: now, kind: "new_device", deviceId: device.deviceId };
    devices = [...prev.devices, entry];
  } else if (
    old.identityPublicKey !== device.identityPublicKey ||
    (device.signingIdentityPublicKey && old.signingIdentityPublicKey && old.signingIdentityPublicKey !== device.signingIdentityPublicKey)
  ) {
    change = { at: now, kind: "keys_replaced", deviceId: device.deviceId };
    devices = prev.devices.map((s) => (s.deviceId === device.deviceId ? entry : s));
  } else if (!old.signingIdentityPublicKey && device.signingIdentityPublicKey) {
    devices = prev.devices.map((s) => (s.deviceId === device.deviceId ? { ...s, signingIdentityPublicKey: device.signingIdentityPublicKey! } : s));
  } else {
    return { firstTime: false, changes: [], record: prev };
  }
  const changes = change ? [change] : [];
  return { firstTime: false, changes, record: applyChanges({ ...prev, devices }, changes, now) };
}

function pick(d: DeviceKeys): Omit<StoredDevice, "firstSeenAt"> {
  return { deviceId: d.deviceId, signingIdentityPublicKey: d.signingIdentityPublicKey, identityPublicKey: d.identityPublicKey };
}

function applyChanges(record: ContactKeyRecord, changes: KeyChange[], now: number): ContactKeyRecord {
  const next: ContactKeyRecord = { ...record, updatedAt: now };
  if (changes.length) next.changes = [...record.changes, ...changes].slice(-MAX_CHANGES);
  // Pause only for a contact the user had verified, and only for keys they never checked.
  if (changes.length && record.verifiedKeyIds.length > 0 && verificationState(next) === "changed" && !next.pausedSince) {
    next.pausedSince = now;
  }
  return next;
}

// -----------------------------------------------------------------------------
// Stored operations
// -----------------------------------------------------------------------------

export async function getContactKeys(userId: string): Promise<ContactKeyRecord | undefined> {
  return loadRaw(userId);
}

export async function getContactKeysMany(userIds: string[]): Promise<Map<string, ContactKeyRecord>> {
  const out = new Map<string, ContactKeyRecord>();
  for (const id of userIds) {
    const r = await loadRaw(id).catch(() => undefined);
    if (r) out.set(id, r);
  }
  return out;
}

/** Full device list for a user (GET /devices/:userId). Devices without keys are ignored. */
export function observeDeviceList(userId: string, devices: DeviceKeys[]): Promise<KeyChange[]> {
  if (normaliseDevices(devices).length === 0) return Promise.resolve([]); // older server, or no keys yet: keep what we know
  return serialize(userId, async () => {
    const prev = await loadRaw(userId);
    const { record, changes, firstTime } = diffDeviceList(userId, prev, devices, Date.now());
    if (firstTime || changes.length || JSON.stringify(record.devices) !== JSON.stringify(prev?.devices)) {
      await saveRaw(record);
      if (changes.length || firstTime) announce(userId);
    }
    return changes;
  });
}

/** One device's keys, from a prekey bundle or an incoming message header. */
export function observeDevice(
  userId: string,
  device: { deviceId: string; identityPublicKey: string; signingIdentityPublicKey?: string },
): Promise<KeyChange[]> {
  if (!userId || !device.deviceId || !device.identityPublicKey) return Promise.resolve([]);
  return serialize(userId, async () => {
    const prev = await loadRaw(userId);
    const { record, changes, firstTime } = diffOneDevice(userId, prev, device, Date.now());
    if (record !== prev) await saveRaw(record);
    if (changes.length || firstTime) announce(userId);
    return changes;
  });
}

/** The user compared the safety number and it matched: every current device counts as checked. */
export function markVerified(userId: string, devices: DeviceKeys[]): Promise<void> {
  return serialize(userId, async () => {
    const now = Date.now();
    const prev = await loadRaw(userId);
    const { record } = diffDeviceList(userId, prev, devices, now);
    const keyIds = normaliseDevices(devices).map(deviceKeyId);
    if (keyIds.length === 0) throw new Error("No device keys to verify.");
    await saveRaw({ ...record, verifiedKeyIds: keyIds, verifiedAt: now, pausedSince: undefined, updatedAt: now });
    announce(userId);
  });
}

export function clearVerified(userId: string): Promise<void> {
  return serialize(userId, async () => {
    const prev = await loadRaw(userId);
    if (!prev) return;
    await saveRaw({ ...prev, verifiedKeyIds: [], verifiedAt: undefined, pausedSince: undefined, updatedAt: Date.now() });
    announce(userId);
  });
}

/**
 * "Send anyway": the user accepts the new devices without checking. Like
 * Signal, the contact is no longer marked verified.
 */
export function acknowledgeChange(userId: string): Promise<void> {
  return clearVerified(userId);
}

/** Changes the chat hasn't shown a notice for yet; marks them shown. */
export function takeUnshownChanges(userId: string): Promise<KeyChange[]> {
  return serialize(userId, async () => {
    const prev = await loadRaw(userId);
    if (!prev) return [];
    const unshown = prev.changes.filter((c) => !c.shown);
    if (unshown.length === 0) return [];
    await saveRaw({ ...prev, changes: prev.changes.map((c) => (c.shown ? c : { ...c, shown: true })) });
    return unshown;
  });
}

// -----------------------------------------------------------------------------
// Safety numbers round 3: the pause before sending
// -----------------------------------------------------------------------------

/** True when this contact was verified and now has a device the user never checked (and hasn't said OK to). */
export async function isSendPaused(userId: string): Promise<boolean> {
  const record = await loadRaw(userId).catch(() => undefined);
  return !!record?.pausedSince && verificationState(record) === "changed";
}

export function announceSendPaused(userId: string): void {
  try {
    if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
      window.dispatchEvent(new CustomEvent(SEND_PAUSED_EVENT, { detail: { userId } }));
    }
  } catch {
    /* no window (tests) */
  }
}
