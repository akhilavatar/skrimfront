/**
 * src/lib/e2e/senderKeys.ts
 *
 * Encryption Phase E3 — Group End-to-End Encryption via the Signal Sender
 * Keys design (as used in Signal/WhatsApp group messaging), for groups of
 * 3-500 members. Scope: Sender Keys only — no MLS, no call/media
 * encryption, no insertable streams, no live-streaming encryption (later
 * phases).
 *
 * ============================================================
 * The Sender Keys design, and how each piece below implements it:
 * ============================================================
 *   1. Each device generates its OWN Sender Key for a group
 *      (`generateSenderKey`): an Ed25519 SIGNING keypair (authenticates
 *      every message this device sends to the group — see point 4 below
 *      for why this is NON-NEGOTIABLE even though AES-GCM already
 *      authenticates each ciphertext) plus an initial CHAIN KEY (an
 *      HMAC-typed symmetric secret that ratchets forward — see point 3).
 *   2. That Sender Key is DISTRIBUTED to every other member+device
 *      individually (`distributeSenderKey`), each copy encrypted via that
 *      specific pairwise 1:1 Double Ratchet session (Encryption Phase
 *      E2's session.ts — reused exactly as instructed, no separate
 *      pairwise encryption path built here) before being sent to
 *      skrimchat-signaling's `POST /groups/:groupId/sender-keys` (which
 *      only ever sees the resulting ciphertext — see that repo's
 *      groupKeyRegistry.ts).
 *   3. Group messages are encrypted ONCE per sender (`encryptGroupMessage`)
 *      by advancing that sender's own chain key one step (deriving a
 *      fresh, never-reused message key) and AES-256-GCM-encrypting with
 *      it — the same ciphertext is broadcast to the whole group via
 *      whatever transport the app already uses for group messages (not
 *      built or modified here).
 *   4. Every recipient decrypts (`decryptGroupMessage`) using the SAME
 *      sender's ADOPTED chain key (from step 2), advancing/deriving
 *      forward to the message's stated chain position — WHY THE Ed25519
 *      SIGNATURE MATTERS: unlike a 1:1 Double Ratchet session (where only
 *      two parties ever know the shared secret), a Sender Key's chain key
 *      is known to EVERY recipient in the group. AES-GCM's tag alone
 *      proves "this ciphertext wasn't tampered with by someone who
 *      DOESN'T have the chain key" — it does NOT prove "this message
 *      really came from the claimed sender," because any OTHER group
 *      member who has adopted that same chain key could, in principle,
 *      derive a valid message key at some chain position themselves.
 *      The Ed25519 signature (verified with the sender's DISTRIBUTED
 *      PUBLIC signing key, never their private key) is what actually
 *      proves sender authenticity — this is exactly why Signal's real
 *      Sender Keys design signs every message, not just relying on
 *      AES-GCM's own tag. This module follows that design exactly rather
 *      than treating the two as interchangeable.
 *
 * ============================================================
 * Web Crypto primitive vs. orchestration split
 * ============================================================
 *   - CRYPTOGRAPHIC: Ed25519 keypair generation/signing/verification,
 *     HKDF-based initial chain-key derivation, the HMAC-based chain
 *     ratchet (`advanceChainKey`), and AES-256-GCM encrypt/decrypt are all
 *     real Web Crypto API calls.
 *   - ORCHESTRATION (non-cryptographic): IndexedDB persistence of own/
 *     adopted Sender Key records; building/parsing the distribution
 *     payload and the `GroupMessageEnvelope`; the skipped-position map for
 *     out-of-order delivery; HTTP calls to skrimchat-signaling's
 *     `/groups/:groupId/sender-keys` and `/groups/:groupId/rekey` routes.
 *
 * ============================================================
 * Non-extractability — where deriveKey is used vs. the one documented
 * exception (same category of exception as Encryption Phase E2's
 * doubleRatchet.ts, reused here for the identical underlying reason)
 * ============================================================
 *   - The INITIAL chain key is derived via `deriveKey` chaining from
 *     fresh random bytes (imported as an "HKDF" key) directly into a
 *     non-extractable `"HMAC"`-typed CryptoKey — no raw chain-key bytes
 *     ever exist in JS-visible form for LOCAL use.
 *   - EXCEPTION: the chain ratchet step (`advanceChainKey`, this file's
 *     equivalent of the Double Ratchet's `KDF_CK`) uses
 *     `crypto.subtle.sign({name:"HMAC"}, ...)`, which always yields raw
 *     output — there is no `deriveKey` variant of a MAC "sign" operation
 *     in the Web Crypto API. Both outputs are immediately re-wrapped: the
 *     next chain key is re-imported as a non-extractable HMAC key, and the
 *     message-key SEED is immediately imported as a non-extractable
 *     "HKDF" key and `deriveKey`-chained directly into a non-extractable
 *     AES-256-GCM key (never touching raw bytes for the actual message
 *     key at all). See doubleRatchet.ts's `kdfChainKey` for the identical
 *     reasoning applied to the Double Ratchet's own symmetric chain.
 *   - DISTRIBUTION IS THE ONE GENUINE EXCEPTION THIS FILE ADDS: a Sender
 *     Key's chain key must become known to every OTHER member's device —
 *     unlike Double Ratchet key material (which is never transmitted,
 *     only its ECDH/HKDF DERIVATIVES are), the actual chain-key seed IS
 *     the thing being distributed. So the seed is generated as raw random
 *     bytes (`crypto.getRandomValues`), used to build the distribution
 *     payload (base64, encrypted via session.ts before it ever leaves the
 *     device), AND separately imported into the non-extractable local
 *     operating chain key described above. This is not a shortcut: there
 *     is no way to distribute a symmetric secret to other parties via
 *     Web Crypto's non-extractable-key abstractions — the secret has to
 *     exist in transmittable form at least once, by the nature of what
 *     Sender Keys distribution IS.
 *
 * ============================================================
 * Replay / out-of-order handling
 * ============================================================
 * Each adopted Sender Key tracks `nextPosition` (the position its current
 * chain key corresponds to) and a bounded (`MAX_SKIP`) map of
 * already-derived-but-unconsumed message keys for positions received out
 * of order — structurally identical to Encryption Phase E2's Double
 * Ratchet skipped-message-key handling, simplified for a single
 * forward-only chain (no bidirectional DH ratchet here). A position
 * strictly less than `nextPosition` that ISN'T in the skipped map was
 * already consumed and can never be reused (the chain only advances
 * forward) — decryptGroupMessage rejects it as a replay.
 */

