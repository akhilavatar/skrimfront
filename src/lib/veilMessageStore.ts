/**
 * Veil messages kept on this phone, so a Veil chat still shows its messages
 * after you leave it or reload.
 *
 * Stored encrypted (AES-GCM) in localStorage under "veil_msgs_<roomId>".
 * The key is a random, non-exportable key kept in IndexedDB — so the text
 * is never sitting in storage as plain text. Expired (self-destructed)
 * messages are dropped on load. Destroy / Remove / Clear all delete them.
 */
import type { VeilMessage } from '../components/VeilMessageBubble';

const PREFIX = 'veil_msgs_';
const DB_NAME = 'skrimchat-veil';
const STORE = 'keys';
const KEY_ID = 'messages';
const MAX_MESSAGES = 500;

let keyPromise: Promise<CryptoKey> | null = null;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getKey(): Promise<CryptoKey> {
  if (!keyPromise) {
    keyPromise = (async () => {
      const db = await openDb();
      const existing = await new Promise<CryptoKey | undefined>((resolve, reject) => {
        const r = db.transaction(STORE, 'readonly').objectStore(STORE).get(KEY_ID);
        r.onsuccess = () => resolve(r.result as CryptoKey | undefined);
        r.onerror = () => reject(r.error);
      });
      if (existing) return existing;
      const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put(key, KEY_ID);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      return key;
    })();
    keyPromise.catch(() => { keyPromise = null; });
  }
  return keyPromise;
}

const b64 = (buf: ArrayBuffer | Uint8Array) => {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s);
};
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

function isExpired(m: VeilMessage, now: number): boolean {
  return !!m.destruct?.expiresAt && m.destruct.expiresAt <= now;
}

export async function loadVeilMessages(roomId: string): Promise<VeilMessage[]> {
  try {
    const raw = localStorage.getItem(PREFIX + roomId);
    if (!raw) return [];
    const { iv, data } = JSON.parse(raw);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, await getKey(), unb64(data));
    const list = JSON.parse(new TextDecoder().decode(plain));
    const now = Date.now();
    return Array.isArray(list) ? list.filter((m: VeilMessage) => m && m.id && !isExpired(m, now)) : [];
  } catch {
    return [];
  }
}

export async function saveVeilMessages(roomId: string, messages: VeilMessage[]): Promise<void> {
  try {
    const now = Date.now();
    const keep = messages.filter((m) => !isExpired(m, now)).slice(-MAX_MESSAGES);
    if (!keep.length) { localStorage.removeItem(PREFIX + roomId); return; }
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await getKey(), new TextEncoder().encode(JSON.stringify(keep)));
    localStorage.setItem(PREFIX + roomId, JSON.stringify({ iv: b64(iv), data: b64(data) }));
  } catch {
    // storage full / unavailable — messages still show for this session
  }
}

export function clearVeilMessages(roomId: string): void {
  try { localStorage.removeItem(PREFIX + roomId); } catch { /* ignore */ }
  window.dispatchEvent(new CustomEvent('veil_messages_cleared', { detail: { roomId } }));
}

/** Clear all Veil data: every saved Veil chat on this phone, and the key. */
export async function clearAllVeilMessages(): Promise<void> {
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && k.startsWith(PREFIX)) localStorage.removeItem(k);
    }
  } catch { /* ignore */ }
  keyPromise = null;
  try {
    const db = await openDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(KEY_ID);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch { /* ignore */ }
}
