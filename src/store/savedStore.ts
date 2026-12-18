import { useAuthStore } from './authStore';
import { create } from 'zustand';
import { markSavedAt, clearSavedAt } from '../lib/dataRetention';
import { listSavedItemsReal, saveItemReal, unsaveItemReal, type SavedItemRaw } from '../lib/savedItemsApi';
import { pulsePostViewToLegacyShape, sparkViewToLegacyShape, vibeViewToLegacyShape, warmAuthorDirectory } from '../lib/pulseContentApi';
import { resolveMyUserId } from '../lib/mock/skrimAlgorithm';
import { flashToast } from '../lib/flashToast';
import { moveSavedItem } from '../lib/pulse/pulseExtrasApi';

interface SavedState {
  savedPosts: string[];      // array of post IDs
  repostedPosts: string[];   // array of post IDs
  savedFullPosts: any[];     // full post objects for display in Identity
  /** Improvements round 6 (PUL-P-I08): post id → save folder. */
  collections: Record<string, string>;
  hydrate: () => Promise<void>;
  /** Resolves true once the server has it; false (already reported to the user) if not. */
  savePost: (postId: string, postObj?: any, collection?: string) => Promise<boolean>;
  unsavePost: (postId: string) => Promise<boolean>;
  /** Puts an already-saved post in a folder ("" = none). */
  moveToFolder: (postId: string, collection: string) => Promise<boolean>;
}


/**
 * Adapts a raw savedFullPosts row (a real PulsePostView/SparkView/VibeView
 * plus a `contentType` tag — see savedItemsApi.ts's doc comment) into the
 * legacy mock-shaped object IdentityScreen.tsx's Saved tab and Pulse/Vibes'
 * bookmark-icon consumers actually render, reusing the SAME adapters real
 * feed content already goes through (pulseContentApi.ts) rather than
 * inventing a parallel one. Falls back to the raw row (best-effort) for an
 * unrecognized/missing contentType instead of dropping the item entirely.
 */
function adaptSavedFullPost(raw: SavedItemRaw, myUserId: string): any {
  switch (raw.contentType) {
    case 'pulse_post':
      return pulsePostViewToLegacyShape(raw as any, myUserId);
    case 'spark':
      return sparkViewToLegacyShape(raw as any, myUserId);
    case 'vibe':
      return vibeViewToLegacyShape(raw as any, myUserId);
    default:
      return raw;
  }
}

// Medium round 4 (PUL-B28, PUL-B03): the server is the only record of what
// is saved. A failed save or unsave is reported and undone instead of
// faking success in an unscoped localStorage key, and concurrent hydrates
// share one request.
let hydrateInFlight: Promise<void> | null = null;
const SAVE_FAILED = "⚠️ Couldn't update Saved. Check your connection and try again.";

export const useSavedStore = create<SavedState>((set, get) => ({
  savedPosts: [],
  repostedPosts: [],
  savedFullPosts: [],
  collections: {},

  hydrate: () => {
    // Not signed in yet (app start-up): the feed hydrates again once it is,
    // instead of firing a request the server must reject.
    if (!useAuthStore.getState().accessToken) return Promise.resolve();
    if (hydrateInFlight) return hydrateInFlight;
    hydrateInFlight = (async () => {
      try {
        const res = await listSavedItemsReal();
        const myUserId = resolveMyUserId();
        // Medium round 4 (PUL-B34): learn the authors' real handles first,
        // so Saved doesn't show placeholder names like "@member_…".
        await warmAuthorDirectory(res.savedFullPosts.map((p: any) => p?.authorUserId)).catch(() => undefined);
        set({
          savedPosts: res.savedPosts,
          savedFullPosts: res.savedFullPosts.map(p => adaptSavedFullPost(p, myUserId)),
          repostedPosts: res.repostedPosts,
          collections: res.collections ?? {},
        });
      } catch (e) {
        // Keep what we last had from the server rather than guessing.
        console.warn("Failed to fetch saved items", e);
      } finally {
        hydrateInFlight = null;
      }
    })();
    return hydrateInFlight;
  },

  savePost: async (postId: string, postObj?: any, collection?: string) => {
    const before = get();
    if (!before.savedPosts.includes(postId)) {
      set({
        savedPosts: [postId, ...before.savedPosts],
        savedFullPosts: postObj && !before.savedFullPosts.some((p: any) => p?.id === postId) ? [postObj, ...before.savedFullPosts] : before.savedFullPosts,
      });
    }
    if (collection !== undefined) {
      const next = { ...get().collections };
      if (collection) next[postId] = collection; else delete next[postId];
      set({ collections: next });
    }
    try {
      await saveItemReal(postId, collection);
    } catch (e) {
      console.warn("Failed to save post", e);
      set({ savedPosts: before.savedPosts, savedFullPosts: before.savedFullPosts, collections: before.collections });
      window.dispatchEvent(new CustomEvent('skrimchat_post_saved', { detail: { postId, isSaving: false } }));
      flashToast(SAVE_FAILED);
      return false;
    }
    markSavedAt(postId);
    void get().hydrate();
    window.dispatchEvent(new CustomEvent('skrimchat_post_saved', { detail: { postId, isSaving: true } }));
    return true;
  },

  moveToFolder: async (postId: string, collection: string) => {
    const before = get().collections;
    const next = { ...before };
    if (collection) next[postId] = collection; else delete next[postId];
    set({ collections: next });
    try {
      await moveSavedItem(postId, collection);
      return true;
    } catch (e) {
      console.warn("Failed to move saved post", e);
      set({ collections: before });
      flashToast(SAVE_FAILED);
      return false;
    }
  },

  unsavePost: async (postId: string) => {
    const before = get();
    set({
      savedPosts: before.savedPosts.filter(id => id !== postId),
      savedFullPosts: before.savedFullPosts.filter((p: any) => p?.id !== postId),
    });
    try {
      await unsaveItemReal(postId);
    } catch (e) {
      console.warn("Failed to unsave post", e);
      set({ savedPosts: before.savedPosts, savedFullPosts: before.savedFullPosts });
      window.dispatchEvent(new CustomEvent('skrimchat_post_saved', { detail: { postId, isSaving: true } }));
      flashToast(SAVE_FAILED);
      return false;
    }
    clearSavedAt(postId);
    void get().hydrate();
    window.dispatchEvent(new CustomEvent('skrimchat_post_saved', { detail: { postId, isSaving: false } }));
    return true;
  },
}));

// Hydrate immediately upon import so it is populated on app initialization
try {
  useSavedStore.getState().hydrate();
} catch (e) {}