import { encryptMessage, decryptMessage, initiateSession } from "./session.js";
import { webKeyStorage } from "./keyStorage.js";
import { bytesToBase64, base64ToBytes, utf8ToBytes, bytesToUtf8 } from "./codec.js";

/**
 * Re-exported (not re-implemented) purely so a multi-party test importing
 * these FROM THIS FILE is guaranteed to get the exact same session.ts
 * module instance this file's own `initiateSession`/`encryptMessage`/
 * `decryptMessage` calls use internally — see session.ts's doc comment on
 * `__exportSessionInMemoryState` for why that snapshot/restore pair exists
 * at all (test-only; never used by real app code). Extended (Encryption
 * Phase E4) to also cover the plain session.ts functions themselves
 * (`initiateSession`/`encryptMessage`/`decryptMessage`/`deriveMediaKey`),
 * for the same reason: a test exercising BOTH 1:1 sessions and group
 * Sender Keys in one process needs every one of these calls to hit the
 * SAME module instance senderKeys.ts's own internal calls use, or its
 * in-memory bookkeeping silently diverges (an actual bug this re-export
 * fixes — caught by this phase's own cross-module testing).
 */
export {
  __exportSessionInMemoryState,
  __importSessionInMemoryState,
  initiateSession,
  encryptMessage,
  decryptMessage,
  deriveMediaKey,
} from "./session.js";

// -----------------------------------------------------------------------------
// Configuration (mirrors session.ts's configure* pattern — kept separate
// rather than reusing session.ts's internal state, so this file doesn't
// need a further export added to an E1/E2 file beyond the one already
// justified in session.ts).
// -----------------------------------------------------------------------------

let groupApiBaseUrl = "";
let groupApiHeaders: () => Record<string, string> = () => ({});
let localUserId: string | null = null;

export function configureGroupApiBaseUrl(baseUrl: string): void {
  groupApiBaseUrl = baseUrl;
}

export function configureGroupApiHeaders(provider: () => Record<string, string>): void {
  groupApiHeaders = provider;
}

/** Required before calling encryptGroupMessage/distributeSenderKey — this module has no other way to know the LOCAL user's own userId (keyStorage.ts only tracks device-level identity, not app-level user identity). */
export function configureLocalUserId(userId: string): void {
  localUserId = userId;
}

function requireLocalUserId(): string {
  if (!localUserId) throw new Error("configureLocalUserId() must be called before using senderKeys.ts.");
  return localUserId;
}

