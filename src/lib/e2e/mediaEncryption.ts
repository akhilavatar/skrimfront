/**
 * src/lib/e2e/mediaEncryption.ts
 *
 * Encryption Phase E4: end-to-end MEDIA encryption via WebRTC Insertable
 * Streams, layered ON TOP OF (never replacing) WebRTC's native DTLS-SRTP
 * transport encryption.
 *
 * ============================================================
 * Three caveats this phase's own instructions required stating explicitly
 * (repeated here, in the code, not just the delivery summary):
 * ============================================================
 *   1. DTLS-SRTP is already provided natively by every RTCPeerConnection —
 *      there is no DTLS-SRTP "implementation" here or anywhere in this
 *      module. This file only ever adds a SECOND, independent layer of
 *      encryption on top of it (frame contents, before SRTP ever sees
 *      them) — it never touches, configures, or reimplements DTLS-SRTP
 *      itself. Certificate-fingerprint exposure lives in webrtc.ts (see
 *      that file's `getDtlsCertificateFingerprint` — Signaling Phase 3a's
 *      existing ICE-restart flow already re-establishes DTLS-SRTP on
 *      reconnect; this phase adds nothing new there beyond exposing the
 *      fingerprint for callers that want to display/verify it).
 *   2. No real SFU exists yet (only the `mediaServerAdapter.ts` interface
 *      stub from Signaling Phase 3g). Today's calls are full-mesh
 *      peer-to-peer, so media already terminates only at genuine
 *      participants' browsers even WITHOUT this module. Everything below
 *      is built anyway because it's the mechanism that makes a FUTURE SFU
 *      integration safe (an SFU would forward already-encrypted frames,
 *      never seeing plaintext or keys) — but this phase, by itself,
 *      doesn't protect against anything a mesh topology didn't already
 *      protect against. Its value is realized once an SFU is introduced
 *      later, not today.
 *   3. Insertable Streams support is inconsistent across browsers (solid
 *      in Chromium-based browsers; limited/absent in current Safari/
 *      Firefox as of this writing). `detectInsertableStreamsCapability`
 *      below is not optional scaffolding — every attach function checks
 *      it and, when unsupported, is a clean no-op that logs ONCE per call
 *      (never per-frame) and lets media flow through standard
 *      DTLS-SRTP-only, exactly as it did before this phase existed. A
 *      call NEVER fails or degrades because this module's encryption
 *      layer isn't available.
 *
 * ============================================================
 * Architecture
 * ============================================================
 * The actual cryptographic/bookkeeping logic (key ring, replay window,
 * frame counter, encrypt/decrypt) lives in mediaEncryptionCore.ts —
 * deliberately DOM-free so the identical code can run either:
 *   - On the MAIN THREAD, via the older `createEncodedStreams()` API
 *     (`RTCRtpSender.createEncodedStreams()` /
 *     `RTCRtpReceiver.createEncodedStreams()`), or
 *   - In a WORKER, via `RTCRtpScriptTransform` (the current standard
 *     path) — see mediaEncryptionWorker.ts, which imports the SAME core
 *     module.
 * `attachSenderEncryption`/`attachReceiverEncryption` below pick whichever
 * path `detectInsertableStreamsCapability()` finds, transparently to
 * callEngine.ts (see that file's Phase E4 wiring).
 *
 * Key derivation (`deriveMediaKeyForContext`) delegates to session.ts's
 * `deriveMediaKey` (1:1) or senderKeys.ts's `deriveOwnGroupMediaKey`/
 * `deriveRemoteGroupMediaKey` (group) — see those functions' doc comments
 * for exactly why each is anchored where it is (the stable root key /
 * distribution seed, never a per-message key). No new key-agreement
 * mechanism is invented here, per this phase's explicit requirement.
 */

import { deriveMediaKey as deriveOneToOneMediaKey, type MediaKeyMaterial } from "./session.js";
import { deriveOwnGroupMediaKey, deriveRemoteGroupMediaKey } from "./senderKeys.js";
import { MediaKeyRing, ReplayWindow, FrameCounter, encryptFrame, decryptFrame } from "./mediaEncryptionCore.js";

export type { MediaKeyMaterial } from "./session.js";

// -----------------------------------------------------------------------------
// Capability detection
// -----------------------------------------------------------------------------

export type InsertableStreamsCapability = "rtcRtpScriptTransform" | "createEncodedStreams" | "unsupported";

export function detectInsertableStreamsCapability(): InsertableStreamsCapability {
  if (typeof (globalThis as { RTCRtpScriptTransform?: unknown }).RTCRtpScriptTransform !== "undefined") {
    return "rtcRtpScriptTransform";
  }
  const senderProto = (globalThis as { RTCRtpSender?: { prototype?: object } }).RTCRtpSender?.prototype;
  if (senderProto && "createEncodedStreams" in senderProto) {
    return "createEncodedStreams";
  }
  return "unsupported";
}

const loggedFallbackForCall = new Set<string>();

