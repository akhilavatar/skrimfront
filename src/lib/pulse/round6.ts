// -----------------------------------------------------------------------------
// Improvements round 6 (Pulse + Spark): small pure helpers the screens share.
// -----------------------------------------------------------------------------

/** PUL-I01: the composer's character counter. Shows near the limit, red at 3980 and over. */
export const PULSE_MAX_CHARS = 4000;
export function charCounter(length: number, max = PULSE_MAX_CHARS): { show: boolean; label: string; tone: 'muted' | 'warn' | 'over' } {
  const tone = length > max ? 'over' : length >= max - 20 ? 'over' : length >= max - 400 ? 'warn' : 'muted';
  return { show: length >= max - 400, label: `${length}/${max}`, tone };
}

/** PUL-I02: emoji offered by the composer's emoji button. */
export const QUICK_EMOJI = ['😂', '❤️', '🔥', '😍', '🙏', '😭', '✨', '🥳', '👏', '😎', '🤔', '😅', '💯', '🎉', '😊', '🙌', '💜', '😢', '😡', '👀', '🌸', '☕', '🎶', '🇮🇳'];
export const RECENT_EMOJI_KEY = 'skrimchat_recent_emoji';
export function pushRecent<T>(list: T[], item: T, max = 8): T[] {
  return [item, ...list.filter((x) => x !== item)].slice(0, max);
}
export function readList(key: string): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch { return []; }
}
export function writeList(key: string, list: string[]): void {
  try { localStorage.setItem(key, JSON.stringify(list)); } catch { /* storage full: not important */ }
}
/** Inserts text at the cursor of a text box's value. */
export function insertAt(value: string, insert: string, start: number | null | undefined, end?: number | null): { value: string; cursor: number } {
  const s = start == null ? value.length : Math.max(0, Math.min(start, value.length));
  const e = end == null ? s : Math.max(s, Math.min(end, value.length));
  return { value: value.slice(0, s) + insert + value.slice(e), cursor: s + insert.length };
}

/** PUL-P-I05: the first https link typed in a post (http links get no card). */
export function firstHttpsUrl(text: string): string | null {
  const m = text.match(/https:\/\/[^\s<>"'`]+/i);
  if (!m) return null;
  const url = m[0].replace(/[),.!?;:]+$/, '');
  try { return new URL(url).hostname.includes('.') ? url : null; } catch { return null; }
}
export function linkDomain(url: string): string {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; }
}

/** PUL-I04: a clear reason when a photo or video can't be uploaded. */
export function uploadErrorMessage(err: unknown): string {
  const code = (err as { code?: string } | null)?.code;
  if (code === 'not_configured') return "Photo and video uploads aren't set up on this server yet, so this post can't include them. You can post the text now.";
  if (code === 'network') return "Couldn't reach the upload server. Check your connection and try again.";
  if (code === 'rate_limited') return 'Too many uploads at once. Wait a minute and try again.';
  if (code === 'invalid') return "This file can't be uploaded. Try a smaller photo or a different file.";
  return 'Upload failed, please try again.';
}

/** PUL-I04: names shown under each article cover colour. */
export const COVER_THEME_NAMES: Record<string, string> = {
  sunset: 'Sunset', ocean: 'Ocean', neon: 'Neon', forest: 'Forest', dawn: 'Dawn', midnight: 'Midnight',
};

/** PUL-P-I10: a 5 second window to take a post back. */
export interface UndoWindow { done: Promise<boolean>; undo: () => void; finish: () => void }
export function createUndoWindow(ms = 5000): UndoWindow {
  let settle: (go: boolean) => void = () => {};
  let settled = false;
  const done = new Promise<boolean>((resolve) => { settle = resolve; });
  const end = (go: boolean) => { if (settled) return; settled = true; clearTimeout(timer); settle(go); };
  const timer = setTimeout(() => end(true), ms);
  return { done, undo: () => end(false), finish: () => end(true) };
}

/** PUL-I06: "edited" shown next to the time. */
export function editedMark(post: { editedAt?: number | string | null }): string {
  return post?.editedAt ? 'edited' : '';
}

/** PUL-P-I07: 1234 → "1.2K". */
export function compactCount(n: number): string {
  if (!Number.isFinite(n) || n < 1000) return String(Math.max(0, Math.round(n || 0)));
  if (n < 1_000_000) return `${(n / 1000).toFixed(n < 10_000 ? 1 : 0).replace(/\.0$/, '')}K`;
  return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
}

