/**
 * src/lib/e2e/session.ts
 *
 * The one module the app calls to encrypt/decrypt a chat message for one
 * other device. It ties x3dh.ts (starting a session) and doubleRatchet.ts
 * (every message after that) together.
 *
 * Public interface (unchanged signatures):
 *   initiateSession(peerUserId, peerDeviceId?) -> sessionId
 *   encryptMessage(sessionId, plaintext)        -> SessionEnvelope
 *   decryptMessage(sessionId, envelope)         -> plaintext
 *   resetSession / deriveMediaKey / hasSession
 *
 * ---------------------------------------------------------------------
 * Group messages, Part 2 (Nov 2026) — "self-healing sessions"
 * ---------------------------------------------------------------------
 * Three real problems made sessions break for good, which group chat
 * (many people, often offline) would hit constantly:
 *
 *   1. The X3DH "associated data" and "first message header" lived only
 *      in memory. After any page reload, every existing session could no
 *      longer encrypt or decrypt ("No associated data recorded…").
 *      -> Both are now saved in IndexedDB next to the ratchet state.
 *      (Neither is secret: AD is two PUBLIC identity keys, the header is
 *      public keys too.)
 *
 *   2. The X3DH header was attached to the FIRST message only. Messages
 *      are relay-only (no offline delivery), so if the other person was
 *      offline for that first message they could never start the session,
 *      and every later message from us failed to decrypt on their side.
 *      -> Like Signal, the header is attached to EVERY message until the
 *      other side has replied once on that session ("acked").
 *
 *   3. If both people started a session at the same time (or one started
 *      while the other's first message was lost), each side had its own
 *      "initiator" session and nothing could be decrypted.
 *      -> Like Signal's session records, a logical session keeps a few
 *      underlying ratchet states. A message with a header for a state we
 *      don't have creates a new responder state; a message without a
 *      header is tried against every kept state; whichever state
 *      decrypts becomes the "current" one used for sending. Both sides
 *      converge on one state after one round trip.
 *
 * Storage layout: a small "meta" record per logical sessionId lists the
 * kept states (physical ratchet ids `${sessionId}#${baseKeyPrefix}`), each
 * with its AD, base key (the initiator's X3DH ephemeral key — unique per
 * session start), role, pending header and acked flag. No in-memory
 * cache, so the multi-party test harnesses that swap `globalThis.indexedDB`
 * per simulated device stay correctly isolated.
 *
 * Pre-Part-2 sessions (stored under the bare sessionId, AD lost) are
 * unusable anyway; they are dropped and a fresh session is started, which
 * the other side picks up automatically through (2)/(3).
 */

import { initiateX3dhAsInitiator, completeX3dhAsResponder } from "./x3dh.js";
import {
  initRatchetAlice,
  initRatchetBob,
  ratchetEncrypt,
  ratchetDecrypt,
  hasRatchetSession,
  deleteRatchetSession,
  deriveMediaKey as deriveRatchetMediaKey,
  type MediaKeyMaterial,
} from "./doubleRatchet.js";
import { webKeyStorage } from "./keyStorage.js";
import { observeDevice } from "./contactKeys.js";
import { bytesToUtf8, utf8ToBytes } from "./codec.js";
import type { PrekeyBundleResponse, SessionEnvelope, X3dhInitialHeader } from "./types.js";

// -----------------------------------------------------------------------------
// HTTP integration point (configured once by deviceRegistration.ts)
// -----------------------------------------------------------------------------

let signalingBaseUrl = "";
let bundleFetchHeaders: () => Record<string, string> = () => ({});

export function configureSignalingBaseUrl(baseUrl: string): void {
  signalingBaseUrl = baseUrl;
}

export function configureBundleFetchHeaders(provider: () => Record<string, string>): void {
  bundleFetchHeaders = provider;
}

