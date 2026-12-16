import { create } from "zustand";
import { listNotifications, markNotificationRead, deleteNotificationRemote, REAL_NOTIFICATION_ID_RE } from "../lib/notificationsApi";
import { warmAuthorDirectory, getCachedAuthor } from "../lib/pulseContentApi";

export type SignalType =
  | "voice_room"
  | "announcement"
  | "spark_milestone"
  | "achievement"
  | "exclusive_post"
  | "new_members"
  | "world_event"
  | "comment_reply";

export interface WorldSignal {
  id: string;
  type: SignalType;
  communityId: string;
  communityName: string;
  atmosphere: string;
  content: string;
  detail?: string;
  listeners?: number;
  isLive?: boolean;
  time: string;
  timestamp: number;
  read: boolean;
  milestone?: number;
  postId?: string;
  member?: string;
  level?: string;
}

export interface BannerInfo {
  id: string;
  signal: WorldSignal;
  duration: number; // in ms
}

interface WorldSignalState {
  signals: WorldSignal[];
  /** Items you removed from the list (hidden on this device). */
  hiddenIds: string[];
  activeBanner: BannerInfo | null;
  hasUnseen: boolean;
  /** Set when the last load failed, so the screen can say so. */
  loadError: string | null;
  addSignal: (
    n: Omit<WorldSignal, "id" | "read" | "timestamp"> & {
      duration?: number;
    },
  ) => void;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  deleteSignal: (id: string) => void;
  clearBanner: () => void;
  clearUnseen: () => void;
  /** Loads real World activity from the server. */
  refresh: () => Promise<void>;
}

// Medium round 7 (WLD-B35): removed items stay removed after a restart.
const HIDDEN_KEY = "world_activity_hidden_ids";
function loadHidden(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(HIDDEN_KEY) || "[]");
    return Array.isArray(raw) ? raw.filter((x) => typeof x === "string").slice(-500) : [];
  } catch {
    return [];
  }
}
function saveHidden(ids: string[]): void {
  try {
    localStorage.setItem(HIDDEN_KEY, JSON.stringify(ids.slice(-500)));
  } catch {
    /* storage full or blocked */
  }
}

// Real World activity comes from your notifications on the server (it used
// to be six made-up items, which also lit up the bell badge for everyone).
const WORLD_TYPES: Record<string, SignalType> = {
  world_announcement: "announcement",
  world_event: "world_event",
  world_join_request: "new_members",
  world_join_approved: "new_members",
  world_join_denied: "new_members",
  world_post_comment: "comment_reply",
};

function relTime(ts: number): string {
  const m = Math.floor((Date.now() - ts) / 60000);
  if (m < 1) return "Just now";
  if (m < 60) return `${m} minute${m === 1 ? "" : "s"} ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} hour${h === 1 ? "" : "s"} ago`;
  const d = Math.floor(h / 24);
  return `${d} day${d === 1 ? "" : "s"} ago`;
}

let refreshInFlight: Promise<void> | null = null;

async function loadWorldSignals(): Promise<WorldSignal[]> {
  const rows = (await listNotifications({ limit: 100 })).filter((r) => r.type in WORLD_TYPES);
  await warmAuthorDirectory(rows.map((r) => r.actorUserId)).catch(() => {});
  return rows.map((r) => {
    const md = (r.metadata ?? {}) as Record<string, unknown>;
    const worldName = typeof md.worldName === "string" ? md.worldName : "a World";
    const worldId = typeof md.worldId === "string" ? md.worldId : r.contentType === "world" && r.contentId ? r.contentId : "";
    const actor = r.actorUserId ? getCachedAuthor(r.actorUserId) : null;
    const who = actor?.displayName || (actor?.username ? `@${actor.username}` : "Someone");
    const content =
      r.type === "world_announcement" ? `New announcement in ${worldName}`
      : r.type === "world_event" ? `New event in ${worldName}`
      : r.type === "world_join_request" ? `${who} asked to join ${worldName}`
      : r.type === "world_join_approved" ? `You're in! Your request to join ${worldName} was approved`
      : r.type === "world_join_denied" ? `Your request to join ${worldName} wasn't accepted this time`
      : `${who} commented on your post in ${worldName}`;
    const ts = new Date(r.createdAt).getTime();
    return {
      id: r.id,
      type: WORLD_TYPES[r.type],
      communityId: worldId,
      communityName: worldName,
      atmosphere: "",
      content,
      time: relTime(ts),
      timestamp: ts,
      read: !!r.readAt,
      postId: typeof md.postId === "string" ? md.postId : undefined,
    };
  });
}

export const useWorldSignalStore = create<WorldSignalState>(
  (set, get) => ({
    signals: [],
    hiddenIds: loadHidden(),
    activeBanner: null,
    hasUnseen: false,
    loadError: null,
    refresh: async () => {
      // Low round 5 (WLD-B36): screens opened together share one load.
      if (refreshInFlight) return refreshInFlight;
      refreshInFlight = (async () => {
      try {
        const server = await loadWorldSignals();
        set((state) => {
          const hidden = new Set(state.hiddenIds);
          const local = state.signals.filter((n) => n.id.startsWith("wn_"));
          const list = [...local, ...server.filter((n) => !hidden.has(n.id))].sort((a, b) => b.timestamp - a.timestamp);
          return { signals: list, hasUnseen: list.some((n) => !n.read), loadError: null };
        });
      } catch {
        // Offline / not signed in — keep what we have, and say so.
        set({ loadError: "Couldn't load World activity. Check your connection and try again." });
      }
      })().finally(() => { refreshInFlight = null; });
      return refreshInFlight;
    },
    addSignal: (n) => {
      const newNotif: WorldSignal = {
        ...n,
        id: `wn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        read: false,
        timestamp: Date.now(),
      };

      set((state) => ({
        signals: [newNotif, ...state.signals],
        hasUnseen: true,
        activeBanner: {
          id: newNotif.id,
          signal: newNotif,
          duration: n.duration || (n.type === "voice_room" ? 6000 : 4000),
        },
      }));
    },
    markAsRead: (id) => {
      if (REAL_NOTIFICATION_ID_RE.test(id)) markNotificationRead(id).catch(() => {});
      set((state) => ({
        signals: state.signals.map((n) =>
          n.id === id ? { ...n, read: true } : n,
        ),
      }));
    },
    markAllAsRead: () => {
      get().signals.filter((n) => !n.read && REAL_NOTIFICATION_ID_RE.test(n.id)).forEach((n) => markNotificationRead(n.id).catch(() => {}));
      set((state) => ({
        signals: state.signals.map((n) => ({ ...n, read: true })),
        hasUnseen: false,
      }));
    },
    deleteSignal: (id) => {
      // Removes it from your notifications on the server too, so it doesn't
      // come back on another device.
      if (REAL_NOTIFICATION_ID_RE.test(id)) deleteNotificationRemote(id).catch(() => {});
      set((state) => {
        const hiddenIds = state.hiddenIds.includes(id) ? state.hiddenIds : [...state.hiddenIds, id];
        saveHidden(hiddenIds);
        return { signals: state.signals.filter((n) => n.id !== id), hiddenIds };
      });
    },
    clearBanner: () => set({ activeBanner: null }),
    clearUnseen: () => set({ hasUnseen: false }),
  }),
);