/** PUL-P-I08: save folders. Tap saves to the last folder used. */
export const SAVE_FOLDER_KEY = 'skrimchat_last_save_folder';
export const SUGGESTED_FOLDERS = ['Read later', 'Recipes', 'Ideas', 'Travel'];
export function cleanFolderName(name: string): string {
  return name.replace(/\s+/g, ' ').trim().slice(0, 40);
}
export function lastSaveFolder(): string {
  try { return localStorage.getItem(SAVE_FOLDER_KEY) || ''; } catch { return ''; }
}
export function rememberSaveFolder(name: string): void {
  try { localStorage.setItem(SAVE_FOLDER_KEY, cleanFolderName(name)); } catch { /* fine */ }
}
export function folderList(collections: Record<string, string>): string[] {
  return Array.from(new Set(Object.values(collections).filter(Boolean))).sort((a, b) => a.localeCompare(b));
}

/** PUL-P-I04: recent Pulse searches (last 8). */
export const RECENT_PULSE_SEARCH_KEY = 'skrimchat_pulse_recent_searches';

/** PUL-P-I09: two taps within this many ms on the same photo is a double-tap. */
export const DOUBLE_TAP_MS = 300;
export function isDoubleTap(lastAt: number, now: number): boolean {
  return lastAt > 0 && now - lastAt <= DOUBLE_TAP_MS;
}
/** PUL-P-I09: a sideways swipe long enough (and more sideways than up/down) to change post. */
export function swipeDirection(dx: number, dy: number, min = 50): -1 | 0 | 1 {
  if (Math.abs(dx) < min || Math.abs(dx) < Math.abs(dy) * 1.5) return 0;
  return dx < 0 ? 1 : -1;
}
export function prefersReducedMotion(): boolean {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
}

// ---------------------------------------------------------------------------
// Spark
// ---------------------------------------------------------------------------

/** SPK-I01: the creator remembers the last mood and audience. */
export const SPARK_PREFS_KEY = 'skrimchat_spark_last_choices';
export interface SparkPrefs { mood?: string; visibility?: string }
export function readSparkPrefs(): SparkPrefs {
  try {
    const v = JSON.parse(localStorage.getItem(SPARK_PREFS_KEY) || '{}');
    return v && typeof v === 'object' ? { mood: typeof v.mood === 'string' ? v.mood : undefined, visibility: typeof v.visibility === 'string' ? v.visibility : undefined } : {};
  } catch { return {}; }
}
export function saveSparkPrefs(p: SparkPrefs): void {
  try { localStorage.setItem(SPARK_PREFS_KEY, JSON.stringify(p)); } catch { /* fine */ }
}

/** SPK-I09: own tile first, then people with unseen Sparks (newest first), then seen ones. */
export function orderSparkRow<T extends { userId?: string; isOwn?: boolean; hasUnseen?: boolean; latestAt?: number }>(items: T[], myUserId?: string): T[] {
  const own = items.filter((x) => x.isOwn || (myUserId && x.userId === myUserId));
  const rest = items.filter((x) => !own.includes(x));
  const byTime = (a: T, b: T) => (b.latestAt ?? 0) - (a.latestAt ?? 0);
  return [...own, ...rest.filter((x) => x.hasUnseen).sort(byTime), ...rest.filter((x) => !x.hasUnseen).sort(byTime)];
}

/** SPK-I09: short time under a name ("4m", "3h"); a long press shows the full date. */
export function sparkAgo(ts: number, now = Date.now()): string {
  const s = Math.max(0, Math.floor((now - ts) / 1000));
  if (s < 60) return 'now';
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}
export function sparkFullTime(ts: number): string {
  return new Date(ts).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

/** SPK-I04: where on the progress bar a tap lands → which Spark. */
export function segmentFromTap(x: number, width: number, count: number): number {
  if (count <= 0 || width <= 0) return 0;
  return Math.max(0, Math.min(count - 1, Math.floor((x / width) * count)));
}

/** SPK-I10: warm the next Spark's picture so it shows straight away. */
const preloaded = new Set<string>();
export function preloadImage(url: string | null | undefined): boolean {
  if (!url || preloaded.has(url) || typeof Image === 'undefined') return false;
  if (!/^https:\/\//.test(url) && !url.startsWith('data:image/')) return false;
  preloaded.add(url);
  const img = new Image();
  img.decoding = 'async';
  img.src = url;
  return true;
}

/** SPK-I03: poll sticker percentages. */
export function pollPercents(counts: number[]): number[] {
  const total = counts.reduce((a, b) => a + b, 0);
  if (!total) return counts.map(() => 0);
  return counts.map((c) => Math.round((c / total) * 100));
}

/** SPK-I06: the chat message a Spark reply sends to its author. */
export function sparkReplyMessage(reply: string, spark: { id: string; text?: string | null }): string {
  const about = (spark.text || '').trim().slice(0, 60);
  return `↩️ Replied to your Spark${about ? ` "${about}"` : ''}: ${reply.trim()}`;
}
