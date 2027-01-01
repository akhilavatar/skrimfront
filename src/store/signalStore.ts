import { isNetworkError } from '../lib/friendlyError';
import { isQuietNow } from '../lib/settings/quietHours';
import { create } from 'zustand';
import { apiClient } from '../lib/apiClient';
import {
  fetchAdaptedSignals,
  markNotificationRead,
  markAllNotificationsRead,
  adaptNotificationsToSignals,
  getNotificationPreferences,
  updateNotificationPreferences,
  resolveMyUserId,
  REAL_NOTIFICATION_ID_RE,
  deleteNotificationRemote,
  clearNotificationsRemote,
  getUnreadNotificationCount,
  type NotificationRow,
} from '../lib/notificationsApi';
import { callEngine } from '../lib/e2e/calling/callEngine';
import {
  getVapidPublicKey,
  subscribeToPush,
  unsubscribeFromPush,
  listPushSubscriptions,
  PushNotificationsApiError,
  type PushSubscriptionRow,
} from '../lib/pushNotificationsApi';

export interface Signal {
  id: string;
  // 'repost' | 'spark_like' | 'spark_reshare' | 'vibe_reshare' |
  // 'spark_collab_accepted' are additive — real notification types with no
  // prior local equivalent, surfaced by notificationsApi.ts's adapter. See
  // that file's module doc comment for the full real-type list.
  // 'new_follower' | 'new_message' | 'world_event' | 'world_announcement'
  // are additive — real notification types from the notifications
  // completeness pass (2026-07-19), surfaced by notificationsApi.ts's
  // adapter. Deliberately distinct from the pre-existing local-mock
  // 'follow'/'message'/'world_admin' types (still created elsewhere by
  // addSignal against non-real data) rather than reusing them, so a real
  // server-backed notification can never be confused with a local one.
  /** Orbit → Vyapora: which tab a notification opens (when it has no chat). */
  vyaporaTab?: 'browse' | 'requirements' | 'groups' | 'shop';
  type: 'pulse' | 'comment' | 'mention' | 'follow' | 'fomo' | 'collab_invite' | 'new_vibe' | 'vibe_like' | 'vibe_comment' | 'vibe_reply' | 'grind_reminder' | 'lang_match' | 'alert' | 'world_join' | 'game_invite' | 'world_admin' | 'message' | 'repost' | 'spark_like' | 'spark_reshare' | 'vibe_reshare' | 'spark_collab_accepted' | 'spark_collab_invite' | 'spark_reply' | 'orbit_icebreaker' | 'orbit_icebreaker_accepted' | 'new_follower' | 'new_message' | 'world_event' | 'world_announcement' | 'calendar_reminder' | 'jyotish_daily' | 'betaal_waiting' | 'rail' | 'follow_request' | 'message_request' | 'game_challenge' | 'love_like' | 'love_match' | 'love_experiment' | 'vyapora' | 'follow_accepted' | 'creator_game';
  user: string;
  /** Who did it (server notifications). */
  actorUserId?: string;
  /** Their real @username, when known — only then does tapping the name open a profile. */
  profileUsername?: string;
  /** follow_request: the request to approve/deny. */
  requestId?: string;
  /** follow_request: set once it was approved or declined. */
  requestStatus?: 'approved' | 'denied';
  avatar: string;
  text: string;
  time: string;
  isRead: boolean;
  postId?: string;
  vibeId?: string;
  commentId?: string;
  sparkId?: string;
  spark?: any;
  languages?: string[];
  thumbnail?: string;
  worldId?: string;
  /** Creator round 6: a creator game this signal is about. */
  gameId?: string;
  /** Couples round 2: an invite to play a Couples game online (opens /games/couples/s/:sessionId). */
  couplesSessionId?: string;
  /** Skrim Rail: the train a rail alert is about (opens /rail/train/:number). */
  railTrain?: string;
  /** Improvements round 3 (WLD-I01): an "asked to join" notification. */
  joinRequest?: boolean;
  chatId?: string;
  createdAt?: number; // epoch ms — used by the Data Retention engine for Tags/mentions expiry
}

