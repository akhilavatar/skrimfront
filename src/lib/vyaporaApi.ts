/**
 * Orbit → Vyapora: an IndiaMART-style marketplace for farmers, artisans,
 * rural shops, wholesalers and buyers. Talks to the server's /vyapora/*
 * routes. Vyapora never handles money — buyers pay sellers directly.
 */
import { getSignalingHttpUrl } from './getSignalingUrl';
import { useAuthStore } from '../store/authStore';
import { uploadToS3 } from './services/s3Upload';

export class VyaporaApiError extends Error {
  constructor(message: string, public status: number, public code?: string) {
    super(message);
  }
}

async function call<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  const base = getSignalingHttpUrl();
  if (!base) throw new VyaporaApiError('Not connected to the server.', 0);
  const t = useAuthStore.getState().accessToken;
  let res: Response;
  try {
    res = await fetch(`${base}${path}`, {
      method,
      headers: { ...(t ? { Authorization: `Bearer ${t}` } : {}), ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    // VYA-B07: no raw "Failed to fetch" on screen.
    throw new VyaporaApiError("You're offline or the connection dropped. Check your internet and try again.", 0, 'network');
  }
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok || !data?.success) throw new VyaporaApiError(data?.error || `Something went wrong (HTTP ${res.status})`, res.status, data?.code);
  return data as T;
}

/** VYA-B11: compare search text without the Hindi nukta and in one Unicode form ("सब्जि" finds "सब्ज़ियाँ"). */
export function normSearch(s: string): string {
  return String(s || '').normalize('NFD').replace(/[\u093C\u09BC\u0A3C\u0ABC\u0B3C]/g, '').normalize('NFC').toLowerCase().trim();
}

export type ListingType = 'b2b' | 'b2c' | 'rental' | 'service';
export interface Attribute { key: string; type: 'text' | 'number' | 'select'; unit: string | null; label: string; options: { id: string; label: string }[] }
/** One official, shared category. `label` is in the user's language, `labelEn` always English. */
export interface Category {
  id: string; label: string; labelEn: string; emoji: string; kind: 'product' | 'service'; group: string;
  listingTypes: ListingType[];
  subcategories: { id: string; label: string; labelEn: string }[];
  attributes: Attribute[];
}
export interface Catalog {
  language: string;
  languages: { id: string; name: string }[];
  groups: { id: string; label: string }[];
  listingTypes: { id: ListingType; label: string; labelEn: string }[];
  presets: { id: string; label: string; categoryIds: string[] }[];
  categories: Category[];
  units: { id: string; label: string }[];
  sellerTypes: { id: string; label: string }[];
  reportReasons: string[];
  safetyTips: string[];
  limits: { maxPhotos: number; autoHideReports: number };
  photoChecks: 'rekognition' | 'off';
  /** 3D round V1: whether sellers can add a 360° spin (off until the server switches it on). */
  spin?: { enabled: boolean; minFrames: number; maxFrames: number };
}

/** 3D round V1: a listing's 360° spin. Buyers only ever get an approved one. */
export interface ListingSpin { status: 'pending' | 'approved' | 'rejected'; frames: Photo[] }

export interface Shop {
  /** VYA-B03: the shop's public id (never the owner's account id). */
  shopId: string;
  name: string;
  sellerType: string;
  about: string;
  phone: string | null;
  showPhone: boolean;
  state: string;
  district: string;
  village: string;
  pincode?: string;
  languages: string[];
  verified: boolean;
  memberSince: string;
  username: string | null;
  avatarUrl: string | null;
  rating: number | null;
  ratingCount: number;
  /** VYA-B15: true when you own this shop. */
  isMine?: boolean;
}

export interface Photo { id: string; url: string; status: 'pending' | 'approved' | 'rejected'; reason?: string }

export interface Listing {
  id: string;
  shopId: string | null;
  kind: 'product' | 'service';
  category: string;
  listingType: ListingType;
  subcategory: string | null;
  attributes: Record<string, string | number>;
  title: string;
  description: string;
  photos: Photo[];
  /** 3D round V1. */
  spin?: ListingSpin | null;
  unit: string;
  retailPricePaise: number | null;
  bulkPricePaise: number | null;
  bulkMinQty: number | null;
  minOrderQty: number;
  availableQty: number | null;
  state: string;
  district: string;
  village: string;
  status: 'active' | 'paused' | 'sold_out' | 'hidden' | 'removed';
  views?: number;
  enquiries?: number;
  createdAt: string;
  shop?: Shop;
  saved: boolean;
  isMine: boolean;
}

export interface ListingInput {
  category: string;
  listingType?: ListingType;
  subcategory?: string | null;
  attributes?: Record<string, string | number | null>;
  title: string;
  description?: string;
  photoUrls?: string[];
  unit: string;
  retailPricePaise?: number | null;
  bulkPricePaise?: number | null;
  bulkMinQty?: number | null;
  minOrderQty?: number;
  availableQty?: number | null;
  state?: string;
  district?: string;
  village?: string;
}

export interface Enquiry {
  id: string; listingId: string; listingTitle: string; unit: string; photo: string | null; quantity: number | null; message: string;
  status: 'new' | 'replied' | 'closed'; conversationId: string; createdAt: string;
  person: { shopId: string | null; name: string; username: string | null; avatarUrl: string | null };
}

export interface Requirement {
  id: string; category: string; title: string; details: string; quantity: number; unit: string; targetPricePaise: number | null;
  state: string; district: string; neededBy: string | null; status: string; createdAt: string; isMine: boolean;
  buyer?: { name: string; avatarUrl: string | null; username: string | null };
  quoteCount: number; myQuote: { id: string; pricePaise: number; status: string } | null;
}

export interface Quote {
  id: string; requirementId: string; requirementTitle: string; unit: string; pricePaise: number; quantity: number; message: string;
  validUntil: string | null; status: 'sent' | 'accepted' | 'declined' | 'withdrawn'; requirementStatus?: string; conversationId: string; createdAt: string; shop?: Shop;
}

export interface GroupBuy {
  id: string; category: string; title: string; details: string; unit: string; targetQty: number; totalQty: number; memberCount: number;
  myQty: number | null; state: string; district: string; deadline: string; status: 'open' | 'closed' | 'cancelled' | 'expired'; reached: boolean;
  isOrganizer: boolean; organizer: { name: string; avatarUrl: string | null };
  members?: { name: string; quantity: number; isMe: boolean }[];
}

export interface Review {
  id: string; name: string; avatarUrl: string | null; rating: number; text: string; createdAt: string;
  sellerReply: string | null; sellerReplyAt: string | null; isMine: boolean;
}
export interface SellerStats { listings: number; views: number; leads30: number; newLeads: number; quotes30: number; rating: number | null; ratingCount: number }

// ---- formatting helpers ----
export const rupees = (paise: number | null | undefined) =>
  paise == null ? '' : `₹${(paise / 100).toLocaleString('en-IN', { maximumFractionDigits: paise % 100 ? 2 : 0 })}`;
export const toPaise = (rupeesText: string): number | null => {
  const n = Number(String(rupeesText).replace(/[,₹\s]/g, ''));
  return rupeesText.trim() && Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
};
/** VYA-B02: cleans what's typed in a number box. A minus sign is refused (the
 * box keeps its last value), and only one dot with up to `decimals` places is kept. */
export function numInput(raw: string, prev: string, decimals = 2): string {
  if (raw.includes('-')) return prev;
  const cleaned = raw.replace(/[^\d.]/g, '');
  const [whole, ...rest] = cleaned.split('.');
  if (!rest.length) return whole;
  return decimals > 0 ? `${whole}.${rest.join('').slice(0, decimals)}` : whole;
}
export const qtyText = (n: number | null | undefined, unit: string) => (n == null ? '' : `${n.toLocaleString('en-IN')} ${unit}`);

// ---- catalogue (shared, in the user's language) ----
const LANG_KEY = 'vyapora_lang';
export const loadLang = (): string | null => { try { return localStorage.getItem(LANG_KEY); } catch { return null; } };
const catalogCache = new Map<string, Promise<Catalog>>();
/** The catalogue in `lang` (or the user's saved language when not given). */
export function getCatalog(lang: string | null = loadLang()): Promise<Catalog> {
  const key = lang || 'saved';
  if (!catalogCache.has(key)) {
    const p = call<Catalog>('GET', `/vyapora/catalog${lang ? `?lang=${encodeURIComponent(lang)}` : ''}`);
    p.catch(() => catalogCache.delete(key));
    catalogCache.set(key, p);
  }
  return catalogCache.get(key)!;
}
export async function setLanguage(lang: string) {
  try { localStorage.setItem(LANG_KEY, lang); } catch { /* ignore */ }
  await call('PUT', '/vyapora/me/language', { language: lang });
  return getCatalog(lang);
}

// ---- my categories (only changes MY view) ----
export type Role = 'buyer' | 'seller';
export interface CategoryPref { categoryId: string; visible: boolean; pinned: boolean }
export interface RolePrefs { setUp: boolean; customised: boolean; items: CategoryPref[] }
export interface MySettings { language: string | null; buyer: RolePrefs; seller: RolePrefs }
export const getMySettings = () => call<MySettings>('GET', '/vyapora/me/categories');
export const saveCategoryPrefs = (role: Role, items: { categoryId: string; visible: boolean; pinned?: boolean }[]) =>
  call<MySettings>('PUT', `/vyapora/me/categories/${role}`, { items });
export const resetCategoryPrefs = (role: Role) => call<MySettings>('POST', `/vyapora/me/categories/${role}/reset`);
export const skipCategorySetup = (role: Role) => call<MySettings>('POST', `/vyapora/me/categories/${role}/skip`);

// ---- private folders ----
export type FolderItem = { type: 'category'; id: string } | { type: 'listing'; id: string; available: boolean; title: string; photo: string | null; unit: string | null; pricePaise: number | null };
export interface Folder { id: string; parentId: string | null; name: string; createdAt: string; items: FolderItem[] }
export const listFolders = async () => (await call<{ folders: Folder[] }>('GET', '/vyapora/folders')).folders;
export const createFolder = (name: string, parentId?: string | null) => call<{ id: string; folders: Folder[] }>('POST', '/vyapora/folders', { name, parentId: parentId || null });
export const renameFolder = async (id: string, name: string) => (await call<{ folders: Folder[] }>('PATCH', `/vyapora/folders/${id}`, { name })).folders;
export const deleteFolder = async (id: string) => (await call<{ folders: Folder[] }>('DELETE', `/vyapora/folders/${id}`)).folders;
export const addToFolder = async (id: string, type: 'category' | 'listing', itemId: string) => (await call<{ folders: Folder[] }>('POST', `/vyapora/folders/${id}/items`, { type, itemId })).folders;
export const removeFromFolder = async (id: string, type: 'category' | 'listing', itemId: string) =>
  (await call<{ folders: Folder[] }>('DELETE', `/vyapora/folders/${id}/items/${type}/${encodeURIComponent(itemId)}`)).folders;

// ---- suggest a new category (reviewed by the team) ----
export interface Suggestion { id: string; name: string; note: string; status: 'pending' | 'accepted' | 'declined'; createdAt: string }
export const suggestCategory = async (name: string, note: string) => (await call<{ suggestions: Suggestion[] }>('POST', '/vyapora/category-suggestions', { name, note })).suggestions;
export const mySuggestions = async () => (await call<{ suggestions: Suggestion[] }>('GET', '/vyapora/category-suggestions')).suggestions;
/** VYA-B29: take back a suggestion the team hasn't looked at yet. */
export const deleteSuggestion = async (id: string) => (await call<{ suggestions: Suggestion[] }>('DELETE', `/vyapora/category-suggestions/${id}`)).suggestions;

// ---- shop ----
export const getMyShop = () => call<{ shop: Shop | null; stats: SellerStats | null }>('GET', '/vyapora/shop/me');
export const saveMyShop = async (input: { name: string; sellerType: string; about?: string; phone?: string | null; showPhone?: boolean; state?: string; district?: string; village?: string; pincode?: string; languages?: string[] }) =>
  (await call<{ shop: Shop }>('PUT', '/vyapora/shop/me', input)).shop;
export const getShop = (shopId: string) =>
  call<{ shop: Shop; listings: Listing[]; reviews: Review[]; canReview: boolean }>('GET', `/vyapora/shops/${encodeURIComponent(shopId)}`);
export const reviewShop = async (shopId: string, rating: number, text: string) =>
  (await call<{ reviews: Review[] }>('POST', `/vyapora/shops/${encodeURIComponent(shopId)}/review`, { rating, text })).reviews;
/** VYA-B19: the shop owner answers a review once (an empty text removes the answer). */
export const replyToReview = async (reviewId: string, text: string) =>
  (await call<{ reviews: Review[] }>('POST', `/vyapora/reviews/${encodeURIComponent(reviewId)}/reply`, { text })).reviews;

// ---- listings ----
export interface SearchParams {
  q?: string; category?: string; subcategory?: string; listingType?: ListingType; personal?: boolean; kind?: 'product' | 'service'; state?: string; district?: string; shopId?: string;
  sort?: 'nearby' | 'newest' | 'price_low' | 'price_high'; nearState?: string; nearDistrict?: string; nearPincode?: string; saved?: boolean; offset?: number;
}
export async function searchListings(p: SearchParams) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(p)) if (v !== undefined && v !== '' && v !== false) qs.set(k, v === true ? '1' : String(v));
  return call<{ items: Listing[]; more: boolean }>('GET', `/vyapora/listings?${qs.toString()}`);
}
export const getListing = async (id: string) => (await call<{ listing: Listing }>('GET', `/vyapora/listings/${id}`)).listing;
export const createListing = async (input: ListingInput) => (await call<{ listing: Listing }>('POST', '/vyapora/listings', input)).listing;
export const updateListing = async (id: string, input: ListingInput) => (await call<{ listing: Listing }>('PUT', `/vyapora/listings/${id}`, input)).listing;
// 3D round V1: 360° spin.
export const setListingSpin = async (id: string, frameUrls: string[]) => (await call<{ listing: Listing }>('PUT', `/vyapora/listings/${id}/spin`, { frameUrls })).listing;
export const removeListingSpin = async (id: string) => (await call<{ listing: Listing }>('DELETE', `/vyapora/listings/${id}/spin`)).listing;
export const setListingStatus = async (id: string, status: 'active' | 'paused' | 'sold_out') =>
  (await call<{ listing: Listing }>('POST', `/vyapora/listings/${id}/status`, { status })).listing;
