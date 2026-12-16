/**
 * src/store/callBookmarksStore.ts
 *
 * Signaling Phase 11: call bookmarks. Persists to the SAME backend/pattern
 * this app already uses for "save this thing for later" — src/store/
 * savedStore.ts's apiClient + /skrimchat-saved-items REST namespace, with
 * a localStorage fallback if that call fails and a custom DOM event for
 * cross-component sync. This is a genuinely REST/client-side feature —
 * no signaling repo change, no relation to mesh/SFU topology at all
 * (bookmarks are metadata about a call, not part of the call itself).
 */

import { create } from "zustand";
import { useAuthStore } from "./authStore";
import { listCallBookmarksApi, saveCallBookmarkApi, deleteCallBookmarkApi } from "../lib/conversationsApi";

export interface CallBookmark {
  id: string;
  contactId: string;
  contactName: string;
  contactAvatar?: string | null;
  type: "audio" | "video";
  isGroupCall: boolean;
  bookmarkedAt: number;
  /** Call duration (seconds) at the moment the bookmark was taken — a call in progress hasn't ended yet, so this is a snapshot, not a final total. */
  durationAtBookmark: number;
  note?: string;
}

interface CallBookmarksState {
  bookmarks: CallBookmark[];
  hydrate: () => Promise<void>;
  /** Resolves true once the server saved it (CALL-B15: no silent phone-only copy). */
  addBookmark: (bookmark: Omit<CallBookmark, "id" | "bookmarkedAt">) => Promise<boolean>;
  removeBookmark: (id: string) => Promise<boolean>;
  /** Set when the list could only be shown from this phone's copy, or a save failed. */
  error: string | null;
}

const STORAGE_KEY = "skrimchat_call_bookmarks";

export const useCallBookmarksStore = create<CallBookmarksState>((set, get) => ({
  bookmarks: [],
  error: null,

  hydrate: async () => {
    // Low round 6 (VIB-B16): wait for the sign-in token instead of asking
    // without it (that came back "not signed in").
    if (!useAuthStore.getState().accessToken) {
      await new Promise<void>((resolve) => {
        const stop = useAuthStore.subscribe((st) => { if (st.accessToken) { stop(); resolve(); } });
        setTimeout(() => { stop(); resolve(); }, 15000);
      });
      if (!useAuthStore.getState().accessToken) return;
    }
    try {
      const list = await listCallBookmarksApi<CallBookmark>();
      set({ bookmarks: list, error: null });
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(list)); } catch { /* ignore */ }
    } catch (e) {
      // Offline: show the last list the server gave this phone, and say so.
      let stored: CallBookmark[] = [];
      try { stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); } catch { stored = []; }
      set({ bookmarks: Array.isArray(stored) ? stored : [], error: "Couldn't load your saved calls. Showing the last copy on this phone." });
    }
  },

  addBookmark: async (bookmark) => {
    const full: CallBookmark = {
      ...bookmark,
      id: `cb_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      bookmarkedAt: Date.now(),
    };
    try {
      await saveCallBookmarkApi(full as unknown as Record<string, unknown>);
    } catch (e) {
      console.warn("Couldn't save call bookmark", e);
      set({ error: "Couldn't save this call. Check your connection and try again." });
      return false;
    }
    await get().hydrate();
    window.dispatchEvent(new CustomEvent("skrimchat_call_bookmarked", { detail: { id: full.id, isSaving: true } }));
    return true;
  },

  removeBookmark: async (id) => {
    try {
      await deleteCallBookmarkApi(id);
    } catch (e) {
      console.warn("Couldn't remove call bookmark", e);
      set({ error: "Couldn't remove this saved call. Check your connection and try again." });
      return false;
    }
    await get().hydrate();
    window.dispatchEvent(new CustomEvent("skrimchat_call_bookmarked", { detail: { id, isSaving: false } }));
    return true;
  },
}));

// TRM-B16: no load at import time. Before sign-in there is no token, so the
// request only got a 401. The signed-in app shell calls hydrate() once.
