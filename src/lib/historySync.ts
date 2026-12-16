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
      // Low round 2 (CON-B61): an unopened view-once item is never copied with
      // its content or keys, so it can't be opened once on every device.
      if ((m as any).viewOnce && !(m as any).viewOnceOpened) {
        return { id: m.id, sender: m.sender, type: 'text', createdAt: (m as any).createdAt, time: (m as any).time, text: 'View-once message. Open it on the device that received it.' };
      }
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

/**
 * CON-B61: a message too big for one chunk used to vanish. Now its long
 * text is shortened and big inline extras dropped; if it still doesn't fit,
 * a short note stands in its place so the gap is visible.
 */
export function shrinkForHistory(m: any, maxBytes = HISTORY_CHUNK_BYTES): any {
  if (JSON.stringify(m).length <= maxBytes) return m;
  const copy: any = { ...m };
  for (const k of Object.keys(copy)) {
    const v = copy[k];
    if (typeof v === 'string' && v.length > 1000 && /^data:|thumbnail|waveform|preview/i.test(k + ':' + v.slice(0, 5))) delete copy[k];
  }
  if (typeof copy.text === 'string' && JSON.stringify(copy).length > maxBytes) {
    const over = JSON.stringify(copy).length - maxBytes + 40;
    copy.text = copy.text.slice(0, Math.max(0, copy.text.length - over)) + '… (shortened)';
  }
  if (JSON.stringify(copy).length <= maxBytes) return copy;
  return { id: m.id, sender: m.sender, type: 'text', createdAt: m.createdAt, time: m.time, text: 'This message was too big to copy to this device.' };
}

/** Splits into chunks of at most HISTORY_CHUNK_BYTES of JSON; an oversized message is shortened first. */
export function chunkHistory(items: any[], maxBytes = HISTORY_CHUNK_BYTES): any[][] {
  const chunks: any[][] = [];
  let cur: any[] = [];
  let size = 0;
  for (const raw of items) {
    const m = shrinkForHistory(raw, maxBytes);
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