interface SignalState {
  globalVibeSignalsEnabled: boolean;
  toggleGlobalVibeSignals: () => void;
  likesSignalsEnabled: boolean;
  toggleLikesSignals: (val: boolean) => void;
  likesMilestonesOnly: boolean;
  toggleLikesMilestonesOnly: (val: boolean) => void;
  commentsSignalsEnabled: boolean;
  toggleCommentsSignals: (val: boolean) => void;
  repliesSignalsEnabled: boolean;
  toggleRepliesSignals: (val: boolean) => void;
  blazeRunRemindersEnabled: boolean;
  toggleBlazeRunReminders: (val: boolean) => void;
  blazeRunReminderTime: string;
  setBlazeRunReminderTime: (val: string) => void;
  /** Older notifications (next page); false when there are none left. */
  hasMoreSignals: boolean;
  loadMoreSignals: () => Promise<void>;
  /** Low round 8 (SIG-B16): the three settings the server had with no switch. */
  newFollowersSignalsEnabled: boolean;
  toggleNewFollowersSignals: (val: boolean) => void;
  newMessagesSignalsEnabled: boolean;
  toggleNewMessagesSignals: (val: boolean) => void;
  worldEventsSignalsEnabled: boolean;
  toggleWorldEventsSignals: (val: boolean) => void;
  /** Low round 8 (SIG-B03): false until the first load has finished. */
  signalsLoaded: boolean;
  /** Set when the last refresh failed; the list shows a Try again banner. */
  signalsLoadError: string | null;
  /** Low round 8 (SIG-B15): the server has no push set up, so Enable is hidden. */
  pushUnavailable: boolean;
  deleteSignal: (id: string) => Promise<void>;
  clearAllSignals: () => Promise<void>;
  pulseRewardsEnabled: boolean;
  togglePulseRewards: (val: boolean) => void;
  languageMatchSignalsEnabled: boolean;
  toggleLanguageMatchSignals: (val: boolean) => void;

  // Real Web Push (skrimchat-signaling's push_subscriptions backend) — see
  // requestPushPermission/hydratePushStatus/unsubscribePushDevice below.
  // pushPermission mirrors the browser's real Notification.permission
  // ('unsupported' when Notification/serviceWorker/PushManager don't exist
  // at all, e.g. some in-app webviews). pushSubscribed is whether THIS
  // device's current browser subscription is one the server actually has
  // on file (not just "permission granted" — a granted-but-never-subscribed
  // state is real and distinct, e.g. permission granted in a past session
  // whose subscription was later removed server-side).
  pushPermission: 'unsupported' | 'default' | 'granted' | 'denied';
  pushSubscribed: boolean;
  pushBusy: boolean;
  pushError: string | null;
  pushSubscriptions: PushSubscriptionRow[];
  requestPushPermission: () => void;
  hydratePushStatus: () => Promise<void>;
  unsubscribePushDevice: (endpoint: string) => Promise<void>;

  creatorSignalPrefs: Record<string, boolean>;
  toggleCreatorSignals: (id: string) => void;
  pulseToasts: any[];
  removePulseToast: (id: string) => void;
  soundEffectsEnabled: boolean;
  toggleSoundEffects: () => void;
  addToast: (points: number, message: string) => void;
  
  // Real signals array and actions
  signals: Signal[];
  fetchSignals: () => Promise<void>;
  addSignal: (signal: Omit<Signal, 'id' | 'isRead'>) => Promise<void>;
  markSignalAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;

  // Notifications completeness pass: real GET/PATCH /notifications/preferences
  // wiring, and the live "notification:new" WS push handler.
  hydratePreferences: () => Promise<void>;
  receiveLiveNotification: (row: NotificationRow) => void;
}

/** Standard VAPID-key base64url -> Uint8Array conversion, as required by PushManager.subscribe's applicationServerKey. */
function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function pushSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window;
}

const playChime = () => {
  // Improvements round 2 (SET-I13): no sound during a snooze or quiet hours.
  if (isQuietNow()) return;
  try {
    const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    
    const osc1 = audioCtx.createOscillator();
    const osc2 = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    
    osc1.connect(gainNode);
    osc2.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    
    osc1.frequency.setValueAtTime(659.25, audioCtx.currentTime); // E5
    osc2.frequency.setValueAtTime(987.77, audioCtx.currentTime); // B5
    
    osc1.type = "sine";
    osc2.type = "triangle";
    
    gainNode.gain.setValueAtTime(0, audioCtx.currentTime);
    gainNode.gain.linearRampToValueAtTime(0.12, audioCtx.currentTime + 0.05);
    gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.95);
    
    osc1.start(audioCtx.currentTime);
    osc2.start(audioCtx.currentTime);
    
    osc1.stop(audioCtx.currentTime + 1.0);
    osc2.stop(audioCtx.currentTime + 1.0);
  } catch (e) {
    console.warn("AudioContext failed or blocked:", e);
  }
};

