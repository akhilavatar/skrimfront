/**
 * src/lib/e2e/types.ts
 *
 * Shared types used across x3dh.ts, doubleRatchet.ts, and session.ts —
 * pulled into one place so the three modules don't duplicate or
 * circularly depend on each other's wire/state shapes. Nothing in this
 * file performs any cryptographic operation itself.
 */

// -----------------------------------------------------------------------------
// X3DH wire types
// -----------------------------------------------------------------------------

/**
 * Matches skrimchat-signaling's `GET /keys/bundle/:userId` response shape
 * exactly (see that repo's src/keyRegistry.ts) — this is the "given a
 * fetched prekey bundle" input x3dh.ts operates on. All key material here
 * is base64-encoded raw bytes, as the server stores/serves it.
 */
export interface PrekeyBundleResponse {
  userId: string;
  bundle: {
    identityPublicKey: string; // base64 raw X25519 public key
    signingIdentityPublicKey: string; // base64 raw Ed25519 public key
    signedPrekey: string; // base64 raw X25519 public key
    signedPreKeySignature: string; // base64 raw Ed25519 signature over signedPrekey's raw bytes
    oneTimePrekey: string | null; // base64 raw X25519 public key, or null if none were available
  };
}

/**
 * The X3DH-specific header the INITIATOR includes with the first
 * Double-Ratchet message of a new session, so the RESPONDER can complete
 * X3DH on their end (Signal's "initial message" — see
 * https://signal.org/docs/specifications/x3dh/#sending-the-initial-message).
 * Carries only public keys / ids — never anything secret.
 */
export interface X3dhInitialHeader {
  /** The initiator's own long-term X25519 identity public key. */
  identityPublicKey: string;
  /** The initiator's fresh, single-use X3DH ephemeral X25519 public key (EK_A). */
  ephemeralPublicKey: string;
  /** Which of the responder's one-time prekeys was consumed, if any (by its public key, since that's all the bundle ever exposed). */
  usedOneTimePrekeyPublicKey?: string;
}

// -----------------------------------------------------------------------------
// Double Ratchet wire types
// -----------------------------------------------------------------------------

/** `HEADER(dh_pub, pn, n)` per the Double Ratchet spec. */
export interface RatchetHeader {
  /** The sender's current ratchet public key (base64 raw X25519). */
  dhPublicKey: string;
  /** PN — length of the previous sending chain. */
  previousChainLength: number;
  /** N — message number within the current sending chain. */
  messageNumber: number;
}

/** One Double-Ratchet-encrypted message, ready to transmit. */
export interface RatchetEnvelope {
  header: RatchetHeader;
  /** base64, 12 random bytes, unique per message. */
  iv: string;
  /** base64 AES-256-GCM ciphertext (tag included, per Web Crypto API convention). */
  ciphertext: string;
}

/**
 * What session.ts actually hands the rest of the app / transmits over the
 * wire: a Double Ratchet envelope, plus — ONLY on the first message of a
 * brand new session — the X3DH header the recipient needs to derive the
 * same initial shared secret. Mirrors how Signal's own "PreKeySignalMessage"
 * wraps a normal ratchet message with X3DH bootstrap data for exactly the
 * first message of a conversation.
 */
export interface SessionEnvelope {
  ratchet: RatchetEnvelope;
  initialMessage?: X3dhInitialHeader;
}
