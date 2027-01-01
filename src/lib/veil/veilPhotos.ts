// Connect & Veil round 6: photos in Veil.
//
// A Veil photo is encrypted on this phone (same AES-GCM file encryption as
// Connect attachments, lib/e2e/fileEncryption.ts) and uploaded as opaque
// ciphertext under chat-media/<owner hash>/veil-<id>/. The file key and IV
// only travel inside the E2E Veil message. The server is told when the file
// must be deleted (the message's timer, at most 7 days), and the sender's
// phone deletes it right away when the message is gone.
import { encryptFileBlob, decryptFileBlob } from '../e2e/fileEncryption';
import { uploadToS3 } from '../services/s3Upload';
import { isTrustedMediaUrl } from '../mediaHosts';
import { getSignalingHttpUrl } from '../getSignalingUrl';
import { useAuthStore } from '../../store/authStore';

export interface VeilPhotoRef {
  url: string;
  keyB64: string;
  ivB64: string;
  mimeType: string;
}

/** Biggest photo Veil sends (before encryption). */
export const MAX_VEIL_PHOTO_BYTES = 10 * 1024 * 1024;

export function isVeilPhotoRef(v: unknown): v is VeilPhotoRef {
  const p = v as VeilPhotoRef;
  return !!p && typeof p.url === 'string' && typeof p.keyB64 === 'string' && typeof p.ivB64 === 'string'
    && typeof p.mimeType === 'string' && p.mimeType.startsWith('image/') && isTrustedMediaUrl(p.url);
}

async function veilCall(path: string, body: unknown): Promise<boolean> {
  const t = useAuthStore.getState().accessToken;
  try {
    const res = await fetch(`${getSignalingHttpUrl()}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: `Bearer ${t}` } : {}) },
      body: JSON.stringify(body),
    });
    return res.ok;
  } catch { return false; }
}

/** Encrypts and uploads a photo, and tells the server when to delete it. Throws a plain-words Error on failure. */
export async function uploadVeilPhoto(file: File, deleteAfterSeconds: number | null): Promise<VeilPhotoRef> {
  if (!file.type.startsWith('image/')) throw new Error('Only photos can be sent in Veil.');
  if (file.size > MAX_VEIL_PHOTO_BYTES) throw new Error('This photo is too big (10 MB at most).');
  const encrypted = await encryptFileBlob(file);
  const id = `veil-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  const uploaded = await uploadToS3(encrypted.ciphertext, 'chat-media', id, 'photo.bin');
  if (!isTrustedMediaUrl(uploaded.url)) throw new Error("The photo couldn't be uploaded.");
  // If this fails, the server's 7-day cleanup still removes the file.
  await veilCall('/veil/photos', { url: uploaded.url, deleteAfterSeconds });
  return { url: uploaded.url, keyB64: encrypted.keyB64, ivB64: encrypted.ivB64, mimeType: file.type };
}

/** The sender's phone: the message is gone, so delete the file from storage now. */
export function deleteVeilPhotoFile(photo: VeilPhotoRef | null | undefined): void {
  if (!photo?.url) return;
  void veilCall('/veil/photos/delete', { url: photo.url });
}

/** Downloads and decrypts a Veil photo into a local object URL (never saved anywhere). */
export async function openVeilPhoto(photo: VeilPhotoRef): Promise<string> {
  if (!isTrustedMediaUrl(photo.url)) throw new Error('not trusted');
  const res = await fetch(photo.url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const plain = await decryptFileBlob(await res.blob(), photo.keyB64, photo.ivB64, photo.mimeType);
  return URL.createObjectURL(plain);
}
