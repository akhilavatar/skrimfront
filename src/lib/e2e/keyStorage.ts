/**
 * src/lib/e2e/keyStorage.ts
 *
 * Encryption Phase E1: client-side identity & key management for the
 * skrimchat-app web client (Vite/React), talking to skrimchat-signaling's
 * key-registry HTTP routes (POST /devices/register, POST /keys/rotate,
 * POST /keys/replenish, GET /keys/bundle/:userId, GET /key/:userId).
 *
 * Scope reminder: this module generates, stores, signs with, and rotates
 * KEYS only. It does not implement X3DH, the Double Ratchet, Sender Keys,
 * MLS, or any message/call encryption — there is no notion of a "session"
 * here, only key material and key handles.
 *
 * Security properties:
 *   - Every private key is generated with `extractable: false`. Per the
 *     WebCrypto spec, the `extractable` flag passed to `generateKey` for an
 *     asymmetric algorithm governs the PRIVATE key; the PUBLIC key
 *     `CryptoKey` is always exportable (it isn't secret), which is what
 *     lets `exportPublicKeyBase64` below work without ever touching a
 *     private key's raw bytes.
 *   - Private keys never leave the CryptoKey abstraction: they're generated
 *     non-extractable, used only via `crypto.subtle.sign`/`deriveBits`, and
 *     persisted by storing the `CryptoKeyPair` object itself in IndexedDB.
 *     IndexedDB uses the structured-clone algorithm, which explicitly
 *     supports (and preserves the non-extractability of) `CryptoKey`
 *     objects — unlike `localStorage`, which can only hold strings, and so
 *     could only ever store a key by exporting it first. This module never
 *     calls `localStorage` and never produces a serializable/exportable
 *     form of any private key.
 *
 * Portability: every export here is an async method on a plain interface
 * (`KeyStorageBackend`) operating on base64-encoded raw public key bytes
 * and opaque string ids — nothing here is web-specific in its call shape.
 * A future React Native client can implement `KeyStorageBackend` against
 * platform secure storage (iOS Keychain / Android Keystore) without any
 * caller needing to change; only `webKeyStorage` (the concrete
 * IndexedDB+WebCrypto implementation) is web-specific, and it's the ONLY
 * implementation this phase builds.
 */

// -----------------------------------------------------------------------------
// Public types
// -----------------------------------------------------------------------------

/** A signed prekey submission, matching the server's `signedPrekey` shape. */
export interface SignedPrekeySubmission {
  publicKey: string; // base64 raw X25519 public key
  signature: string; // base64 raw Ed25519 signature over the raw public key bytes
}

/**
 * The non-cryptographic metadata `deviceRegisterSchema` (skrimchat-signaling
 * src/validators/keySchemas.ts) requires alongside the key material below —
 * `userId`, `deviceName`, `deviceType`, `platform` are all required with no
 * server-side default. Deliberately NOT derived inside this module: this
 * file's whole scope is key material (see doc comment above), so it has no
 * dependency on auth state or `navigator`. The caller (deviceRegistration.ts,
 * which already talks to authStore for the bearer token) supplies this.
 */
export interface DeviceRegistrationMetadata {
  userId: string;
  deviceName: string;
  deviceType: string;
  platform: string;
}

/** Everything needed for the initial `POST /devices/register` call body. */
export interface DeviceRegistrationPayload extends DeviceRegistrationMetadata {
  deviceId: string;
  signingIdentityPublicKey: string; // base64 raw Ed25519 public key
  identityPublicKey: string; // base64 raw X25519 public key
  signedPrekey: SignedPrekeySubmission;
  oneTimePrekeys: string[]; // base64 raw X25519 public keys
}

/**
 * Identifies which of this device's LOCAL private keys to use for an ECDH
 * operation (see `deriveSharedSecretBits` below) — added in Phase E2 so
 * src/lib/e2e/x3dh.ts and src/lib/e2e/doubleRatchet.ts can perform X3DH's
 * DH1/DH2 (identity key) and Bob's DH1/DH3/DH4 (signed prekey / one-time
 * prekey) computations without this module ever handing a private
 * `CryptoKey` out of its own abstraction.
 */
export type LocalKeyRef =
  | { type: "identity" }
  | { type: "signedPrekey" }
  | { type: "oneTimePrekey"; id: string };

/**
 * Platform-agnostic key storage interface. See module doc comment above —
 * only `webKeyStorage` (WebCrypto + IndexedDB) is implemented in this
 * phase; a native implementation would satisfy this same interface.
 */