/** Logs the "no Insertable Streams support" fallback exactly ONCE per call (never per-frame), via this module's own minimal logger — see caveat 3 above. */
function logFallbackOnce(callId: string): void {
  if (loggedFallbackForCall.has(callId)) return;
  loggedFallbackForCall.add(callId);
  // eslint-disable-next-line no-console -- intentionally simple; swap for the app's real logging convention at integration time.
  console.warn(
    `[mediaEncryption] Insertable Streams not supported in this browser for call '${callId}' — ` +
      "media will flow through standard DTLS-SRTP transport encryption only (no frame-level E2E layer). " +
      "The call continues normally.",
  );
}

// -----------------------------------------------------------------------------
// Key derivation
// -----------------------------------------------------------------------------

export type MediaKeyContext =
  | { kind: "1:1"; peerUserId: string; peerDeviceId?: string; callId: string }
  | { kind: "group-own"; groupId: string; callId: string }
  | { kind: "group-remote"; groupId: string; senderUserId: string; senderDeviceId: string; callId: string };

/**
 * Derives (or re-derives, on rotation) the media-scoped key for a given
 * context. `callId` is folded into the HKDF `info` label so a fresh
 * derivation happens per call even against the same peer/group (see
 * session.ts's/senderKeys.ts's own doc comments for why deriving from the
 * stable root key/distribution seed — rather than a per-message key — is
 * what makes this safe and stable across an entire call).
 */
export async function deriveMediaKeyForContext(context: MediaKeyContext): Promise<MediaKeyMaterial> {
  const contextLabel = `call:${context.callId}`;
  switch (context.kind) {
    case "1:1":
      return deriveOneToOneMediaKey(context.peerUserId, contextLabel, context.peerDeviceId);
    case "group-own":
      return deriveOwnGroupMediaKey(context.groupId, contextLabel);
    case "group-remote":
      return deriveRemoteGroupMediaKey(context.groupId, context.senderUserId, context.senderDeviceId, contextLabel);
  }
}

// -----------------------------------------------------------------------------
// Sender / receiver transform attachment
// -----------------------------------------------------------------------------

export interface MediaEncryptionHandle {
  /**
   * Call on a join/leave/rekey event (group calls, reusing Encryption
   * Phase E3's existing rekey triggers) or once at 1:1 call start.
   * Installs the new key into the ring while keeping the previous one
   * valid briefly, so frames already in flight — or a peer who hasn't
   * processed the rotation yet — don't get dropped. See
   * mediaEncryptionCore.ts's `MediaKeyRing` doc comment for the exact
   * transition-window mechanics.
   */
  rotateKey(newKeyMaterial: MediaKeyMaterial): void;
  /** Tears down the transform — call when the track/call ends. */
  dispose(): void;
}

interface EncodedFrameLike {
  data: ArrayBuffer;
}

type Transformable = RTCRtpSender | RTCRtpReceiver;

function hasCreateEncodedStreams(obj: Transformable): obj is Transformable & {
  createEncodedStreams(): { readable: ReadableStream<EncodedFrameLike>; writable: WritableStream<EncodedFrameLike> };
} {
  return typeof (obj as unknown as { createEncodedStreams?: unknown }).createEncodedStreams === "function";
}

function hasScriptTransformSlot(obj: Transformable): obj is Transformable & { transform: unknown } {
  return "transform" in obj;
}

/**
 * Attaches the ENCRYPTING transform to a local outgoing track's sender.
 * Works for audio, video, and screen-share senders alike — this function
 * has no notion of track "kind," it just wraps whatever `.data` the
 * encoder already produced.
 */
export function attachSenderEncryption(
  sender: RTCRtpSender,
  initialKeyMaterial: MediaKeyMaterial,
  callId: string,
): MediaEncryptionHandle | undefined {
  const capability = detectInsertableStreamsCapability();
  if (capability === "unsupported") {
    logFallbackOnce(callId);
    return undefined;
  }

  const keyRing = new MediaKeyRing();
  keyRing.installKey(initialKeyMaterial.key, initialKeyMaterial.ivSalt);
  const counter = new FrameCounter();

  const transform = async (frame: EncodedFrameLike, controller: TransformStreamDefaultController<EncodedFrameLike>) => {
    const encrypted = await encryptFrame(keyRing, counter, frame.data);
    if (encrypted) frame.data = encrypted;
    // If `encrypted` is undefined (no key installed — shouldn't normally
    // happen since we install `initialKeyMaterial` above before
    // returning), the frame passes through as-is rather than being
    // dropped: a transient gap in encryption is preferable to a dropped
    // frame, and the DTLS-SRTP layer underneath still protects it in
    // transit regardless.
    controller.enqueue(frame);
  };

  let disposed = false;

  if (capability === "createEncodedStreams" && hasCreateEncodedStreams(sender)) {
    const streams = sender.createEncodedStreams();
    void streams.readable
      .pipeThrough(new TransformStream({ transform }))
      .pipeTo(streams.writable)
      .catch(() => {
        // A closed/aborted pipe (e.g. the track ended) isn't an error
        // worth surfacing here — `dispose()` is the intentional teardown
        // path.
      });
  } else if (capability === "rtcRtpScriptTransform" && hasScriptTransformSlot(sender)) {
    const { transform: scriptTransform, port } = createScriptTransform("sender", keyRing);
    sender.transform = scriptTransform;
    return {
      rotateKey: (newKeyMaterial) => {
        keyRing.installKey(newKeyMaterial.key, newKeyMaterial.ivSalt);
        port.postMessage({ type: "rotate-key", key: newKeyMaterial.key, ivSalt: newKeyMaterial.ivSalt });
      },
      dispose: () => {
        if (disposed) return;
        disposed = true;
        port.postMessage({ type: "dispose" });
        port.close();
      },
    };
  }

  return {
    rotateKey: (newKeyMaterial) => keyRing.installKey(newKeyMaterial.key, newKeyMaterial.ivSalt),
    dispose: () => {
      disposed = true;
    },
  };
}

