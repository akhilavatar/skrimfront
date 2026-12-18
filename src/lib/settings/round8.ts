/**
 * Improvements round 8 (Settings + profile): small pure helpers and the
 * account preferences this round adds. Screens import from here so the
 * rules can be tested without rendering anything.
 *
 *  - SET-I18 Feed Preferences: languages, moods to see more/less of,
 *    "only people I follow" in For You, Reset my For You.
 *  - SET-I19 Wellbeing: today's minutes, 7-day bars (counted on this phone),
 *    Bedtime mode.
 *  - SET-I25 the "things to finish" strip on Settings.
 *  - IDN-I10 text-only post tiles, IDN-I11 festival hint + accent colour and
 *    avatar frames, IDN-I13 the visitor intro line, IDN-I15 the views chart.
 *  - SET-I03 / SET-I24 the plain Block and Restrict wording and People
 *    suggestions.
 */
import { useEffect, useState } from 'react';
import { fetchAccountSettings, patchAccountSettings, type AccountPrefs } from '../accountSettingsApi';
import { getUpcomingFestivals } from '../festivals';

// ─── Account preferences added this round ───────────────────────────────────

export type Round8Prefs = Pick<AccountPrefs,
  'feedLanguages' | 'feedMoreMoods' | 'feedLessMoods' | 'feedFollowingOnly' | 'profileLanguages' | 'bedtime' | 'setupChecklistDismissed' | 'festivalHintsSeen'>;

const PREFS_KEY = 'skrimchat_r8_prefs';
export const ROUND8_PREFS_EVENT = 'skrimchat_r8_prefs_changed';

function readCache(): Round8Prefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    const v = raw ? JSON.parse(raw) : {};
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
}

function writeCache(p: Round8Prefs): void {
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(p)); } catch { /* storage unavailable */ }
  try { window.dispatchEvent(new Event(ROUND8_PREFS_EVENT)); } catch { /* no window */ }
}

/** What this phone knows right now (the server copy arrives with loadRound8Prefs). */
export function getRound8Prefs(): Round8Prefs {
  return readCache();
}

const KEYS: (keyof Round8Prefs)[] = ['feedLanguages', 'feedMoreMoods', 'feedLessMoods', 'feedFollowingOnly', 'profileLanguages', 'bedtime', 'setupChecklistDismissed', 'festivalHintsSeen'];

let loading: Promise<Round8Prefs> | null = null;
/** Reads the account's copy from the server once per app start. */
export function loadRound8Prefs(): Promise<Round8Prefs> {
  if (!loading) {
    loading = fetchAccountSettings()
      .then((s) => {
        const next: Round8Prefs = { ...readCache() };
        for (const k of KEYS) if (s.prefs && (s.prefs as any)[k] !== undefined) (next as any)[k] = (s.prefs as any)[k];
        writeCache(next);
        return next;
      })
      .catch(() => readCache());
  }
  return loading;
}

/** Saves on this phone straight away and on the account (so it follows you). */
export async function setRound8Prefs(patch: Round8Prefs): Promise<void> {
  writeCache({ ...readCache(), ...patch });
  await patchAccountSettings({ prefs: patch });
}

/** The round 8 preferences, kept fresh when any screen changes them. */
export function useRound8Prefs(): Round8Prefs {
  const [prefs, setPrefs] = useState<Round8Prefs>(() => readCache());
  useEffect(() => {
    const on = () => setPrefs(readCache());
    window.addEventListener(ROUND8_PREFS_EVENT, on);
    loadRound8Prefs().then(setPrefs).catch(() => {});
    return () => window.removeEventListener(ROUND8_PREFS_EVENT, on);
  }, []);
  return prefs;
}

// ─── SET-I18 Feed Preferences ───────────────────────────────────────────────

/** Indian languages first, then English. Codes match Language Rooms. */
export const FEED_LANGUAGES: { code: string; name: string }[] = [
  { code: 'hi', name: 'Hindi' }, { code: 'te', name: 'Telugu' }, { code: 'ta', name: 'Tamil' },
  { code: 'kn', name: 'Kannada' }, { code: 'ml', name: 'Malayalam' }, { code: 'mr', name: 'Marathi' },
  { code: 'bn', name: 'Bengali' }, { code: 'gu', name: 'Gujarati' }, { code: 'pa', name: 'Punjabi' },
  { code: 'or', name: 'Odia' }, { code: 'ur', name: 'Urdu' }, { code: 'as', name: 'Assamese' },
  { code: 'en', name: 'English' },
];

export function languageName(code: string): string {
  return FEED_LANGUAGES.find((l) => l.code === code)?.name ?? code;
}

