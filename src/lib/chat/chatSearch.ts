/**
 * Round 1 (CON-I02): search inside a chat, and search chat text from the
 * chat list. Chats are end-to-end encrypted, so the server can't search
 * them; everything here runs on this phone, over the messages saved here.
 */

type Searchable = {
  id: string;
  type?: string;
  text?: string;
  caption?: string;
  recalled?: boolean;
  isSystem?: boolean;
  poll?: { question?: string };
  fileName?: string;
  photo?: { caption?: string };
  file?: { name?: string };
  createdAt?: number;
};

/** The words a person can search for in one message (empty when none). */
export function searchableText(m: Searchable | null | undefined): string {
  if (!m || m.recalled || m.isSystem || m.type === 'system') return '';
  const parts: string[] = [];
  if (typeof m.text === 'string') parts.push(m.text);
  if (typeof m.caption === 'string') parts.push(m.caption);
  if (m.poll && typeof m.poll.question === 'string') parts.push(m.poll.question);
  if (typeof m.fileName === 'string') parts.push(m.fileName);
  if (m.photo && typeof m.photo.caption === 'string') parts.push(m.photo.caption);
  if (m.file && typeof m.file.name === 'string') parts.push(m.file.name);
  return parts.join(' ').trim();
}

export function normalizeQuery(q: string): string {
  return q.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** Ids of the messages that hold the words, oldest first (the list's order). */
export function findMessageMatches(messages: Searchable[], query: string): string[] {
  const q = normalizeQuery(query);
  if (q.length < 2) return [];
  const out: string[] = [];
  for (const m of messages) {
    const t = searchableText(m).toLowerCase().replace(/\s+/g, ' ');
    if (t && t.includes(q)) out.push(m.id);
  }
  return out;
}

/** A short piece of the text around the first match, for the chat list. */
export function matchSnippet(text: string, query: string, max = 60): string {
  const q = normalizeQuery(query);
  const flat = text.replace(/\s+/g, ' ').trim();
  const at = flat.toLowerCase().indexOf(q);
  if (at < 0 || flat.length <= max) return flat.length > max ? flat.slice(0, max - 1) + '…' : flat;
  const start = Math.max(0, at - Math.floor((max - q.length) / 2));
  const end = Math.min(flat.length, start + max);
  return (start > 0 ? '…' : '') + flat.slice(start, end).trim() + (end < flat.length ? '…' : '');
}

/** The newest saved message in this chat that holds the words, if any. */
export function searchSavedChat(chatId: string, query: string, storage: Pick<Storage, 'getItem'> = localStorage): { messageId: string; snippet: string } | null {
  const q = normalizeQuery(query);
  if (q.length < 2) return null;
  let list: Searchable[] = [];
  try {
    const parsed = JSON.parse(storage.getItem(`skrimchat_messages_${chatId}`) || '[]');
    if (Array.isArray(parsed)) list = parsed;
  } catch { return null; }
  for (let i = list.length - 1; i >= 0; i--) {
    const t = searchableText(list[i]);
    if (t && t.toLowerCase().replace(/\s+/g, ' ').includes(q)) {
      return { messageId: list[i].id, snippet: matchSnippet(t, q) };
    }
  }
  return null;
}

/** Steps through matches; wraps at both ends. */
export function stepMatch(index: number, count: number, dir: 1 | -1): number {
  if (count <= 0) return -1;
  return (index + dir + count) % count;
}
