import { useAuthStore } from '../store/authStore';

/**
 * Cross-account local-storage/IndexedDB isolation helper.
 *
 * Root cause being fixed here: almost every localStorage/IndexedDB key for
 * likes, reactions, comments, reshares, and "my content" views was scoped
 * by content-id only (postId/sparkId/vibeId), never by which account is
 * currently logged in — so on a shared/reused browser, Account B could see
 * Account A's likes, "my" uploads, etc. This file is the single place that
 * decides "which account owns this local data," so every call site derives
 * the same id the same way instead of re-implementing an ad hoc fallback
 * chain per screen.
 *
 * Mirrors the exact `user?.id || user?.username` fallback chain
 * `deviceRegistration.ts`'s `detectDeviceMetadata()` already established
 * as this app's convention for "the real per-account identity," just
 * applied to local storage scoping instead of signaling identity.
 */
export function getLocalAccountId(user: { id?: string; username?: string; [key: string]: any } | null | undefined): string {
  return user?.id || user?.username || 'anon';
}

/** Builds a per-account-namespaced localStorage key, e.g. `skrimchat_liked_posts:<accountId>`. */
export function accountScopedKey(baseKey: string, accountId: string): string {
  return `${baseKey}:${accountId}`;
}

/**
 * Same id `getLocalAccountId` derives, but pulled directly from
 * `authStore`'s Zustand state instead of a React-bound `currentUser`
 * value — for plain lib modules (`pulseComments.ts`, `dataRetention.ts`,
 * etc.) that have no hook to call. Mirrors `s3Paths.ts`/
 * `deviceRegistration.ts`'s existing `useAuthStore.getState().user`
 * convention for accessing auth state outside a component.
 */
export function getCurrentLocalAccountId(): string {
  return getLocalAccountId(useAuthStore.getState().user);
}