export interface KeyStorageBackend {
  /** True if this device already has a locally-generated identity. */
  hasDeviceIdentity(): Promise<boolean>;

  /**
   * Generates (on first call) or returns (on subsequent calls) this
   * device's signing identity (Ed25519) and identity (X25519) keypairs,
   * plus a persistent random deviceId, all stored locally. Idempotent:
   * calling this repeatedly never regenerates existing keys.
   */
  getOrCreateDeviceIdentity(): Promise<{
    deviceId: string;
    signingIdentityPublicKey: string;
    identityPublicKey: string;
  }>;

  /**
   * Generates a fresh X25519 signed-prekey keypair, signs its raw public
   * key bytes with the device's Ed25519 signing identity key, and
   * persists the new keypair as "current" (replacing any previous one
   * held locally — the server-side previous key's grace period, if any,
   * is tracked server-side, not here).
   */
  generateSignedPrekey(): Promise<SignedPrekeySubmission>;

  /** Alias for generateSignedPrekey(), used before calling POST /keys/rotate. */
  rotateSignedPrekey(): Promise<SignedPrekeySubmission>;

  /**
   * Generates `count` fresh X25519 one-time-prekey keypairs, persists all
   * of them locally, and returns their public keys — for use in the
   * initial POST /devices/register body or a later POST /keys/replenish
   * call.
   */
  generateOneTimePrekeys(count: number): Promise<string[]>;

  /** Builds the full body for POST /devices/register in one call. */
  buildDeviceRegistrationPayload(
    metadata: DeviceRegistrationMetadata,
    initialOneTimePrekeyCount?: number,
  ): Promise<DeviceRegistrationPayload>;

  /**
   * Signs arbitrary bytes with this device's Ed25519 signing identity
   * private key. General-purpose escape hatch for future callers (e.g. a
   * future X3DH/Double-Ratchet layer) — this module itself only uses
   * signing for the signed-prekey case above.
   */
  signWithIdentityKey(dataBase64: string): Promise<string>;

  /** Irreversibly deletes all locally-stored key material for this device. */
  wipeDevice(): Promise<void>;

  // ---------------------------------------------------------------------
  // Phase E2 additions below. Each is a thin ECDH/lookup primitive over
  // key material this module ALREADY manages — nothing here changes any
  // behavior of the methods above, and no private key is ever returned in
  // exportable form. Added because src/lib/e2e/x3dh.ts and
  // src/lib/e2e/doubleRatchet.ts need to perform ECDH with this device's
  // identity/signed-prekey/one-time-prekey private keys, which were
  // previously only usable internally (via signWithIdentityKey's Ed25519
  // signing path, which is a different primitive entirely from X25519
  // ECDH).
  // ---------------------------------------------------------------------

  /**
   * Performs X25519 ECDH between the LOCAL private key identified by
   * `localKeyRef` and a peer's raw X25519 public key, returning the raw
   * shared-secret bytes. Raw bytes (not a CryptoKey) are returned here
   * because X3DH's spec-mandated construction concatenates multiple DH
   * outputs (DH1..DH4) before a single HKDF call — see x3dh.ts's doc
   * comment for why that specific step cannot avoid raw bytes. The
   * private key itself never leaves this module; only the DH OUTPUT does.
   */
  deriveSharedSecretBits(localKeyRef: LocalKeyRef, peerPublicKeyBase64: string): Promise<ArrayBuffer>;

  /**
   * Returns this device's current signed-prekey `CryptoKeyPair` directly
   * (both keys, private one non-extractable) — needed because the Double
   * Ratchet spec has the RESPONDER side bootstrap its ratchet using its
   * existing signed-prekey pair AS its first ratchet keypair (see
   * doubleRatchet.ts's `initRatchetBob`), which requires the actual
   * `CryptoKeyPair` object (an opaque handle), not just a derived value.
   * Returns `undefined` if no signed prekey has been generated yet.
   */
  getSignedPrekeyPair(): Promise<CryptoKeyPair | undefined>;

  /**
   * Finds the internal storage id for a locally-held one-time prekey by
   * its (base64) public key — needed because the wire bundle from `GET
   * /keys/bundle/:userId` only ever carries public keys, never this
   * module's internal per-key ids, so the RESPONDER has to correlate "the
   * OPK public key the initiator says it used" back to one of ITS OWN
   * stored keypairs before it can derive DH4 or consume the key.
   */
  findOneTimePrekeyIdByPublicKey(publicKeyBase64: string): Promise<string | undefined>;

