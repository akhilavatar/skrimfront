/**
 * Round 1 (CON-I27): @mentions in group chats.
 *
 * Typing "@" in a group opens a short list of members; picking one puts
 * "@Name " into the text. When the message is sent, the ids of the people
 * named go to the server (never the text) so it can show them an @ badge
 * and notify them, even if the chat is quiet.
 */
export interface MentionCandidate { id: string; name: string }

/** The "@query" being typed right before the caret, or null. */
export function findMentionQuery(textBeforeCaret: string): { start: number; query: string } | null {
  const m = /(^|\s)@([^\s@]{0,30})$/.exec(textBeforeCaret);
  if (!m) return null;
  return { start: textBeforeCaret.length - m[2].length - 1, query: m[2] };
}

/** Members whose name starts with (or has a word starting with) the query; at most `max`. */
export function filterMentionCandidates(candidates: MentionCandidate[], query: string, max = 6): MentionCandidate[] {
  const q = query.trim().toLowerCase();
  const seen = new Set<string>();
  const out: MentionCandidate[] = [];
  for (const c of candidates) {
    if (!c.id || !c.name || seen.has(c.id)) continue;
    const name = c.name.toLowerCase();
    if (q && !name.startsWith(q) && !name.split(/\s+/).some(w => w.startsWith(q))) continue;
    seen.add(c.id);
    out.push(c);
    if (out.length >= max) break;
  }
  return out;
}

/** Replaces the "@query" at `start` with "@Name " and returns the new text and caret. */
export function applyMention(text: string, caret: number, start: number, name: string): { text: string; caret: number } {
  const insert = `@${name} `;
  const next = text.slice(0, start) + insert + text.slice(caret).replace(/^\s+/, '');
  return { text: next, caret: start + insert.length };
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Ids of the members named as "@Name" in the text (longest names first, so "Priya S" beats "Priya"). */
export function extractMentionIds(text: string, candidates: MentionCandidate[]): string[] {
  if (!text || !text.includes('@')) return [];
  const ids: string[] = [];
  let rest = text;
  const sorted = [...candidates].filter(c => c.id && c.name).sort((a, b) => b.name.length - a.name.length);
  for (const c of sorted) {
    const re = new RegExp(`(^|\\s)@${escapeRe(c.name)}(?=$|[\\s.,!?;:)])`, 'i');
    if (re.test(rest)) {
      if (!ids.includes(c.id)) ids.push(c.id);
      rest = rest.replace(re, '$1');
    }
  }
  return ids.slice(0, 50);
}

/** Splits text into plain and "@word" parts so the bubble can colour mentions. */
export function splitMentionParts(text: string, names: string[]): { text: string; mention: boolean }[] {
  const clean = names.filter(Boolean).sort((a, b) => b.length - a.length).map(escapeRe);
  if (!text || !text.includes('@') || clean.length === 0) return [{ text, mention: false }];
  const re = new RegExp(`(^|\\s)(@(?:${clean.join('|')}))(?=$|[\\s.,!?;:)])`, 'gi');
  const parts: { text: string; mention: boolean }[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const at = m.index + m[1].length;
    if (at > last) parts.push({ text: text.slice(last, at), mention: false });
    parts.push({ text: m[2], mention: true });
    last = at + m[2].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), mention: false });
  return parts.length ? parts : [{ text, mention: false }];
}
