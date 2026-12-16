// Single source of truth for "who is this chat with" lookups.
// ConnectScreen renders this list and routes to /chat/:id using these ids.
// ChatThreadScreen (and anything else that needs to know the other person's
// name/avatar for a given chatId) should resolve through getChatById()
// instead of hardcoding a name, so the header/messages/challenges always
// show the correct person for whichever chat is actually open.

import { mockUsers } from './mockData';
import { apiClient } from '../apiClient';
import { getResolvedContact } from '../contactResolution';
import { getRevealedOrbitContact } from '../orbitReveal';
import { getCachedConversation, isRealConversationId } from '../conversationDirectory';

export interface MockChatEntry {
  id: string;
  name: string;
  avatar: string;
  avatar2?: string;
  lastMessage: string;
  time: string;
  unread: number;
  online: boolean;
  blazeGrind: number;
  pinned: boolean;
  isGroup?: boolean;
  username?: string;
  /**
   * Real skrimchat-signaling userId ("sub"), distinct from `id` (this
   * entry's mock chatId, used for the /chat/:id route and — for groups —
   * as the ad hoc call room id). Populated via "add contact by username"
   * (src/lib/contactResolution.ts), never guessed from `id`/`username`.
   * callStore.ts's 1:1 startCall requires this to actually place a call;
   * mock contacts that were never resolved this way simply don't have it.
   */
  signalingUserId?: string;
}