  /**
   * Deletes a specific one-time prekey by its internal id — the X3DH spec
   * requires a one-time prekey be used at most once and then discarded.
   */
  consumeOneTimePrekey(id: string): Promise<void>;
}

// -----------------------------------------------------------------------------
// base64 <-> bytes helpers (browser-safe; no Node Buffer)
// -----------------------------------------------------------------------------

function bytesToBase64(bytes: ArrayBuffer | Uint8Array): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = "";
  for (let i = 0; i < arr.length; i++) {
    binary += String.fromCharCode(arr[i]);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function randomId(): string {
  return crypto.randomUUID();
}

// -----------------------------------------------------------------------------
// IndexedDB plumbing
//
// Deliberately raw IndexedDB (no external dependency) — this module needs
// to store live, non-extractable CryptoKeyPair objects, which requires
// IndexedDB's structured-clone support; a thin Promise wrapper around the
// handful of operations actually needed is simpler than adding a
// dependency for it.
// -----------------------------------------------------------------------------

const DB_NAME = "skrimchat-e2e-keystore";
const DB_VERSION = 1;
const STORE_KEYPAIRS = "keyPairs"; // name -> CryptoKeyPair | CryptoKeyPair[]
const STORE_META = "meta"; // name -> string (e.g. deviceId)

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_KEYPAIRS)) {
        db.createObjectStore(STORE_KEYPAIRS);
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Failed to open IndexedDB"));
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

async function idbClearAll(): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_KEYPAIRS, STORE_META], "readwrite");
    tx.objectStore(STORE_KEYPAIRS).clear();
    tx.objectStore(STORE_META).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Failed to clear key store"));
  });
}

// -----------------------------------------------------------------------------
// WebCrypto key generation helpers
// -----------------------------------------------------------------------------

/** Ed25519 keypair for signing (the device's long-term "signing identity"). */
async function generateSigningIdentityKeyPair(): Promise<CryptoKeyPair> {
  return crypto.subtle.generateKey({ name: "Ed25519" }, /* extractable */ false, [
    "sign",
    "verify",
  ]) as Promise<CryptoKeyPair>;
}

/**
 * X25519 keypair, used for both the long-term identity key and every
 * prekey.
 *
 * Phase E2 addition: usages now include `"deriveKey"` alongside the
 * original `"deriveBits"` — purely additive (every existing caller that
 * only ever used `deriveBits` keeps working identically; this just also
 * allows a NEW caller, e.g. src/lib/e2e/doubleRatchet.ts, to derive
 * directly into a non-extractable HKDF-typed key via `deriveKey` instead
 * of exposing raw ECDH output, where the Web Crypto API supports it — see
 * that module's doc comments for exactly where and why). Keys generated
 * by an OLDER build of this module (Phase E1, `deriveBits`-only usage)
 * remain valid and keep working via `deriveBits`; WebCrypto key usages are
 * immutable post-generation, so this widening only affects KEYS GENERATED
 * FROM NOW ON (e.g. a future `POST /keys/rotate`), not any already-stored
 * key. Callers that need to support both should check
 * `privateKey.usages.includes("deriveKey")` before choosing which path to
 * use — see doubleRatchet.ts.
 */
async function generateX25519KeyPair(): Promise<CryptoKeyPair> {
  return crypto.subtle.generateKey({ name: "X25519" }, /* extractable */ false, [
    "deriveBits",
    "deriveKey",
  ]) as Promise<CryptoKeyPair>;
}

async function exportPublicKeyBase64(keyPair: CryptoKeyPair): Promise<string> {
  // Only ever exports the PUBLIC key (never secret) — see the module doc
  // comment for why this is safe even though the pair was generated
  // non-extractable.
  const raw = await crypto.subtle.exportKey("raw", keyPair.publicKey);
  return bytesToBase64(raw);
}

async function signRawBytes(signingPrivateKey: CryptoKey, dataBytes: Uint8Array): Promise<string> {
  const signature = await crypto.subtle.sign({ name: "Ed25519" }, signingPrivateKey, dataBytes);
  return bytesToBase64(signature);
}

// -----------------------------------------------------------------------------
// Storage keys (within the IndexedDB stores above)
// -----------------------------------------------------------------------------

const META_DEVICE_ID = "deviceId";
const KEY_SIGNING_IDENTITY = "signingIdentity";
const KEY_IDENTITY = "identity";
const KEY_SIGNED_PREKEY = "signedPrekey";
const KEY_ONE_TIME_PREKEYS = "oneTimePrekeys"; // Record<id, CryptoKeyPair>

// -----------------------------------------------------------------------------
// Web implementation
// -----------------------------------------------------------------------------

