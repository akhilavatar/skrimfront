import { FEATURE_FLAGS } from '../config/featureFlags';
import { 
  mockPosts, mockSparks, mockReels, mockChats, 
  mockMessages, mockSignals, mockCommunities, 
  mockCreatorStats, mockUsers, mockAds, mockAdminData 
} from './mockData';
import { getAllRecords, deleteRecord, sortPostsLatestFirst } from '../services/mediaStorage';
import { apiClient } from '../apiClient';
import { listSparks as listSparksReal, listArchivedSparks as listArchivedSparksReal, sparkViewToLegacyShape, listVibes as listVibesReal, vibeViewToLegacyShape } from '../pulseContentApi';
import { useAuthStore } from '../../store/authStore';

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export const getPosts = async () => {
  try {
    return await apiClient.get<any[]>('/posts');
  } catch (err) {
    console.warn("TODO: Real backend GET /posts endpoint is not ready yet. Returning stub promise.", err);
    await delay(300);
    return [...mockPosts];
  }
};

// Collects every original Spark id still needed by a saved Highlight, so a
// purge never deletes media a Highlight is depending on.
function getHighlightReferencedSparkIds(): Set<string> {
  const ids = new Set<string>();
  try {
    const stored = localStorage.getItem('skrimchat_highlights');
    if (!stored) return ids;
    const highlights = JSON.parse(stored);
    if (!Array.isArray(highlights)) return ids;
    highlights.forEach((hl: any) => {
      if (typeof hl.cover === 'string' && hl.cover.startsWith('__base64_cover__')) {
        ids.add(hl.cover.split(':')[1]);
      }
      if (Array.isArray(hl.sparks)) {
        hl.sparks.forEach((s: any) => {
          const originalId = s.id || s.originalSparkId;
          if (originalId) ids.add(originalId);
        });
      }
    });
  } catch (e) {
    console.error("Failed to read highlights while purging expired sparks:", e);
  }
  return ids;
}

// A Spark's only home is local device storage (IndexedDB, falling back to
// localStorage) — there is no separate cloud copy today. Once a Spark
// expires it is permanently deleted from that storage, unless a saved
// Highlight still depends on its media.
export const purgeExpiredSparks = async () => {
  let stored: any[] = [];
  try {
    stored = await getAllRecords('sparks');
  } catch (e) {
    console.error("Failed to read sparks while purging expired sparks:", e);
    return;
  }
  const now = Date.now();
  const referenced = getHighlightReferencedSparkIds();
  const toDelete = stored.filter(s => s.expiresAt && s.expiresAt <= now && !referenced.has(s.id));
  await Promise.all(toDelete.map(s => deleteRecord('sparks', s.id).catch(e => {
    console.error(`Failed to delete expired spark ${s.id}:`, e);
  })));
};

// Real backend GET /sparks (skrimchat-signaling's Phase 0b Part 1 content
// backend) via pulseContentApi.ts's listSparks() — NOT the generic
// apiClient (defaults to the Cognito ID token; this route's requireJwtAuth
// accepts an access token only, same recurring bug already fixed
// elsewhere in this app). Falls back to local IndexedDB + bundled mock
// sparks on any failure (not configured, offline, server error), same as
// before. Real sparks are adapted from their server shape
// (authorUserId/textContent/mediaUrl/...) into the legacy shape every
// consumer of this function actually renders — see
// sparkViewToLegacyShape's doc comment for why that mapping is needed.
export const getSparks = async (mood?: string, authorIds?: string[]) => {
  try {
    const user = useAuthStore.getState().user as any;
    const myUserId = user?.id || user?.username || 'me';
    const real = await listSparksReal({ ...(mood ? { mood } : {}), ...(authorIds?.length ? { authorIds } : {}) });
    return real.map((v) => sparkViewToLegacyShape(v, myUserId));
  } catch (err) {
    console.warn("Real backend GET /sparks unavailable, falling back to local + mock sparks.", err);
    await delay(300);
    await purgeExpiredSparks();
    let stored: any[] = [];
    try {
      stored = await getAllRecords('sparks');
    } catch (e) {
      console.error("Failed to read sparks from IndexedDB:", e);
    }
    // Offline: only your own saved, still-active Sparks (no sample Sparks).
    const now = Date.now();
    let merged = stored.filter((s: any) => s.isOwn && (!s.expiresAt || s.expiresAt > now));
    // Best-effort mood filter on the mock/local fallback path too — exact
    // match against whatever `mood` string each record was saved with,
    // same semantics as the real backend's `mood = $N` condition.
    if (mood) merged = merged.filter((s: any) => s.mood === mood);
    const out: any = sortPostsLatestFirst(merged);
    // Medium round 5 (SPK-B09): tell the caller this is only the offline copy.
    out.loadFailed = true;
    return out;
  }
};

// Sparks that expired but are still on disk only because a saved Highlight
// depends on their media (see purgeExpiredSparks above). Used internally to
// restore Highlight covers/media — not a user-facing archive.
// Your Spark Archive: real expired Sparks from the server (same on every
// phone). Only when the server can't be reached does it show the expired
// Sparks still saved on this phone.
export const getArchivedSparks = async () => {
  try {
    const user = useAuthStore.getState().user as any;
    const myUserId = user?.id || user?.username || 'me';
    const real = await listArchivedSparksReal();
    return real.map((v) => ({ ...sparkViewToLegacyShape(v, myUserId), isOwn: true, isArchived: true }));
  } catch (err) {
    console.warn("Couldn't load your Spark Archive from the server; showing this phone's copy.", err);
    await delay(300);
    await purgeExpiredSparks();
    let stored: any[] = [];
    try {
      stored = await getAllRecords('sparks');
    } catch (e) {
      console.error("Failed to read archived sparks from IndexedDB:", e);
    }
    const now = Date.now();
    return stored.filter(s => s.isOwn && s.expiresAt && s.expiresAt <= now);
  }
};

