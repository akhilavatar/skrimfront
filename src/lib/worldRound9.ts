/**
 * Improvements round 9 (Worlds): small helpers kept on this phone.
 * - Event time quick picks (WLD-I05) and a short time-zone label.
 * - A post draft per World (WLD-I04).
 * - Posts saved on this phone (WLD-I08).
 * - The last 5 World searches (WLD-I10).
 * - The new owner's checklist (WLD-I12).
 */

const pad = (n: number) => String(n).padStart(2, '0');
export const toDateInput = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export interface EventQuickPick { id: 'tonight' | 'tomorrow' | 'weekend'; label: string; date: string; time: string }

/** Tonight 8 PM (only before 8 PM), Tomorrow 7 PM, and the coming Saturday 11 AM. */
export function eventQuickPicks(now: Date = new Date()): EventQuickPick[] {
  const picks: EventQuickPick[] = [];
  if (now.getHours() < 20) {
    picks.push({ id: 'tonight', label: 'Tonight 8 PM', date: toDateInput(now), time: '20:00' });
  }
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  picks.push({ id: 'tomorrow', label: 'Tomorrow 7 PM', date: toDateInput(tomorrow), time: '19:00' });
  // Saturday = 6. On a Saturday before 11 AM, this Saturday; otherwise the next one.
  let add = (6 - now.getDay() + 7) % 7;
  if (add === 0 && now.getHours() >= 11) add = 7;
  const sat = new Date(now.getFullYear(), now.getMonth(), now.getDate() + add);
  picks.push({ id: 'weekend', label: 'Weekend', date: toDateInput(sat), time: '11:00' });
  return picks;
}

/** A short name for the phone's time zone, like "IST" or "GMT+5:30". */
export function timeZoneLabel(at: Date = new Date()): string {
  try {
    const part = new Intl.DateTimeFormat(undefined, { timeZoneName: 'short' })
      .formatToParts(at)
      .find((p) => p.type === 'timeZoneName');
    return part?.value || '';
  } catch {
    return '';
  }
}

// ── Post drafts, one per World ────────────────────────────────────────────
export interface WorldPostDraft {
  type: 'text' | 'poll' | 'event' | 'announcement';
  content: string;
  pollQ: string;
  pollOpts: string[];
  eventTitle: string;
  eventDate: string;
  eventTime: string;
  eventLocation: string;
}
const draftKey = (worldId: string) => `skrim_world_draft_${worldId}`;

export function isEmptyWorldDraft(d: Partial<WorldPostDraft>): boolean {
  return !(
    (d.content || '').trim() ||
    (d.pollQ || '').trim() ||
    (d.pollOpts || []).some((o) => o.trim()) ||
    (d.eventTitle || '').trim() ||
    (d.eventLocation || '').trim()
  );
}

export function loadWorldDraft(worldId: string): WorldPostDraft | null {
  try {
    const raw = localStorage.getItem(draftKey(worldId));
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (!d || typeof d !== 'object') return null;
    const type = ['text', 'poll', 'event', 'announcement'].includes(d.type) ? d.type : 'text';
    return {
      type,
      content: String(d.content ?? '').slice(0, 5000),
      pollQ: String(d.pollQ ?? '').slice(0, 300),
      pollOpts: Array.isArray(d.pollOpts) && d.pollOpts.length >= 2 ? d.pollOpts.slice(0, 6).map((x: unknown) => String(x ?? '').slice(0, 100)) : ['', ''],
      eventTitle: String(d.eventTitle ?? '').slice(0, 200),
      eventDate: /^\d{4}-\d{2}-\d{2}$/.test(String(d.eventDate ?? '')) ? d.eventDate : '',
      eventTime: /^\d{2}:\d{2}$/.test(String(d.eventTime ?? '')) ? d.eventTime : '',
      eventLocation: String(d.eventLocation ?? '').slice(0, 200),
    };
  } catch {
    return null;
  }
}

export function saveWorldDraft(worldId: string, d: WorldPostDraft) {
  try {
    if (isEmptyWorldDraft(d)) localStorage.removeItem(draftKey(worldId));
    else localStorage.setItem(draftKey(worldId), JSON.stringify(d));
  } catch {
    /* private mode */
  }
}

export function clearWorldDraft(worldId: string) {
  try { localStorage.removeItem(draftKey(worldId)); } catch { /* ignore */ }
}

// ── Posts saved on this phone ─────────────────────────────────────────────
const SAVED_KEY = 'skrim_world_saved_posts';
function readSaved(): Record<string, string[]> {
  try {
    const v = JSON.parse(localStorage.getItem(SAVED_KEY) || '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}
export function getSavedWorldPosts(worldId: string): string[] {
  const list = readSaved()[worldId];
  return Array.isArray(list) ? list.filter((x) => typeof x === 'string') : [];
}
/** Returns true when the post is now saved. */
export function toggleSavedWorldPost(worldId: string, postId: string): boolean {
  const all = readSaved();
  const list = getSavedWorldPosts(worldId);
  const on = !list.includes(postId);
  all[worldId] = on ? [postId, ...list].slice(0, 200) : list.filter((x) => x !== postId);
  try { localStorage.setItem(SAVED_KEY, JSON.stringify(all)); } catch { /* ignore */ }
  return on;
}

// ── Recent World searches ─────────────────────────────────────────────────
const RECENT_KEY = 'skrim_world_recent_searches';
export const MAX_RECENT_WORLD_SEARCHES = 5;
export function getRecentWorldSearches(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, MAX_RECENT_WORLD_SEARCHES) : [];
  } catch {
    return [];
  }
}
export function addRecentWorldSearch(q: string): string[] {
  const t = q.trim();
  if (!t) return getRecentWorldSearches();
  const next = [t, ...getRecentWorldSearches().filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, MAX_RECENT_WORLD_SEARCHES);
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  return next;
}
export function removeRecentWorldSearch(q: string): string[] {
  const next = getRecentWorldSearches().filter((x) => x !== q);
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  return next;
}
export function clearRecentWorldSearches() {
  try { localStorage.removeItem(RECENT_KEY); } catch { /* ignore */ }
}

// ── New owner checklist ───────────────────────────────────────────────────
export interface OwnerChecklistInput { hasCover: boolean; hasRules: boolean; memberCount: number; postCount: number }
export interface OwnerChecklistItem { id: 'cover' | 'rules' | 'invite' | 'post'; label: string; done: boolean }
export function ownerChecklist(i: OwnerChecklistInput): OwnerChecklistItem[] {
  return [
    { id: 'cover', label: 'Add a cover', done: i.hasCover },
    { id: 'rules', label: 'Write the rules', done: i.hasRules },
    // The owner counts as one member, so 5 invited people means 6.
    { id: 'invite', label: `Invite 5 people (${Math.max(0, Math.min(5, i.memberCount - 1))}/5)`, done: i.memberCount >= 6 },
    { id: 'post', label: 'Make the first post', done: i.postCount > 0 },
  ];
}
const checklistHiddenKey = (worldId: string) => `skrim_world_checklist_hidden_${worldId}`;
export function isOwnerChecklistHidden(worldId: string): boolean {
  try { return localStorage.getItem(checklistHiddenKey(worldId)) === '1'; } catch { return false; }
}
export function hideOwnerChecklist(worldId: string) {
  try { localStorage.setItem(checklistHiddenKey(worldId), '1'); } catch { /* ignore */ }
}

/** A WhatsApp share link for an invite. */
export function whatsAppInviteUrl(worldName: string, link: string): string {
  return `https://wa.me/?text=${encodeURIComponent(`Join my World "${worldName}" on SkrimChat: ${link}`)}`;
}