class WebCryptoKeyStorage implements KeyStorageBackend {
  async hasDeviceIdentity(): Promise<boolean> {
    const deviceId = await idbGet<string>(STORE_META, META_DEVICE_ID);
    return typeof deviceId === "string" && deviceId.length > 0;
  }

  async getOrCreateDeviceIdentity(): Promise<{
    deviceId: string;
    signingIdentityPublicKey: string;
    identityPublicKey: string;
  }> {
    let deviceId = await idbGet<string>(STORE_META, META_DEVICE_ID);
    let signingIdentityKeyPair = await idbGet<CryptoKeyPair>(STORE_KEYPAIRS, KEY_SIGNING_IDENTITY);
    let identityKeyPair = await idbGet<CryptoKeyPair>(STORE_KEYPAIRS, KEY_IDENTITY);

    if (!deviceId || !signingIdentityKeyPair || !identityKeyPair) {
      // Safety numbers round 1: new keys always come with a NEW deviceId.
      // The server refuses new identity keys under an active device id
      // (409 IDENTITY_KEY_CHANGED), and contacts' phones would see a known
      // device swap its keys, which looks like an attack. If either key is
      // missing, both are made fresh, as a new device.
      const keptBoth = !!signingIdentityKeyPair && !!identityKeyPair;
      deviceId = keptBoth && deviceId ? deviceId : randomId();
      signingIdentityKeyPair = keptBoth && signingIdentityKeyPair ? signingIdentityKeyPair : await generateSigningIdentityKeyPair();
      identityKeyPair = keptBoth && identityKeyPair ? identityKeyPair : await generateX25519KeyPair();

      await idbPut(STORE_META, META_DEVICE_ID, deviceId);
      await idbPut(STORE_KEYPAIRS, KEY_SIGNING_IDENTITY, signingIdentityKeyPair);
      await idbPut(STORE_KEYPAIRS, KEY_IDENTITY, identityKeyPair);
    }

    const [signingIdentityPublicKey, identityPublicKey] = await Promise.all([
      exportPublicKeyBase64(signingIdentityKeyPair),
      exportPublicKeyBase64(identityKeyPair),
    ]);

    return { deviceId, signingIdentityPublicKey, identityPublicKey };
  }

  async generateSignedPrekey(): Promise<SignedPrekeySubmission> {
    const signingIdentityKeyPair = await idbGet<CryptoKeyPair>(STORE_KEYPAIRS, KEY_SIGNING_IDENTITY);
    if (!signingIdentityKeyPair) {
      throw new Error("No device identity yet — call getOrCreateDeviceIdentity() first.");
    }

    const signedPrekeyPair = await generateX25519KeyPair();
    const publicKeyBase64 = await exportPublicKeyBase64(signedPrekeyPair);
    const signature = await signRawBytes(signingIdentityKeyPair.privateKey, base64ToBytes(publicKeyBase64));

    await idbPut(STORE_KEYPAIRS, KEY_SIGNED_PREKEY, signedPrekeyPair);

    return { publicKey: publicKeyBase64, signature };
  }

  async rotateSignedPrekey(): Promise<SignedPrekeySubmission> {
    return this.generateSignedPrekey();
  }

  async generateOneTimePrekeys(count: number): Promise<string[]> {
    const existing = (await idbGet<Record<string, CryptoKeyPair>>(STORE_KEYPAIRS, KEY_ONE_TIME_PREKEYS)) ?? {};
    const updated: Record<string, CryptoKeyPair> = { ...existing };
    const publicKeys: string[] = [];

    for (let i = 0; i < count; i++) {
      const keyPair = await generateX25519KeyPair();
      const id = randomId();
      updated[id] = keyPair;
      publicKeys.push(await exportPublicKeyBase64(keyPair));
    }

    await idbPut(STORE_KEYPAIRS, KEY_ONE_TIME_PREKEYS, updated);
    return publicKeys;
  }

  async buildDeviceRegistrationPayload(
    metadata: DeviceRegistrationMetadata,
    initialOneTimePrekeyCount = 100,
  ): Promise<DeviceRegistrationPayload> {
    const { deviceId, signingIdentityPublicKey, identityPublicKey } = await this.getOrCreateDeviceIdentity();
    const signedPrekey = await this.generateSignedPrekey();
    const oneTimePrekeys = await this.generateOneTimePrekeys(initialOneTimePrekeyCount);

    return {
      ...metadata,
      deviceId,
      signingIdentityPublicKey,
      identityPublicKey,
      signedPrekey,
      oneTimePrekeys,
    };
  }

