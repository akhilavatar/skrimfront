/**
 * src/lib/e2e/fileEncryption.ts
 *
 * Phase 5: client-side attachment encryption. Each file gets its own
 * fresh, random AES-256-GCM key (WebCrypto) — NOT a key derived from the
 * Double Ratchet chain, and NOT the raw file bytes pushed through
 * ratchetEncrypt/encryptMessage directly. Rationale (see CLAUDE.md Phase 5
 * notes for the full writeup):
 *   - encrypt-once-then-wrap scales to large files: one AES-GCM pass over
 *     the whole blob, independent of the ratchet's per-message chaining,
 *     and avoids forcing multi-MB binaries through a base64 JSON envelope.
 *   - the SAME pattern senderKeys.ts already uses to distribute a shared
 *     secret to multiple recipients (generate random key -> wrap it
 *     through each recipient's own session) — this generalizes cleanly to
 *     a future group-chat phase (upload ciphertext once, wrap the same
 *     file key separately per recipient) without re-uploading the file.
 *
 * The wrapped key itself (raw bytes, base64) travels ONLY inside a
 * Double-Ratchet-encrypted envelope (see ChatThreadScreen.tsx's
 * "live-chat-attachment" handling) — this module has no networking of
 * its own and never sees a session id or peer identity.
 */

import { bytesToBase64, base64ToBytes } from './codec';

export interface EncryptedFilePayload {
  ciphertext: Blob;
  ivB64: string;
  keyB64: string;
}

export async function generateFileKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
}

/** Encrypts a whole file/blob under a fresh random key. Returns opaque ciphertext (safe to upload anywhere) plus the key/iv (never uploaded — only sent through the E2E session). */
export async function encryptFileBlob(file: Blob): Promise<EncryptedFilePayload> {
  const key = await generateFileKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plaintextBytes = await file.arrayBuffer();
  const ciphertextBytes = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintextBytes);
  const rawKey = await crypto.subtle.exportKey('raw', key);
  return {
    // Generic content-type — the real mimeType travels inside the
    // encrypted envelope instead, so the storage backend's HTTP headers
    // don't leak what kind of file this is.
    ciphertext: new Blob([ciphertextBytes], { type: 'application/octet-stream' }),
    ivB64: bytesToBase64(iv),
    keyB64: bytesToBase64(new Uint8Array(rawKey))
  };
}

/** Reverses encryptFileBlob — client-side only. Callers are responsible for not persisting the result anywhere the server can read (e.g. only ever URL.createObjectURL it locally). */
export async function decryptFileBlob(ciphertext: Blob, keyB64: string, ivB64: string, mimeType: string): Promise<Blob> {
  const rawKey = base64ToBytes(keyB64);
  const iv = base64ToBytes(ivB64);
  const key = await crypto.subtle.importKey('raw', rawKey, { name: 'AES-GCM' }, false, ['decrypt']);
  const ciphertextBytes = await ciphertext.arrayBuffer();
  const plaintextBytes = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertextBytes);
  return new Blob([plaintextBytes], { type: mimeType || 'application/octet-stream' });
}

/**
 * WebCrypto's AES-GCM has no streaming/chunked mode — the whole file must
 * be resident in memory as one ArrayBuffer for both encrypt and decrypt.
 * Fine for typical chat attachments; risky for very large files on
 * memory-constrained mobile devices. Enforce a cap at the call site
 * (ChatThreadScreen.tsx) using this constant rather than letting an
 * oversized file silently balloon memory.
 */
export const MAX_ENCRYPTABLE_FILE_BYTES = 50 * 1024 * 1024; // 50MB