const getInitialSignals = (): Signal[] => {
  try {
    const stored = localStorage.getItem('skrimchat_real_signals');
    if (stored) return JSON.parse(stored);
  } catch (e) {}
  return []; // Mock seed data removed
};

/** Low round 8 (SIG-B16): a setting that didn't save says so. */
function prefToast(msg: string) {
  try { window.dispatchEvent(new CustomEvent('skrimchat_toast', { detail: msg })); } catch { /* not in a browser */ }
}

export const useSignalStore = create<SignalState>((set, get) => ({
  globalVibeSignalsEnabled: true,
  toggleGlobalVibeSignals: () => {
    const prev = get().globalVibeSignalsEnabled;
    set({ globalVibeSignalsEnabled: !prev });
    updateNotificationPreferences({ newVibesEnabled: !prev }).catch(() => set({ globalVibeSignalsEnabled: prev }));
  },
  // likesSignalsEnabled/commentsSignalsEnabled/repliesSignalsEnabled/
  // blazeRunRemindersEnabled/soundEffectsEnabled are backed by real
  // GET/PATCH /notifications/preferences (reactionsEnabled/commentsEnabled/
  // repliesEnabled/blazeRemindersEnabled/soundEnabled respectively) — see
  // hydratePreferences below. likesMilestonesOnly/blazeRunReminderTime/
  // pulseRewardsEnabled/languageMatchSignalsEnabled/globalVibeSignalsEnabled
  // have NO corresponding field in that real schema (confirmed by reading
  // notificationSchemas.ts's updateNotificationPreferencesSchema directly)
  // — they stay local-only/in-memory, same as before this pass.
  likesSignalsEnabled: true,
  toggleLikesSignals: (val) => {
    const prev = get().likesSignalsEnabled;
    set({ likesSignalsEnabled: val });
    updateNotificationPreferences({ reactionsEnabled: val }).catch((err) => {
      console.warn('Failed to persist reactionsEnabled preference, rolling back.', err);
      set({ likesSignalsEnabled: prev });
      prefToast("Couldn't save that setting. Try again.");
    });
  },
  likesMilestonesOnly: false,
  toggleLikesMilestonesOnly: (val) => {
    const prev = get().likesMilestonesOnly;
    set({ likesMilestonesOnly: val });
    updateNotificationPreferences({ reactionMilestonesOnly: val }).catch(() => { set({ likesMilestonesOnly: prev }); prefToast("Couldn't save that setting. Try again."); });
  },
  commentsSignalsEnabled: true,
  toggleCommentsSignals: (val) => {
    const prev = get().commentsSignalsEnabled;
    set({ commentsSignalsEnabled: val });
    updateNotificationPreferences({ commentsEnabled: val }).catch((err) => {
      console.warn('Failed to persist commentsEnabled preference, rolling back.', err);
      set({ commentsSignalsEnabled: prev });
      prefToast("Couldn't save that setting. Try again.");
    });
  },
  repliesSignalsEnabled: true,
  toggleRepliesSignals: (val) => {
    const prev = get().repliesSignalsEnabled;
    set({ repliesSignalsEnabled: val });
    updateNotificationPreferences({ repliesEnabled: val }).catch((err) => {
      console.warn('Failed to persist repliesEnabled preference, rolling back.', err);
      set({ repliesSignalsEnabled: prev });
      prefToast("Couldn't save that setting. Try again.");
    });
  },
  blazeRunRemindersEnabled: true,
  toggleBlazeRunReminders: (val) => {
    const prev = get().blazeRunRemindersEnabled;
    set({ blazeRunRemindersEnabled: val });
    updateNotificationPreferences({ blazeRemindersEnabled: val }).catch((err) => {
      console.warn('Failed to persist blazeRemindersEnabled preference, rolling back.', err);
      set({ blazeRunRemindersEnabled: prev });
      prefToast("Couldn't save that setting. Try again.");
    });
  },
  blazeRunReminderTime: '21:00',
  setBlazeRunReminderTime: (val) => {
    const prev = get().blazeRunReminderTime;
    const hhmm = /^\d{1,2}:\d{2}/.test(val) ? val.slice(0, 5).padStart(5, '0') : val;
    set({ blazeRunReminderTime: hhmm });
    updateNotificationPreferences({ blazeReminderTime: hhmm }).catch(() => { set({ blazeRunReminderTime: prev }); prefToast("Couldn't save that setting. Try again."); });
  },
  newFollowersSignalsEnabled: true,
  toggleNewFollowersSignals: (val) => {
    const prev = get().newFollowersSignalsEnabled;
    set({ newFollowersSignalsEnabled: val });
    updateNotificationPreferences({ newFollowersEnabled: val }).catch(() => { set({ newFollowersSignalsEnabled: prev }); prefToast("Couldn't save that setting. Try again."); });
  },
  newMessagesSignalsEnabled: true,
  toggleNewMessagesSignals: (val) => {
    const prev = get().newMessagesSignalsEnabled;
    set({ newMessagesSignalsEnabled: val });
    updateNotificationPreferences({ newMessagesEnabled: val }).catch(() => { set({ newMessagesSignalsEnabled: prev }); prefToast("Couldn't save that setting. Try again."); });
  },
  worldEventsSignalsEnabled: true,
  toggleWorldEventsSignals: (val) => {
    const prev = get().worldEventsSignalsEnabled;
    set({ worldEventsSignalsEnabled: val });
    updateNotificationPreferences({ worldEventsEnabled: val }).catch(() => { set({ worldEventsSignalsEnabled: prev }); prefToast("Couldn't save that setting. Try again."); });
  },
  hasMoreSignals: true,
  signalsLoaded: false,
  signalsLoadError: null,
  pushUnavailable: false,
  loadMoreSignals: async () => {
    try {
      const realCount = get().signals.filter((s) => REAL_NOTIFICATION_ID_RE.test(s.id)).length;
      const more = await fetchAdaptedSignals({ limit: 30, offset: realCount });
      set((state) => {
        const have = new Set(state.signals.map((s) => s.id));
        const merged = [...state.signals, ...more.filter((s) => !have.has(s.id))].sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
        return { signals: merged, hasMoreSignals: more.length >= 30 };
      });
    } catch (err) {
      console.warn('Failed to load older notifications.', err);
      // Low round 8 (SIG-B03): say so instead of a button that does nothing.
      prefToast(isNetworkError(err) ? "Couldn't load older notifications. You're offline." : "Couldn't load older notifications. Try again.");
    }
  },
  deleteSignal: async (id) => {
    const before = get().signals;
    const updated = before.filter((s) => s.id !== id);
    set({ signals: updated });
    try { localStorage.setItem('skrimchat_real_signals', JSON.stringify(updated.filter((s) => !REAL_NOTIFICATION_ID_RE.test(s.id)))); } catch { /* ignore */ }
    if (REAL_NOTIFICATION_ID_RE.test(id)) {
      try { await deleteNotificationRemote(id); } catch (err) { set({ signals: before }); throw err; }
    }
    const unread = updated.filter((n) => !n.isRead).length;
    localStorage.setItem('skrimchat_signal_unread', String(unread));
    window.dispatchEvent(new CustomEvent('skrimchat_signal_badge', { detail: unread }));
  },
  clearAllSignals: async () => {
    const before = get().signals;
    set({ signals: [], hasMoreSignals: false });
    try { await clearNotificationsRemote(); } catch (err) { set({ signals: before }); throw err; }
    try { localStorage.removeItem('skrimchat_real_signals'); } catch { /* ignore */ }
    localStorage.setItem('skrimchat_signal_unread', '0');
    window.dispatchEvent(new CustomEvent('skrimchat_signal_badge', { detail: 0 }));
  },
  pulseRewardsEnabled: true,
  togglePulseRewards: (val) => set({ pulseRewardsEnabled: val }),
  languageMatchSignalsEnabled: true,
  toggleLanguageMatchSignals: (val) => set({ languageMatchSignalsEnabled: val }),
  // Real Web Push — replaces the prior no-op stub now that
  // skrimchat-signaling has real GET /push/vapid-public-key + POST/DELETE
  // /push/subscribe + GET /push/subscriptions, and every real notification
  // created server-side also sends a real push when the recipient has no
  // open WebSocket connection. This is genuinely additive to
  // receiveLiveNotification/wireLiveNotifications below — that mechanism
  // only ever reaches a client with a currently-open connection (the app
  // open in a tab); Web Push is what reaches the OS notification tray with
  // the app fully closed. Neither replaces the other.
  pushPermission: pushSupported() ? (Notification.permission as any) : 'unsupported',
  pushSubscribed: false,
  pushBusy: false,
  pushError: null,
  pushSubscriptions: [],
  requestPushPermission: () => {
    if (!pushSupported()) {
      set({ pushPermission: 'unsupported', pushError: 'Push notifications are not supported in this browser.' });
      return;
    }
    // Notification.requestPermission() is itself idempotent — if
    // permission is already 'granted' or 'denied', the browser resolves
    // immediately with the current value and shows no dialog at all, so
    // calling this repeatedly (e.g. FollowButton's fire-and-forget call in
    // ui.tsx) can never retry-loop or re-prompt a user who already denied.
    if (Notification.permission === 'denied') {
      set({ pushPermission: 'denied', pushError: "Notifications are blocked for this site. You can re-enable them from your browser's site settings." });
      return;
    }

    set({ pushBusy: true, pushError: null });
    (async () => {
      try {
        const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
        set({ pushPermission: permission as any });
        if (permission !== 'granted') {
          set({
            pushBusy: false,
            pushError: permission === 'denied' ? "Notifications are blocked for this site. You can re-enable them from your browser's site settings." : null,
          });
          return;
        }

        // src/main.tsx already registers '/sw.js' unconditionally at app
        // load — `.ready` resolves once that registration is active,
        // rather than this action needing to register it a second time.
        const registration = await navigator.serviceWorker.ready;
        let subscription = await registration.pushManager.getSubscription();
        if (!subscription) {
          const publicKey = await getVapidPublicKey();
          subscription = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(publicKey),
          });
        }

        const json = subscription.toJSON();
        if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
          throw new Error('Browser returned an incomplete push subscription.');
        }
        await subscribeToPush({
          endpoint: json.endpoint,
          keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
          userAgent: navigator.userAgent,
        });

        set({ pushSubscribed: true, pushBusy: false, pushError: null });
        get().hydratePushStatus();
      } catch (err) {
        console.warn('Failed to enable push notifications.', err);
        const message =
          err instanceof PushNotificationsApiError && err.code === 'not_configured'
            ? 'Push notifications are not available right now.'
            : err instanceof Error
              ? err.message
              : 'Failed to enable push notifications.';
        const unavailable = err instanceof PushNotificationsApiError && err.code === 'not_configured';
        set({ pushBusy: false, pushError: message, pushUnavailable: unavailable });
      }
    })();
  },
  hydratePushStatus: async () => {
    if (!pushSupported()) {
      set({ pushPermission: 'unsupported', pushSubscribed: false });
      return;
    }
    set({ pushPermission: Notification.permission as any });
    try {
      const subs = await listPushSubscriptions();
      let subscribed = false;
      if (Notification.permission === 'granted') {
        const registration = await navigator.serviceWorker.ready;
        const sub = await registration.pushManager.getSubscription();
        subscribed = !!sub && subs.some((row) => row.endpoint === sub.endpoint);
      }
      set({ pushSubscriptions: subs, pushSubscribed: subscribed });
    } catch (err) {
      console.warn('Failed to hydrate push subscription status from backend.', err);
    }
  },
  unsubscribePushDevice: async (endpoint: string) => {
    await unsubscribeFromPush(endpoint);
    set((state) => ({ pushSubscriptions: state.pushSubscriptions.filter((row) => row.endpoint !== endpoint) }));
    // If the removed device is THIS browser's own current subscription,
    // also tear it down locally — otherwise this device would keep a live
    // browser-level subscription the server no longer knows about (it
    // would silently stop receiving pushes rather than erroring, but the
    // stale local subscription should still be cleaned up).
    if (pushSupported()) {
      try {
        const registration = await navigator.serviceWorker.ready;
        const sub = await registration.pushManager.getSubscription();
        if (sub && sub.endpoint === endpoint) {
          await sub.unsubscribe();
          set({ pushSubscribed: false });
        }
      } catch (err) {
        console.warn('Failed to tear down local push subscription after removing it from backend.', err);
      }
    }
  },
  creatorSignalPrefs: {},
  toggleCreatorSignals: (id) => set((state) => ({ creatorSignalPrefs: { ...state.creatorSignalPrefs, [id]: !state.creatorSignalPrefs[id] } })),
  pulseToasts: [],
  removePulseToast: (id) => set((state) => ({ pulseToasts: state.pulseToasts.filter(toast => toast.id !== id) })),
  soundEffectsEnabled: true,
  toggleSoundEffects: () => {
    const prev = get().soundEffectsEnabled;
    const next = !prev;
    set({ soundEffectsEnabled: next });
    updateNotificationPreferences({ soundEnabled: next }).catch((err) => {
      console.warn('Failed to persist soundEnabled preference, rolling back.', err);
      set({ soundEffectsEnabled: prev });
      prefToast("Couldn't save that setting. Try again.");
    });
  },
  addToast: (points, message) => set((state) => {
    if (state.soundEffectsEnabled) {
      playChime();
    }
    const newToast = {
      id: `toast-${Date.now()}`,
      points,
      message,
    };
    return { pulseToasts: [...state.pulseToasts, newToast] };
  }),

  signals: getInitialSignals(),
  fetchSignals: async () => {
    try {
      const real = await fetchAdaptedSignals();
      // SIG-B01: the badge counts every unread notice on the server, not
      // just the page we loaded. Falls back to the loaded list if it fails.
      const serverUnread = await (async () => {
        try {
          return typeof getUnreadNotificationCount === 'function' ? await getUnreadNotificationCount() : null;
        } catch {
          return null;
        }
      })();
      let heardNew = false;
      set((state) => {
        // Real (server-fetched) signals always have a UUID id; local-only
        // signals (the 14 types still created via addSignal, e.g.
        // grind_reminder/lang_match/follow) never do — merge rather than
        // replace so a real fetch doesn't wipe out local-only entries that
        // have no server-side backing at all.
        const localOnly = state.signals.filter((s) => !REAL_NOTIFICATION_ID_RE.test(s.id));
        // SIG-B01: keep older server notices we already loaded that fall
        // past the first page, instead of dropping them on every poll.
        const fetchedIds = new Set(real.map((s) => s.id));
        const oldestFetched = real.length ? Math.min(...real.map((s) => s.createdAt ?? 0)) : Infinity;
        const olderReal = state.signals.filter(
          (s) => REAL_NOTIFICATION_ID_RE.test(s.id) && !fetchedIds.has(s.id) && (s.createdAt ?? 0) < oldestFetched,
        );
        const merged = [...real, ...olderReal, ...localOnly].sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));

        // SIG-B12: chime once when a new unread notice arrives, if sound is on.
        const knownIds = new Set(state.signals.map((s) => s.id));
        heardNew = state.signals.length > 0 && real.some((s) => !s.isRead && !knownIds.has(s.id));

        // Same badge-refresh convention every other mutation below already
        // follows — without this, the 20s background poll (App.tsx) would
        // update store state but the unread badge (DashboardSidebar.tsx)
        // would stay stale until the user actually opens the Signal tab.
        const localUnread = localOnly.filter((n) => !n.isRead).length;
        const unread = serverUnread !== null
          ? serverUnread + localUnread
          : merged.filter((n) => !n.isRead).length;
        localStorage.setItem('skrimchat_signal_unread', String(unread));
        window.dispatchEvent(new CustomEvent('skrimchat_signal_badge', { detail: unread }));

        return { signals: merged, signalsLoaded: true, signalsLoadError: null };
      });
      if (heardNew && get().soundEffectsEnabled) playChime();
    } catch (err) {
      console.warn("Failed to fetch real notifications from signaling server, keeping local state.", err);
      set({ signalsLoaded: true, signalsLoadError: isNetworkError(err) ? "Couldn't refresh. You're offline or the server can't be reached." : "Couldn't refresh your notifications." });
    }
  },
  addSignal: async (signal) => {
    const { type } = signal;

    // Respect existing preference toggles
    if ((type === 'vibe_like' || type === 'pulse') && !get().likesSignalsEnabled) {
      return;
    }
    if ((type === 'vibe_comment' || type === 'comment') && !get().commentsSignalsEnabled) {
      return;
    }
    if (type === 'vibe_reply' && !get().repliesSignalsEnabled) {
      return;
    }
    if (type === 'new_vibe' && !get().globalVibeSignalsEnabled) {
      return;
    }
    if (type === 'grind_reminder' && !get().blazeRunRemindersEnabled) {
      return;
    }
    if (type === 'lang_match' && !get().languageMatchSignalsEnabled) {
      return;
    }

    // Device-only notes for YOU (e.g. "new device signed in", an incoming
    // chat message). Notifications for OTHER people are created by the
    // server; this used to POST to an address that doesn't exist first.
    {
      const newNotif: Signal = {
        ...signal,
        id: `notif-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        isRead: false,
        createdAt: signal.createdAt ?? Date.now(),
      };

      set((state) => {
        const updated = [newNotif, ...state.signals];
        try {
          localStorage.setItem('skrimchat_real_signals', JSON.stringify(updated));
        } catch (e) {}
        
        const unread = updated.filter(n => !n.isRead).length;
        localStorage.setItem('skrimchat_signal_unread', String(unread));
        window.dispatchEvent(new CustomEvent('skrimchat_signal_badge', { detail: unread }));

        return { signals: updated };
      });
    }
  },
  markSignalAsRead: async (id) => {
    // Only a real (UUID-backed) notification has a server-side row to mark
    // read — a local-only signal (one of the 14 types still created via
    // addSignal) has nothing real to call.
    if (REAL_NOTIFICATION_ID_RE.test(id)) {
      try {
        await markNotificationRead(id);
      } catch (err) {
        console.warn(`Failed to mark notification ${id} as read on backend.`, err);
      }
    }
    set((state) => {
      const updated = state.signals.map((n) =>
        n.id === id ? { ...n, isRead: true } : n
      );
      try {
        localStorage.setItem('skrimchat_real_signals', JSON.stringify(updated));
      } catch (e) {}

      const unread = updated.filter(n => !n.isRead).length;
      localStorage.setItem('skrimchat_signal_unread', String(unread));
      window.dispatchEvent(new CustomEvent('skrimchat_signal_badge', { detail: unread }));

      return { signals: updated };
    });
  },
  markAllAsRead: async () => {
    try {
      await markAllNotificationsRead();
    } catch (err) {
      console.warn("Failed to mark all notifications as read on backend.", err);
    }
    set((state) => {
      const updated = state.signals.map((n) => ({ ...n, isRead: true }));
      try {
        localStorage.setItem('skrimchat_real_signals', JSON.stringify(updated));
      } catch (e) {}

      localStorage.setItem('skrimchat_signal_unread', '0');
      window.dispatchEvent(new CustomEvent('skrimchat_signal_badge', { detail: 0 }));

      return { signals: updated };
    });
  },

  hydratePreferences: async () => {
    try {
      const prefs = await getNotificationPreferences();
      set({
        likesSignalsEnabled: prefs.reactionsEnabled,
        commentsSignalsEnabled: prefs.commentsEnabled,
        repliesSignalsEnabled: prefs.repliesEnabled,
        blazeRunRemindersEnabled: prefs.blazeRemindersEnabled,
        soundEffectsEnabled: prefs.soundEnabled,
        newFollowersSignalsEnabled: prefs.newFollowersEnabled !== false,
        newMessagesSignalsEnabled: prefs.newMessagesEnabled !== false,
        worldEventsSignalsEnabled: prefs.worldEventsEnabled !== false,
        ...(typeof prefs.newVibesEnabled === 'boolean' ? { globalVibeSignalsEnabled: prefs.newVibesEnabled } : {}),
        ...(typeof prefs.reactionMilestonesOnly === 'boolean' ? { likesMilestonesOnly: prefs.reactionMilestonesOnly } : {}),
        ...(prefs.blazeReminderTime ? { blazeRunReminderTime: prefs.blazeReminderTime } : {}),
      });
    } catch (err) {
      console.warn('Failed to hydrate notification preferences from backend, keeping local defaults.', err);
    }
  },

  // Fires from wireLiveNotifications' callEngine "unhandledMessage" listener
  // (see below) whenever the signaling server pushes a real "notification:new"
  // over whatever WS connection this device currently has open — prepends
  // immediately rather than waiting for the next 20s fetchSignals poll.
  receiveLiveNotification: (row) => {
    adaptNotificationsToSignals([row], resolveMyUserId())
      .then((adapted) => {
        const signal = adapted[0];
        if (!signal) return; // an unrecognized type — dropped, same as the poll path
        set((state) => {
          if (state.signals.some((s) => s.id === signal.id)) return state;
          // SIG-B12: chime for a new notice when sound is on.
          if (state.soundEffectsEnabled && !signal.isRead) playChime();
          const updated = [signal, ...state.signals];
          const unread = updated.filter((n) => !n.isRead).length;
          localStorage.setItem('skrimchat_signal_unread', String(unread));
          window.dispatchEvent(new CustomEvent('skrimchat_signal_badge', { detail: unread }));
          return { signals: updated };
        });
      })
      .catch((err) => console.warn('Failed to adapt live-pushed notification.', err));
  },
}));

// ---------------------------------------------------------------------------
// Live "notification:new" WS push wiring (notifications completeness pass).
//
// callEngine holds ONE persistent WebSocket connection for the whole app
// session (opened once at login via initCallEngine/App.tsx, joined to
// GLOBAL_SIGNALING_ROOM) — the closest thing to an app-lifetime connection
// this app has (confirmed by grepping every `new WebSocket(` call site — see
// callEngine.ts's own doc comments). skrimchat-signaling's pushToUser
// registers EVERY accepted WS connection for a user at connect time,
// independent of room membership, so a "notification:new" push lands on
// this connection whenever the recipient has ANY open socket — including
// this one, any time the app is open, not just while a specific chat/call
// screen happens to be mounted.
//
// callEngine.ts's handleSignal has no case for "notification:new" (it only
// knows about calling/streaming/collab-room message types), so it falls
// through to the existing `default: this.emit("unhandledMessage", data)`
// branch — the exact same piggyback mechanism streamTransport.ts and
// worldVoiceSignaling.ts already use for their own room-scoped message
// types on this same connection. Module-scope, wire-once, same pattern as
// callStore.ts's wireCallEngineOnce — stays active for the whole app
// session regardless of which screens are mounted.
// ---------------------------------------------------------------------------
let liveNotificationsWired = false;
export function wireLiveNotifications() {
  if (liveNotificationsWired) return;
  liveNotificationsWired = true;
  callEngine.on('unhandledMessage', (data: any) => {
    if (data?.type === 'notification:new' && data.notification) {
      useSignalStore.getState().receiveLiveNotification(data.notification);
    }
  });
}

// Mock functions
export const simulateCreatorPost = (user: any, reel: any) => {};
export const simulateVibeLike = (user: any, reel: any, likes: number) => {};
export const simulateVibeComment = (user: any, comment: any, reel: any, reply: boolean) => {};
export const scheduleGrindReminder = () => {};
export const showGrindSignal = (count: number) => {};
export const checkGrindRisk = () => ({ atRisk: false, grindCount: 0 });

/** No fake rewards: real Pulse points come from the server. Kept as a no-op for old callers. */
export const simulatePulseReward = (_event: string) => {};
const _unusedOldSimulatePulseReward = (event: string) => {
  let points = 50;
  let msg = "Unlocked achievement!";
  if (event.includes("milestone")) {
    points = 100;
    msg = "Reached a brand new follower milestone! 🏆";
  } else if (event.includes("streak")) {
    points = 200;
    msg = "Blaze Streak is hot! You got bonus points! 🔥";
  } else if (event.includes("vibe")) {
    points = 30;
    msg = "Your Vibe post is trending today! 📈";
  } else if (event.includes("birthday")) {
    points = 75;
    msg = "Spark wish successfully sent! Friend is happy! 🎉";
  } else {
    points = 50;
    msg = event || "Received Pulse Reward! ⚡";
  }
  
  useSignalStore.getState().addToast(points, msg);
};

export const simulateLanguageMatchSignal = (langs: string[], count: number, force: boolean) => {};