  async signWithIdentityKey(dataBase64: string): Promise<string> {
    const signingIdentityKeyPair = await idbGet<CryptoKeyPair>(STORE_KEYPAIRS, KEY_SIGNING_IDENTITY);
    if (!signingIdentityKeyPair) {
      throw new Error("No device identity yet — call getOrCreateDeviceIdentity() first.");
    }
    return signRawBytes(signingIdentityKeyPair.privateKey, base64ToBytes(dataBase64));
  }

  async wipeDevice(): Promise<void> {
    await idbClearAll();
  }

  // -------------------------------------------------------------------
  // Phase E2 additions — see the KeyStorageBackend interface doc comments
  // above for why each of these exists.
  // -------------------------------------------------------------------

  private async resolveLocalPrivateKey(localKeyRef: LocalKeyRef): Promise<CryptoKey> {
    switch (localKeyRef.type) {
      case "identity": {
        const identityKeyPair = await idbGet<CryptoKeyPair>(STORE_KEYPAIRS, KEY_IDENTITY);
        if (!identityKeyPair) {
          throw new Error("No device identity yet — call getOrCreateDeviceIdentity() first.");
        }
        return identityKeyPair.privateKey;
      }
      case "signedPrekey": {
        const signedPrekeyPair = await idbGet<CryptoKeyPair>(STORE_KEYPAIRS, KEY_SIGNED_PREKEY);
        if (!signedPrekeyPair) {
          throw new Error("No signed prekey yet — call generateSignedPrekey() first.");
        }
        return signedPrekeyPair.privateKey;
      }
      case "oneTimePrekey": {
        const oneTimePrekeys = await idbGet<Record<string, CryptoKeyPair>>(STORE_KEYPAIRS, KEY_ONE_TIME_PREKEYS);
        const keyPair = oneTimePrekeys?.[localKeyRef.id];
        if (!keyPair) {
          throw new Error(`No one-time prekey stored locally with id '${localKeyRef.id}'.`);
        }
        return keyPair.privateKey;
      }
    }
  }

  async deriveSharedSecretBits(localKeyRef: LocalKeyRef, peerPublicKeyBase64: string): Promise<ArrayBuffer> {
    const privateKey = await this.resolveLocalPrivateKey(localKeyRef);
    const peerPublicKey = await crypto.subtle.importKey(
      "raw",
      base64ToBytes(peerPublicKeyBase64),
      { name: "X25519" },
      /* extractable */ false,
      [],
    );
    // Raw output (not deriveKey) is deliberate here: X3DH concatenates
    // multiple independent DH outputs (DH1..DH4) before a single HKDF
    // call — see x3dh.ts's doc comment for the full reasoning. This
    // method's private key input never leaves this module; only the DH
    // OUTPUT does, exactly as much raw material as X3DH's own published
    // construction requires.
    return crypto.subtle.deriveBits({ name: "X25519", public: peerPublicKey }, privateKey, 256);
  }

  async getSignedPrekeyPair(): Promise<CryptoKeyPair | undefined> {
    return idbGet<CryptoKeyPair>(STORE_KEYPAIRS, KEY_SIGNED_PREKEY);
  }

  async findOneTimePrekeyIdByPublicKey(publicKeyBase64: string): Promise<string | undefined> {
    const oneTimePrekeys = (await idbGet<Record<string, CryptoKeyPair>>(STORE_KEYPAIRS, KEY_ONE_TIME_PREKEYS)) ?? {};
    for (const [id, keyPair] of Object.entries(oneTimePrekeys)) {
      const candidate = await exportPublicKeyBase64(keyPair);
      if (candidate === publicKeyBase64) return id;
    }
    return undefined;
  }

  async consumeOneTimePrekey(id: string): Promise<void> {
    const oneTimePrekeys = (await idbGet<Record<string, CryptoKeyPair>>(STORE_KEYPAIRS, KEY_ONE_TIME_PREKEYS)) ?? {};
    if (!(id in oneTimePrekeys)) return;
    const remaining = { ...oneTimePrekeys };
    delete remaining[id];
    await idbPut(STORE_KEYPAIRS, KEY_ONE_TIME_PREKEYS, remaining);
  }
}

/**
 * The web (WebCrypto + IndexedDB) implementation of `KeyStorageBackend` —
 * the only implementation this phase builds. Import this directly for the
 * skrimchat-app web client; a future native client would export an
 * equivalent singleton from its own platform-specific module implementing
 * the same `KeyStorageBackend` interface.
 */
export const webKeyStorage: KeyStorageBackend = new WebCryptoKeyStorage();
