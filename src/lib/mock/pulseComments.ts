import { mockUsers } from './mockData';
import { accountScopedKey, getCurrentLocalAccountId } from '../localAccountScope';
import { useAuthStore } from '../../store/authStore';
import {
  createComment as createCommentReal,
  deleteComment as deleteCommentReal,
  listComments as listCommentsReal,
  getCommentCount as getCommentCountReal,
  resolvePulseAuthorDisplay,
  type CommentView,
} from '../pulseContentApi';

const REAL_CONTENT_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Same fallback chain skrimAlgorithm.ts's own resolveMyUserId uses, duplicated per that file's own "small helper, not shared" convention rather than imported. */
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
 * Maps a real comment list into the legacy `PulseComment` shape
 * PulseSheets.tsx/ImmersivePostViewer.tsx already render. `replyToHandle`
 * (a cosmetic "Replying to @X" label) is resolved from sibling comments in
 * the SAME fetched batch — the server only ever gives back `replyToId`
 * (the root comment's id), never the root author's handle, so this has to
 * be derived client-side from whatever else came back in this page.
 */
function commentViewsToLegacyShape(views: CommentView[], myUserId: string): PulseComment[] {
  const handleById = new Map<string, string>();
  const mapped: PulseComment[] = views.map((view) => {
    const display = resolvePulseAuthorDisplay(view.authorUserId, myUserId);
    const handle = display.handle.replace(/^@/, '');
    handleById.set(view.id, handle);
    return {
      id: view.id,
      serverCommentId: view.id,
      handle,
      text: view.text,
      replyToId: view.replyToId || undefined,
      pulses: 0,
      time: formatCommentRelativeTime(view.createdAt),
      createdAt: new Date(view.createdAt).getTime() || undefined,
      avatar: display.avatar,
      isMine: !!myUserId && view.authorUserId === myUserId,
    };
  });
  return mapped.map((c) => (c.replyToId ? { ...c, replyToHandle: handleById.get(c.replyToId) } : c));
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
  'Samosa khaya kya? 😂',
  'Bhai kya scene hai 🔥',
  'Wait till the end... 💀',
  'Ekdum mast hai bhai 💜',
  'Gym ke baad ye dekhna 😂',
  'Ye toh viral hoga 🚀',
  'Itna sahi kaise kar lete ho 😭',
  'No one is talking about this part 👀',
  'Tagged my whole squad for this',
  'Underrated content fr fr',
  'This is exactly what I needed today',
  'Bro really cooked with this one 🔥',
  'Saving this for later',
  'Why is this so accurate 💀',
  'The way you edited this is insane',
  'Okay but the timing tho 😂',
  'Real ones know 💯',
  'This deserves more views honestly',
];

export interface PulseComment {
  id: string;
  handle: string;
  text: string;
  replyToHandle?: string;
  /** The id of the specific top-level comment this reply is nested under (threading key). */
  replyToId?: string;
  pulses: number;
  time: string;
  /** Improvement round 3 (VIB-I03): when it was written (ms). */
  createdAt?: number;
  avatar: string;
  hasPulsed?: boolean;
  /** The real backend comment id, once a locally-optimistic comment is confirmed persisted — mirrors serverPostId/serverSparkId/serverVibeId's naming convention. */
  serverCommentId?: string;
  /** Medium round 4 (PUL-B27): written by the signed-in person, so it can be deleted. */
  isMine?: boolean;
}

/**
 * Deterministically generates a comment list whose length matches the
 * post's displayed comment count (capped for sanity), seeded from the
 * post id so the same post always shows the same comments.
 */
function generateComments(postId: string, count: number): PulseComment[] {
  const seed = seedFromString(postId);
  const pool = mockUsers.filter((u) => u.username && u.avatar);
  const capped = Math.min(count, 40); // don't render hundreds of fake rows
  const timeLabels = ['Just now', '4m ago', '12m ago', '28m ago', '1h ago', '2h ago', '3h ago', '5h ago', '8h ago', '1d ago'];

  const result: PulseComment[] = [];
  for (let i = 0; i < capped; i++) {
    const user = pool[(seed + i * 13) % pool.length];
    const text = COMMENT_TEMPLATES[(seed + i * 7) % COMMENT_TEMPLATES.length];

    // Roughly every 3rd comment (from the 2nd one onward) replies to the
    // previous top-level comment, so threaded conversations show up by
    // default in the mock data, not only once a real user replies.
    const isReply = i > 0 && (seed + i) % 3 === 0;
    const parent = isReply ? result[i - 1] : null;
    const parentRoot = parent ? (parent.replyToId || parent.id) : null;

    result.push({
      id: `${postId}_seed_${i}`,
      handle: user.username.replace('@', ''),
      text,
      replyToHandle: parent?.handle,
      replyToId: parentRoot || undefined,
      pulses: (seed + i * 31) % 40,
      time: timeLabels[Math.min(i, timeLabels.length - 1)],
      avatar: user.avatar,
    });
  }
  return result;
}

const STORAGE_KEY = 'skrimchat_post_comments';

// Namespaced per logged-in account so a real comment Account A wrote never
// shows up as part of "the post's comments" when Account B opens the same
// post on the same browser — see localAccountScope.ts. The deterministic
// seeded mock comments (generateComments) end up duplicated per account as
// a result, which is harmless since they're identical either way.
function readStore(): Record<string, PulseComment[]> {
  try {
    return JSON.parse(localStorage.getItem(accountScopedKey(STORAGE_KEY, getCurrentLocalAccountId())) || '{}');
  } catch {
    return {};
  }
}

function writeStore(store: Record<string, PulseComment[]>) {
  try {
    localStorage.setItem(accountScopedKey(STORAGE_KEY, getCurrentLocalAccountId()), JSON.stringify(store));
  } catch {}
}

/**
 * Loads the real comment list for a post (contentType is always
 * "pulse_post" here). Medium round 4 (PUL-B26): no more made-up comments
 * from made-up people when the server can't be reached — this throws, and
 * the sheet shows "Couldn't load comments" with a Retry button.
 */
export async function getPostComments(postId: string, _displayCount?: number): Promise<PulseComment[]> {
  const myUserId = resolveMyUserId();
  const views = await listCommentsReal('pulse_post', postId, { limit: 50 });
  return commentViewsToLegacyShape(views, myUserId);
}

/** Medium round 4 (PUL-B27): delete your own comment on the server. */
export async function deletePostComment(postId: string, serverCommentId: string): Promise<void> {
  await deleteCommentReal('pulse_post', postId, serverCommentId);
}

export function getPostCommentsLocal(postId: string, displayCount?: number): PulseComment[] {
  const store = readStore();
  if (store[postId]) return store[postId];

  const count = displayCount !== undefined ? displayCount : getPostCommentCountLocal(postId);
  const generated = generateComments(postId, count);
  store[postId] = generated;
  writeStore(store);
  return generated;
}

/** Returns the current real comment count for a post (contentType is always "pulse_post" here, same scope note as getPostComments above). */
export async function getPostCommentCount(postId: string, defaultCount?: number): Promise<number> {
  try {
    return await getCommentCountReal('pulse_post', postId);
  } catch (err) {
    console.warn(`Real GET /comments/pulse_post/${postId}/count failed. Returning local fallback.`, err);
    return getPostCommentCountLocal(postId, defaultCount);
  }
}

export function getPostCommentCountLocal(postId: string, defaultCount?: number): number {
  const store = readStore();
  if (store[postId]) {
    return store[postId].length;
  }

  // A real commentCount from the server (even a genuine zero) always wins
  // over the synthetic seed math below — only a real server-backed post id
  // (a UUID) can ever carry one; a mock/synthetic postId never reaches
  // here with a meaningful defaultCount in the first place.
  if (defaultCount !== undefined && REAL_CONTENT_ID_RE.test(postId)) {
    return defaultCount;
  }

  // Try reading from skrimchat_comment_counts
  try {
    const counts = JSON.parse(localStorage.getItem(accountScopedKey('skrimchat_comment_counts', getCurrentLocalAccountId())) || '{}');
    if (counts[postId] !== undefined) {
      return counts[postId];
    }
  } catch (e) {}

  if (defaultCount !== undefined && defaultCount > 0) {
    return defaultCount;
  }

  // Fallback for mock/stable posts so they don't show 0
  if (postId && (postId.startsWith('post_stable_') || (postId.startsWith('post_') && !postId.includes('_')))) {
    const seed = seedFromString(postId);
    return 100 + (seed * 3571) % 1900; // aligns with skrimAlgorithm.ts/mockPosts
  }

  return defaultCount || 0;
}

/**
 * Persists a new comment to the real backend (contentType is always
 * "pulse_post" here, same scope note as getPostComments above). Returns
 * the server's own created-comment record — in particular its real `id`,
 * which callers stamp onto their optimistically-inserted local comment as
 * `serverCommentId` (see PulseSheets.tsx/ImmersivePostViewer.tsx). Throws
 * on failure — deliberately no internal fallback here (unlike
 * getPostComments/getPostCommentCount): reverting an optimistic UI
 * insertion is the calling screen's job, not this function's.
 */
export async function addPostComment(postId: string, comment: PulseComment): Promise<CommentView> {
  return await createCommentReal('pulse_post', postId, comment.text, comment.replyToId);
}

export function addPostCommentLocal(postId: string, comment: PulseComment): PulseComment[] {
  const store = readStore();
  const existing = store[postId] || [];
  const updated = [comment, ...existing];
  store[postId] = updated;
  writeStore(store);

  // Sync to skrimchat_comment_counts in localStorage
  try {
    const key = accountScopedKey('skrimchat_comment_counts', getCurrentLocalAccountId());
    const counts = JSON.parse(localStorage.getItem(key) || '{}');
    counts[postId] = updated.length;
    localStorage.setItem(key, JSON.stringify(counts));
  } catch (e) {}

  return updated;
}
