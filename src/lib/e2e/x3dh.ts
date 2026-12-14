/**
 * src/lib/e2e/x3dh.ts
 *
 * Encryption Phase E2 — X3DH (Extended Triple Diffie-Hellman) key
 * agreement, implemented exactly per the published spec:
 * https://signal.org/docs/specifications/x3dh/
 *
 * Scope: this module ONLY performs the X3DH key agreement (steps 2-4 of
 * the spec's "Sending the initial message" / "Receiving the initial
 * message" sections) to produce the initial shared secret "SK" and
 * associated data "AD" that seed a Double Ratchet session
 * (doubleRatchet.ts). It does not encrypt/decrypt any actual message
 * content, and has no notion of ongoing sessions — that's session.ts's
 * job, orchestrating this module + doubleRatchet.ts together.
 *
 * Spec steps implemented here, and which primitive realizes each one:
 *
 *   1. "Publishing keys" — NOT this module's job; that's
 *      keyStorage.ts (identity/signed-prekey/one-time-prekey generation
 *      and publishing via POST /devices/register, /keys/rotate,
 *      /keys/replenish) and the server (GET /keys/bundle/:userId).
 *
 *   2. "Sending the initial message" (initiator / Alice side —
 *      `initiateX3dhAsInitiator` below):
 *      a. Verify the bundle's signed prekey signature — Web Crypto
 *         `crypto.subtle.verify({name:"Ed25519"}, ...)`. NON-NEGOTIABLE
 *         per spec ("Bob's identity key and signed prekey signature
 *         SHOULD be verified" — treated here as mandatory, not optional):
 *         this is re-verified client-side even though the server already
 *         verified it at registration time (src/keyRegistry.ts,
 *         skrimchat-signaling) — the server is not trusted blindly.
 *      b. Generate Alice's ephemeral keypair EK_A — Web Crypto
 *         `crypto.subtle.generateKey({name:"X25519"}, false, ["deriveBits"])`.
 *         Transient: used only for the DH2-DH4 computations below, then
 *         allowed to fall out of scope — X3DH doesn't need it again after
 *         this function returns (only its PUBLIC key is carried forward,
 *         in the X3dhInitialHeader).
 *      c. Compute DH1 = DH(IK_A, SPK_B), DH2 = DH(EK_A, IK_B),
 *         DH3 = DH(EK_A, SPK_B), and (if a one-time prekey was available)
 *         DH4 = DH(EK_A, OPK_B) — each via
 *         `crypto.subtle.deriveBits({name:"X25519", public}, private, 256)`
 *         (keyStorage.ts's `deriveSharedSecretBits` for DH1, since that
 *         one uses Alice's LOCAL, already-stored identity key; this
 *         module directly for DH2-DH4, since those use the transient
 *         ephemeral key that never touches keyStorage.ts at all).
 *      d. KM = DH1 || DH2 || DH3 || DH4 (raw byte concatenation, in this
 *         exact order — see "Web Crypto primitive vs. orchestration"
 *         note below for why this step cannot avoid raw bytes).
 *      e. SK = HKDF(salt = 32 zero bytes, IKM = KM, info =
 *         "skrimchat-x3dh-v1") — `crypto.subtle.deriveBits({name:"HKDF",...})`.
 *         Raw bytes here are a DOCUMENTED EXCEPTION for a DIFFERENT reason
 *         than DH1-DH4's (see `deriveSK`'s own doc comment): "HKDF" is not
 *         a valid `deriveKey` OUTPUT type in the Web Crypto API at all, so
 *         there is no non-extractable-CryptoKey path for this step to
 *         even attempt — and SK's raw bytes are exactly what
 *         doubleRatchet.ts needs anyway, to seed its root key (itself
 *         raw, for a separate reason documented there).
 *      f. AD = Encode(IK_A) || Encode(IK_B) — plain byte concatenation of
 *         the two (non-secret) identity public keys; not a cryptographic
 *         operation, just data assembly for use as AEAD associated data
 *         later (doubleRatchet.ts).
 *      g. Alice deletes EK_A's private key material (implicit here — we
 *         never persist it anywhere, so it's gone once this function
 *         returns and the variable goes out of scope) and the DH1-DH4 raw
 *         bytes (same — never stored, only ever used to build KM inline).
 *
 *   3. "Receiving the initial message" (responder / Bob side —
 *      `completeX3dhAsResponder` below): the mirror-image computation —
 *      DH1 = DH(SPK_B, IK_A), DH2 = DH(IK_B, EK_A), DH3 = DH(SPK_B, EK_A),
 *      DH4 = DH(OPK_B, EK_A) if a one-time prekey was used — using
 *      keyStorage.ts's `deriveSharedSecretBits` for ALL FOUR (all of
 *      Bob's private keys here are ones keyStorage.ts already manages:
 *      his identity, his signed prekey, and — looked up by public key via
 *      `findOneTimePrekeyIdByPublicKey` — the specific one-time prekey
 *      Alice used, which is then deleted via `consumeOneTimePrekey`,
 *      exactly once, per spec). Same KM/HKDF/AD construction as above,
 *      with AD's concatenation order kept as initiator-then-responder
 *      (i.e. Encode(IK_A) || Encode(IK_B) from BOTH sides' point of view)
 *      so the two sides compute an IDENTICAL AD.
 *
 * Web Crypto primitive vs. orchestration split, explicitly:
 *   - CRYPTOGRAPHIC: every DH (`deriveBits` with `{name:"X25519"}`),
 *     the Ed25519 signature check (`verify`), and the final HKDF
 *     (`deriveKey` with `{name:"HKDF"}`) are all real Web Crypto API
 *     calls — nothing here is a hand-rolled substitute.
 *   - ORCHESTRATION (non-cryptographic): fetching/shape-checking the
 *     bundle is the caller's job (session.ts); concatenating DH1..DH4
 *     into KM is plain byte-array assembly (`concatBytes`,
 *     src/lib/e2e/codec.ts); building the X3dhInitialHeader object;
 *     deciding whether a one-time prekey is available.
 *
 * DOCUMENTED EXCEPTION (raw bytes, per the task's own allowance for
 * "where the Web Crypto API has no deriveKey path for that specific
 * step"): DH1 through DH4 all use `deriveBits`, not `deriveKey`, because
 * the X3DH spec's construction concatenates FOUR independent DH outputs
 * into one KM buffer before a SINGLE HKDF call. `deriveKey` chains an ECDH
 * result directly into ONE opaque, non-extractable key — there is no Web
 * Crypto operation that concatenates multiple opaque keys' underlying
 * material together, so keeping each DH_i as a separate non-extractable
 * CryptoKey would make it impossible to build KM at all. Raw bytes are
 * therefore the ONLY way to implement X3DH's published construction
 * exactly, not a shortcut. The bytes exist only as far as concatenation
 * and the single HKDF `deriveKey` import require — the FINAL output (SK)
 * goes straight back to being a non-extractable CryptoKey, and none of
 * DH1..DH4 or KM are ever persisted anywhere.
 */

