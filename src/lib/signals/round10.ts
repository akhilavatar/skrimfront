/**
 * Improvements round 10: helpers for the Signal (notifications) screen.
 * Pure functions plus a small mute list kept on this phone.
 */
import type { Signal } from '../../store/signalStore';

/** SIG-I05: the filter chips. */
export type SignalCategory = 'likes' | 'comments' | 'follows' | 'messages' | 'worlds' | 'other';
export const SIGNAL_CATEGORIES: { id: SignalCategory; label: string }[] = [
  { id: 'likes', label: 'Likes' },
  { id: 'comments', label: 'Comments' },
  { id: 'follows', label: 'Follows' },
  { id: 'messages', label: 'Messages' },
  { id: 'worlds', label: 'Worlds' },
  { id: 'other', label: 'Other' },
];

export function signalCategory(type: Signal['type']): SignalCategory {
  switch (type) {
    case 'pulse': case 'vibe_like': case 'spark_like': case 'love_like':
    case 'repost': case 'spark_reshare': case 'vibe_reshare':
      return 'likes';
    case 'comment': case 'vibe_comment': case 'vibe_reply': case 'spark_reply': case 'mention':
      return 'comments';
    case 'follow': case 'new_follower': case 'follow_request': case 'follow_accepted':
      return 'follows';
    case 'message': case 'new_message': case 'message_request':
      return 'messages';
    case 'world_join': case 'world_admin': case 'world_event': case 'world_announcement':
      return 'worlds';
    default:
      return 'other';
  }
}

/** SIG-I06: Today / Yesterday / Earlier, by the phone's own day. */
export function dayBucket(createdAt: number | undefined, now = Date.now()): 'Today' | 'Yesterday' | 'Earlier' {
  if (!createdAt) return 'Earlier';
  const start = new Date(now); start.setHours(0, 0, 0, 0);
  if (createdAt >= start.getTime()) return 'Today';
  const yesterday = new Date(start); yesterday.setDate(yesterday.getDate() - 1);
  if (createdAt >= yesterday.getTime()) return 'Yesterday';
  return 'Earlier';
}

/** SIG-I01: kinds of alert that stack into one row. */
const GROUPABLE = new Set<Signal['type']>([
  'pulse', 'vibe_like', 'spark_like', 'repost', 'spark_reshare', 'vibe_reshare',
  'comment', 'vibe_comment', 'new_follower', 'follow',
]);
const DAY_MS = 24 * 60 * 60 * 1000;

export interface SignalGroup {
  /** The newest alert; its id keys the row. */
  lead: Signal;
  /** Every alert in the row, newest first (the lead included). */
  members: Signal[];
  /** "Aarav, Priya and 3 others" (just the lead's name for one). */
  who: string;
  isRead: boolean;
}

function targetOf(s: Signal): string {
  return s.postId || s.vibeId || s.sparkId || s.worldId || '';
}

/** "Aarav", "Aarav and Priya", "Aarav, Priya and 3 others". */
export function namesLine(names: string[]): string {
  const uniq = Array.from(new Set(names.filter(Boolean)));
  if (uniq.length <= 1) return uniq[0] || '';
  if (uniq.length === 2) return `${uniq[0]} and ${uniq[1]}`;
  const rest = uniq.length - 2;
  return `${uniq[0]}, ${uniq[1]} and ${rest} ${rest === 1 ? 'other' : 'others'}`;
}

/**
 * Stacks alerts of the same kind on the same thing (or new followers) that
 * came within 24 h of the newest one. Input is newest first; order is kept.
 */
export function groupSignals(signals: Signal[]): SignalGroup[] {
  const out: SignalGroup[] = [];
  const open = new Map<string, SignalGroup>();
  for (const s of signals) {
    const key = GROUPABLE.has(s.type) ? `${s.type}|${targetOf(s)}` : null;
    const g = key ? open.get(key) : undefined;
    if (g && key && s.createdAt && g.lead.createdAt && g.lead.createdAt - s.createdAt <= DAY_MS
      && (s.actorUserId || s.user) !== (g.lead.actorUserId || g.lead.user)) {
      g.members.push(s);
      g.isRead = g.isRead && s.isRead;
      continue;
    }
    const fresh: SignalGroup = { lead: s, members: [s], who: s.user, isRead: s.isRead };
    out.push(fresh);
    if (key) open.set(key, fresh);
  }
  for (const g of out) {
    if (g.members.length > 1) g.who = namesLine(g.members.map((m) => m.user));
  }
  return out;
}

/** SIG-I05: muted kinds and people, kept on this phone only. */
export interface SignalMutes {
  categories: SignalCategory[];
  people: { id: string; name: string }[];
}
const MUTES_KEY = 'skrim_signal_mutes';

export function loadMutes(): SignalMutes {
  try {
    const raw = JSON.parse(localStorage.getItem(MUTES_KEY) || 'null');
    if (raw && Array.isArray(raw.categories) && Array.isArray(raw.people)) return raw;
  } catch { /* ignore */ }
  return { categories: [], people: [] };
}

export function saveMutes(m: SignalMutes): void {
  try { localStorage.setItem(MUTES_KEY, JSON.stringify(m)); } catch { /* ignore */ }
}

export function isMuted(s: Signal, m: SignalMutes): boolean {
  if (m.categories.includes(signalCategory(s.type))) return true;
  return !!s.actorUserId && m.people.some((p) => p.id === s.actorUserId);
}

/** SIG-I03: how far a finger must move sideways before a swipe counts. */
export const SWIPE_TRIGGER_PX = 80;
export function swipeAction(dx: number, dy: number): 'delete' | 'read' | null {
  if (Math.abs(dy) > Math.abs(dx)) return null;
  if (dx <= -SWIPE_TRIGGER_PX) return 'delete';
  if (dx >= SWIPE_TRIGGER_PX) return 'read';
  return null;
}
