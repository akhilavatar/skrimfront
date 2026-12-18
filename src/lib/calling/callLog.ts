/**
 * Improvement round 5 (CALL-I05): a short call history kept on this phone,
 * so each 1:1 chat shows its calls ("Voice call · 4:12", "Missed video
 * call") in line with the messages, and the call-ended card has what it
 * needs.
 */

export type CallOutcome = "completed" | "missed" | "declined" | "no-answer";

export interface CallLogEntry {
  id: string;
  /** The other person's account id (or chat id when that's all we have). */
  peerId: string;
  /** "out" = I called, "in" = they called. */
  direction: "in" | "out";
  type: "audio" | "video";
  outcome: CallOutcome;
  durationSec: number;
  endedAt: number;
}

const KEY = "skrim_call_log_v1";
const MAX_ENTRIES = 300;

function read(): CallLogEntry[] {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((e) => e && typeof e.peerId === "string") : [];
  } catch {
    return [];
  }
}

export function recordCall(entry: Omit<CallLogEntry, "id">): CallLogEntry {
  const full: CallLogEntry = { ...entry, id: `call_${entry.endedAt}_${Math.random().toString(36).slice(2, 7)}` };
  const next = [...read(), full].slice(-MAX_ENTRIES);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent("skrim-call-log"));
  } catch {
    // storage full or blocked; the call still ended normally
  }
  return full;
}

export function callsWith(peerIds: Array<string | undefined | null>): CallLogEntry[] {
  const ids = new Set(peerIds.filter((x): x is string => !!x));
  if (ids.size === 0) return [];
  return read().filter((e) => ids.has(e.peerId));
}

/** "4:12", "1:02:05". */
export function formatCallLength(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const two = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${two(m)}:${two(r)}` : `${m}:${two(r)}`;
}

/** The line a chat shows for a call. */
export function callLogText(e: Pick<CallLogEntry, "direction" | "type" | "outcome" | "durationSec">): string {
  const kind = e.type === "video" ? "video call" : "voice call";
  const Kind = kind[0].toUpperCase() + kind.slice(1);
  if (e.outcome === "completed") return `${Kind} · ${formatCallLength(e.durationSec)}`;
  if (e.outcome === "declined") return e.direction === "in" ? `You declined a ${kind}` : `${Kind} declined`;
  if (e.direction === "in") return `Missed ${kind}`;
  return `${Kind} · no answer`;
}

/**
 * Chat rows for the calls, shaped like the chat's own notice rows so they
 * sort in with the messages by time.
 */
export function callLogNotices(entries: CallLogEntry[]): Array<{
  id: string;
  type: "system";
  notice: "call";
  text: string;
  sender: "them";
  time: string;
  createdAt: number;
}> {
  return entries.map((e) => ({
    id: e.id,
    type: "system" as const,
    notice: "call" as const,
    text: callLogText(e),
    sender: "them" as const,
    time: new Date(e.endedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }),
    createdAt: e.endedAt,
  }));
}

/**
 * Puts call rows among the messages by time. Messages without a time keep
 * their place; a call row goes before the first message newer than it.
 */
export function mergeByTime<T extends { createdAt?: number }>(messages: T[], calls: T[]): T[] {
  if (calls.length === 0) return messages;
  const sorted = [...calls].sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0));
  const out: T[] = [];
  let ci = 0;
  for (const m of messages) {
    while (ci < sorted.length && typeof m.createdAt === "number" && (sorted[ci].createdAt ?? 0) <= m.createdAt) {
      out.push(sorted[ci++]);
    }
    out.push(m);
  }
  while (ci < sorted.length) out.push(sorted[ci++]);
  return out;
}