export const deleteListing = async (id: string) => { await call('DELETE', `/vyapora/listings/${id}`); };
export const setSaved = async (id: string, saved: boolean) => { await call('POST', `/vyapora/listings/${id}/save`, { saved }); };
export const enquire = (id: string, message: string, quantity: number | null) =>
  call<{ id: string; conversationId: string; already: boolean }>('POST', `/vyapora/listings/${id}/enquire`, { message, quantity });

/** Shrinks a photo before upload — saves data on slow rural networks. */
async function compressImage(file: File, maxSide = 1280): Promise<Blob> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/jpeg', 0.8));
    return blob && blob.size < file.size ? blob : file;
  } catch {
    return file;
  }
}
/** 3D round V1: one spin frame (already shrunk on the phone). */
export async function uploadSpinFrame(blob: Blob, index: number): Promise<string> {
  return (await uploadToS3(blob, 'vyapora-media', 'listings', `${Date.now()}-spin-${String(index).padStart(2, '0')}.jpg`)).url;
}
export async function uploadListingPhoto(file: File): Promise<string> {
  const blob = await compressImage(file);
  const name = `${Date.now()}-${file.name.replace(/\.[^.]+$/, '')}.jpg`;
  return (await uploadToS3(blob, 'vyapora-media', 'listings', name)).url;
}

