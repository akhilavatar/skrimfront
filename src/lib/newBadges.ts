/**
 * Sidebar NEW badges (Jan 2027): a section shows NEW until this person has
 * opened it once, and never for more than NEW_BADGE_DAYS after its launch
 * day. What they've opened is kept on this device straight away and on the
 * account (prefs.newBadgesSeen on /users/me/settings), so NEW also goes away
 * on their other phones and browsers.
 *
 * To give a newly launched section NEW, add one line to NEW_BADGES with its
 * page and launch day (YYYY-MM-DD), and pass newBadge="<id>" to its sidebar
 * row.
 */
import { useEffect, useState } from 'react';
import { fetchAccountSettings, patchAccountSettings } from './accountSettingsApi';

export interface NewBadge {
  /** Short id saved on the account: lowercase letters, digits, - or _. */
  id: string;
  /** The section's page; any page under it counts as a visit too. */
  path: string;
  /** Launch day, YYYY-MM-DD (the person's own calendar day). */
  since: string;
}

/** NEW stops showing this many days after launch, even if never opened. */
export const NEW_BADGE_DAYS = 30;

export const NEW_BADGES: NewBadge[] = [
  { id: 'orbit', path: '/orbit', since: '2027-01-02' },
  { id: 'vibes', path: '/vibes', since: '2027-01-02' },
  { id: 'vyapora', path: '/vyapora', since: '2027-01-02' },
  { id: 'jyotish', path: '/jyotish', since: '2027-01-02' },
  { id: 'rail', path: '/rail', since: '2027-01-02' },
  { id: 'calendar', path: '/calendar', since: '2027-01-02' },
];

const SEEN_KEY = 'skrimchat_new_badges_seen';
export const NEW_BADGES_EVENT = 'skrimchat_new_badges_changed';
/** Same limit as the server keeps. */
const MAX_SEEN = 50;

// ─── Pure rules (tested in newBadges.test.ts) ───────────────────────────────

/** The badge whose section this page belongs to, if any. */
export function badgeForPath(pathname: string, badges: NewBadge[] = NEW_BADGES): NewBadge | null {
  const p = (pathname || '').replace(/\/+$/, '') || '/';
  return badges.find((b) => p === b.path || p.startsWith(`${b.path}/`)) ?? null;
}

/** True from the launch day until NEW_BADGE_DAYS later. */
export function isBadgeInWindow(badge: NewBadge, now: Date = new Date(), days = NEW_BADGE_DAYS): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(badge.since);
  if (!m) return false;
  const start = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const end = new Date(start);
  end.setDate(end.getDate() + days);
  return now >= start && now < end;
}

/** Whether a section's row shows NEW for this person right now. */
export function shouldShowNew(id: string, seen: string[], now: Date = new Date(), badges: NewBadge[] = NEW_BADGES): boolean {
  const badge = badges.find((b) => b.id === id);
  if (!badge || seen.includes(id)) return false;
  return isBadgeInWindow(badge, now);
}

/** Both lists together, no repeats, only ids still in use, newest kept. */
export function mergeSeen(a: string[] | undefined, b: string[] | undefined, badges: NewBadge[] = NEW_BADGES): string[] {
  const known = new Set(badges.map((x) => x.id));
  const out: string[] = [];
  for (const id of [...(a || []), ...(b || [])]) {
    if (typeof id === 'string' && known.has(id) && !out.includes(id)) out.push(id);
  }
  return out.slice(-MAX_SEEN);
}

// ─── This device and the account ────────────────────────────────────────────

function readSeen(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(SEEN_KEY) || '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function writeSeen(list: string[]): void {
  try { localStorage.setItem(SEEN_KEY, JSON.stringify(list)); } catch { /* storage unavailable */ }
  try { window.dispatchEvent(new Event(NEW_BADGES_EVENT)); } catch { /* no window */ }
}

function saveToAccount(list: string[]): void {
  void patchAccountSettings({ prefs: { newBadgesSeen: list } }).catch(() => { /* kept on this device; sent again next load */ });
}

const loading = new Map<string, Promise<void>>();
/** Brings in what the account has seen elsewhere, once per app start per account. */
export function loadNewBadgesSeen(userId: string): Promise<void> {
  let p = loading.get(userId);
  if (!p) {
    p = fetchAccountSettings()
      .then((s) => {
        const local = readSeen();
        const server = Array.isArray(s.prefs?.newBadgesSeen) ? s.prefs.newBadgesSeen : [];
        const merged = mergeSeen(server, local);
        writeSeen(merged);
        // This device saw something the account doesn't know yet (e.g. opened while offline).
        if (merged.some((id) => !server.includes(id))) saveToAccount(merged);
      })
      .catch(() => { loading.delete(userId); });
    loading.set(userId, p);
  }
  return p;
}

/**
 * Call on every page change: hides that section's NEW for good. The account
 * copy is sent only after the account's own list has been read, so a visit
 * here never wipes out what another device already saw.
 */
export function markNewBadgeVisited(pathname: string, userId: string): void {
  const badge = badgeForPath(pathname);
  if (!badge) return;
  const seen = readSeen();
  if (seen.includes(badge.id)) return;
  writeSeen(mergeSeen(seen, [badge.id]));
  void loadNewBadgesSeen(userId).then(() => saveToAccount(readSeen()));
}

/** The sections this person has opened, kept fresh as they move around. */
export function useNewBadgesSeen(userId?: string | null): string[] {
  const [seen, setSeen] = useState<string[]>(() => readSeen());
  useEffect(() => {
    const on = () => setSeen(readSeen());
    window.addEventListener(NEW_BADGES_EVENT, on);
    on();
    if (userId) void loadNewBadgesSeen(userId);
    return () => window.removeEventListener(NEW_BADGES_EVENT, on);
  }, [userId]);
  return seen;
}