import { webKeyStorage, type LocalKeyRef } from "./keyStorage.js";
import { bytesToBase64, base64ToBytes, concatBytes, utf8ToBytes } from "./codec.js";
import type { PrekeyBundleResponse, X3dhInitialHeader } from "./types.js";

const HKDF_INFO = utf8ToBytes("skrimchat-x3dh-v1");
const HKDF_SALT = new Uint8Array(32); // 32 zero bytes, per X3DH spec recommendation.
const SK_HASH = "SHA-256";

export interface X3dhResult {
  /**
   * The initial shared secret, as raw bytes. See `deriveSK`'s doc comment
   * below for why this is raw rather than a non-extractable CryptoKey:
   * "HKDF" is a valid Web Crypto derive ALGORITHM but, per the Web Crypto
   * spec's "get key length" algorithm (confirmed empirically against
   * Node's implementation), NOT a valid `deriveKey` OUTPUT type — there is
   * no way to derive directly into an opaque "HKDF-typed" CryptoKey.
   * doubleRatchet.ts needs SK's raw bytes anyway, to seed its root key
   * (which itself must be raw for a separate, unrelated reason — see that
   * module's doc comment).
   */
  sk: Uint8Array;
  /** Encode(IK_initiator) || Encode(IK_responder), for use as AEAD associated data by every message in the resulting session. */
  ad: Uint8Array;
}

/**
 * Verifies a signed prekey's Ed25519 signature against the claimed
 * signing identity key — the same check skrimchat-signaling's
 * `src/services/keyCryptoService.ts` performs server-side at
 * registration/rotation time, re-run here client-side because a client
 * completing X3DH must not simply trust that the server did this
 * correctly (or that the bundle wasn't tampered with in transit/at rest).
 */
export async function verifySignedPrekeySignature(
  signingIdentityPublicKeyBase64: string,
  signedPrekeyBase64: string,
  signatureBase64: string,
): Promise<boolean> {
  try {
    const signingPublicKey = await crypto.subtle.importKey(
      "raw",
      base64ToBytes(signingIdentityPublicKeyBase64),
      { name: "Ed25519" },
      false,
      ["verify"],
    );
    return await crypto.subtle.verify(
      { name: "Ed25519" },
      signingPublicKey,
      base64ToBytes(signatureBase64),
      base64ToBytes(signedPrekeyBase64),
    );
  } catch {
    // Malformed key/signature material is a verification FAILURE, not an
    // exception the caller needs to handle separately.
    return false;
  }
}

