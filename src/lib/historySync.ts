/**
 * History sync between one account's own devices (Nov 2026): a device sends
 * a chat's recent history, end-to-end encrypted, to the account's other
 * devices that don't have it (e.g. a newly signed-in phone). This file is
 * the pure part: what gets sent, how it's split, and how it's merged in.
 */
import type { Message } from '../types';

/** Max JSON per chunk — each chunk is encrypted separately (server allows 16 KB per envelope). */
export const HISTORY_CHUNK_BYTES = 9000;

/** What to send: the last `limit` messages, minus device-local bits (decrypted blob URLs, statuses). */
export function prepareHistory(messages: Message[], limit = 100): any[] {
  return messages
    .filter(m => !String(m.id).startsWith('undecryptable_'))
    .slice(-limit)
    .map(m => {
      const copy: any = { ...m };
      delete copy.uri; delete copy.status; delete copy.uploadProgress; delete copy.seenBy;
      let hasEncryptedFile = !!copy.cdnUrl;
      for (const k of ['photo', 'video', 'file', 'song']) {
        if (copy[k]) {
          copy[k] = { ...copy[k] };
          delete copy[k].uri;
          if (copy[k].cdnUrl) hasEncryptedFile = true;
        }
      }
      // The receiving device fetches + decrypts the file itself (the key travels inside the encrypted history).
      if (hasEncryptedFile) copy.uploadProgress = 0;
      return copy;
    });
}

/** Splits into chunks of at most HISTORY_CHUNK_BYTES of JSON; a single oversized message is skipped. */
export function chunkHistory(items: any[], maxBytes = HISTORY_CHUNK_BYTES): any[][] {
  const chunks: any[][] = [];
  let cur: any[] = [];
  let size = 0;
  for (const m of items) {
    const n = JSON.stringify(m).length;
    if (n > maxBytes) continue;
    if (cur.length && size + n > maxBytes) { chunks.push(cur); cur = []; size = 0; }
    cur.push(m);
    size += n;
  }
  if (cur.length) chunks.push(cur);
  return chunks;
}

/** Adds messages this device doesn't have yet (by id), keeping everything in time order. */
export function mergeHistory(current: Message[], incoming: any[]): Message[] {
  const valid = incoming.filter(m => m && typeof m.id === 'string' && typeof m.type === 'string' && (m.sender === 'me' || m.sender === 'them'));
  const have = new Set(current.map(m => m.id));
  const add = valid.filter(m => !have.has(m.id));
  if (!add.length) return current;
  return [...current, ...add]
    .map((m, i) => ({ m, i, t: typeof m.createdAt === 'number' ? m.createdAt : Number.MAX_SAFE_INTEGER }))
    .sort((a, b) => (a.t - b.t) || (a.i - b.i))
    .map(x => x.m as Message);
}
