/**
 * src/lib/e2e/__selftest__.ts
 *
 * Encryption Phase E2 self-test: simulates BOTH sides of a 1:1 conversation
 * (a local "Alice" and a local "Bob") completing X3DH and exchanging
 * several Double-Ratchet-encrypted messages — including out-of-order
 * delivery — verifying every message decrypts to exactly what was sent,
 * and that a tampered ciphertext is correctly rejected.
 *
 * No test framework is assumed to be configured in skrimchat-app (nothing
 * was uploaded alongside this phase indicating one is) — this is a plain
 * async function, `runE2ESelfTest()`, that collects assertions into a
 * result object rather than depending on `describe`/`it`/`expect` from any
 * particular framework. If the app later adopts Vitest/Jest, this
 * function can trivially be wrapped in a single `it("...", async () => {
 * const result = await runE2ESelfTest(...); expect(result.passed).toBe(true);
 * })`.
 *
 * IMPORTANT — why this takes two IDBFactory instances as parameters:
 * keyStorage.ts and doubleRatchet.ts both persist to IndexedDB via the
 * single AMBIENT GLOBAL `indexedDB` (matching how every real browser
 * exposes it — one per origin, not instantiable multiple times). To
 * genuinely simulate two INDEPENDENT devices (Alice's and Bob's) in one
 * JS process, this test needs two truly separate IndexedDB universes, and
 * temporarily swaps `globalThis.indexedDB` between them around each
 * party's operations (restoring it afterward). A real browser cannot
 * construct a second independent `indexedDB` instance itself — this is
 * why `aliceIndexedDb`/`bobIndexedDb` must be supplied by the caller,
 * typically via the `fake-indexeddb` package's `FDBFactory` class:
 *
 *   import { FDBFactory } from "fake-indexeddb";
 *   import { runE2ESelfTest } from "./src/lib/e2e/__selftest__";
 *   const result = await runE2ESelfTest({
 *     aliceIndexedDb: new FDBFactory(),
 *     bobIndexedDb: new FDBFactory(),
 *   });
 *
 * This makes the self-test naturally suited to running under Node/CI
 * (where `fake-indexeddb` is a lightweight devDependency) rather than
 * directly in a single browser tab, which has no way to construct a
 * second isolated IndexedDB universe at all. Node's built-in
 * `crypto.subtle` (Node 19+) already implements the Web Crypto API
 * primitives this phase uses (X25519, Ed25519, HKDF, AES-GCM, HMAC), so no
 * additional Web Crypto polyfill is needed to run this under Node.
 */

import { initiateX3dhAsInitiator, completeX3dhAsResponder } from "./x3dh.js";
import { initRatchetAlice, initRatchetBob, ratchetEncrypt, ratchetDecrypt } from "./doubleRatchet.js";
import { webKeyStorage } from "./keyStorage.js";
import { utf8ToBytes, bytesToUtf8, base64ToBytes, bytesToBase64 } from "./codec.js";
import type { PrekeyBundleResponse, RatchetEnvelope, X3dhInitialHeader } from "./types.js";

export interface SelfTestResult {
  passed: boolean;
  log: string[];
  failures: string[];
}

interface IDBFactoryLike {
  open: IDBFactory["open"];
  deleteDatabase: IDBFactory["deleteDatabase"];
  cmp: IDBFactory["cmp"];
  databases?: IDBFactory["databases"];
}

export interface SelfTestOptions {
  /** A fresh, independent IndexedDB universe representing Alice's device — see module doc comment. */
  aliceIndexedDb: IDBFactoryLike;
  /** A fresh, independent IndexedDB universe representing Bob's device. */
  bobIndexedDb: IDBFactoryLike;
}

async function runAsParty<T>(indexedDbInstance: IDBFactoryLike, fn: () => Promise<T>): Promise<T> {
  const previous = (globalThis as { indexedDB?: IDBFactoryLike }).indexedDB;
  (globalThis as { indexedDB?: IDBFactoryLike }).indexedDB = indexedDbInstance;
  try {
    return await fn();
  } finally {
    (globalThis as { indexedDB?: IDBFactoryLike }).indexedDB = previous;
  }
}

