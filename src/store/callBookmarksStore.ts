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
  addBookmark: (bookmark: Omit<CallBookmark, "id" | "bookmarkedAt">) => Promise<void>;
  removeBookmark: (id: string) => Promise<void>;
}

const STORAGE_KEY = "skrimchat_call_bookmarks";

export const useCallBookmarksStore = create<CallBookmarksState>((set, get) => ({
  bookmarks: [],

  hydrate: async () => {
    try {
      const list = await listCallBookmarksApi<CallBookmark>();
      set({ bookmarks: list });
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(list)); } catch { /* ignore */ }
    } catch (e) {
      // Offline: show the copy saved on this phone.
      try {
        const stored: CallBookmark[] = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
        set({ bookmarks: stored });
      } catch {
        set({ bookmarks: [] });
      }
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
      console.warn("Couldn't save call bookmark to the server; kept on this phone", e);
    }
    try {
      const existing: CallBookmark[] = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      const updated = [full, ...existing];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch (e) {}
    await get().hydrate();
    window.dispatchEvent(new CustomEvent("skrimchat_call_bookmarked", { detail: { id: full.id, isSaving: true } }));
  },

  removeBookmark: async (id) => {
    try {
      await deleteCallBookmarkApi(id);
    } catch (e) {
      console.warn("Couldn't remove call bookmark on the server", e);
    }
    try {
      const existing: CallBookmark[] = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      localStorage.setItem(STORAGE_KEY, JSON.stringify(existing.filter((b) => b.id !== id)));
    } catch (e) {}
    await get().hydrate();
    window.dispatchEvent(new CustomEvent("skrimchat_call_bookmarked", { detail: { id, isSaving: false } }));
  },
}));

// TRM-B16: no load at import time. Before sign-in there is no token, so the
// request only got a 401. The signed-in app shell calls hydrate() once.