/** Attaches the DECRYPTING transform to a remote incoming track's receiver. Same audio/video/screen-share-agnostic design as the sender side. */
export function attachReceiverEncryption(
  receiver: RTCRtpReceiver,
  initialKeyMaterial: MediaKeyMaterial,
  callId: string,
): MediaEncryptionHandle | undefined {
  const capability = detectInsertableStreamsCapability();
  if (capability === "unsupported") {
    logFallbackOnce(callId);
    return undefined;
  }

  const keyRing = new MediaKeyRing();
  keyRing.installKey(initialKeyMaterial.key, initialKeyMaterial.ivSalt);
  const replayWindow = new ReplayWindow();

  const transform = async (frame: EncodedFrameLike, controller: TransformStreamDefaultController<EncodedFrameLike>) => {
    const result = await decryptFrame(keyRing, replayWindow, frame.data);
    if (result.outcome === "decrypted") {
      frame.data = result.plaintext;
      controller.enqueue(frame);
      return;
    }
    // "replay-dropped" / "auth-failed" / "malformed": silently drop the
    // frame — per this phase's replay-protection requirement, a
    // non-increasing (beyond jitter tolerance) or unauthenticatable frame
    // is rejected, not passed through. Video/audio decoders tolerate an
    // occasional missing frame far better than a corrupted/replayed one.
  };

  let disposed = false;

  if (capability === "createEncodedStreams" && hasCreateEncodedStreams(receiver)) {
    const streams = receiver.createEncodedStreams();
    void streams.readable
      .pipeThrough(new TransformStream({ transform }))
      .pipeTo(streams.writable)
      .catch(() => {
        // See attachSenderEncryption's identical note.
      });
  } else if (capability === "rtcRtpScriptTransform" && hasScriptTransformSlot(receiver)) {
    const { transform: scriptTransform, port } = createScriptTransform("receiver", keyRing);
    receiver.transform = scriptTransform;
    return {
      rotateKey: (newKeyMaterial) => {
        keyRing.installKey(newKeyMaterial.key, newKeyMaterial.ivSalt);
        port.postMessage({ type: "rotate-key", key: newKeyMaterial.key, ivSalt: newKeyMaterial.ivSalt });
      },
      dispose: () => {
        if (disposed) return;
        disposed = true;
        port.postMessage({ type: "dispose" });
        port.close();
      },
    };
  }

  return {
    rotateKey: (newKeyMaterial) => keyRing.installKey(newKeyMaterial.key, newKeyMaterial.ivSalt),
    dispose: () => {
      disposed = true;
    },
  };
}

// -----------------------------------------------------------------------------
// RTCRtpScriptTransform wiring
//
// A single shared Worker (created lazily, once) hosts every sender's and
// receiver's transform — mirroring how real Insertable Streams E2EE
// implementations typically structure this, since spinning up one Worker
// per track is unnecessary overhead. Each call to `createScriptTransform`
// gets its OWN `MessageChannel`: one port goes to the worker (as part of
// the `RTCRtpScriptTransform` options, per spec — the worker receives it
// via `event.transformer.options.port`), the other stays here so
// `rotateKey`/`dispose` can talk to that SPECIFIC transform instance
// without cross-talk between concurrent tracks.
// -----------------------------------------------------------------------------

let sharedWorker: Worker | undefined;

function getSharedWorker(): Worker {
  if (!sharedWorker) {
    sharedWorker = new Worker(new URL("./mediaEncryptionWorker.js", import.meta.url), { type: "module" });
  }
  return sharedWorker;
}

function createScriptTransform(
  role: "sender" | "receiver",
  keyRing: MediaKeyRing,
): { transform: RTCRtpScriptTransform; port: MessagePort } {
  const worker = getSharedWorker();
  const channel = new MessageChannel();
  const currentEntry = keyRing.current();

  const transform = new (
    globalThis as unknown as {
      RTCRtpScriptTransform: new (worker: Worker, options: unknown, transfer: Transferable[]) => RTCRtpScriptTransform;
    }
  ).RTCRtpScriptTransform(
    worker,
    { role, port: channel.port2, initialKey: currentEntry?.key, initialIvSalt: currentEntry?.ivSalt },
    [channel.port2],
  );

  return { transform, port: channel.port1 };
}