async function importX25519PublicKey(base64: string): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", base64ToBytes(base64), { name: "X25519" }, false, []);
}

/**
 * HKDF(salt, KM, info) -> SK.
 *
 * DOCUMENTED EXCEPTION: this uses `deriveBits`, not `deriveKey`, and
 * returns raw bytes — NOT because concatenation forces it (that
 * reasoning applies to DH1..DH4 above, not to this step), but because
 * "HKDF" is only a valid Web Crypto derive ALGORITHM, not a valid
 * `deriveKey` OUTPUT key type: there is no Web Crypto operation that
 * derives directly into an opaque, re-deriveable "HKDF-typed" CryptoKey.
 * (Concretely: `deriveKey({name:"HKDF",...}, km, {name:"HKDF"}, ...)`
 * rejects — confirmed against Node's Web Crypto implementation. Deriving
 * into a CONCRETE type like HMAC or AES-GCM via HKDF works fine — see
 * doubleRatchet.ts's `kdfRootKey`, which does exactly that for the chain
 * key half of its own HKDF derivation — but SK's job here is to become
 * the ratchet's ROOT key, which independently needs to be raw bytes
 * anyway, for the reason documented in doubleRatchet.ts's module doc
 * comment. So raw output is both the only available option AND already
 * exactly the form the very next step needs.)
 */
async function deriveSK(km: Uint8Array): Promise<Uint8Array> {
  const kmKey = await crypto.subtle.importKey("raw", km, "HKDF", false, ["deriveBits", "deriveKey"]);
  const skBits = await crypto.subtle.deriveBits(
    { name: "HKDF", hash: SK_HASH, salt: HKDF_SALT, info: HKDF_INFO },
    kmKey,
    256,
  );
  return new Uint8Array(skBits);
}

/**
 * Initiator (Alice) side of X3DH: given Bob's fetched prekey bundle (the
 * exact shape `GET /keys/bundle/:userId` returns), performs the full X3DH
 * key agreement and returns the shared secret + associated data, plus the
 * X3DH header Alice must send Bob as part of her first message so he can
 * complete the mirror-image computation.
 */
export async function initiateX3dhAsInitiator(
  bundleResponse: PrekeyBundleResponse,
): Promise<{ result: X3dhResult; initialHeader: X3dhInitialHeader }> {
  const { bundle } = bundleResponse;

  const signatureValid = await verifySignedPrekeySignature(
    bundle.signingIdentityPublicKey,
    bundle.signedPrekey,
    bundle.signedPreKeySignature,
  );
  if (!signatureValid) {
    throw new Error(
      `X3DH aborted: signed prekey signature verification failed for user '${bundleResponse.userId}'. ` +
        "Refusing to establish a session against an unverifiable bundle.",
    );
  }

  const myIdentity = await webKeyStorage.getOrCreateDeviceIdentity();

  // Step 2b: Alice's fresh, single-use ephemeral keypair. Transient by
  // design — only its PUBLIC key is ever carried forward (in
  // initialHeader below); the private key is never persisted anywhere.
  const ephemeralKeyPair = (await crypto.subtle.generateKey({ name: "X25519" }, false, [
    "deriveBits",
  ])) as CryptoKeyPair;

  const bobIdentityPublicKey = await importX25519PublicKey(bundle.identityPublicKey);
  const bobSignedPrekeyPublicKey = await importX25519PublicKey(bundle.signedPrekey);

  // Step 2c: DH1 uses Alice's LOCAL, already-stored identity private key
  // — that's a keyStorage.ts-managed key, so this DH goes through
  // `deriveSharedSecretBits` (the private key itself never leaves
  // keyStorage.ts). DH2-DH4 all use the transient ephemeral private key
  // generated just above, which this module holds directly (nothing to
  // look up in keyStorage.ts for those).
  const dh1 = await webKeyStorage.deriveSharedSecretBits({ type: "identity" }, bundle.signedPrekey);
  const dh2 = await crypto.subtle.deriveBits(
    { name: "X25519", public: bobIdentityPublicKey },
    ephemeralKeyPair.privateKey,
    256,
  );
  const dh3 = await crypto.subtle.deriveBits(
    { name: "X25519", public: bobSignedPrekeyPublicKey },
    ephemeralKeyPair.privateKey,
    256,
  );

  let dh4: ArrayBuffer | undefined;
  if (bundle.oneTimePrekey) {
    const bobOneTimePrekeyPublicKey = await importX25519PublicKey(bundle.oneTimePrekey);
    dh4 = await crypto.subtle.deriveBits(
      { name: "X25519", public: bobOneTimePrekeyPublicKey },
      ephemeralKeyPair.privateKey,
      256,
    );
  }

  // Step 2d: KM = DH1 || DH2 || DH3 || DH4 (order fixed by spec; DH4
  // omitted entirely, not zero-padded, when no one-time prekey existed).
  const km = dh4 ? concatBytes(dh1, dh2, dh3, dh4) : concatBytes(dh1, dh2, dh3);

  // Step 2e.
  const sk = await deriveSK(km);

  // Step 2f: AD = Encode(IK_A) || Encode(IK_B), A = initiator (us), B =
  // responder (Bob) — this fixed ordering (initiator-then-responder) must
  // match exactly what completeX3dhAsResponder computes on the other end.
  const ad = concatBytes(base64ToBytes(myIdentity.identityPublicKey), base64ToBytes(bundle.identityPublicKey));

  const ephemeralPublicKeyBase64 = bytesToBase64(await crypto.subtle.exportKey("raw", ephemeralKeyPair.publicKey));

  const initialHeader: X3dhInitialHeader = {
    identityPublicKey: myIdentity.identityPublicKey,
    ephemeralPublicKey: ephemeralPublicKeyBase64,
    usedOneTimePrekeyPublicKey: bundle.oneTimePrekey ?? undefined,
  };

  return { result: { sk, ad }, initialHeader };
}

