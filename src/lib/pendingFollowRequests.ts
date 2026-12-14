/**
 * src/lib/pendingFollowRequests.ts
 *
 * Local cache of the CALLER's own outgoing pending follow requests
 * (private accounts — see the "Fix: Private Account approval-gating" note
 * in userProfileApi.ts). Necessary because skrimchat-signaling has no
 * GET-by-requester endpoint for this: `GET /follow-requests/pending` only
 * ever returns the caller's INCOMING requests (where they're the target),
 * and `GET /users/:userId/follow-status` has no pending-request field at
 * all (confirmed by reading userProfileService.ts's getFollowStatus
 * directly — it only ever computes isFollowing/isFollowedBy). The only
 * signal a requester ever gets that a request exists is the
 * `{status: "pending", request}` response from the original
 * `POST /follows/:userId` call itself, so that response is cached here,
 * mirroring contactResolution.ts's storage-plus-window-event pattern
 * rather than introducing a new store.
 *
 * Honest limitation, not solved here: if the target denies the request,
 * there is no push/poll signal back to the requester
 * (respondToFollowRequest never notifies the requester) — this cache has
 * no way to learn that, and FollowButton will keep showing "Requested"
 * until the requester independently attempts to follow again (which
 * resets a denied request back to pending server-side, per
 * followOrRequestFollow's own ON CONFLICT clause) or local data is
 * cleared. Flagged as a small follow-up, not fabricated around.
 */

const STORAGE_KEY = "skrimchat_pending_follow_requests";
export const PENDING_FOLLOW_REQUESTS_CHANGED_EVENT = "skrimchat_pending_follow_requests_changed";

interface PendingEntry {
  requestId: string;
  createdAt: number;
}

function readAll(): Record<string, PendingEntry> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeAll(map: Record<string, PendingEntry>): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  window.dispatchEvent(new Event(PENDING_FOLLOW_REQUESTS_CHANGED_EVENT));
}

/** The real requestId if this device has an outgoing pending request to `userId` on record, else null. */
export function getPendingFollowRequest(userId: string): PendingEntry | null {
  if (!userId) return null;
  return readAll()[userId] || null;
}

export function markFollowRequestPending(userId: string, requestId: string): void {
  if (!userId || !requestId) return;
  const map = readAll();
  map[userId] = { requestId, createdAt: Date.now() };
  writeAll(map);
}

export function clearPendingFollowRequest(userId: string): void {
  if (!userId) return;
  const map = readAll();
  if (!(userId in map)) return;
  delete map[userId];
  writeAll(map);
}
