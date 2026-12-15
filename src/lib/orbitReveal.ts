/**
 * src/lib/orbitReveal.ts
 *
 * Local cache for real identities disclosed via
 * POST /orbit/requests/:id/reveal (src/lib/orbitApi.ts's
 * revealOrbitRequest) — the ONLY endpoint anywhere in the Orbit surface
 * that ever returns a real signalingUserId belonging to someone other than
 * the caller. This cache exists purely so a chat opened via this reveal
 * (see chatIdForRevealedOrbitUser below, and mockChatDirectory.ts's
 * `orbit_` chatId branch) can show a real nickname/avatar instead of a
 * bare id.
 *
 * Every entry here is keyed by a REAL signalingUserId and is only ever
 * written from useOrbit.ts's `revealMatch`, immediately after a successful
 * reveal response — never from an Orbit candidate's or request's publicId
 * alone, so nothing in this file can leak an identity the server itself
 * hasn't already disclosed.
 */

const REVEALED_KEY = "skrimchat_orbit_revealed_contacts";
export const ORBIT_REVEALED_CHANGED_EVENT = "skrimchat_orbit_revealed_changed";

/**
 * publicId -> real userId, written alongside the reveal itself (see
 * saveRevealedOrbitContact's caller in useOrbit.ts's revealMatch). Exists
 * purely so a card for the SAME still-accepted match can show a real,
 * functional FollowButton on a later render without ever re-invoking
 * reveal — this only ever reuses an id the server has already disclosed
 * to this device in a past, explicit reveal action; it never triggers a
 * new one.
 */
const PUBLIC_ID_MAP_KEY = "skrimchat_orbit_revealed_publicid_map";

function readPublicIdMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(PUBLIC_ID_MAP_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

/** Records that `publicId` (an Orbit candidate/request id) was, in a past reveal, disclosed to be real userId `userId`. */
export function saveRevealedPublicIdMapping(publicId: string, userId: string): void {
  if (!publicId || !userId) return;
  const map = readPublicIdMap();
  map[publicId] = userId;
  try {
    localStorage.setItem(PUBLIC_ID_MAP_KEY, JSON.stringify(map));
  } catch {
    // ignore — storage disabled or quota exceeded
  }
}

/** The real userId previously disclosed for this publicId, if this device has ever revealed it — null if never revealed. */
export function getRevealedUserIdForPublicId(publicId: string): string | null {
  if (!publicId) return null;
  return readPublicIdMap()[publicId] || null;
}

export interface RevealedOrbitContact {
  /** Real signalingUserId (Cognito sub) — the same value mockChatDirectory.ts's `orbit_<userId>` chatId branch parses back out of the route. */
  userId: string;
  displayName: string;
  avatar: string;
  revealedAt: number;
  /** Medium round 12 (JRN-B25): for the chat header's profile link. */
  username?: string;
}

function readRevealed(): Record<string, RevealedOrbitContact> {
  try {
    const raw = localStorage.getItem(REVEALED_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeRevealed(map: Record<string, RevealedOrbitContact>): void {
  try {
    localStorage.setItem(REVEALED_KEY, JSON.stringify(map));
  } catch {
    // ignore — storage disabled or quota exceeded
  }
  window.dispatchEvent(new Event(ORBIT_REVEALED_CHANGED_EVENT));
}

export function getRevealedOrbitContact(userId: string): RevealedOrbitContact | null {
  if (!userId) return null;
  return readRevealed()[userId] || null;
}

export function saveRevealedOrbitContact(userId: string, displayName: string, avatar: string, username?: string | null): RevealedOrbitContact {
  const entry: RevealedOrbitContact = { userId, displayName, avatar, revealedAt: Date.now(), ...(username ? { username } : {}) };
  const map = readRevealed();
  map[userId] = entry;
  writeRevealed(map);
  return entry;
}

/**
 * The chatId a post-reveal chat opens at — the real signalingUserId itself
 * IS the id, prefixed for routing/disambiguation (see
 * mockChatDirectory.ts's `orbit_` branch). Deterministic and stable across
 * sessions: revealing the same underlying account again (e.g. a fresh
 * accepted request with the same real person) lands on the same chat
 * thread rather than fragmenting history.
 */
export function chatIdForRevealedOrbitUser(userId: string): string {
  return `orbit_${userId}`;
}