// ---- enquiries ----
export const listEnquiries = async (role: 'seller' | 'buyer') => (await call<{ enquiries: Enquiry[] }>('GET', `/vyapora/enquiries?role=${role}`)).enquiries;
export const setEnquiryStatus = async (id: string, status: 'new' | 'replied' | 'closed') => { await call('POST', `/vyapora/enquiries/${id}/status`, { status }); };

// ---- requirements & quotes ----
export async function listRequirements(p: { mine?: boolean; category?: string; district?: string; q?: string }) {
  const qs = new URLSearchParams();
  if (p.mine) qs.set('mine', '1');
  if (p.category) qs.set('category', p.category);
  if (p.district) qs.set('district', p.district);
  if (p.q) qs.set('q', p.q);
  return (await call<{ requirements: Requirement[] }>('GET', `/vyapora/requirements?${qs.toString()}`)).requirements;
}
export const createRequirement = async (input: { category: string; title: string; details?: string; quantity: number; unit: string; targetPricePaise?: number | null; neededBy?: string | null; state?: string; district?: string }) =>
  (await call<{ requirement: Requirement }>('POST', '/vyapora/requirements', input)).requirement;
export const closeRequirement = async (id: string) => { await call('POST', `/vyapora/requirements/${id}/close`); };
export const listQuotesFor = async (requirementId: string) => (await call<{ quotes: Quote[] }>('GET', `/vyapora/requirements/${requirementId}/quotes`)).quotes;
export const myQuotes = async () => (await call<{ quotes: Quote[] }>('GET', '/vyapora/quotes/mine')).quotes;
export const sendQuote = (requirementId: string, input: { pricePaise: number; quantity: number; message?: string; validUntil?: string | null }) =>
  call<{ id: string; conversationId: string }>('POST', `/vyapora/requirements/${requirementId}/quotes`, input);
