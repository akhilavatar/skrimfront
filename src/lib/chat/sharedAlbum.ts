// Connect & Veil round 9: a shared album in each 1:1 Connect chat. Both
// people add photos to it and both see the same album. Photos are encrypted
// on the phone before upload (same file encryption as chat photos), and
// adds/removes travel as end-to-end encrypted chat events, so the server
// never sees a picture or the album. Each phone keeps the album list.
// This is the "keep it" side of Skrim, the opposite of Veil.
import { encryptFileBlob, decryptFileBlob } from '../e2e/fileEncryption';
import { uploadToS3 } from '../services/s3Upload';
import { isTrustedMediaUrl } from '../mediaHosts';

export interface AlbumPhoto {
  id: string;
  url: string;
  keyB64: string;
  ivB64: string;
  mimeType: string;
  addedBy: 'me' | 'them';
  at: number;
}

export interface AlbumEvent {
  kind: 'attachment';
  attachmentType: 'album';
  action: 'add' | 'remove';
  photoId: string;
  photo?: { url: string; keyB64: string; ivB64: string; mimeType: string };
}

export const ALBUM_EVENT = 'skrim_shared_album_changed';
export const MAX_ALBUM_PHOTOS = 500;
export const MAX_ALBUM_PHOTO_BYTES = 15 * 1024 * 1024;
const key = (chatId: string) => `skrim_album_${chatId}`;

function okRef(p: any): p is AlbumEvent['photo'] {
  return !!p && typeof p.url === 'string' && typeof p.keyB64 === 'string' && typeof p.ivB64 === 'string'
    && typeof p.mimeType === 'string' && p.mimeType.startsWith('image/') && isTrustedMediaUrl(p.url);
}

export function readAlbum(chatId: string): AlbumPhoto[] {
  try {
    const raw = JSON.parse(localStorage.getItem(key(chatId)) || '[]');
    return Array.isArray(raw) ? raw.filter((p) => p && typeof p.id === 'string' && okRef(p)) : [];
  } catch { return []; }
}

/** Pure: the album after one add/remove. */
export function applyAlbumEvent(list: AlbumPhoto[], ev: AlbumEvent, addedBy: 'me' | 'them', at: number): AlbumPhoto[] {
  if (ev.action === 'remove') return list.filter((p) => p.id !== ev.photoId);
  if (!okRef(ev.photo) || list.some((p) => p.id === ev.photoId)) return list;
  return [...list, { id: ev.photoId, ...ev.photo!, addedBy, at }].slice(-MAX_ALBUM_PHOTOS);
}

export function saveAlbumEvent(chatId: string, ev: AlbumEvent, addedBy: 'me' | 'them', at = Date.now()): void {
  const before = readAlbum(chatId);
  const after = applyAlbumEvent(before, ev, addedBy, at);
  if (after === before) return;
  try {
    localStorage.setItem(key(chatId), JSON.stringify(after));
    window.dispatchEvent(new CustomEvent(ALBUM_EVENT, { detail: { chatId } }));
  } catch { /* storage full */ }
}

export function isAlbumEvent(p: any): p is AlbumEvent {
  return !!p && p.attachmentType === 'album' && (p.action === 'add' || p.action === 'remove')
    && typeof p.photoId === 'string' && p.photoId.length > 0 && p.photoId.length <= 100
    && (p.action === 'remove' || okRef(p.photo));
}

export function newAlbumPhotoId(): string {
  return `al_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

/** Encrypts and uploads a photo for the album. Throws a plain-words Error. */
export async function uploadAlbumPhoto(file: File): Promise<AlbumEvent['photo']> {
  if (!file.type.startsWith('image/')) throw new Error('Only photos can go in the album.');
  if (file.size > MAX_ALBUM_PHOTO_BYTES) throw new Error('This photo is too big (15 MB at most).');
  const encrypted = await encryptFileBlob(file);
  const uploaded = await uploadToS3(encrypted.ciphertext, 'chat-media', newAlbumPhotoId(), 'photo.bin');
  if (!isTrustedMediaUrl(uploaded.url)) throw new Error("The photo couldn't be uploaded.");
  return { url: uploaded.url, keyB64: encrypted.keyB64, ivB64: encrypted.ivB64, mimeType: file.type };
}

/** Downloads and decrypts an album photo into a local object URL. */
export async function openAlbumPhoto(p: { url: string; keyB64: string; ivB64: string; mimeType: string }): Promise<string> {
  if (!isTrustedMediaUrl(p.url)) throw new Error('not trusted');
  const res = await fetch(p.url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return URL.createObjectURL(await decryptFileBlob(await res.blob(), p.keyB64, p.ivB64, p.mimeType));
}