const MOCK_CHATSSeed: MockChatEntry[] = [
  { id: "1", name: "Dolly Devi Tiwari", username: "dolly_ka_dhaba", avatar: "https://i.pravatar.cc/150?img=5", lastMessage: "Did you watch that vibe I sent? 🔥", time: "2:34 PM", unread: 3, online: true, blazeGrind: 7, pinned: true },
  { id: "2", name: "Pappu Pandey", username: "pappu_pass_hogaya", avatar: "https://i.pravatar.cc/150?img=2", lastMessage: "🎤 Voice message", time: "1:15 PM", unread: 0, online: false, blazeGrind: 14, pinned: false },
  { id: "3", name: "Telugu Squad 🔥", avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=telugu1", avatar2: "https://api.dicebear.com/7.x/avataaars/svg?seed=telugu2", lastMessage: "Arjun: Oka vibe chudandi guys!", time: "12:03 PM", unread: 12, online: false, isGroup: true, blazeGrind: 0, pinned: true },
  { id: "4", name: "Pinky Patel", username: "pinky_se_pink_nahi", avatar: "https://i.pravatar.cc/150?img=9", lastMessage: "You: 😂😂😂", time: "Yesterday", unread: 0, online: true, blazeGrind: 3, pinned: false },
  { id: "5", name: "Raju Rastogi", username: "raju_3idiots_fan", avatar: "https://i.pravatar.cc/150?img=4", lastMessage: "🎮 Game Challenge!", time: "Yesterday", unread: 1, online: false, blazeGrind: 30, pinned: false },
  { id: "6", name: "Munni Lal Verma", username: "munni_badnaam_nahi", avatar: "https://i.pravatar.cc/150?img=7", lastMessage: "📷 Photo", time: "Mon", unread: 0, online: false, blazeGrind: 0, pinned: false },
  { id: "7", name: "Vibes Gang 🌟", avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=vibes1", avatar2: "https://api.dicebear.com/7.x/avataaars/svg?seed=vibes2", lastMessage: "Priya: sending good vibes only✨", time: "Sun", unread: 5, online: false, isGroup: true, blazeGrind: 0, pinned: false }
];

let cachedChats: MockChatEntry[] = []; // production: no sample chats

export async function getChatsFromApi(): Promise<MockChatEntry[]> {
  try {
    const list = await apiClient.get<MockChatEntry[]>('/chats');
    cachedChats = list;
    return list;
  } catch (err) {
    console.warn("TODO: Real backend GET /chats not ready. Using cached/local state.", err);
    return cachedChats;
  }
}

export async function createChatOnApi(chat: Partial<MockChatEntry>): Promise<MockChatEntry> {
  try {
    const created = await apiClient.post<MockChatEntry>('/chats', chat);
    const existingIdx = cachedChats.findIndex(c => c.id === created.id);
    if (existingIdx > -1) {
      cachedChats[existingIdx] = created;
    } else {
      cachedChats.push(created);
    }
    return created;
  } catch (err) {
    console.warn("TODO: Real backend POST /chats not ready. Mocking creation.", err);
    const mockCreated: MockChatEntry = {
      id: chat.id || Date.now().toString(),
      name: chat.name || 'Chat',
      avatar: chat.avatar || 'https://api.dicebear.com/7.x/avataaars/svg?seed=unknown',
      lastMessage: chat.lastMessage || '',
      time: chat.time || 'Just now',
      unread: chat.unread || 0,
      online: chat.online !== undefined ? chat.online : true,
      blazeGrind: chat.blazeGrind || 0,
      pinned: chat.pinned || false,
      isGroup: chat.isGroup,
      username: chat.username
    };
    cachedChats.push(mockCreated);
    return mockCreated;
  }
}

/**
 * Resolve a chat participant (or group) by the id used in the /chat/:id route.
 * Falls back gracefully for custom/group chats created at runtime
 * (ids like "custom_<username>" or "group_<timestamp>") by checking
 * localStorage, then finally to a generic placeholder instead of a
 * hardcoded real-looking name.
 */
export function getChatById(chatId?: string | null): { displayName: string; avatar: string; isGroup: boolean; username?: string; signalingUserId?: string } {
  if (!chatId) {
    return { displayName: 'Chat', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=unknown', isGroup: false };
  }

  const fromCache = cachedChats.find(c => c.id === chatId);
  if (fromCache) {
    const resolved = fromCache.username ? getResolvedContact(fromCache.username) : null;
    return {
      displayName: fromCache.name,
      avatar: fromCache.avatar,
      isGroup: !!fromCache.isGroup,
      username: fromCache.username,
      signalingUserId: fromCache.signalingUserId || resolved?.signalingUserId,
    };
  }

  // Real conversations backend ("dm-<a>:<b>" 1:1 / "gconv-..." group) — see
  // src/lib/conversationDirectory.ts. ConnectScreen navigates to these ids
  // directly (they ARE the real conversationId), so no separate
  // custom_/username resolution step is needed the way "custom_" below
  // requires — a 1:1 conversation's own participant already carries a
  // real userId. A cache miss (e.g. this chat was opened via a stale link
  // and this device's cache hasn't been primed yet this session) falls
  // through to the generic placeholder at the bottom rather than a real
  // identity — ChatThreadScreen's own resilience effect re-primes the
  // cache on mount for exactly this case.
  if (isRealConversationId(chatId)) {
    const conversation = getCachedConversation(chatId);
    if (conversation) {
      if (conversation.isGroup) {
        return {
          displayName: conversation.name || 'Group Chat',
          avatar: `https://api.dicebear.com/7.x/shapes/svg?seed=${encodeURIComponent(conversation.conversationId)}`,
          isGroup: true,
        };
      }
      const other = conversation.participants[0];
      return {
        displayName: other?.displayName || (other?.username ? `@${other.username}` : null) || 'Chat',
        avatar: other?.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(other?.userId || conversation.conversationId)}`,
        isGroup: false,
        username: other?.username || undefined,
        signalingUserId: other?.userId,
      };
    }
  }

  // Orbit reveal-derived 1:1 chats ("orbit_<realSignalingUserId>") — see
  // src/lib/orbitReveal.ts's chatIdForRevealedOrbitUser. The chatId itself
  // IS the real userId, which this app only ever learns via a successful
  // POST /orbit/requests/:id/reveal (src/lib/orbitApi.ts's
  // revealOrbitRequest) — never guessed/derived from an Orbit publicId.
  // signalingUserId below doesn't depend on the display-metadata cache
  // being populated (it's already encoded in chatId itself); the cache
  // only supplies a real nickname/avatar instead of a bare placeholder.
  if (chatId.startsWith('orbit_')) {
    const revealedUserId = chatId.slice('orbit_'.length);
    const revealed = getRevealedOrbitContact(revealedUserId);
    return {
      displayName: revealed?.displayName || 'Orbit Match',
      avatar: revealed?.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(revealedUserId)}`,
      isGroup: false,
      username: revealed?.username,
      signalingUserId: revealedUserId,
    };
  }

  // Custom 1:1 chats created via "custom_<username>" keys (see ConnectScreen / shareSpark)
  if (chatId.startsWith('custom_')) {
    const username = chatId.replace('custom_', '');
    const resolved = getResolvedContact(username);
    const matched = mockUsers.find((u: any) => u.username?.replace('@', '') === username);
    if (matched) {
      return { displayName: matched.displayName, avatar: matched.avatar, isGroup: false, username: matched.username, signalingUserId: resolved?.signalingUserId };
    }
    // Fall back to a readable version of the username itself
    return { displayName: username, avatar: `https://i.pravatar.cc/150?u=${username}`, isGroup: false, username, signalingUserId: resolved?.signalingUserId };
  }

  // Real groups (server, "gconv-…"): cached by ConnectScreen / GroupInfo.
  if (chatId.startsWith('gconv-')) {
    try {
      const cached = JSON.parse(localStorage.getItem('skrimchat_server_groups') || '[]');
      const g = cached.find((x: any) => x.conversationId === chatId);
      return {
        displayName: g?.name || 'Group',
        avatar: g?.avatarUrl || `https://api.dicebear.com/7.x/shapes/svg?seed=${encodeURIComponent(chatId)}`,
        isGroup: true,
      };
    } catch { return { displayName: 'Group', avatar: `https://api.dicebear.com/7.x/shapes/svg?seed=${encodeURIComponent(chatId)}`, isGroup: true }; }
  }

  // Older groups created only on this device ("group_<timestamp>")
  if (chatId.startsWith('group_')) {
    try {
      const storedGroupsStr = localStorage.getItem('skrimchat_custom_groups');
      if (storedGroupsStr) {
        const groups = JSON.parse(storedGroupsStr);
        const matched = groups.find((g: any) => g.id === chatId);
        if (matched) {
          return { displayName: matched.name, avatar: matched.avatar, isGroup: true };
        }
      }
    } catch (e) {}
  }

  return { displayName: 'Chat', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=unknown', isGroup: false };
}

export async function getChatByIdAsync(chatId?: string | null): Promise<{ displayName: string; avatar: string; isGroup: boolean; username?: string; signalingUserId?: string }> {
  try {
    const remoteChat = await apiClient.get<{ displayName: string; avatar: string; isGroup: boolean; username?: string; signalingUserId?: string }>(`/chats/${chatId}`);
    return remoteChat;
  } catch (err) {
    console.warn("TODO: Real backend GET /chats/:id not ready. Falling back to local/cached lookup.", err);
    return getChatById(chatId);
  }
}


// Production: no sample/fake entries. (Seed kept only for its type.)
export const MOCK_CHATS: typeof MOCK_CHATSSeed = [];