export const respondQuote = async (id: string, action: 'accepted' | 'declined') => { await call('POST', `/vyapora/quotes/${id}/respond`, { action }); };
export const withdrawQuote = async (id: string) => { await call('POST', `/vyapora/quotes/${id}/withdraw`); };

// ---- safety ----
/** VYA-B27: report one thing (a listing, request, review or shop). `already` = you'd reported it before. */
export const report = async (input: { listingId?: string; requirementId?: string; reviewId?: string; shopId?: string; reason: string; details?: string; block?: boolean }) =>
  (await call<{ already?: boolean }>('POST', '/vyapora/report', input)).already === true;
/** VYA-B03: block a shop, or the other person of one of your leads. */
export const blockShop = async (shopId: string) => { await call('POST', '/vyapora/block', { shopId }); };
export const blockLead = async (enquiryId: string) => { await call('POST', '/vyapora/block', { enquiryId }); };

// ---- group buying ----
export async function listGroupBuys(p: { mine?: boolean; category?: string; district?: string; state?: string }) {
  const qs = new URLSearchParams();
  if (p.mine) qs.set('mine', '1');
  if (p.category) qs.set('category', p.category);
  if (p.district) qs.set('district', p.district);
  if (p.state) qs.set('state', p.state);
  return (await call<{ groupBuys: GroupBuy[] }>('GET', `/vyapora/group-buys?${qs.toString()}`)).groupBuys;
}
export const createGroupBuy = async (input: { category: string; title: string; details?: string; unit: string; targetQty: number; myQty: number; deadline: string; state?: string; district?: string }) =>
  (await call<{ groupBuy: GroupBuy }>('POST', '/vyapora/group-buys', input)).groupBuy;
export const joinGroupBuy = async (id: string, quantity: number) => (await call<{ groupBuy: GroupBuy }>('POST', `/vyapora/group-buys/${id}/join`, { quantity })).groupBuy;
export const setGroupBuyStatus = async (id: string, status: 'closed' | 'cancelled') => (await call<{ groupBuy: GroupBuy }>('POST', `/vyapora/group-buys/${id}/status`, { status })).groupBuy;
