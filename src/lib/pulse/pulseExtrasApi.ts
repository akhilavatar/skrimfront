// -----------------------------------------------------------------------------
// Improvements round 6: calls for the server's Pulse + Spark extras
// (skrimback src/pulseExtrasRegistry.ts and the saved-items "move" route).
// -----------------------------------------------------------------------------
import { getSignalingHttpUrl } from '../getSignalingUrl';
import { useAuthStore } from '../../store/authStore';
import { sharedRequest, invalidateShared } from '../sharedRequest';
import type { PulseLinkPreview, PulsePostView } from '../pulseContentApi';

async function call<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  const base = getSignalingHttpUrl();
  if (!base) throw new Error('Not connected to the server yet.');
  const token = useAuthStore.getState().accessToken;
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.success === false) {
    const err = new Error(data?.error || `Request failed (HTTP ${res.status}).`) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return data as T;
}

// Drafts (PUL-I03) -------------------------------------------------------------
export interface ServerPulseDraft { id: string; text: string; extras: Record<string, unknown>; createdAt: string; updatedAt: string }
export async function listPulseDrafts(): Promise<ServerPulseDraft[]> {
  return (await call<{ drafts: ServerPulseDraft[] }>('GET', '/pulse-drafts')).drafts ?? [];
}
export async function savePulseDraft(serverId: string | undefined, text: string, extras: Record<string, unknown>): Promise<ServerPulseDraft> {
  const body = { text, extras };
  const r = serverId
    ? await call<{ draft: ServerPulseDraft }>('PUT', `/pulse-drafts/${encodeURIComponent(serverId)}`, body)
    : await call<{ draft: ServerPulseDraft }>('POST', '/pulse-drafts', body);
  return r.draft;
}
export async function deletePulseDraft(serverId: string): Promise<void> {
  await call('DELETE', `/pulse-drafts/${encodeURIComponent(serverId)}`);
}
/** Only small, plain fields go to the server (never photos: those stay on the device). */
export function draftExtras(d: any): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (d?.mood) out.mood = d.mood;
  if (d?.bgColor) out.bgColor = d.bgColor;
  if (Array.isArray(d?.pollOptions) && d.pollOptions.length) out.pollOptions = d.pollOptions.slice(0, 6).map((x: unknown) => String(x).slice(0, 100));
  if (d?.scheduledFor) out.scheduledFor = d.scheduledFor;
  if (d?.timeCapsuleUnlockAt) out.timeCapsuleUnlockAt = d.timeCapsuleUnlockAt;
  if (Array.isArray(d?.taggedUsers) && d.taggedUsers.length) {
    out.taggedUsers = d.taggedUsers.slice(0, 20).map((u: any) => ({ userId: u.userId, user: u.user, handle: u.handle }));
  }
  if (Array.isArray(d?.media) && d.media.length) out.hadMedia = true;
  return out;
}
/** Adds drafts saved on another device to this device's list (photos aren't synced). */
export function mergeServerDrafts(local: any[], server: ServerPulseDraft[]): any[] {
  const known = new Set(local.map((d) => d?.serverDraftId).filter(Boolean));
  const added = server
    .filter((s) => !known.has(s.id))
    .map((s) => {
      const { hadMedia, ...extras } = (s.extras || {}) as Record<string, unknown>;
      return { id: `draft_srv_${s.id}`, serverDraftId: s.id, text: s.text, ...extras, mediaLeftOnOtherDevice: !!hadMedia, updatedAt: Date.parse(s.updatedAt) || Date.now() };
    });
  return [...local, ...added].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}

// Own-post numbers (PUL-P-I07) --------------------------------------------------
export interface PostInsights { views: number; reach: number; saves: number; shares: number }
export async function getPostInsights(postId: string): Promise<PostInsights> {
  return (await call<{ insights: PostInsights }>('GET', `/posts/${encodeURIComponent(postId)}/insights`)).insights;
}

// Link preview (PUL-P-I05) ------------------------------------------------------
export function getLinkPreview(url: string): Promise<PulseLinkPreview | null> {
  return sharedRequest(`link-preview:${url}`, 10 * 60_000, async () =>
    (await call<{ preview: PulseLinkPreview | null }>('GET', `/link-preview?url=${encodeURIComponent(url)}`)).preview ?? null);
}

// Search (PUL-P-I04) ------------------------------------------------------------
export interface PulseSearchResult {
  posts: PulsePostView[];
  people: Array<{ userId: string; displayName?: string | null; username?: string | null; avatarUrl?: string | null }>;
  tags: Array<{ tag: string; count: number }>;
}
export async function searchPulse(q: string, type?: 'posts' | 'people' | 'tags'): Promise<PulseSearchResult> {
  const qs = new URLSearchParams({ q });
  if (type) qs.set('type', type);
  const r = await call<PulseSearchResult>('GET', `/pulse/search?${qs}`);
  return { posts: r.posts ?? [], people: r.people ?? [], tags: r.tags ?? [] };
}
export function getTrendingTags(): Promise<Array<{ tag: string; count: number }>> {
  return sharedRequest('pulse-trending-tags', 60_000, async () => (await call<{ tags: Array<{ tag: string; count: number }> }>('GET', '/pulse/trending-tags')).tags ?? []);
}

// Spark stickers (SPK-I03) ------------------------------------------------------
export interface StickerSummary {
  pollCounts: number[];
  myPollChoice: number | null;
  myAnswer: string | null;
  answers?: Array<{ userId: string; answer: string; createdAt: string }>;
}
export async function answerSparkSticker(sparkId: string, body: { kind: 'question'; answer: string } | { kind: 'poll'; optionIndex: number }): Promise<StickerSummary> {
  invalidateShared(`spark-stickers:${sparkId}`);
  return call<StickerSummary>('POST', `/sparks/${encodeURIComponent(sparkId)}/sticker-response`, body);
}
export function getSparkStickerResponses(sparkId: string): Promise<StickerSummary> {
  return sharedRequest(`spark-stickers:${sparkId}`, 3000, () => call<StickerSummary>('GET', `/sparks/${encodeURIComponent(sparkId)}/sticker-responses`));
}

// Save folders (PUL-P-I08) ------------------------------------------------------
export async function moveSavedItem(postId: string, collection: string): Promise<void> {
  await call('POST', '/skrimchat-saved-items/move', { postId, collection });
}