async function fetchPrekeyBundle(peerUserId: string, peerDeviceId?: string): Promise<PrekeyBundleResponse> {
  const query = peerDeviceId ? `?deviceId=${encodeURIComponent(peerDeviceId)}` : "";
  const response = await fetch(`${signalingBaseUrl}/keys/bundle/${encodeURIComponent(peerUserId)}${query}`, {
    method: "GET",
    headers: bundleFetchHeaders(),
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch prekey bundle for '${peerUserId}': HTTP ${response.status}`);
  }
  return (await response.json()) as PrekeyBundleResponse;
}

function composeSessionId(peerUserId: string, peerDeviceId: string): string {
  return `${peerUserId}|${peerDeviceId}`;
}

/**
 * Safety numbers round 1: tells the key memory (contactKeys.ts) which keys a
 * session was started with, so a device or key we haven't seen before is
 * noticed. Never lets a key-memory problem break sending or reading.
 */
async function noteSessionKeys(
  sessionId: string,
  keys: { identityPublicKey: string; signingIdentityPublicKey?: string },
): Promise<void> {
  const bar = sessionId.indexOf("|");
  if (bar <= 0 || bar === sessionId.length - 1) return; // legacy no-device session
  try {
    await observeDevice(sessionId.slice(0, bar), { deviceId: sessionId.slice(bar + 1), ...keys });
  } catch (err) {
    console.warn("[E2E] Could not update key memory", err);
  }
}

// -----------------------------------------------------------------------------
// Persisted session meta
// -----------------------------------------------------------------------------

/** How many underlying ratchet states one logical session keeps (newest first). */
const MAX_STATES_PER_SESSION = 4;

interface SessionStateMeta {
  physId: string;
  ad: Uint8Array;
  /** The initiator's X3DH ephemeral public key — identifies this session start. */
  baseKey: string;
  role: "initiator" | "responder";
  /** Initiator only: attached to every outgoing message until `acked`. */
  pendingHeader?: X3dhInitialHeader;
  acked: boolean;
  createdAt: number;
}

interface SessionMeta {
  current: string;
  states: SessionStateMeta[];
}

const META_DB_NAME = "skrimchat-e2e-session-meta";
const META_DB_VERSION = 1;
const META_STORE = "sessions";

function openMetaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(META_DB_NAME, META_DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(META_STORE)) db.createObjectStore(META_STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Failed to open session meta IndexedDB"));
  });
}

async function loadMeta(sessionId: string): Promise<SessionMeta | undefined> {
  const db = await openMetaDb();
  try {
    return await new Promise((resolve, reject) => {
      const req = db.transaction(META_STORE, "readonly").objectStore(META_STORE).get(sessionId);
      req.onsuccess = () => resolve(req.result as SessionMeta | undefined);
      req.onerror = () => reject(req.error ?? new Error(`Failed to load session meta '${sessionId}'`));
    });
  } finally {
    db.close();
  }
}

async function saveMeta(sessionId: string, meta: SessionMeta | undefined): Promise<void> {
  const db = await openMetaDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(META_STORE, "readwrite");
      if (meta) tx.objectStore(META_STORE).put(meta, sessionId);
      else tx.objectStore(META_STORE).delete(sessionId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error(`Failed to save session meta '${sessionId}'`));
    });
  } finally {
    db.close();
  }
}

function physIdFor(sessionId: string, baseKey: string): string {
  return `${sessionId}#${baseKey.slice(0, 24)}`;
}

/** Puts `state` first and marks it current; drops (and deletes) states beyond the cap. */
async function promote(meta: SessionMeta, state: SessionStateMeta): Promise<SessionMeta> {
  const rest = meta.states.filter((s) => s.physId !== state.physId);
  const kept = [state, ...rest].slice(0, MAX_STATES_PER_SESSION);
  for (const dropped of [state, ...rest].slice(MAX_STATES_PER_SESSION)) {
    await deleteRatchetSession(dropped.physId).catch(() => undefined);
  }
  return { current: state.physId, states: kept };
}

/** Per-logical-session queue so meta read-modify-write never interleaves (receive and send can overlap). */
const sessionQueues = new Map<string, Promise<unknown>>();
function serialize<T>(sessionId: string, fn: () => Promise<T>): Promise<T> {
  const prior = sessionQueues.get(sessionId) || Promise.resolve();
  const next = prior.then(fn, fn);
  sessionQueues.set(sessionId, next.catch(() => undefined));
  return next;
}

/** Old (pre-Part-2) format: a ratchet state stored under the bare sessionId with its AD lost. Unusable — remove it. */
async function dropLegacyState(sessionId: string): Promise<void> {
  if (await hasRatchetSession(sessionId)) await deleteRatchetSession(sessionId).catch(() => undefined);
}

// -----------------------------------------------------------------------------
// Public API
// -----------------------------------------------------------------------------

export async function hasSession(sessionId: string): Promise<boolean> {
  return !!(await loadMeta(sessionId))?.current;
}

/**
 * Makes sure a session exists with (peerUserId, peerDeviceId). A no-op if
 * one already does. Returns the logical sessionId.
 */
export async function initiateSession(peerUserId: string, peerDeviceId?: string): Promise<string> {
  const sessionId = peerDeviceId ? composeSessionId(peerUserId, peerDeviceId) : peerUserId;
  return serialize(sessionId, async () => {
    const meta = await loadMeta(sessionId);
    if (meta?.current) return sessionId;
    await dropLegacyState(sessionId);

    const bundle = await fetchPrekeyBundle(peerUserId, peerDeviceId);
    const { result, initialHeader } = await initiateX3dhAsInitiator(bundle);
    await noteSessionKeys(sessionId, {
      identityPublicKey: bundle.bundle.identityPublicKey,
      signingIdentityPublicKey: bundle.bundle.signingIdentityPublicKey,
    });
    const state: SessionStateMeta = {
      physId: physIdFor(sessionId, initialHeader.ephemeralPublicKey),
      ad: result.ad,
      baseKey: initialHeader.ephemeralPublicKey,
      role: "initiator",
      pendingHeader: initialHeader,
      acked: false,
      createdAt: Date.now(),
    };
    await initRatchetAlice(state.physId, result.sk, bundle.bundle.signedPrekey);
    await saveMeta(sessionId, await promote({ current: state.physId, states: meta?.states ?? [] }, state));
    return sessionId;
  });
}

export async function encryptMessage(sessionId: string, plaintext: string): Promise<SessionEnvelope> {
  return serialize(sessionId, async () => {
    const meta = await loadMeta(sessionId);
    const state = meta?.states.find((s) => s.physId === meta.current);
    if (!meta || !state) {
      throw new Error(`No session '${sessionId}' — call initiateSession() first.`);
    }
    const ratchet = await ratchetEncrypt(state.physId, utf8ToBytes(plaintext), state.ad);
    // Keep sending the X3DH header until the other side has replied once
    // on this state — they may have missed every earlier message.
    if (state.role === "initiator" && !state.acked && state.pendingHeader) {
      return { ratchet, initialMessage: state.pendingHeader };
    }
    return { ratchet };
  });
}

export async function decryptMessage(sessionId: string, envelope: SessionEnvelope): Promise<string> {
  return serialize(sessionId, async () => {
    let meta = await loadMeta(sessionId);
    if (!meta) await dropLegacyState(sessionId);

    const tryState = async (state: SessionStateMeta): Promise<string> => {
      const bytes = await ratchetDecrypt(state.physId, envelope.ratchet, state.ad);
      const updated: SessionStateMeta = state.role === "initiator" && !state.acked
        ? { ...state, acked: true, pendingHeader: undefined }
        : state;
      meta = await promote(meta ?? { current: updated.physId, states: [] }, updated);
      await saveMeta(sessionId, meta);
      return bytesToUtf8(bytes);
    };

    const header = envelope.initialMessage;
    if (header) {
      const known = meta?.states.find((s) => s.baseKey === header.ephemeralPublicKey);
      if (known) return tryState(known);

      // A session start we haven't seen: become its responder.
      const { sk, ad, oneTimePrekeyId } = await completeX3dhAsResponder(header, { deferOneTimePrekeyConsumption: true });
      const signedPrekeyPair = await webKeyStorage.getSignedPrekeyPair();
      if (!signedPrekeyPair) {
        throw new Error("Cannot complete X3DH as responder: no local signed prekey pair found.");
      }
      const fresh: SessionStateMeta = {
        physId: physIdFor(sessionId, header.ephemeralPublicKey),
        ad,
        baseKey: header.ephemeralPublicKey,
        role: "responder",
        acked: true,
        createdAt: Date.now(),
      };
      await initRatchetBob(fresh.physId, sk, signedPrekeyPair);
      try {
        const text = await tryState(fresh);
        // Only a header that really decrypted is worth remembering.
        await noteSessionKeys(sessionId, { identityPublicKey: header.identityPublicKey });
        // Only now that a real message decrypted is the one-time prekey used up.
        if (oneTimePrekeyId) await webKeyStorage.consumeOneTimePrekey(oneTimePrekeyId);
        return text;
      } catch (err) {
        await deleteRatchetSession(fresh.physId).catch(() => undefined);
        throw err;
      }
    }

    if (!meta || meta.states.length === 0) {
      throw new Error(
        `No session '${sessionId}' exists, and this envelope carries no X3DH initial header — ` +
          "cannot establish a new session from it.",
      );
    }
    // Current state first, then the others (newest first).
    const ordered = [
      ...meta.states.filter((s) => s.physId === meta!.current),
      ...meta.states.filter((s) => s.physId !== meta!.current),
    ];
    let lastErr: unknown;
    for (const state of ordered) {
      try {
        return await tryState(state);
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr instanceof Error ? lastErr : new Error(`Could not decrypt message for session '${sessionId}'.`);
  });
}

/** Deletes every ratchet state and the meta for this session (e.g. "reset this conversation's encryption"). */
export async function resetSession(sessionId: string): Promise<void> {
  return serialize(sessionId, async () => {
    const meta = await loadMeta(sessionId);
    for (const s of meta?.states ?? []) await deleteRatchetSession(s.physId).catch(() => undefined);
    await saveMeta(sessionId, undefined);
    await dropLegacyState(sessionId);
  });
}

export type { MediaKeyMaterial } from "./doubleRatchet.js";

/** Media key derived from the CURRENT ratchet state of the session with this peer device. */
export async function deriveMediaKey(peerUserId: string, contextLabel: string, peerDeviceId?: string): Promise<MediaKeyMaterial> {
  const sessionId = peerDeviceId ? composeSessionId(peerUserId, peerDeviceId) : peerUserId;
  const meta = await loadMeta(sessionId);
  return deriveRatchetMediaKey(meta?.current || sessionId, contextLabel);
}

// -----------------------------------------------------------------------------
// Test-only shims kept for __selftest__.ts / senderKeys harnesses. All
// session state now lives in IndexedDB (isolated per simulated device by
// swapping globalThis.indexedDB), so there is no in-memory state to swap.
// -----------------------------------------------------------------------------

export interface SessionInMemorySnapshot {
  associatedData: Map<string, Uint8Array>;
  pendingInitialHeaders: Map<string, X3dhInitialHeader>;
}

export function __exportSessionInMemoryState(): SessionInMemorySnapshot {
  return { associatedData: new Map(), pendingInitialHeaders: new Map() };
}

export function __importSessionInMemoryState(_snapshot: SessionInMemorySnapshot): void {
  /* nothing to restore — see above */
}
