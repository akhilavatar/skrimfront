/**
 * Improvements round 10 (Vyapora): small helpers behind the ideas, kept apart
 * from the screens so they can be tested.
 */
import type { LinkPreview } from '../../types';

// ── Listing links and the listing card in chat (VYA-I01, VYA-I10) ──────────
export function vyaporaListingLink(listingId: string, origin: string = typeof window !== 'undefined' ? window.location.origin : ''): string {
  return `${origin}/vyapora?listing=${encodeURIComponent(listingId)}`;
}

/** The listing id in a Vyapora listing link from this app, or null. */
export function listingIdFromLink(url: string, origin: string = typeof window !== 'undefined' ? window.location.origin : ''): string | null {
  try {
    const u = new URL(url);
    if (origin && u.origin !== origin) return null;
    if (u.pathname !== '/vyapora') return null;
    const id = u.searchParams.get('listing');
    return id && /^[A-Za-z0-9_-]{1,80}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

/** The enquiry that goes into the chat: what it's about, the price, the quantity, the buyer's words and the listing link. */
export function enquiryText(input: { title: string; price: string; quantity?: string | null; message: string; link: string }): string {
  return [
    `About: ${input.title}`,
    `Price: ${input.price}`,
    ...(input.quantity ? [`Quantity: ${input.quantity}`] : []),
    input.message.trim(),
    input.link,
  ].filter(Boolean).join('\n');
}

const URL_RE = /https?:\/\/[^\s]+/g;

/**
 * A listing card for a chat message that holds a Vyapora listing link from
 * this app (both sides see it, nothing is fetched). Title and price come from
 * the "About:" and "Price:" lines when the message has them.
 */
export function vyaporaCardFromText(text: string | undefined | null, origin: string = typeof window !== 'undefined' ? window.location.origin : ''): LinkPreview | null {
  if (!text) return null;
  const link = (text.match(URL_RE) || []).find((u) => listingIdFromLink(u, origin));
  if (!link) return null;
  const line = (label: string) => text.split('\n').find((l) => l.startsWith(`${label}: `))?.slice(label.length + 2).trim();
  const title = line('About') || 'A listing on Vyapora';
  const price = line('Price');
  return { url: link, title, description: price ? `${price} · Tap to open` : 'Tap to open the listing', siteName: 'Vyapora', favicon: '🛍️' };
}

// ── Quick asks (VYA-I02) ───────────────────────────────────────────────────
export const QUICK_ASKS: { id: string; label: string; text: (title: string) => string }[] = [
  { id: 'available', label: 'Is it available?', text: (t) => `Hi, is "${t}" available?` },
  { id: 'price', label: 'Last price?', text: (t) => `Hi, what is your last price for "${t}"?` },
  { id: 'delivery', label: 'Can you deliver?', text: (t) => `Hi, can you deliver "${t}" to my area?` },
];

// ── Search with Roman spellings and nukta (VYA-I08) ────────────────────────
/** Same text with nukta marks removed and in one Unicode form, lower case. */
export function normVyaporaSearch(s: string): string {
  return String(s || '').normalize('NFD').replace(/[\u093C\u09BC\u0A3C\u0ABC\u0B3C]/g, '').normalize('NFC').toLowerCase().trim();
}

// ── Group buys: guess the category from what's typed (VYA-I04) ─────────────
export function guessCategory(
  title: string,
  categories: { id: string; label: string; subcategories?: { id: string; label: string }[] }[],
): string {
  const t = normVyaporaSearch(title);
  if (t.length < 3) return '';
  const words = t.split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 3);
  // Sub-categories first ("Tomato" beats "Vegetables"), then categories.
  for (const c of categories) {
    for (const s of c.subcategories || []) {
      const nameWords = normVyaporaSearch(s.label).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 3);
      if (nameWords.some((n) => words.some((w) => n.startsWith(w) || w.startsWith(n)))) return c.id;
    }
  }
  for (const c of categories) {
    const nameWords = normVyaporaSearch(c.label).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 3);
    if (nameWords.some((n) => words.some((w) => n.startsWith(w) || w.startsWith(n)))) return c.id;
  }
  return '';
}

/** A date input value N days from now (default join-by date for a group buy). */
export function daysFromNow(n: number, now: Date = new Date()): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + n);
  const pad = (x: number) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// ── Lists kept for 60 seconds (VYA-I11) ────────────────────────────────────
export const LIST_CACHE_MS = 60_000;
const listCache = new Map<string, { at: number; value: unknown }>();
export function cacheKey(parts: Record<string, unknown>): string {
  return JSON.stringify(Object.keys(parts).sort().map((k) => [k, parts[k] ?? null]));
}
export function readListCache<T>(key: string, now: number = Date.now()): T | null {
  const hit = listCache.get(key);
  if (!hit) return null;
  if (now - hit.at > LIST_CACHE_MS) { listCache.delete(key); return null; }
  return hit.value as T;
}
export function writeListCache(key: string, value: unknown, now: number = Date.now()) {
  listCache.set(key, { at: now, value });
  if (listCache.size > 30) listCache.delete(listCache.keys().next().value as string);
}
export function clearListCache() { listCache.clear(); }

// ── Sell and need form drafts (VYA-I12) ────────────────────────────────────
export type VyaporaDraftKind = 'sell' | 'need';
const draftKey = (kind: VyaporaDraftKind) => `skrim_vyapora_draft_${kind}`;
export interface VyaporaDraft<T> { savedAt: number; form: T; photos?: string[] }

export function loadVyaporaDraft<T>(kind: VyaporaDraftKind): VyaporaDraft<T> | null {
  try {
    const raw = localStorage.getItem(draftKey(kind));
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (!d || typeof d !== 'object' || !d.form || typeof d.form !== 'object') return null;
    // Drafts older than 14 days are dropped.
    if (typeof d.savedAt !== 'number' || Date.now() - d.savedAt > 14 * 86400_000) { clearVyaporaDraft(kind); return null; }
    return { savedAt: d.savedAt, form: d.form as T, photos: Array.isArray(d.photos) ? d.photos.filter((p: unknown) => typeof p === 'string').slice(0, 10) : undefined };
  } catch {
    return null;
  }
}
export function saveVyaporaDraft<T>(kind: VyaporaDraftKind, form: T, photos?: string[]) {
  try { localStorage.setItem(draftKey(kind), JSON.stringify({ savedAt: Date.now(), form, photos })); } catch { /* full or blocked */ }
}
export function clearVyaporaDraft(kind: VyaporaDraftKind) {
  try { localStorage.removeItem(draftKey(kind)); } catch { /* ignore */ }
}
/** True when the form has something the person typed (not only defaults). */
export function draftHasContent(form: Record<string, unknown>, keys: string[]): boolean {
  return keys.some((k) => String(form[k] ?? '').trim() !== '');
}

/** "a few minutes ago", "3 hours ago", "2 days ago" for the Resume banner. */
export function savedAgo(savedAt: number, now: number = Date.now()): string {
  const mins = Math.max(0, Math.round((now - savedAt) / 60000));
  if (mins < 2) return 'just now';
  if (mins < 60) return `${mins} minutes ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return hours === 1 ? '1 hour ago' : `${hours} hours ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? 'yesterday' : `${days} days ago`;
}
