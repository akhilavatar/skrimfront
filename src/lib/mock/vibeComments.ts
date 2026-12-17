import { mockUsers } from './mockData';
import { accountScopedKey, getCurrentLocalAccountId } from '../localAccountScope';
import { useAuthStore } from '../../store/authStore';
import {
  createComment as createCommentReal,
  listComments as listCommentsReal,
  getCommentCount as getCommentCountReal,
  resolvePulseAuthorDisplay,
  type CommentView,
} from '../pulseContentApi';

/** Same fallback chain pulseComments.ts's own resolveMyUserId uses, duplicated per that file's own "small helper, not shared" convention rather than imported. */
function resolveMyUserId(): string {
  const user = useAuthStore.getState().user as any;
  return user?.id || user?.username || 'me';
}

function slugHandle(name: string): string {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  return slug || 'user';
}

function formatCommentRelativeTime(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - then) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

/**
 * Vibes comments are flat only — no reply/threading UI exists anywhere in
 * VibesScreen.tsx (unlike PulseComment, which carries replyToId/
 * replyToHandle for Pulse's real threaded comments). Every comment this
 * module sends omits replyToId entirely.
 */
export interface VibeComment {
  id: string;
  user: string;
  text: string;
  time: string;
  /** Improvement round 3 (VIB-I03): when it was written (ms), for the tap-for-full-date time. */
  createdAt?: number;
  likes: number;
  avatar?: string;
  /** The real backend comment id, once a locally-optimistic comment is confirmed persisted — mirrors PulseComment.serverCommentId's naming convention. */
  serverCommentId?: string;
}

/** Maps a real comment list into the legacy `{id, user, text, time, likes}` shape VibesScreen.tsx's commentsList state already renders. */
function commentViewsToLegacyShape(views: CommentView[], myUserId: string): VibeComment[] {
  return views.map((view) => {
    const display = resolvePulseAuthorDisplay(view.authorUserId, myUserId);
    return {
      id: view.id,
      serverCommentId: view.id,
      user: display.handle,
      text: view.text,
      likes: 0,
      time: formatCommentRelativeTime(view.createdAt),
      createdAt: new Date(view.createdAt).getTime() || undefined,
      avatar: display.avatar,
    };
  });
}

function seedFromString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

const COMMENT_TEMPLATES = [
  'bhai ekdum fire hai 🔥',
  'yaar yeh too good 😭',
  'iske jaisi content koi nahi banata seriously 💜',
  'screenshot liya 📸 pure gold',
  'wait for it... 💀',
  'no one is talking about this part 👀',
  'saving this for later',
  'this is exactly what I needed today',
  'bro really cooked with this one 🔥',
  'why is this so accurate 💀',
  'okay but the timing tho 😂',
  'real ones know 💯',
];

/**
 * Deterministically generates a small per-vibe comment list, seeded from
 * the vibe id so the same vibe always shows the same local comments and
 * different vibes show DIFFERENT comments — fixes the original "same 4
 * hardcoded comments on every vibe" gap. Capped low (this is a local
 * fallback list, not meant to simulate a huge real thread).
 */

// Per-vibe key, matching VibesScreen.tsx's pre-existing storage shape
// (`skrimchat_vibe_comments_list_<vibeId>:<accountId>`) rather than
// pulseComments.ts's single-blob-per-account key — preserves whatever
// local comment data users already had before this wiring pass instead
// of orphaning it under a new key scheme.
function listKey(vibeId: string, accountId: string): string {
  return `skrimchat_vibe_comments_list_${vibeId}:${accountId}`;
}

function readLocalList(vibeId: string, accountId: string): VibeComment[] | null {
  try {
    const stored = localStorage.getItem(listKey(vibeId, accountId));
    return stored ? JSON.parse(stored) : null;
  } catch {
    return null;
  }
}

function writeLocalList(vibeId: string, accountId: string, list: VibeComment[]) {
  try {
    localStorage.setItem(listKey(vibeId, accountId), JSON.stringify(list));
  } catch {}
}

/** Loads the real comment list for a vibe (contentType is always "vibe" here). Falls back to a deterministic local/seeded list on any failure (unresolved vibe, network error, or a non-server vibeId that never had a real row to begin with). */
export async function getVibeComments(vibeId: string, displayCount?: number): Promise<VibeComment[]> {
  try {
    const myUserId = resolveMyUserId();
    const views = await listCommentsReal('vibe', vibeId, { limit: 50 });
    return commentViewsToLegacyShape(views, myUserId);
  } catch (err) {
    console.warn(`Real GET /comments/vibe/${vibeId} failed. Returning local fallback.`, err);
    // Low round 6 (VIB-B09): tell the screen the list didn't load, so it
    // doesn't say "No comments yet".
    const local = getVibeCommentsLocal(vibeId, displayCount);
    Object.defineProperty(local, 'loadFailed', { value: true, enumerable: false });
    return local;
  }
}

export function getVibeCommentsLocal(vibeId: string, _displayCount?: number): VibeComment[] {
  const accountId = getCurrentLocalAccountId();
  const existing = readLocalList(vibeId, accountId);
  // Drop any sample comments an older version saved on this device.
  if (existing) return existing.filter((c) => !/_seed_\d+$/.test(c.id));

  // Never invent comments (Nov 2026 fix): this used to fill an unreachable
  // comment list with 3–5 made-up comments from sample users.
  return [];
}

/** Returns the current real comment count for a vibe (contentType is always "vibe" here, same scope note as getVibeComments above). */
export async function getVibeCommentCount(vibeId: string, defaultCount?: number): Promise<number> {
  try {
    return await getCommentCountReal('vibe', vibeId);
  } catch (err) {
    console.warn(`Real GET /comments/vibe/${vibeId}/count failed. Returning local fallback.`, err);
    return getVibeCommentCountLocal(vibeId, defaultCount);
  }
}

export function getVibeCommentCountLocal(vibeId: string, defaultCount?: number): number {
  const accountId = getCurrentLocalAccountId();
  const existing = readLocalList(vibeId, accountId);
  if (existing) return existing.length;

  // A real commentCount from the server (even a genuine zero) always wins
  // over anything below — only a real server-backed vibe id (a UUID) can
  // ever carry one. Unlike pulseComments.ts's equivalent, there's no
  // separate synthetic-seed-math fallback needed here for a mock/unknown
  // vibeId: skrimAlgorithm.ts's generateVibePost already stamps a seeded
  // fake `comments` count onto every mock vibe at creation time, so
  // `defaultCount` for a mock vibe already carries per-vibe fake variety
  // by the time it reaches here.
  if (defaultCount !== undefined) return defaultCount;

  return 0;
}

/**
 * Persists a new comment to the real backend (contentType is always
 * "vibe" here, same scope note as getVibeComments above). Returns the
 * server's own created-comment record — in particular its real `id`,
 * which the caller stamps onto its optimistically-inserted local comment
 * as `serverCommentId`. Throws on failure — deliberately no internal
 * fallback here (unlike getVibeComments/getVibeCommentCount): reverting
 * an optimistic UI insertion is the calling screen's job, not this
 * function's. `replyToId` is never passed — Vibes comments are flat only.
 */
export async function addVibeComment(vibeId: string, comment: VibeComment): Promise<CommentView> {
  return await createCommentReal('vibe', vibeId, comment.text);
}

export function addVibeCommentLocal(vibeId: string, comment: VibeComment): VibeComment[] {
  const accountId = getCurrentLocalAccountId();
  const existing = readLocalList(vibeId, accountId) || [];
  const updated = [comment, ...existing];
  writeLocalList(vibeId, accountId, updated);
  return updated;
}