async function groupApiFetch(path: string, init: RequestInit): Promise<Response> {
  const response = await fetch(`${groupApiBaseUrl}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...groupApiHeaders(), ...(init.headers ?? {}) },
  });
  if (!response.ok) {
    throw new Error(`Group key API request to '${path}' failed: HTTP ${response.status}`);
  }
  return response;
}

// -----------------------------------------------------------------------------
// Types
// -----------------------------------------------------------------------------

export interface GroupMemberDeviceRef {
  userId: string;
  deviceId: string;
}

export interface GroupMessageEnvelope {
  groupId: string;
  senderUserId: string;
  senderDeviceId: string;
  epoch: number;
  position: number;
  iv: string; // base64
  ciphertext: string; // base64
  signature: string; // base64 Ed25519 signature
}

export const REKEY_REASONS = ["join", "leave", "removal", "manual", "scheduled", "compromise"] as const;
export type RekeyReason = (typeof REKEY_REASONS)[number];

interface OwnSenderKeyRecord {
  signingKeyPair: CryptoKeyPair; // Ed25519
  chainKey: CryptoKey; // HMAC-typed, non-extractable, CURRENT local operating key
  /** Raw bytes of the chain key AS OF `epochStartPosition` (always 0 in normal use — see this file's doc comment on distribution) — the ONLY form in which this secret can be handed to other devices. */
  distributionSeed: string; // base64
  epoch: number;
  /** Next position an outgoing message from THIS device will use. */
  position: number;
}

interface SkippedKeyEntry {
  position: number;
  messageKey: CryptoKey; // AES-256-GCM, non-extractable
  insertedAt: number;
}

interface AdoptedSenderKeyRecord {
  signingPublicKey: CryptoKey; // Ed25519
  chainKey: CryptoKey; // HMAC-typed, non-extractable — corresponds to `nextPosition`
  epoch: number;
  nextPosition: number;
  skippedMessageKeys: SkippedKeyEntry[];
  skipInsertCounter: number;
  /**
   * Encryption Phase E4 addition (checked first, genuinely needed — see
   * mediaEncryption.ts's doc comment): the SAME raw distribution seed
   * `chainKey` above was originally imported from (base64) — retained
   * here, unlike before, because deriving a STABLE per-epoch media key
   * (as opposed to a per-message one) requires re-deriving from this
   * fixed seed, not from `chainKey`, which advances with every message
   * and would give sender/recipient DIFFERENT values at any given moment
   * depending on how many messages each side has processed so far (a
   * media key must be identical and stable across many frames, not
   * rotate per-frame). This is the ONLY additive change to this
   * interface — everything else about how `chainKey` itself is used for
   * message decryption is unchanged.
   */
  distributionSeed: string;
}

interface SenderKeyDistributionPayload {
  groupId: string;
  epoch: number;
  signingPublicKey: string; // base64
  chainKeySeed: string; // base64
  startingPosition: number;
}

// -----------------------------------------------------------------------------
// Constants
// -----------------------------------------------------------------------------

const MAX_SKIP = 1000;
const HKDF_HASH = "SHA-256";
const CHAIN_INIT_INFO = utf8ToBytes("skrimchat-senderkey-chain-init-v1");
const MESSAGE_KEY_INFO = utf8ToBytes("skrimchat-senderkey-msg-v1");
const ZERO_SALT = new Uint8Array(32);
const CHAIN_MESSAGE_KEY_CONSTANT = new Uint8Array([0x01]);
const CHAIN_NEXT_KEY_CONSTANT = new Uint8Array([0x02]);
const AES_GCM_IV_BYTES = 12;
/** Scheduled-rotation opportunistic check (see rekeyGroup's doc comment) — 7 days. */
const SCHEDULED_ROTATION_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

// -----------------------------------------------------------------------------
// IndexedDB persistence
// -----------------------------------------------------------------------------

const DB_NAME = "skrimchat-e2e-senderkeys";
const DB_VERSION = 1;
const STORE_OWN = "ownKeys"; // groupId -> OwnSenderKeyRecord
const STORE_ADOPTED = "adoptedKeys"; // `${groupId}::${senderUserId}::${senderDeviceId}` -> AdoptedSenderKeyRecord
const STORE_META = "meta"; // groupId -> { generatedAt: number } (for scheduled-rotation age check)

function adoptedKey(groupId: string, senderUserId: string, senderDeviceId: string): string {
  return `${groupId}::${senderUserId}::${senderDeviceId}`;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_OWN)) db.createObjectStore(STORE_OWN);
      if (!db.objectStoreNames.contains(STORE_ADOPTED)) db.createObjectStore(STORE_ADOPTED);
      if (!db.objectStoreNames.contains(STORE_META)) db.createObjectStore(STORE_META);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Failed to open Sender Keys IndexedDB"));
  });
}

async function idbGet<T>(storeName: string, key: string): Promise<T | undefined> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const request = tx.objectStore(storeName).get(key);
    request.onsuccess = () => resolve(request.result as T | undefined);
    request.onerror = () => reject(request.error ?? new Error(`Failed to read '${key}' from ${storeName}`));
  });
}

async function idbPut(storeName: string, key: string, value: unknown): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error(`Failed to write '${key}' to ${storeName}`));
  });
}

// -----------------------------------------------------------------------------
// Chain key derivation
// -----------------------------------------------------------------------------

/** Derives the INITIAL chain key for a fresh Sender Key from a random seed, via a genuine deriveKey chain (no raw chain-key bytes ever produced for LOCAL use — see this file's doc comment). Returns both the operating CryptoKey and the raw seed (needed once, for distribution). */
async function createInitialChainKey(): Promise<{ chainKey: CryptoKey; seedBase64: string }> {
  const seed = crypto.getRandomValues(new Uint8Array(32));
  const seedKey = await crypto.subtle.importKey("raw", seed, "HKDF", false, ["deriveKey"]);
  const chainKey = await crypto.subtle.deriveKey(
    { name: "HKDF", hash: HKDF_HASH, salt: ZERO_SALT, info: CHAIN_INIT_INFO },
    seedKey,
    { name: "HMAC", hash: HKDF_HASH },
    false,
    ["sign"],
  );
  return { chainKey, seedBase64: bytesToBase64(seed) };
}

/** Imports a distributed chain-key seed (raw bytes, from another device) using the SAME derivation as `createInitialChainKey`, so both sides reach an identical starting chain key. */
async function importChainKeySeed(seedBase64: string): Promise<CryptoKey> {
  const seedKey = await crypto.subtle.importKey("raw", base64ToBytes(seedBase64), "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "HKDF", hash: HKDF_HASH, salt: ZERO_SALT, info: CHAIN_INIT_INFO },
    seedKey,
    { name: "HMAC", hash: HKDF_HASH },
    false,
    ["sign"],
  );
}

/**
 * The chain ratchet step (this file's KDF_CK equivalent — see
 * doubleRatchet.ts's `kdfChainKey` for the identical reasoning about why
 * `sign()` rather than `deriveKey` is used here, and why that's a
 * documented exception rather than a shortcut).
 */
async function advanceChainKey(chainKey: CryptoKey): Promise<{ nextChainKey: CryptoKey; messageKey: CryptoKey }> {
  const messageKeySeedBits = await crypto.subtle.sign({ name: "HMAC" }, chainKey, CHAIN_MESSAGE_KEY_CONSTANT);
  const nextChainKeyBits = await crypto.subtle.sign({ name: "HMAC" }, chainKey, CHAIN_NEXT_KEY_CONSTANT);

  const nextChainKey = await crypto.subtle.importKey("raw", nextChainKeyBits, { name: "HMAC", hash: HKDF_HASH }, false, [
    "sign",
  ]);

  // Message key: deriveKey-chained directly from the seed into a
  // non-extractable AES-256-GCM key — no raw message-key bytes ever
  // exist, unlike the chain-key advance above (which has no deriveKey
  // path at all for HMAC "sign").
  const seedKey = await crypto.subtle.importKey("raw", messageKeySeedBits, "HKDF", false, ["deriveKey"]);
  const messageKey = await crypto.subtle.deriveKey(
    { name: "HKDF", hash: HKDF_HASH, salt: ZERO_SALT, info: MESSAGE_KEY_INFO },
    seedKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );

  return { nextChainKey, messageKey };
}

// -----------------------------------------------------------------------------
// Ed25519 signing helpers (mirrors keyStorage.ts's pattern for the
// device's OWN signing identity key — this is a SEPARATE Ed25519 keypair,
// scoped per-group, not the device's long-term signing identity key)
// -----------------------------------------------------------------------------

async function generateSigningKeyPair(): Promise<CryptoKeyPair> {
  return crypto.subtle.generateKey({ name: "Ed25519" }, false, ["sign", "verify"]) as Promise<CryptoKeyPair>;
}

async function exportSigningPublicKey(keyPair: CryptoKeyPair): Promise<string> {
  return bytesToBase64(await crypto.subtle.exportKey("raw", keyPair.publicKey));
}

async function importSigningPublicKey(base64: string): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", base64ToBytes(base64), { name: "Ed25519" }, false, ["verify"]);
}

/**
 * AES-GCM's additionalData (AAD): binds (groupId, senderUserId,
 * senderDeviceId, epoch, position, iv) into the authentication tag.
 * Deliberately EXCLUDES the ciphertext itself — AAD must be computable
 * identically on both the encrypt and decrypt side, but the ciphertext
 * doesn't exist yet at encryption time (it's the `encrypt()` call's
 * OUTPUT), so including it here would make the encrypt-time and
 * decrypt-time AAD unrecoverably different byte strings (an early version
 * of this file had exactly that bug — the ciphertext binding GCM's tag
 * already provides intrinsically doesn't need AAD's help anyway: forging
 * a different ciphertext under the same key/iv/AAD simply fails the tag
 * check on its own).
 */
function buildAad(envelope: Omit<GroupMessageEnvelope, "signature" | "ciphertext">): Uint8Array {
  return utf8ToBytes(
    JSON.stringify({
      groupId: envelope.groupId,
      senderUserId: envelope.senderUserId,
      senderDeviceId: envelope.senderDeviceId,
      epoch: envelope.epoch,
      position: envelope.position,
      iv: envelope.iv,
    }),
  );
}

/**
 * What actually gets Ed25519-signed/verified: every AAD field PLUS the
 * ciphertext — unlike AAD (above), the signature is only ever computed
 * (or checked) once the ciphertext already exists, so binding it in here
 * is exactly what proves "the claimed sender authored THIS ciphertext,"
 * preventing a ciphertext-substitution attack that AES-GCM's own tag
 * (scoped to a single message) wouldn't otherwise rule out across
 * messages.
 */
function buildSignedPayload(envelope: Omit<GroupMessageEnvelope, "signature">): Uint8Array {
  return utf8ToBytes(
    JSON.stringify({
      groupId: envelope.groupId,
      senderUserId: envelope.senderUserId,
      senderDeviceId: envelope.senderDeviceId,
      epoch: envelope.epoch,
      position: envelope.position,
      iv: envelope.iv,
      ciphertext: envelope.ciphertext,
    }),
  );
}

// -----------------------------------------------------------------------------
// Own Sender Key management
// -----------------------------------------------------------------------------

/**
 * Creates (or returns the existing) Sender Key for this device's
 * participation in `groupId` — a fresh Ed25519 signing keypair + initial
 * chain key, epoch 0, position 0. Idempotent: does NOT regenerate if one
 * already exists (use `rekeyGroup` to intentionally rotate).
 */
export async function generateSenderKey(groupId: string): Promise<OwnSenderKeyRecord> {
  const existing = await idbGet<OwnSenderKeyRecord>(STORE_OWN, groupId);
  if (existing) return existing;

  const signingKeyPair = await generateSigningKeyPair();
  const { chainKey, seedBase64 } = await createInitialChainKey();

  const record: OwnSenderKeyRecord = {
    signingKeyPair,
    chainKey,
    distributionSeed: seedBase64,
    epoch: 0,
    position: 0,
  };

  await idbPut(STORE_OWN, groupId, record);
  await idbPut(STORE_META, groupId, { generatedAt: Date.now() });
  return record;
}

async function requireOwnSenderKey(groupId: string): Promise<OwnSenderKeyRecord> {
  const existing = await idbGet<OwnSenderKeyRecord>(STORE_OWN, groupId);
  if (existing) return existing;
  return generateSenderKey(groupId);
}

// -----------------------------------------------------------------------------
// Distribution
// -----------------------------------------------------------------------------

/**
 * Distributes this device's current Sender Key (generating one first if
 * none exists yet) to every OTHER member+device in `memberList`, each
 * individually encrypted via that specific pairwise 1:1 Double Ratchet
 * session (Encryption Phase E2's session.ts — initiating one if none
 * exists yet), then POSTs the resulting blobs to skrimchat-signaling's
 * `POST /groups/:groupId/sender-keys` in one batched request.
 *
 * Distributes the chain key AS OF ITS CURRENT STATE — in the expected
 * flow (this is called right after `generateSenderKey`/`rekeyGroup`),
 * that's always position 0 for a brand-new epoch, so every recipient can
 * decrypt every message sent under that epoch from the start. This
 * module does not support re-exporting a chain key's LATER state (once
 * advanced past position 0, its raw bytes are gone — see this file's doc
 * comment on non-extractability) — if you need to add a member mid-epoch
 * without giving them full-epoch history, trigger a rekey instead
 * (matches this phase's own guidance to rekey on membership changes).
 */
export async function distributeSenderKey(groupId: string, memberList: GroupMemberDeviceRef[]): Promise<void> {
  const myUserId = requireLocalUserId();
  const own = await requireOwnSenderKey(groupId);
  const myIdentity = await webKeyStorage.getOrCreateDeviceIdentity();

  const payload: SenderKeyDistributionPayload = {
    groupId,
    epoch: own.epoch,
    signingPublicKey: await exportSigningPublicKey(own.signingKeyPair),
    chainKeySeed: own.distributionSeed,
    startingPosition: 0,
  };
  const plaintextPayload = JSON.stringify(payload);

  const distributions: Array<{ recipientUserId: string; recipientDeviceId: string; encryptedBlob: string }> = [];

  for (const member of memberList) {
    if (member.userId === myUserId && member.deviceId === myIdentity.deviceId) continue; // never distribute to self

    const sessionId = await initiateSession(member.userId, member.deviceId);
    const envelope = await encryptMessage(sessionId, plaintextPayload);
    const encryptedBlob = bytesToBase64(utf8ToBytes(JSON.stringify(envelope)));

    distributions.push({ recipientUserId: member.userId, recipientDeviceId: member.deviceId, encryptedBlob });
  }

  if (distributions.length === 0) return;

  await groupApiFetch(`/groups/${encodeURIComponent(groupId)}/sender-keys`, {
    method: "POST",
    body: JSON.stringify({ deviceId: myIdentity.deviceId, epoch: own.epoch, distributions }),
  });
}

/**
 * Fetches this device's pending Sender Key distributions from
 * skrimchat-signaling, decrypts each via the corresponding pairwise 1:1
 * session (Encryption Phase E2's session.ts), and stores each sender's
 * adopted Sender Key locally so `decryptGroupMessage` can use it.
 */
export async function receiveSenderKeys(groupId: string): Promise<void> {
  const myIdentity = await webKeyStorage.getOrCreateDeviceIdentity();

  const response = await groupApiFetch(
    `/groups/${encodeURIComponent(groupId)}/sender-keys?deviceId=${encodeURIComponent(myIdentity.deviceId)}`,
    { method: "GET" },
  );
  const body = (await response.json()) as {
    distributions: Array<{ senderUserId: string; senderDeviceId: string; epoch: number; encryptedBlob: string }>;
  };

  for (const item of body.distributions) {
    // The RECIPIENT (us) must act as the RESPONDER for this pairwise
    // session, never the initiator — the sender already initiated it
    // when THEY called initiateSession/encryptMessage. Calling
    // initiateSession here would incorrectly make us ALSO try to
    // initiate our own (mismatched) session toward them. Instead, we
    // just compose the SAME sessionId format session.ts's
    // initiateSession would use (see that file's `composeSessionId`) —
    // from OUR perspective, the sender is our peer — and call
    // decryptMessage directly: it already handles "no session yet, but
    // the envelope carries an X3DH initialMessage" by completing X3DH as
    // the responder automatically.
    const sessionId = `${item.senderUserId}|${item.senderDeviceId}`;
    const envelopeJson = bytesToUtf8(base64ToBytes(item.encryptedBlob));
    const plaintextPayload = await decryptMessage(sessionId, JSON.parse(envelopeJson));
    const payload = JSON.parse(plaintextPayload) as SenderKeyDistributionPayload;

    if (payload.groupId !== groupId) {
      // Defense in depth: a distribution's own payload should always
      // name the group it's for — mismatch means either a bug or
      // tampering upstream of the (already-authenticated) 1:1 session,
      // and is not something to silently paper over.
      throw new Error(
        `Sender Key distribution groupId mismatch: expected '${groupId}', payload says '${payload.groupId}'.`,
      );
    }

    const chainKey = await importChainKeySeed(payload.chainKeySeed);
    const signingPublicKey = await importSigningPublicKey(payload.signingPublicKey);

    const record: AdoptedSenderKeyRecord = {
      signingPublicKey,
      chainKey,
      epoch: payload.epoch,
      nextPosition: payload.startingPosition,
      skippedMessageKeys: [],
      skipInsertCounter: 0,
      distributionSeed: payload.chainKeySeed,
    };

    await idbPut(STORE_ADOPTED, adoptedKey(groupId, item.senderUserId, item.senderDeviceId), record);
  }
}

// -----------------------------------------------------------------------------
// Group message encryption / decryption
// -----------------------------------------------------------------------------

/**
 * Encrypts `plaintext` ONCE using this device's own advancing sender
 * chain (generating a Sender Key first if none exists yet for this
 * group) and returns an envelope tagged with sender id/device id/epoch/
 * chain position — this single ciphertext is what gets broadcast to the
 * whole group via whatever existing group-message transport the app
 * uses (not built or modified here — see this file's module doc
 * comment).
 */
export async function encryptGroupMessage(groupId: string, plaintext: string): Promise<GroupMessageEnvelope> {
  const myUserId = requireLocalUserId();
  const own = await requireOwnSenderKey(groupId);
  const myIdentity = await webKeyStorage.getOrCreateDeviceIdentity();

  const { nextChainKey, messageKey } = await advanceChainKey(own.chainKey);

  const iv = crypto.getRandomValues(new Uint8Array(AES_GCM_IV_BYTES));
  const position = own.position;

  const envelopeWithoutSignature: Omit<GroupMessageEnvelope, "signature"> = {
    groupId,
    senderUserId: myUserId,
    senderDeviceId: myIdentity.deviceId,
    epoch: own.epoch,
    position,
    iv: bytesToBase64(iv),
    ciphertext: "", // filled in below, then included in the signed payload
  };

  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: buildAad(envelopeWithoutSignature) },
    messageKey,
    utf8ToBytes(plaintext),
  );
  envelopeWithoutSignature.ciphertext = bytesToBase64(ciphertext);

  const signature = await crypto.subtle.sign(
    { name: "Ed25519" },
    own.signingKeyPair.privateKey,
    buildSignedPayload(envelopeWithoutSignature),
  );

  const updatedOwn: OwnSenderKeyRecord = { ...own, chainKey: nextChainKey, position: position + 1 };
  await idbPut(STORE_OWN, groupId, updatedOwn);

  return { ...envelopeWithoutSignature, signature: bytesToBase64(signature) };
}

function evictOldestSkippedKeyIfNeeded(record: AdoptedSenderKeyRecord): void {
  while (record.skippedMessageKeys.length > MAX_SKIP) {
    let oldestIndex = 0;
    for (let i = 1; i < record.skippedMessageKeys.length; i++) {
      if (record.skippedMessageKeys[i].insertedAt < record.skippedMessageKeys[oldestIndex].insertedAt) {
        oldestIndex = i;
      }
    }
    record.skippedMessageKeys.splice(oldestIndex, 1);
  }
}

/**
 * Decrypts a group message from (senderUserId, senderDeviceId), per the
 * envelope's stated groupId/epoch/position. Verifies the Ed25519
 * signature FIRST (see this file's doc comment for why that's the actual
 * sender-authentication mechanism, not AES-GCM's tag alone) — a failed
 * signature throws immediately, before any chain-key derivation or
 * decryption is attempted. Supports forward-only out-of-order delivery
 * (deriving intermediate positions, bounded by MAX_SKIP) and rejects
 * (throws on) replay of an already-consumed position or an AES-GCM tag
 * failure.
 */
export async function decryptGroupMessage(
  senderUserId: string,
  senderDeviceId: string,
  envelope: GroupMessageEnvelope,
): Promise<string> {
  const key = adoptedKey(envelope.groupId, senderUserId, senderDeviceId);
  const record = await idbGet<AdoptedSenderKeyRecord>(STORE_ADOPTED, key);
  if (!record) {
    throw new Error(
      `No adopted Sender Key for ${senderUserId}/${senderDeviceId} in group '${envelope.groupId}' — call receiveSenderKeys() first.`,
    );
  }
  if (record.epoch !== envelope.epoch) {
    throw new Error(
      `Sender Key epoch mismatch for ${senderUserId}/${senderDeviceId}: have epoch ${record.epoch}, message is epoch ${envelope.epoch} — call receiveSenderKeys() to adopt the current epoch.`,
    );
  }

  // Signature verification FIRST — see module doc comment. Never
  // attempted-then-ignored on failure: a bad signature throws here and
  // nothing below (chain derivation, decryption, state mutation) runs.
  const signedPayload = buildSignedPayload({
    groupId: envelope.groupId,
    senderUserId: envelope.senderUserId,
    senderDeviceId: envelope.senderDeviceId,
    epoch: envelope.epoch,
    position: envelope.position,
    iv: envelope.iv,
    ciphertext: envelope.ciphertext,
  });
  const signatureValid = await crypto.subtle.verify(
    { name: "Ed25519" },
    record.signingPublicKey,
    base64ToBytes(envelope.signature),
    signedPayload,
  );
  if (!signatureValid) {
    throw new Error(
      `Sender Key signature verification failed for ${senderUserId}/${senderDeviceId} — message rejected (possible tampering or forged sender).`,
    );
  }

  const iv = base64ToBytes(envelope.iv);
  const ciphertext = base64ToBytes(envelope.ciphertext);
  // AAD must match exactly what encryptGroupMessage passed to
  // crypto.subtle.encrypt — see buildAad's doc comment for why that
  // deliberately excludes the ciphertext (unlike `signedPayload` above,
  // which is a DIFFERENT payload used only for the Ed25519 check).
  const aad = buildAad({
    groupId: envelope.groupId,
    senderUserId: envelope.senderUserId,
    senderDeviceId: envelope.senderDeviceId,
    epoch: envelope.epoch,
    position: envelope.position,
    iv: envelope.iv,
  });

  // 1. Already-skipped position — decrypt with the stored key, consuming
  // (removing) it so it can never be reused (replay protection for
  // out-of-order messages).
  const skippedIndex = record.skippedMessageKeys.findIndex((entry) => entry.position === envelope.position);
  if (skippedIndex !== -1) {
    const [entry] = record.skippedMessageKeys.splice(skippedIndex, 1);
    await idbPut(STORE_ADOPTED, key, record);
    const plaintext = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv, additionalData: aad },
      entry.messageKey,
      ciphertext,
    );
    return bytesToUtf8(plaintext);
  }

  // 2. Already consumed (< nextPosition and not in the skipped map — the
  // chain only ever advances forward, so this position can never be
  // re-derived) — replay.
  if (envelope.position < record.nextPosition) {
    throw new Error(
      `Replay detected: position ${envelope.position} from ${senderUserId}/${senderDeviceId} was already consumed.`,
    );
  }

  // 3. Ahead of our current position — skip forward, storing each
  // intervening message key, bounded by MAX_SKIP (mirrors Encryption
  // Phase E2's Double Ratchet skipped-message-key handling).
  const skipCount = envelope.position - record.nextPosition;
  if (skipCount > MAX_SKIP) {
    throw new Error(
      `Refusing to skip ${skipCount} positions for ${senderUserId}/${senderDeviceId} (MAX_SKIP=${MAX_SKIP}) — likely a corrupted or maliciously crafted message.`,
    );
  }

  let chainKey = record.chainKey;
  let position = record.nextPosition;
  let messageKeyForThisMessage: CryptoKey | undefined;

  while (position <= envelope.position) {
    const { nextChainKey, messageKey } = await advanceChainKey(chainKey);
    if (position === envelope.position) {
      messageKeyForThisMessage = messageKey;
    } else {
      record.skippedMessageKeys.push({ position, messageKey, insertedAt: record.skipInsertCounter++ });
    }
    chainKey = nextChainKey;
    position += 1;
  }

  if (!messageKeyForThisMessage) {
    // Unreachable given the loop condition above, but keeps TypeScript
    // (and any future refactor) honest about the invariant.
    throw new Error("Internal error: failed to derive a message key for the requested position.");
  }

  // Decrypt BEFORE committing the advanced chain state, so a failed
  // (tag-mismatch) decrypt never leaves the adopted record having
  // "consumed" positions it couldn't actually use.
  const plaintextBytes = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv, additionalData: aad },
    messageKeyForThisMessage,
    ciphertext,
  );

  record.chainKey = chainKey;
  record.nextPosition = position;
  evictOldestSkippedKeyIfNeeded(record);
  await idbPut(STORE_ADOPTED, key, record);

  return bytesToUtf8(plaintextBytes);
}

// -----------------------------------------------------------------------------
// Rekeying
// -----------------------------------------------------------------------------

/**
 * Generates a fresh Sender Key (a new epoch — position resets to 0),
 * redistributes it to every CURRENT member, and records the rotation with
 * skrimchat-signaling (`POST /groups/:groupId/rekey`).
 *
 * NOTE on signature: takes a THIRD parameter, `currentMembers`, beyond
 * the `(groupId, reason)` this phase's instructions describe. This
 * module has no independent way to know a group's member list (that's
 * app-level membership state, not key-management state — nothing in
 * keyStorage.ts/x3dh.ts/doubleRatchet.ts/session.ts tracks it either),
 * and `distributeSenderKey` (called internally, exactly as instructed)
 * genuinely needs that list to know who to encrypt the new key for. The
 * alternative — this module maintaining its own copy of group
 * membership — would be a larger, less appropriate scope expansion than
 * adding one parameter the caller (who already has this list, e.g. from
 * the group's roster/participant list) can supply directly.
 *
 * Call this on: a member joining, a member leaving/being removed, or a
 * manual rotation request — all straightforward, explicit triggers. Per
 * this phase's own scope note ("do not implement a background scheduler
 * unless one already exists to attach to" — none was found in the
 * uploaded material for this phase), SCHEDULED rotation is NOT a
 * background/interval job here: `shouldScheduleRotation` below is a plain
 * function the app can call opportunistically (e.g. the next time it's
 * about to send a group message) to check "has it been too long since
 * this group's key was generated?" and, if so, the app can call
 * `rekeyGroup(groupId, "scheduled", currentMembers)` itself. No
 * timer/interval is started by this module.
 */
export async function rekeyGroup(
  groupId: string,
  reason: RekeyReason,
  currentMembers: GroupMemberDeviceRef[],
): Promise<void> {
  const signingKeyPair = await generateSigningKeyPair();
  const { chainKey, seedBase64 } = await createInitialChainKey();

  const previous = await idbGet<OwnSenderKeyRecord>(STORE_OWN, groupId);
  const newEpoch = (previous?.epoch ?? -1) + 1;

  const record: OwnSenderKeyRecord = {
    signingKeyPair,
    chainKey,
    distributionSeed: seedBase64,
    epoch: newEpoch,
    position: 0,
  };
  await idbPut(STORE_OWN, groupId, record);
  await idbPut(STORE_META, groupId, { generatedAt: Date.now() });

  await distributeSenderKey(groupId, currentMembers);

  await groupApiFetch(`/groups/${encodeURIComponent(groupId)}/rekey`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}

/**
 * Opportunistic scheduled-rotation check — see `rekeyGroup`'s doc
 * comment for why this isn't a background job. Call this before sending
 * a group message (or on whatever cadence the app finds convenient); if
 * it returns true, call `rekeyGroup(groupId, "scheduled", currentMembers)`.
 */
export async function shouldScheduleRotation(
  groupId: string,
  maxAgeMs: number = SCHEDULED_ROTATION_MAX_AGE_MS,
): Promise<boolean> {
  const meta = await idbGet<{ generatedAt: number }>(STORE_META, groupId);
  if (!meta) return false;
  return Date.now() - meta.generatedAt > maxAgeMs;
}

// -----------------------------------------------------------------------------
// Encryption Phase E4 addition (checked first, genuinely needed — see
// mediaEncryption.ts's doc comment for the full picture): a media key for
// a group call must derive from "the group's current Sender Key" per
// that phase's explicit requirement, without reusing per-message
// encryption keys. `chainKey` (own or adopted) is the wrong anchor — it
// advances with every message, so it wouldn't be stable across a call's
// many media frames, and — for the adopted side specifically — the
// sender's and each recipient's view of `chainKey` can be at genuinely
// different positions at any moment (in-flight/skipped messages), so it
// wouldn't even be a CONSISTENT value across members. `distributionSeed`
// (own record) / the newly-retained `distributionSeed` (adopted record —
// see that interface's doc comment) is the right anchor instead: it's
// fixed for an epoch's entire lifetime and identical on every member's
// device for a given (groupId, senderUserId, senderDeviceId, epoch)
// tuple, which is exactly "one media-scoped sub-key per member's sender
// chain." Rotation is automatic: `rekeyGroup` produces a brand new
// `distributionSeed` for a new epoch, so this function's output changes
// the moment a member joins/leaves triggers E3's existing rekey flow —
// no separate media-specific rotation logic needed.
// -----------------------------------------------------------------------------

const MEDIA_KEY_INFO_PREFIX = "skrimchat-senderkey-media-v1";
const MEDIA_IV_SALT_INFO_PREFIX = "skrimchat-senderkey-media-iv-v1";
const MEDIA_IV_SALT_BYTES = 8;

export interface GroupMediaKeyMaterial {
  key: CryptoKey;
  /** See doubleRatchet.ts's `MediaKeyMaterial.ivSalt` doc comment — same reasoning, same fix for the same bug class: this MUST be deterministic (derived via HKDF from the same seed as `key`), not randomly generated, so every group member independently derives the IDENTICAL salt for a given sender's media. */
  ivSalt: Uint8Array;
}

async function deriveMediaKeyFromSeed(seedBase64: string, contextLabel: string): Promise<GroupMediaKeyMaterial> {
  const seedKey = await crypto.subtle.importKey("raw", base64ToBytes(seedBase64), "HKDF", false, ["deriveKey", "deriveBits"]);

  const key = await crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: HKDF_HASH,
      salt: ZERO_SALT,
      info: utf8ToBytes(`${MEDIA_KEY_INFO_PREFIX}:${contextLabel}`),
    },
    seedKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );

  const ivSaltBits = await crypto.subtle.deriveBits(
    {
      name: "HKDF",
      hash: HKDF_HASH,
      salt: ZERO_SALT,
      info: utf8ToBytes(`${MEDIA_IV_SALT_INFO_PREFIX}:${contextLabel}`),
    },
    seedKey,
    MEDIA_IV_SALT_BYTES * 8,
  );

  return { key, ivSalt: new Uint8Array(ivSaltBits) };
}

/**
 * Derives THIS device's own media-scoped key for a group — used to
 * encrypt the local device's outgoing media frames for that group's call.
 */
export async function deriveOwnGroupMediaKey(groupId: string, contextLabel: string): Promise<GroupMediaKeyMaterial> {
  const own = await idbGet<OwnSenderKeyRecord>(STORE_OWN, groupId);
  if (!own) {
    throw new Error(`No own Sender Key for group '${groupId}' — call generateSenderKey() first.`);
  }
  return deriveMediaKeyFromSeed(own.distributionSeed, contextLabel);
}

/**
 * Derives the media-scoped key for a SPECIFIC remote member's device in a
 * group call — used to decrypt that member's incoming media frames. Their
 * Sender Key must already have been adopted (`receiveSenderKeys`) before
 * this can succeed.
 */
export async function deriveRemoteGroupMediaKey(
  groupId: string,
  senderUserId: string,
  senderDeviceId: string,
  contextLabel: string,
): Promise<GroupMediaKeyMaterial> {
  const adopted = await idbGet<AdoptedSenderKeyRecord>(STORE_ADOPTED, adoptedKey(groupId, senderUserId, senderDeviceId));
  if (!adopted) {
    throw new Error(
      `No adopted Sender Key for '${senderUserId}'/'${senderDeviceId}' in group '${groupId}' — has receiveSenderKeys() run for this group?`,
    );
  }
  return deriveMediaKeyFromSeed(adopted.distributionSeed, contextLabel);
}