/**
 * Responder (Bob) side of X3DH: given the X3DH header carried on the
 * initiator's first message, completes the mirror-image key agreement
 * using this device's own identity/signed-prekey/one-time-prekey private
 * keys (all via keyStorage.ts — Bob never generates anything new here;
 * X3DH's responder side only ever consumes keys it already published).
 *
 * Consumes (deletes) the one-time prekey used, if any — per spec, a
 * one-time prekey is used at most once.
 */
export async function completeX3dhAsResponder(
  header: X3dhInitialHeader,
  options: { deferOneTimePrekeyConsumption?: boolean } = {},
): Promise<X3dhResult & { oneTimePrekeyId?: string }> {
  const myIdentity = await webKeyStorage.getOrCreateDeviceIdentity();

  let oneTimePrekeyId: string | undefined;
  if (header.usedOneTimePrekeyPublicKey) {
    oneTimePrekeyId = await webKeyStorage.findOneTimePrekeyIdByPublicKey(header.usedOneTimePrekeyPublicKey);
    if (!oneTimePrekeyId) {
      throw new Error(
        "X3DH aborted: initiator claims a one-time prekey that isn't (or is no longer) held locally " +
          "— it may have already been consumed by a concurrent handshake, or never belonged to this device.",
      );
    }
  }

  // Step 3: DH1 = DH(SPK_B, IK_A), DH2 = DH(IK_B, EK_A), DH3 = DH(SPK_B, EK_A),
  // DH4 = DH(OPK_B, EK_A) if used — all four use LOCAL private keys
  // keyStorage.ts already manages, against the initiator's public keys
  // carried in `header`.
  const dh1 = await webKeyStorage.deriveSharedSecretBits({ type: "signedPrekey" }, header.identityPublicKey);
  const dh2 = await webKeyStorage.deriveSharedSecretBits({ type: "identity" }, header.ephemeralPublicKey);
  const dh3 = await webKeyStorage.deriveSharedSecretBits({ type: "signedPrekey" }, header.ephemeralPublicKey);

  let dh4: ArrayBuffer | undefined;
  if (oneTimePrekeyId) {
    const localKeyRef: LocalKeyRef = { type: "oneTimePrekey", id: oneTimePrekeyId };
    dh4 = await webKeyStorage.deriveSharedSecretBits(localKeyRef, header.ephemeralPublicKey);
  }

  const km = dh4 ? concatBytes(dh1, dh2, dh3, dh4) : concatBytes(dh1, dh2, dh3);
  const sk = await deriveSK(km);

  // AD = Encode(IK_A) || Encode(IK_B): A = initiator (the peer who sent
  // us this header), B = responder (us) — same fixed ordering as
  // initiateX3dhAsInitiator, just with "us"/"them" swapped relative to
  // that function.
  const ad = concatBytes(base64ToBytes(header.identityPublicKey), base64ToBytes(myIdentity.identityPublicKey));

  // Spec: a one-time prekey is used AT MOST ONCE. Consume it now that
  // it's actually been used in a successful DH computation above.
  //
  // Group messages Part 2: callers can defer this until the first message
  // has actually decrypted (session.ts does) — otherwise a corrupted or
  // forged first message would burn the one-time prekey and the GENUINE
  // message carrying the same header could never start the session.
  if (oneTimePrekeyId && !options.deferOneTimePrekeyConsumption) {
    await webKeyStorage.consumeOneTimePrekey(oneTimePrekeyId);
  }

  return { sk, ad, oneTimePrekeyId };
}