/** Toggle one item in a short list (no duplicates, keeps order, max). */
export function toggleInList(list: string[] | undefined, item: string, max = 10): string[] {
  const cur = Array.isArray(list) ? list : [];
  if (cur.includes(item)) return cur.filter((x) => x !== item);
  return [...cur, item].slice(-max);
}

/** Like / see less are opposites: choosing one takes the mood out of the other list. */
export function setMoodChoice(prefs: Round8Prefs, mood: string, choice: 'more' | 'less' | 'none'): Pick<Round8Prefs, 'feedMoreMoods' | 'feedLessMoods'> {
  const more = (prefs.feedMoreMoods || []).filter((m) => m !== mood);
  const less = (prefs.feedLessMoods || []).filter((m) => m !== mood);
  if (choice === 'more') more.push(mood);
  if (choice === 'less') less.push(mood);
  return { feedMoreMoods: more.slice(-10), feedLessMoods: less.slice(-10) };
}

/** What the For You feed asks the server for. */
export function forYouOptions(prefs: Round8Prefs = readCache()): { followingOnly: boolean; lessMoods: string[]; moreMoods: string[] } {
  return {
    followingOnly: prefs.feedFollowingOnly === true,
    lessMoods: (prefs.feedLessMoods || []).map((m) => m.toLowerCase()),
    moreMoods: (prefs.feedMoreMoods || []).map((m) => m.toLowerCase()),
  };
}

/** Moods you like come first within a page; otherwise the order stays as it was. */
export function sortByLikedMoods<T extends { mood?: string | null }>(items: T[], moreMoods: string[]): T[] {
  if (!moreMoods.length) return items;
  const liked = new Set(moreMoods.map((m) => m.toLowerCase()));
  const score = (x: T) => (x.mood && liked.has(String(x.mood).toLowerCase()) ? 0 : 1);
  return items.map((x, i) => ({ x, i })).sort((a, b) => score(a.x) - score(b.x) || a.i - b.i).map((p) => p.x);
}

/** "Reset my For You": moods and "only people I follow" go back to normal. Languages stay. */
export const RESET_FOR_YOU: Round8Prefs = { feedMoreMoods: [], feedLessMoods: [], feedFollowingOnly: false };

// ─── SET-I19 Wellbeing ──────────────────────────────────────────────────────

