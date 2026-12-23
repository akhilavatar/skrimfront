/**
 * Identity extras on the SkrimChat server: portfolio cards, creator payout
 * method, and the Books page's uploaded PDFs + bookmarks. These all used to
 * live only on one phone (or nowhere). Calls the signaling server directly —
 * not apiClient (a different, unconfigured backend).
 */
import { getSignalingHttpUrl } from './getSignalingUrl';
import { useAuthStore } from '../store/authStore';

export async function serverCall<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  const base = getSignalingHttpUrl();
  if (!base) throw new Error('Not connected to the server.');
  const t = useAuthStore.getState().accessToken;
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { ...(t ? { Authorization: `Bearer ${t}` } : {}), ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok || !data?.success) {
    // Creator round 3: keep the server's code (e.g. AGE_CHECK_NEEDED).
    const e = new Error(data?.error || `Request failed (HTTP ${res.status})`) as Error & { serverCode?: string };
    if (typeof data?.code === 'string') e.serverCode = data.code;
    throw e;
  }
  return data as T;
}

// ---- Portfolio ---------------------------------------------------------------
export interface ServerPortfolioEntry {
  id: string; userId: string; title: string; description: string;
  mediaUrl: string | null; externalLink: string | null; position: number; createdAt: string;
}
export const listPortfolio = async (userId: string) =>
  (await serverCall<{ entries: ServerPortfolioEntry[] }>('GET', `/users/${encodeURIComponent(userId)}/portfolio`)).entries;
export const createPortfolioEntry = async (input: { title: string; description?: string; mediaUrl?: string; externalLink?: string }) =>
  (await serverCall<{ entry: ServerPortfolioEntry }>('POST', '/users/me/portfolio', input)).entry;
export const updatePortfolioEntry = async (id: string, patch: { title?: string; description?: string; mediaUrl?: string; externalLink?: string }) =>
  (await serverCall<{ entry: ServerPortfolioEntry }>('PATCH', `/users/me/portfolio/${encodeURIComponent(id)}`, patch)).entry;
export const deletePortfolioEntry = async (id: string) => { await serverCall('DELETE', `/users/me/portfolio/${encodeURIComponent(id)}`); };
export const reorderPortfolio = async (orderedIds: string[]) =>
  (await serverCall<{ entries: ServerPortfolioEntry[] }>('PUT', '/users/me/portfolio/order', { orderedIds })).entries;

// ---- Creator payout method -----------------------------------------------------
// Medium round 10 (CRT-B08): upiId comes back masked (for example
// "ak***@okaxis"); the full id never comes back to the app.
export const getPayoutMethod = async () =>
  (await serverCall<{ payoutMethod: { method: 'upi'; upiId: string; masked?: boolean; updatedAt: string } | null }>('GET', '/creator/payout-method')).payoutMethod;
export const savePayoutMethod = async (upiId: string) =>
  (await serverCall<{ payoutMethod: { method: 'upi'; upiId: string; updatedAt: string } }>('PUT', '/creator/payout-method', { upiId })).payoutMethod;

// ---- Books page: PDF publications + bookmarks ------------------------------------
export interface ServerPublication {
  id: string; ownerUserId: string; title: string; author: string; publisher: string; description: string;
  fileUrl: string; fileName: string; sizeBytes: number; coverColor: string; createdAt: string;
}
export interface ServerBookmark { id: string; publicationId: string; pageIndex: number; label: string; createdAt: string }
export const listMyPublications = async () =>
  (await serverCall<{ publications: ServerPublication[] }>('GET', '/publications/mine')).publications;
export const createPublication = async (input: { title: string; author?: string; publisher?: string; description?: string; fileUrl: string; fileName?: string; sizeBytes?: number; coverColor?: string }) =>
  (await serverCall<{ publication: ServerPublication }>('POST', '/publications', input)).publication;
export const deletePublication = async (id: string) => { await serverCall('DELETE', `/publications/${encodeURIComponent(id)}`); };
export const listBookmarks = async (publicationId: string) =>
  (await serverCall<{ bookmarks: ServerBookmark[] }>('GET', `/publications/${encodeURIComponent(publicationId)}/bookmarks`)).bookmarks;
export const createBookmark = async (publicationId: string, pageIndex: number, label?: string) =>
  (await serverCall<{ bookmark: ServerBookmark }>('POST', `/publications/${encodeURIComponent(publicationId)}/bookmarks`, { pageIndex, label })).bookmark;
export const deleteBookmark = async (bookmarkId: string) => { await serverCall('DELETE', `/publications/bookmarks/${encodeURIComponent(bookmarkId)}`); };

// ---- Coin earning rates (the real numbers) --------------------------------------
export interface CoinEarnRates {
  dailyMissionsTotal: number;
  missions: { key: string; rewardCoins: number }[];
  soloGame: { coinsPerPoint: number; maxCoinsPerGame: number };
  twoPlayerGame: { coinsForWin: number; coinsForDraw: number };
  gilliDanda: { maxPerHit: number; dailyCap: number };
}
export const getCoinEarnRates = async () => (await serverCall<{ rates: CoinEarnRates }>('GET', '/skrimchat-coins/earn-rates')).rates;
export const listUserPublications = async (userId: string) =>
  (await serverCall<{ publications: ServerPublication[] }>('GET', `/users/${encodeURIComponent(userId)}/publications`)).publications;