export async function runE2ESelfTest(options: SelfTestOptions): Promise<SelfTestResult> {
  const log: string[] = [];
  const failures: string[] = [];

  function ok(condition: boolean, description: string): void {
    if (condition) {
      log.push(`PASS: ${description}`);
    } else {
      log.push(`FAIL: ${description}`);
      failures.push(description);
    }
  }

  try {
    // -----------------------------------------------------------------
    // 1. Device setup for both parties, each in its own isolated
    //    IndexedDB universe (see module doc comment).
    // -----------------------------------------------------------------
    const alice = await runAsParty(options.aliceIndexedDb, async () => {
      const identity = await webKeyStorage.getOrCreateDeviceIdentity();
      const signedPrekey = await webKeyStorage.generateSignedPrekey();
      return { identity, signedPrekey };
    });
    log.push(`Alice device identity created: deviceId=${alice.identity.deviceId}`);

    const bob = await runAsParty(options.bobIndexedDb, async () => {
      const identity = await webKeyStorage.getOrCreateDeviceIdentity();
      const signedPrekey = await webKeyStorage.generateSignedPrekey();
      const oneTimePrekeys = await webKeyStorage.generateOneTimePrekeys(5);
      return { identity, signedPrekey, oneTimePrekeys };
    });
    log.push(`Bob device identity created: deviceId=${bob.identity.deviceId}, ${bob.oneTimePrekeys.length} OTPs generated`);

    // Simulates exactly what GET /keys/bundle/:userId would return —
    // handing out (and, per that route's real behavior, atomically
    // consuming) Bob's first one-time prekey.
    const bobBundleResponse: PrekeyBundleResponse = {
      userId: "bob",
      bundle: {
        identityPublicKey: bob.identity.identityPublicKey,
        signingIdentityPublicKey: bob.identity.signingIdentityPublicKey,
        signedPrekey: bob.signedPrekey.publicKey,
        signedPreKeySignature: bob.signedPrekey.signature,
        oneTimePrekey: bob.oneTimePrekeys[0],
      },
    };

    // -----------------------------------------------------------------
    // 2. X3DH: Alice (initiator) processes Bob's bundle.
    // -----------------------------------------------------------------
    const sessionId = "alice<->bob";
    const aliceX3dh = await runAsParty(options.aliceIndexedDb, () => initiateX3dhAsInitiator(bobBundleResponse));
    ok(aliceX3dh.result.sk instanceof Uint8Array && aliceX3dh.result.sk.length === 32, "Alice's X3DH produced a 32-byte SK");
    log.push("Alice completed X3DH as initiator");

    await runAsParty(options.aliceIndexedDb, () =>
      initRatchetAlice(sessionId, aliceX3dh.result.sk, bobBundleResponse.bundle.signedPrekey),
    );
    log.push("Alice's Double Ratchet initialized (RatchetInitAlice)");

    // -----------------------------------------------------------------
    // 3. X3DH: Bob (responder) completes it from Alice's initial header,
    //    and verify both sides derived the IDENTICAL AD.
    // -----------------------------------------------------------------
    const bobX3dh = await runAsParty(options.bobIndexedDb, () => completeX3dhAsResponder(aliceX3dh.initialHeader));
    ok(bobX3dh.sk instanceof Uint8Array && bobX3dh.sk.length === 32, "Bob's X3DH produced a 32-byte SK");
    ok(
      bytesToBase64(aliceX3dh.result.ad) === bytesToBase64(bobX3dh.ad),
      "Alice and Bob derived IDENTICAL X3DH associated data (AD)",
    );
    ok(
      bytesToBase64(aliceX3dh.result.sk) === bytesToBase64(bobX3dh.sk),
      "Alice and Bob derived IDENTICAL X3DH shared secret (SK)",
    );

    const bobSignedPrekeyPair = await runAsParty(options.bobIndexedDb, () => webKeyStorage.getSignedPrekeyPair());
    ok(bobSignedPrekeyPair !== undefined, "Bob's signed-prekey CryptoKeyPair is retrievable for ratchet bootstrap");
    await runAsParty(options.bobIndexedDb, () => initRatchetBob(sessionId, bobX3dh.sk, bobSignedPrekeyPair!));
    log.push("Bob's Double Ratchet initialized (RatchetInitBob)");

    const remainingBobOtpId = await runAsParty(options.bobIndexedDb, () =>
      webKeyStorage.findOneTimePrekeyIdByPublicKey(bob.oneTimePrekeys[0]),
    );
    ok(remainingBobOtpId === undefined, "Bob's used one-time prekey was consumed (deleted) after X3DH");

    const ad = aliceX3dh.result.ad;

    // -----------------------------------------------------------------
    // 4. Basic exchange: Alice -> Bob (first message, in-order).
    // -----------------------------------------------------------------
    const plaintext1 = "Hello Bob, this is message 1";
    const envelope1 = await runAsParty(options.aliceIndexedDb, () =>
      ratchetEncrypt(sessionId, utf8ToBytes(plaintext1), ad),
    );
    const decrypted1 = await runAsParty(options.bobIndexedDb, () => ratchetDecrypt(sessionId, envelope1, ad));
    ok(bytesToUtf8(decrypted1) === plaintext1, "Message 1 (Alice -> Bob) round-trips correctly");

    // -----------------------------------------------------------------
    // 5. Bob replies (exercises Bob's first use of his sending chain,
    //    reusing his signed-prekey pair as his first ratchet keypair).
    // -----------------------------------------------------------------
    const plaintext2 = "Hi Alice, this is message 2 (a reply)";
    const envelope2 = await runAsParty(options.bobIndexedDb, () =>
      ratchetEncrypt(sessionId, utf8ToBytes(plaintext2), ad),
    );
    const decrypted2 = await runAsParty(options.aliceIndexedDb, () => ratchetDecrypt(sessionId, envelope2, ad));
    ok(bytesToUtf8(decrypted2) === plaintext2, "Message 2 (Bob -> Alice reply) round-trips correctly");

    // -----------------------------------------------------------------
    // 6. Alice sends three more messages in the SAME sending chain, then
    //    delivers them to Bob OUT OF ORDER — exercises skipped-message-key
    //    storage and retrieval.
    // -----------------------------------------------------------------
    const plaintexts345 = ["Message 3", "Message 4", "Message 5"];
    const envelopes345: RatchetEnvelope[] = [];
    for (const text of plaintexts345) {
      envelopes345.push(await runAsParty(options.aliceIndexedDb, () => ratchetEncrypt(sessionId, utf8ToBytes(text), ad)));
    }

    // Deliver in the order: 5, 3, 4 (out-of-order).
    const decrypted5 = await runAsParty(options.bobIndexedDb, () => ratchetDecrypt(sessionId, envelopes345[2], ad));
    ok(bytesToUtf8(decrypted5) === plaintexts345[2], "Out-of-order message 5 (delivered first) decrypts correctly");

    const decrypted3 = await runAsParty(options.bobIndexedDb, () => ratchetDecrypt(sessionId, envelopes345[0], ad));
    ok(
      bytesToUtf8(decrypted3) === plaintexts345[0],
      "Out-of-order message 3 (delivered second, via skipped-key storage) decrypts correctly",
    );

    const decrypted4 = await runAsParty(options.bobIndexedDb, () => ratchetDecrypt(sessionId, envelopes345[1], ad));
    ok(
      bytesToUtf8(decrypted4) === plaintexts345[1],
      "Out-of-order message 4 (delivered third, via skipped-key storage) decrypts correctly",
    );

    // -----------------------------------------------------------------
    // 7. Replay protection: re-delivering an already-consumed skipped-key
    //    message must fail (its key was deleted after first use).
    // -----------------------------------------------------------------
    let replayRejected = false;
    try {
      await runAsParty(options.bobIndexedDb, () => ratchetDecrypt(sessionId, envelopes345[2], ad));
    } catch {
      replayRejected = true;
    }
    ok(replayRejected, "Replaying an already-consumed message is rejected (no skipped key left to reuse)");

    // -----------------------------------------------------------------
    // 8. Another round-trip after all the skipped-key activity, to
    //    confirm the ratchet is still in a consistent, working state.
    // -----------------------------------------------------------------
    const plaintext6 = "Message 6, after the out-of-order batch";
    const envelope6 = await runAsParty(options.bobIndexedDb, () =>
      ratchetEncrypt(sessionId, utf8ToBytes(plaintext6), ad),
    );
    const decrypted6 = await runAsParty(options.aliceIndexedDb, () => ratchetDecrypt(sessionId, envelope6, ad));
    ok(bytesToUtf8(decrypted6) === plaintext6, "Message 6 (Bob -> Alice, after out-of-order batch) round-trips correctly");

    // -----------------------------------------------------------------
    // 9. Integrity: a tampered ciphertext must be rejected, never
    //    silently "decrypted" into garbage or ignored.
    // -----------------------------------------------------------------
    const plaintext7 = "Message 7, about to be tampered with";
    const envelope7 = await runAsParty(options.aliceIndexedDb, () =>
      ratchetEncrypt(sessionId, utf8ToBytes(plaintext7), ad),
    );
    const tamperedCiphertextBytes = base64ToBytes(envelope7.ciphertext);
    tamperedCiphertextBytes[0] ^= 0xff; // flip a bit
    const tamperedEnvelope: RatchetEnvelope = { ...envelope7, ciphertext: bytesToBase64(tamperedCiphertextBytes) };

    let tamperRejected = false;
    try {
      await runAsParty(options.bobIndexedDb, () => ratchetDecrypt(sessionId, tamperedEnvelope, ad));
    } catch {
      tamperRejected = true;
    }
    ok(tamperRejected, "A tampered ciphertext is rejected by AES-GCM's tag check (never silently accepted)");

    // The UNTAMPERED version of the same message should still decrypt
    // fine afterward (confirms the rejected attempt above didn't corrupt
    // Bob's session state).
    const decrypted7 = await runAsParty(options.bobIndexedDb, () => ratchetDecrypt(sessionId, envelope7, ad));
    ok(
      bytesToUtf8(decrypted7) === plaintext7,
      "The genuine (untampered) message 7 still decrypts correctly after the rejected tamper attempt",
    );
  } catch (err) {
    failures.push(`Unexpected exception during self-test: ${err instanceof Error ? (err.stack ?? err.message) : String(err)}`);
    log.push(`FATAL: ${err instanceof Error ? err.message : String(err)}`);
  }

  return { passed: failures.length === 0, log, failures };
}

// Re-exported so a caller only needs to import from this one module for
// the whole self-test, including the types it needs if extending this test.
export type { PrekeyBundleResponse, X3dhInitialHeader };
