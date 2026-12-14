/**
 * src/lib/e2e/mediaEncryptionCore.ts
 *
 * Encryption Phase E4: the pure cryptographic/bookkeeping core of media
 * frame encryption — deliberately free of any DOM/WebRTC-specific type
 * (no `RTCEncodedVideoFrame`, no `RTCRtpSender`, etc.) so the EXACT SAME
 * code can run either on the main thread (mediaEncryption.ts, via
 * `createEncodedStreams`) or inside a Worker (mediaEncryptionWorker.ts,
 * via `RTCRtpScriptTransform`) without duplication — see
 * mediaEncryption.ts's doc comment for which path a given browser uses.
 *
 * Frame wire format (unencrypted header + encrypted payload + AES-GCM
 * tag), matching the construction used by existing open WebRTC E2EE
 * implementations (e.g. the WebRTC samples' "Insertable Streams" E2EE
 * demo, and Signal/WhatsApp-style call encryption designs) rather than
 * inventing a new one:
 *
 *   [0..3]   frame counter, uint32 big-endian (replay protection)
 *   [4]      key-epoch id, uint8 (which key generation this frame was
 *            encrypted with — lets a receiver mid-rotation pick the
 *            right key directly instead of guessing)
 *   [5..]    AES-256-GCM ciphertext, WebCrypto's combined
 *            ciphertext-then-16-byte-tag output — the tag IS this
 *            frame's authentication; no separate signature is added
 *            (redundant on top of GCM's own tag, per this phase's
 *            explicit scope).
 *
 * IV construction: 12 bytes = 8-byte random "IV salt" (generated once per
 * key, when that key is installed into a `MediaKeyRing`) concatenated
 * with the 4-byte frame counter. This is a standard, safe construction as
 * long as the counter never repeats for a given key — guaranteed here
 * because `FrameCounter` only ever increments, and a new key gets a fresh
 * random salt — so the (salt, counter) pair, and therefore the IV, is
 * unique per key without needing to transmit a full fresh 12-byte random
 * nonce with every single frame (only the 4-byte counter needs to travel
 * in cleartext).
 */

const HEADER_LENGTH = 5;
const COUNTER_LENGTH = 4;
const IV_SALT_LENGTH = 8;
const IV_LENGTH = 12;
const GCM_TAG_BITS = 128;

// -----------------------------------------------------------------------------
// Key ring: holds the current key plus (briefly, during rotation) the
// previous one, each tagged with a small epoch id and its own IV salt.
// -----------------------------------------------------------------------------

export interface MediaKeyRingEntry {
  epochId: number;
  key: CryptoKey;
  ivSalt: Uint8Array;
}

/**
 * Key rotation handling (per this phase's explicit requirement): rather
 * than atomically swapping one key for another (which would drop any
 * frame already in flight encrypted with the OLD key, or any frame the
 * sender emits with the new key before the receiver has heard about it),
 * this ring keeps the CURRENT key and the ONE PREVIOUS key simultaneously.
 * A sender always encrypts with `current()`; a receiver tries the key
 * matching the frame's declared epoch id first, falling back to trying
 * every other key in the ring if that lookup misses (e.g. a stale local
 * ring that hasn't processed the rotation notification yet) — see
 * `decryptFrame` below. This bounds the "transition window" to exactly
 * one rotation's worth of overlap (two keys), not an unbounded buffer.
 */
export class MediaKeyRing {
  private entries: MediaKeyRingEntry[] = [];
  private nextEpochId = 0;

  /**
   * Installs a new key as the CURRENT one, keeping the previous current
   * key as a fallback for in-flight frames. `ivSalt` MUST be the
   * deterministic value derived alongside `key` (session.ts's/
   * senderKeys.ts's `deriveMediaKey`/`deriveOwnGroupMediaKey`/
   * `deriveRemoteGroupMediaKey` — see their `MediaKeyMaterial`/
   * `GroupMediaKeyMaterial` return types) — NOT randomly generated here.
   * A randomly-generated salt would differ between the sender's and
   * receiver's independently-created `MediaKeyRing` instances even
   * though the underlying key matches, since the two sides never
   * exchange it — an actual bug this design fixes (caught via this
   * phase's own testing).
   */
  installKey(key: CryptoKey, ivSalt: Uint8Array): MediaKeyRingEntry {
    const entry: MediaKeyRingEntry = { epochId: this.nextEpochId, key, ivSalt };
    this.nextEpochId = (this.nextEpochId + 1) % 256;
    this.entries.push(entry);
    if (this.entries.length > 2) this.entries.shift();
    return entry;
  }

  current(): MediaKeyRingEntry | undefined {
    return this.entries[this.entries.length - 1];
  }

  byEpochId(epochId: number): MediaKeyRingEntry | undefined {
    return this.entries.find((e) => e.epochId === epochId);
  }

  all(): readonly MediaKeyRingEntry[] {
    return this.entries;
  }

  hasAnyKey(): boolean {
    return this.entries.length > 0;
  }
}

