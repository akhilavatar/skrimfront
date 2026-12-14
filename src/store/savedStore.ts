import { useAuthStore } from './authStore';
import { create } from 'zustand';
import { markSavedAt, clearSavedAt } from '../lib/dataRetention';
import { listSavedItemsReal, saveItemReal, unsaveItemReal, type SavedItemRaw } from '../lib/savedItemsApi';
import { pulsePostViewToLegacyShape, sparkViewToLegacyShape, vibeViewToLegacyShape } from '../lib/pulseContentApi';
import { resolveMyUserId } from '../lib/mock/skrimAlgorithm';

interface SavedState {
  savedPosts: string[];      // array of post IDs
  repostedPosts: string[];   // array of post IDs
  savedFullPosts: any[];     // full post objects for display in Identity
  hydrate: () => Promise<void>;
  savePost: (postId: string, postObj?: any) => Promise<void>;
  unsavePost: (postId: string) => Promise<void>;
}

const SAVED_KEY = 'skrimchat_saved_posts';
const SAVED_FULL_KEY = 'skrimchat_saved_posts_full';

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

export const useSavedStore = create<SavedState>((set, get) => ({
  savedPosts: [],
  repostedPosts: [],
  savedFullPosts: [],

  hydrate: async () => {
    // Not signed in yet (app start-up): the feed hydrates again once it is,
    // instead of firing a request the server must reject.
    if (!useAuthStore.getState().accessToken) return;
    try {
      const res = await listSavedItemsReal();
      const myUserId = resolveMyUserId();
      set({
        savedPosts: res.savedPosts,
        savedFullPosts: res.savedFullPosts.map(p => adaptSavedFullPost(p, myUserId)),
        repostedPosts: res.repostedPosts,
      });
    } catch (e) {
      console.warn("Failed to fetch saved items from the real backend, fallback locally", e);
      try {
        const ids: string[] = JSON.parse(localStorage.getItem(SAVED_KEY) || '[]');
        const fullPosts: any[] = JSON.parse(localStorage.getItem(SAVED_FULL_KEY) || '[]');
        const reposts: any[] = JSON.parse(localStorage.getItem('skrimchat_reposts') || '[]');
        const repostIds = reposts.map((r: any) => r.originalPost?.id || r.id).filter(Boolean);
        set({ savedPosts: ids, savedFullPosts: fullPosts, repostedPosts: repostIds });
      } catch (err) {
        set({ savedPosts: [], savedFullPosts: [], repostedPosts: [] });
      }
    }
  },

  savePost: async (postId: string, postObj?: any) => {
    try {
      await saveItemReal(postId);
    } catch (e) {
      console.warn("Failed to save post via real backend, fallback locally", e);
    }
    try {
      const ids: string[] = JSON.parse(localStorage.getItem(SAVED_KEY) || '[]');
      if (!ids.includes(postId)) {
        const updated = [postId, ...ids];
        localStorage.setItem(SAVED_KEY, JSON.stringify(updated));
        markSavedAt(postId);

        if (postObj) {
          const full: any[] = JSON.parse(localStorage.getItem(SAVED_FULL_KEY) || '[]');
          if (!full.find((p: any) => p.id === postId)) {
            const updatedFull = [postObj, ...full];
            localStorage.setItem(SAVED_FULL_KEY, JSON.stringify(updatedFull));
          }
        }
      }
    } catch (e) {}
    await get().hydrate();
    window.dispatchEvent(new CustomEvent('skrimchat_post_saved', { detail: { postId, isSaving: true } }));
  },

  unsavePost: async (postId: string) => {
    try {
      await unsaveItemReal(postId);
    } catch (e) {
      console.warn("Failed to unsave post via real backend, fallback locally", e);
    }
    try {
      const ids: string[] = JSON.parse(localStorage.getItem(SAVED_KEY) || '[]');
      localStorage.setItem(SAVED_KEY, JSON.stringify(ids.filter(id => id !== postId)));
      clearSavedAt(postId);
      const full: any[] = JSON.parse(localStorage.getItem(SAVED_FULL_KEY) || '[]');
      localStorage.setItem(SAVED_FULL_KEY, JSON.stringify(full.filter((p: any) => p.id !== postId)));
    } catch (e) {}
    await get().hydrate();
    window.dispatchEvent(new CustomEvent('skrimchat_post_saved', { detail: { postId, isSaving: false } }));
  },
}));

// Hydrate immediately upon import so it is populated on app initialization
try {
  useSavedStore.getState().hydrate();
} catch (e) {}