// Real Vibes (GET /vibes), original posts only, in the legacy reel shape the
// Discover screens use. Replaces the never-implemented `/reels` endpoint,
// whose 404 left Discover's Trending and All tabs stuck on loading boxes.
export const getReels = async () => {
  try {
    const myUserId = String(useAuthStore.getState().user?.sub || useAuthStore.getState().user?.username || '');
    const views = await listVibesReal({ limit: 50 });
    return views.filter(v => !v.resharedFromContentId).map(v => vibeViewToLegacyShape(v, myUserId));
  } catch (err) {
    console.warn('Could not load vibes:', err);
    return [];
  }
};

export const getChats = async () => {
  try {
    return await apiClient.get<any[]>('/chats');
  } catch (err) {
    console.warn("TODO: Real backend GET /chats endpoint is not ready yet. Returning stub promise.", err);
    await delay(300);
    return [...mockChats];
  }
};

export const getMessages = async (chatId: string) => {
  try {
    return await apiClient.get<any[]>(`/chats/${chatId}/messages`);
  } catch (err) {
    console.warn(`TODO: Real backend GET /chats/${chatId}/messages endpoint is not ready yet. Returning stub promise.`, err);
    await delay(300);
    return [...mockMessages];
  }
};

export const getSignals = async () => {
  try {
    return await apiClient.get<any[]>('/signals');
  } catch (err) {
    console.warn("TODO: Real backend GET /signals endpoint is not ready yet. Returning stub promise.", err);
    await delay(300);
    return [...mockSignals];
  }
};


export const getCreatorStats = async () => {
  try {
    return await apiClient.get<any>('/creator/stats');
  } catch (err) {
    console.warn("TODO: Real backend GET /creator/stats endpoint is not ready yet. Returning stub promise.", err);
    await delay(300);
    return mockCreatorStats;
  }
};

export const likePost = async (postId: string) => {
  return await apiClient.post<any>(`/posts/${postId}/like`);
};

export const shareSpark = async (sparkId: string, targetUsername: string, sparkData?: { thumbnail?: string; caption?: string; user?: { user: string; handle: string; avatar: string }; mood?: string }) => {
  try {
    return await apiClient.post<any>('/sparks/share', { sparkId, targetUsername, sparkData });
  } catch (err) {
    console.warn("TODO: Real backend POST /sparks/share endpoint is not ready yet. Returning stub promise.", err);
    await delay(100);
    try {
      const key = 'skrimchat_custom_chats';
      const chats = JSON.parse(localStorage.getItem(key) || '{}');
      if (!chats[targetUsername]) chats[targetUsername] = [];
      chats[targetUsername].push({
        id: Date.now().toString() + Math.random(),
        type: 'spark_share',
        sparkId,
        sparkThumbnail: sparkData?.thumbnail || '',
        sparkCaption: sparkData?.caption || '',
        sparkUser: sparkData?.user || { user: 'Unknown', handle: '', avatar: '' },
        sparkMood: sparkData?.mood,
        isRepost: false,
        sender: 'me',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        status: 'sent',
        timestamp: Date.now(),
        createdAt: Date.now(),
      });
      localStorage.setItem(key, JSON.stringify(chats));
    } catch (e) {}
    return { success: true };
  }
};

export const followUser = async (userId: string) => {
  try {
    return await apiClient.post<any>(`/users/${userId}/follow`);
  } catch (err) {
    console.warn(`TODO: Real backend POST /users/${userId}/follow endpoint is not ready yet. Returning stub promise.`, err);
    await delay(100);
    return { success: true };
  }
};

export const sendMessage = async (chatId: string, message: any) => {
  try {
    return await apiClient.post<any>(`/chats/${chatId}/messages`, { message });
  } catch (err) {
    console.warn(`TODO: Real backend POST /chats/${chatId}/messages endpoint is not ready yet. Returning stub promise.`, err);
    await delay(100);
    return { success: true, message: { id: `msg_new_${Date.now()}`, ...message } };
  }
};

export const searchUsers = async (query: string) => {
  try {
    return await apiClient.get<any[]>(`/users/search?q=${encodeURIComponent(query)}`);
  } catch (err) {
    console.warn("TODO: Real backend GET /users/search endpoint is not ready yet. Returning stub promise.", err);
    await delay(300);
    if (!query) return [];
    return mockUsers.filter(u => u.username.toLowerCase().includes(query.toLowerCase()) || u.displayName.toLowerCase().includes(query.toLowerCase()));
  }
};

export const getAds = async () => {
  try {
    return await apiClient.get<any[]>('/ads');
  } catch (err) {
    console.warn("TODO: Real backend GET /ads endpoint is not ready yet. Returning stub promise.", err);
    await delay(300);
    return [...mockAds];
  }
};

export const getAdminData = async () => {
  try {
    return await apiClient.get<any>('/admin/data');
  } catch (err) {
    console.warn("TODO: Real backend GET /admin/data endpoint is not ready yet. Returning stub promise.", err);
    await delay(300);
    return mockAdminData;
  }
};