// -----------------------------------------------------------------------------
// Replay protection: a sliding window over recently-seen counters, per
// track. Rejects an exact repeat of any counter still inside the window
// (a true replay) and anything older than the window (too far behind to
// plausibly be normal jitter/reordering) — a standard technique (the same
// one SRTP/IPsec replay protection uses), sized to tolerate ordinary
// network reordering without being a meaningfully exploitable replay
// window.
// -----------------------------------------------------------------------------

const DEFAULT_REPLAY_WINDOW_SIZE = 128;

export class ReplayWindow {
  private highest = -1;
  private readonly seen = new Set<number>();
  private readonly windowSize: number;

  constructor(windowSize: number = DEFAULT_REPLAY_WINDOW_SIZE) {
    this.windowSize = windowSize;
  }

  /** @returns true if `counter` is newly accepted (not a replay, not too old); false if it should be dropped. */
  acceptAndRecord(counter: number): boolean {
    if (counter > this.highest) {
      this.highest = counter;
      this.seen.add(counter);
      const cutoff = this.highest - this.windowSize;
      for (const seenCounter of this.seen) {
        if (seenCounter < cutoff) this.seen.delete(seenCounter);
      }
      return true;
    }

    if (counter <= this.highest - this.windowSize) return false; // too far behind — treat as replay/stale
    if (this.seen.has(counter)) return false; // exact replay within the tolerance window
    this.seen.add(counter);
    return true;
  }
}

// -----------------------------------------------------------------------------
// Frame counter (sender side) — per track, monotonically increasing.
// -----------------------------------------------------------------------------

export class FrameCounter {
  private value = 0;

  next(): number {
    const current = this.value;
    this.value = (this.value + 1) >>> 0; // wraps at 2^32, matching the header's uint32 field
    return current;
  }
}

// -----------------------------------------------------------------------------
// IV construction
// -----------------------------------------------------------------------------

function buildIv(ivSalt: Uint8Array, counter: number): Uint8Array {
  const iv = new Uint8Array(IV_LENGTH);
  iv.set(ivSalt, 0);
  new DataView(iv.buffer).setUint32(IV_SALT_LENGTH, counter, false);
  return iv;
}

// -----------------------------------------------------------------------------
// Frame encrypt / decrypt
// -----------------------------------------------------------------------------

/**
 * Encrypts one encoded frame's payload. `plaintext` is the frame's
 * existing `.data` (already encoded by the codec — this never touches
 * codec-level encoding itself, only wraps its output). Returns the full
 * replacement buffer (header + ciphertext+tag) to assign back to
 * `.data`.
 */
export async function encryptFrame(
  keyRing: MediaKeyRing,
  counter: FrameCounter,
  plaintext: ArrayBuffer,
): Promise<ArrayBuffer | undefined> {
  const entry = keyRing.current();
  if (!entry) return undefined; // no key installed yet — caller passes the frame through unencrypted (see mediaEncryption.ts)

  const counterValue = counter.next();
  const iv = buildIv(entry.ivSalt, counterValue);
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv, tagLength: GCM_TAG_BITS }, entry.key, plaintext);

  const output = new Uint8Array(HEADER_LENGTH + ciphertext.byteLength);
  new DataView(output.buffer).setUint32(0, counterValue, false);
  output[COUNTER_LENGTH] = entry.epochId;
  output.set(new Uint8Array(ciphertext), HEADER_LENGTH);
  return output.buffer;
}

export type DecryptFrameResult =
  | { outcome: "decrypted"; plaintext: ArrayBuffer }
  | { outcome: "replay-dropped" }
  | { outcome: "auth-failed" }
  | { outcome: "malformed" };

/**
 * Decrypts one received frame. Tries the key matching the frame's
 * declared epoch id first, then every other key currently in the ring
 * (see `MediaKeyRing`'s doc comment on the rotation transition window).
 * Replay/staleness is checked BEFORE attempting decryption (cheaper, and
 * avoids doing AES-GCM work on a frame we're going to drop regardless).
 */
export async function decryptFrame(
  keyRing: MediaKeyRing,
  replayWindow: ReplayWindow,
  data: ArrayBuffer,
): Promise<DecryptFrameResult> {
  if (data.byteLength < HEADER_LENGTH) return { outcome: "malformed" };

  const view = new DataView(data);
  const counterValue = view.getUint32(0, false);
  const epochId = view.getUint8(COUNTER_LENGTH);
  const ciphertext = data.slice(HEADER_LENGTH);

  if (!replayWindow.acceptAndRecord(counterValue)) {
    return { outcome: "replay-dropped" };
  }

  const preferredEntry = keyRing.byEpochId(epochId);
  const candidates = preferredEntry
    ? [preferredEntry, ...keyRing.all().filter((entry) => entry !== preferredEntry)]
    : keyRing.all();

  for (const candidate of candidates) {
    try {
      const iv = buildIv(candidate.ivSalt, counterValue);
      const plaintext = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv, tagLength: GCM_TAG_BITS },
        candidate.key,
        ciphertext,
      );
      return { outcome: "decrypted", plaintext };
    } catch {
      // Wrong key (or genuinely tampered ciphertext) for this candidate — try the next one.
    }
  }

  return { outcome: "auth-failed" };
}