const USAGE_KEY = 'skrimchat_usage_days';

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function readUsage(): Record<string, number> {
  try {
    const v = JSON.parse(localStorage.getItem(USAGE_KEY) || '{}');
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
}

/** Adds on-screen time to today's total on this phone (keeps 14 days). */
export function addUsageMs(ms: number, now: Date = new Date()): void {
  if (!(ms > 0)) return;
  const u = readUsage();
  const k = dayKey(now);
  u[k] = (Number(u[k]) || 0) + ms;
  const keep = Object.keys(u).sort().slice(-14);
  const out: Record<string, number> = {};
  for (const key of keep) out[key] = u[key];
  try { localStorage.setItem(USAGE_KEY, JSON.stringify(out)); } catch { /* storage unavailable */ }
}

/** Minutes on this phone for the last 7 days, oldest first. */
export function usageLast7Days(now: Date = new Date(), usage: Record<string, number> = readUsage()): { day: string; label: string; minutes: number }[] {
  const out: { day: string; label: string; minutes: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const k = dayKey(d);
    out.push({ day: k, label: d.toLocaleDateString('en-IN', { weekday: 'narrow' }), minutes: Math.round((Number(usage[k]) || 0) / 60_000) });
  }
  return out;
}

/** 0..1 for the ring; 0 when there's no limit. */
export function ringFraction(todayMinutes: number, limitMinutes: number | null): number {
  if (!limitMinutes || limitMinutes <= 0) return 0;
  return Math.max(0, Math.min(1, todayMinutes / limitMinutes));
}

export function formatMinutes(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};

/** True during Bedtime hours (handles a window that crosses midnight). */
export function isBedtimeNow(bedtime: Round8Prefs['bedtime'], now: Date = new Date()): boolean {
  if (!bedtime?.enabled) return false;
  const t = now.getHours() * 60 + now.getMinutes();
  const s = toMin(bedtime.start);
  const e = toMin(bedtime.end);
  if (s === e) return false;
  return s < e ? t >= s && t < e : t >= s || t < e;
}

export const DEFAULT_BEDTIME = { enabled: false, start: '23:00', end: '07:00' };

// ─── SET-I25 setup checklist ────────────────────────────────────────────────

export interface SetupItem { id: 'privacy' | 'city' | 'backup'; label: string; done: boolean }

export function setupChecklist(s: { privacyChosen: boolean; hasCity: boolean; hasBackupCodes: boolean }): SetupItem[] {
  return [
    { id: 'privacy', label: 'Choose privacy', done: s.privacyChosen },
    { id: 'city', label: 'Add city', done: s.hasCity },
    { id: 'backup', label: 'Save backup codes', done: s.hasBackupCodes },
  ];
}

/** Show the strip while something is left, the person hasn't closed it, and the account is new (30 days). */
export function shouldShowSetupStrip(items: SetupItem[], dismissed: boolean | undefined, createdAt: string | null | undefined, now: Date = new Date()): boolean {
  if (dismissed) return false;
  if (!items.some((i) => !i.done)) return false;
  if (!createdAt) return true;
  const age = now.getTime() - Date.parse(createdAt);
  return !Number.isFinite(age) || age < 30 * 86_400_000;
}

// ─── IDN-I11 festival hint, accent colours and avatar frames ────────────────

/** Festivals that have a matching banner theme. */
export const FESTIVAL_THEMES: Record<string, string> = {
  diwali: 'diwali',
  holi: 'holi',
  new_year: 'galaxy',
  christmas: 'forest_night',
  independence_day: 'sunset_blaze',
  republic_day: 'sunset_blaze',
};

export interface FestivalHint { festivalId: string; name: string; emoji: string; daysUntil: number; themeId: string; hintKey: string }

/** One hint per festival per year, up to 7 days before it. */
export function festivalHint(seen: string[] | undefined, now: Date = new Date()): FestivalHint | null {
  const done = new Set(seen || []);
  for (const f of getUpcomingFestivals(7, now)) {
    const themeId = FESTIVAL_THEMES[f.id];
    if (!themeId) continue;
    const hintKey = `${f.id}-${f.date.getFullYear()}`;
    if (done.has(hintKey)) continue;
    return { festivalId: f.id, name: f.name, emoji: f.emoji, daysUntil: f.daysUntil, themeId, hintKey };
  }
  return null;
}

export function festivalHintText(h: FestivalHint): string {
  const when = h.daysUntil === 0 ? 'is today' : h.daysUntil === 1 ? 'is tomorrow' : `is in ${h.daysUntil} days`;
  const banner = h.themeId === h.festivalId ? `the ${h.name} banner` : 'a festive banner';
  return `${h.name} ${when}. Try ${banner}?`;
}

export const PROFILE_ACCENTS: { id: string; label: string; color: string }[] = [
  { id: 'cyan', label: 'Cyan', color: '#00F0FF' },
  { id: 'purple', label: 'Purple', color: '#B026FF' },
  { id: 'pink', label: 'Pink', color: '#FF2E97' },
  { id: 'gold', label: 'Gold', color: '#FFC83D' },
  { id: 'green', label: 'Green', color: '#2EFF8B' },
  { id: 'orange', label: 'Orange', color: '#FF7A1A' },
];

export function accentColor(id: string | null | undefined): string | null {
  return PROFILE_ACCENTS.find((a) => a.id === id)?.color ?? null;
}

export const AVATAR_FRAMES: { id: string; label: string; background: string }[] = [
  { id: 'neon', label: 'Neon', background: 'linear-gradient(135deg,#00F0FF,#B026FF)' },
  { id: 'gold', label: 'Gold', background: 'linear-gradient(135deg,#FFE27A,#C98A00)' },
  { id: 'rainbow', label: 'Rainbow', background: 'conic-gradient(#FF2E97,#FFC83D,#2EFF8B,#00F0FF,#B026FF,#FF2E97)' },
  { id: 'diya', label: 'Diya', background: 'linear-gradient(135deg,#FF7A1A,#FFC83D,#FF2E97)' },
  { id: 'holi', label: 'Holi', background: 'conic-gradient(#FF2E97,#2EFF8B,#FFC83D,#00F0FF,#FF2E97)' },
  { id: 'stars', label: 'Stars', background: 'linear-gradient(135deg,#1B1464,#B026FF,#00F0FF)' },
];

export function frameBackground(id: string | null | undefined): string | null {
  return AVATAR_FRAMES.find((f) => f.id === id)?.background ?? null;
}

// ─── IDN-I10 text-only post tiles ───────────────────────────────────────────

const MOOD_GRADIENTS: Record<string, string> = {
  funny: 'linear-gradient(135deg,#FFC83D,#FF7A1A)',
  deep: 'linear-gradient(135deg,#1B1464,#B026FF)',
  inspire: 'linear-gradient(135deg,#00F0FF,#2EFF8B)',
  chill: 'linear-gradient(135deg,#00F0FF,#1B6CFF)',
  hype: 'linear-gradient(135deg,#FF2E97,#FF7A1A)',
  love: 'linear-gradient(135deg,#FF2E97,#B026FF)',
};
const DEFAULT_TILE = 'linear-gradient(135deg,#B026FF,#00F0FF)';

export type TileKind = 'text' | 'poll' | 'capsule';

export interface TextTile { background: string; kind: TileKind; reactions: number; snippet: string }

/** How a post with no photo or video shows in the Posts grid. */
export function textTile(post: { mood?: string | null; poll?: unknown; unlockAt?: string | null; unlock_at?: string | null; caption?: string | null; content?: string | null; reactionCounts?: Record<string, number> | null; reactions?: Record<string, number> | null; likes?: number }): TextTile {
  const mood = String(post.mood || '').toLowerCase();
  const kind: TileKind = post.poll ? 'poll' : post.unlockAt || post.unlock_at ? 'capsule' : 'text';
  const counts = post.reactionCounts || post.reactions;
  const reactions = counts && typeof counts === 'object' ? Object.values(counts).reduce((n, v) => n + (Number(v) || 0), 0) : Number(post.likes) || 0;
  const text = String(post.caption ?? post.content ?? '').trim();
  return { background: MOOD_GRADIENTS[mood] || DEFAULT_TILE, kind, reactions, snippet: text.length > 90 ? `${text.slice(0, 87)}…` : text };
}

// ─── IDN-I13 visitor intro line ─────────────────────────────────────────────

export function introParts(intro: { joinedAt: string | null; city: string | null; languages: string[]; worldsInCommon: number }): string[] {
  const parts: string[] = [];
  if (intro.joinedAt) {
    const d = new Date(intro.joinedAt);
    if (!Number.isNaN(d.getTime())) parts.push(`Joined ${d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}`);
  }
  if (intro.city) parts.push(intro.city);
  if (intro.languages.length) parts.push(intro.languages.slice(0, 3).join(', '));
  if (intro.worldsInCommon > 0) parts.push(`${intro.worldsInCommon} ${intro.worldsInCommon === 1 ? 'World' : 'Worlds'} in common`);
  return parts;
}

// ─── IDN-I15 profile views chart ────────────────────────────────────────────

export function viewsSummary(days: { day: string; views: number }[]): { today: number; yesterday: number; max: number; total: number; change: string } {
  const today = days[days.length - 1]?.views ?? 0;
  const yesterday = days[days.length - 2]?.views ?? 0;
  const max = Math.max(1, ...days.map((d) => d.views));
  const total = days.reduce((n, d) => n + d.views, 0);
  let change: string;
  if (today === yesterday) change = 'Same as yesterday';
  else if (yesterday === 0) change = `${today} more than yesterday`;
  else {
    const pct = Math.round(((today - yesterday) / yesterday) * 100);
    change = pct > 0 ? `${pct}% more than yesterday` : `${Math.abs(pct)}% fewer than yesterday`;
  }
  return { today, yesterday, max, total, change };
}

// ─── SET-I03 / SET-I24 Block, Restrict and People ───────────────────────────

export const BLOCK_EXPLANATION = "They won't be able to find your profile, see your posts or message you. You'll both stop following each other. They aren't told.";
export const RESTRICT_EXPLANATION = "Their new comments on your posts are hidden from everyone else; only you and they can see them. They can still follow you, message you and see your posts, and they aren't told.";
export const MUTE_EXPLANATION = "Their posts and Vibes stop showing in your feeds. You still follow each other, and they aren't told.";
export const CLOSE_FRIENDS_EXPLANATION = 'Only people on this list see what you share to Close Friends.';

export interface PersonSuggestion { userId: string; username: string | null; displayName: string | null; avatarUrl: string | null; why: string }

/** People to add in one tap: people you chat with first, then mutual follows; never anyone already on the list or you. */
export function peopleSuggestions(
  chatPartners: Omit<PersonSuggestion, 'why'>[],
  mutuals: Omit<PersonSuggestion, 'why'>[],
  alreadyOnList: Set<string>,
  myUserId: string | null,
  max = 8,
): PersonSuggestion[] {
  const out: PersonSuggestion[] = [];
  const seen = new Set<string>(alreadyOnList);
  if (myUserId) seen.add(myUserId);
  const add = (p: Omit<PersonSuggestion, 'why'>, why: string) => {
    if (!p.userId || seen.has(p.userId) || out.length >= max) return;
    seen.add(p.userId);
    out.push({ ...p, why });
  };
  for (const p of chatPartners) add(p, 'You chat');
  for (const p of mutuals) add(p, 'You follow each other');
  return out;
}

/** Filter a People list by name or @username. */
export function matchesPersonQuery(p: { username?: string | null; displayName?: string | null }, q: string): boolean {
  const s = q.trim().replace(/^@/, '').toLowerCase();
  if (!s) return true;
  return (p.username || '').toLowerCase().includes(s) || (p.displayName || '').toLowerCase().includes(s);
}
