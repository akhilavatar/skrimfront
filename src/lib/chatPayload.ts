/**
 * src/lib/chatPayload.ts
 *
 * CON-B44: a reply's quote travels INSIDE the encrypted message, so the
 * other person sees what you replied to (it used to stay on the sender's
 * phone only). A plain message is still sent as just its text; a reply is
 * sent as a small tagged JSON string that only this app reads.
 */

const TAG = '⁣skr1⁣';
const MAX_QUOTE = 140;

export interface ReplyRef {
  id: string;
  /** "You" from the sender's side is turned into the right name on the receiver's side. */
  fromSender: boolean;
  text: string;
}

export function encodeChatText(text: string, replyTo?: ReplyRef | null): string {
  if (!replyTo) return text;
  return TAG + JSON.stringify({ t: text, r: { id: String(replyTo.id), s: replyTo.fromSender ? 1 : 0, q: replyTo.text.slice(0, MAX_QUOTE) } });
}

export function decodeChatText(raw: string): { text: string; replyTo?: ReplyRef } {
  if (typeof raw !== 'string' || !raw.startsWith(TAG)) return { text: raw };
  try {
    const parsed = JSON.parse(raw.slice(TAG.length));
    const text = typeof parsed?.t === 'string' ? parsed.t : '';
    const r = parsed?.r;
    if (!r || typeof r.id !== 'string') return { text };
    return { text, replyTo: { id: r.id, fromSender: r.s === 1, text: typeof r.q === 'string' ? r.q.slice(0, MAX_QUOTE) : '' } };
  } catch {
    return { text: raw };
  }
}
