import { BLOCK_EXPLANATION } from '../lib/settings/round8';
import { formatClock } from '../lib/timeFormat';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { dropBrokenSavedMessages } from '../lib/savedMessageGuard';
import { COLORS } from '../constants/colors';
import { ReportUserSheet } from '../components/ReportUserSheet';
import { TransformWrapper, TransformComponent } from "react-zoom-pan-pinch";
import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Play, Heart, MessageCircle, Zap, Share2, Clock, Check, Reply, Copy, Forward, Pin, Pencil, Undo2, Trash2, BarChart3, ChevronLeft, Flame, Star, Info, Plus, Lock } from 'lucide-react';
import { readStarred, toggleStarred, removeStarred, starredForChat, starPreview, STARRED_EVENT, type StarredMessage } from '../lib/chat/starredMessages';
import { readHighlights, saveHighlightChange, isHighlightEvent, buildHighlightEvent, HIGHLIGHTS_EVENT, type ChatHighlight } from '../lib/chat/chatHighlights';
import { Sparkles, Images } from 'lucide-react';
import { readAlbum, saveAlbumEvent, isAlbumEvent, uploadAlbumPhoto, newAlbumPhotoId, ALBUM_EVENT, type AlbumPhoto, type AlbumEvent } from '../lib/chat/sharedAlbum';
import { SharedAlbumSheet } from '../components/SharedAlbumSheet';
import { recordMessageTimes, getMessageTimes } from '../lib/chat/messageInfo';
import { QUICK_REACTIONS, readRecentReactions, noteRecentReaction, reactionPickerOrder } from '../lib/chat/recentReactions';
import { challengeTally, tallyText } from '../lib/chat/challengeTally';
import { POLL_TEMPLATES } from '../lib/chat/pollTemplates';
import { EMOJI_LIST } from '../components/EmojiPicker';
import { ChatBackground } from '../components/ChatBackground';
import { ChatHeader, type ChatMenuItem } from '../components/ChatHeader';
import { SafetyNumberSheet } from '../components/security/SafetyNumberSheet';
import { SafetyPausedSheet } from '../components/security/SafetyPausedSheet';
import { CONTACT_KEYS_EVENT, SEND_PAUSED_EVENT, takeUnshownChanges, acknowledgeChange, getContactKeys } from '../lib/e2e/contactKeys';
import { useContactKeys } from '../lib/e2e/useContactKeys';
import { useSnText } from '../lib/e2e/safetyText';
import { ChatSearchBar } from '../components/chat/ChatSearchBar';
import { ChatMediaSheet } from '../components/chat/ChatMediaSheet';
import { MuteChatSheet } from '../components/chat/MuteChatSheet';
import { findMessageMatches, stepMatch } from '../lib/chat/chatSearch';
import { groupMembersLine } from '../lib/chat/groupHeader';
import { getChatPrefs, setChatPrefs } from '../lib/conversationsApi';
import { blockUser } from '../lib/privacyApi';
import { User as UserIcon, Users as UsersIcon, Search as SearchIcon, BellOff, Image as ImageIcon, Ban, Flag, Megaphone, X as XIcon, ShieldCheck } from 'lucide-react';
import { MessageList } from '../components/MessageList';
const GroupInfoPanel = React.lazy(() => import('./GroupInfoScreen'));
import { ChatInput } from '../components/ChatInput';
import { GroupCollabCallPanel } from '../components/calling/GroupCollabCallPanel';
import { GameChallengePicker } from '../components/GameChallengePicker';
import { GameModal } from '../components/GameModal';
import { Message, Theme, Mood } from '../types';
import { AVAILABLE_GAMES } from '../constants/games';
import { extractFirstUrl, fetchLinkPreview } from '../lib/linkPreview';

import { BondDetailModal } from '../components/BondDetailModal';
import { BondMilestoneModal, BrokenBondScreen } from '../components/BondScreens';
import { BondData } from '../lib/bondEngine';
import { CHAT_MOODS } from '../constants/moods';
import { CHAT_THEMES } from '../constants/themes';
import { useChatEnergy } from '../hooks/useChatEnergy';
import { getChatById } from '../lib/mock/mockChatDirectory';
import { deriveChatPairRoomId } from '../lib/chatRoomId';
import { listConversations, markConversationRead } from '../lib/conversationsApi';
import { primeConversationCache, getCachedConversation, isRealConversationId } from '../lib/conversationDirectory';
import { useCurrentUser } from '../hooks/useCurrentUser';
import { useAuthStore } from '../store/authStore';
import { buildChallengeGameUrl } from '../lib/challengeFlow';
import { SuggestedReplies } from '../components/SuggestedReplies';
import { getSmartReplies } from '../lib/smartRepliesEngine';
import { streakLeftLabel } from '../lib/chat/streakRisk';
import { useCallStore } from '../store/callStore';
import { useSignalStore } from '../store/signalStore';
import { getSignalingUrl } from '../lib/getSignalingUrl';
import { decryptMessage } from '../lib/e2e/session';
import { ensureDeviceRegistered } from '../lib/e2e/deviceRegistration';
import { sendEncryptedEnvelopeToPeer, sendEncryptedToGroup, sendChatMessageHeadless } from '../lib/e2e/chatSend';
import { extractMentionIds, type MentionCandidate } from '../lib/chat/mentions';
import { flashToast } from '../lib/flashToast';
import { encodeChatText, decodeChatText } from '../lib/chatPayload';
import { isTrustedMediaUrl, trustedMediaUrlOrUndefined } from '../lib/mediaHosts';
import { getDeletedForMe, markDeletedForMe, getPinnedIds, setPinnedIds } from '../lib/chatLocalMarks';
import type { ConversationSummary } from '../lib/conversationsApi';
import { isRealGroupId, listGroupEvents, GROUPS_CHANGED_EVENT, type GroupEvent, getGroup, setPinnedAnnouncement, GROUP_ANNOUNCEMENT_PINNED_TYPE, type PinnedAnnouncement } from '../lib/groupsApi';
import { fetchInbox, isInboxSeen, markInboxDone } from '../lib/inboxApi';
import { takeGroupAction, rememberGroupItems } from '../lib/groupChatActions';
import { tallyVote, parsePollPayload, applyPollEvent } from '../lib/e2ePolls';
import { prepareHistory, chunkHistory, mergeHistory } from '../lib/historySync';
import { lookupActiveDeviceIds } from '../lib/e2e/deviceDirectory';
import { initiateSession, encryptMessage } from '../lib/e2e/session';
import { withSessionLock } from '../lib/sessionSendLock';
import { canRecallMessage } from '../lib/messageRecall';
import { TextMessage } from '../types';
import { isChatLocked, isVaultUnlockedThisSession } from '../lib/chatLock';
import { requestOpenInviteAfterUnlock } from '../lib/veil/round11';
import {
  OutboxItem,
  getOutboxForChat,
  enqueueOffline,
  enqueueScheduled,
  removeOutboxItem,
  claimOutboxItem,
  releaseOutboxClaim,
  updateScheduledItem,
  MESSAGE_OUTBOX_CHANGED_EVENT
} from '../lib/messageOutbox';
import { ScheduleSendSheet } from '../components/ScheduleSendSheet';
import { useSettingsStore } from '../store/settingsStore';
import {
  setChatReadReceiptOverride,
  isReadReceiptsEnabledForChat,
  READ_RECEIPT_OVERRIDES_CHANGED_EVENT
} from '../lib/readReceiptSettings';
import { decryptFileBlob } from '../lib/e2e/fileEncryption';
import { getMyDeviceId } from '../lib/e2e/deviceDirectory';
import {
  fetchGroupMembers,
  resolveGroupSenderDisplay,
  GroupChatApiError,
  GROUP_ROSTER_CHANGED_EVENT,
  getGroupMemberIdsForSend,
  getCachedGroupMembers,
  invalidateGroupRoster,
  rememberGroupMemberName
} from '../lib/groupChatMembership';
import { RESOLVED_CONTACTS_CHANGED_EVENT } from '../lib/contactResolution';
import { updateMyMood, getUserMood, onUserMoodUpdated } from '../lib/userProfileApi';
import { getConversationStreak, getOnlineStatus } from '../lib/conversationsApi';
import { UserAvatar } from '../components/ui/UserAvatar';
import {
  mapClientGameIdToServerGameType,
  createGameChallenge,
  respondToGameChallenge,
  onGameChallengeEvent,
  listGameChallenges,
  recordGameChallengeResult,
  type GameChallenge,
} from '../lib/gameChallengesApi';
import { startFromChallenge, isMultiplayerGameType } from '../lib/multiplayerGamesApi';
import { getTrendingSongs } from '../lib/mediaApi';
import { readReceiptIds } from '../lib/readReceiptIds';
import { groupRejoinedAt } from '../lib/groupRejoin';
import { loadSentReadIds, saveSentReadIds } from '../lib/readReceiptMemory';
import { preloadCallScreens } from '../lib/calling/callScreensLoader';
import { callsWith, callLogNotices, mergeByTime } from '../lib/calling/callLog';

// Group messages Part 2: marks a frame whose content was already decrypted
// from a "group-envelopes" copy, so the normal receive branches below can
// handle it exactly like a 1:1 envelope (see handleGroupEnvelopesFrame).
const GROUP_PRE_DECRYPTED = '__group_pre_decrypted__';
const GROUP_INNER_TYPES = new Set([
  'live-chat-message', 'live-chat-attachment', 'content-share',
  'message-recall', 'message-edit', 'message-reaction-added', 'message-reaction-removed',
  'view-once-opened', 'group-read',
]);
/** Group actions that are not new messages — kept for offline devices but not counted as unread. */
const GROUP_COUNTED_TYPES = new Set(['live-chat-message', 'live-chat-attachment', 'content-share']);
/** End-to-end-encrypted polls travel as attachment kinds (the server can't read them or count votes). */
const POLL_KINDS = new Set(['poll', 'poll-vote', 'poll-close']);
const historySyncedKey = (chatId: string) => `skrimchat_history_synced_${chatId}`;
const groupReadsKey = (chatId: string) => `skrimchat_group_reads_${chatId}`;
const groupEventsCursorKey = (chatId: string) => `skrimchat_group_events_cursor_${chatId}`;

const generateWaveform = (barCount = 40) => {
  return Array.from({ length: barCount }, () => {
    const base = 0.2 + Math.random() * 0.4;
    const spike = Math.random() > 0.8 ? Math.random() * 0.4 : 0;
    return Math.min(base + spike, 1.0);
  });
};

/**
 * Phase 5: gets/sets the "attachment ref" (cdnUrl/fileKeyB64/fileIvB64/
 * mimeType + the locally-decrypted `uri`) for any attachment message type,
 * regardless of where that sub-object lives (nested for photo/video/file,
 * flat on the message itself for voice) — lets the decrypt-on-load effect
 * below treat all four uniformly instead of four separate code paths.
 */
function getAttachmentRef(m: Message): { uri?: string; cdnUrl?: string; fileKeyB64?: string; fileIvB64?: string; mimeType?: string } | null {
  if (m.type === 'photo') return m.photo as any;
  if (m.type === 'video') return m.video as any;
  if (m.type === 'file') return m.file as any;
  if (m.type === 'voice') return m as any;
  // Uploaded audio only — a Trending Songs share carries no cdnUrl/key
  // material at all, so this simply returns undefined fields for that
  // case and the decrypt effect below skips it, same as any other
  // attachment with nothing to decrypt.
  if (m.type === 'song') return m.song as any;
  return null;
}

function withAttachmentUri(m: Message, uri: string | undefined): Message {
  // A defined uri means decryption just finished — also clear
  // uploadProgress so MessageBubble's existing blur/progress-bar UI
  // (already reused for "waiting to decrypt") switches back to normal.
  const progressPatch = uri ? { uploadProgress: undefined } : {};
  if (m.type === 'photo') return { ...m, ...progressPatch, photo: { ...m.photo, uri } };
  if (m.type === 'video') return { ...m, ...progressPatch, video: { ...m.video, uri } };
  if (m.type === 'file') return { ...m, ...progressPatch, file: { ...m.file, uri } };
  if (m.type === 'voice') return { ...m, uri } as Message;
  if (m.type === 'song') return { ...m, ...progressPatch, song: { ...m.song, uri } };
  return m;
}

/**
 * blob: object URLs never survive a reload (the underlying Blob is gone
 * from memory), so any attachment that has real key material to
 * re-derive from must have its stale `uri` cleared on load — otherwise
 * it'd render a dead reference instead of being re-fetched+re-decrypted
 * by the effect in the component below. Messages with NO key material
 * (mock/local-only items, or attachments from before this phase) are
 * left untouched.
 */
function clearStaleAttachmentUris(messages: Message[]): Message[] {
  return messages.map(m => {
    const ref = getAttachmentRef(m);
    if (!ref || !ref.cdnUrl || !ref.fileKeyB64 || !ref.fileIvB64) return m;
    const cleared = withAttachmentUri(m, undefined);
    // Show the same "waiting to decrypt" blur/progress UI a freshly
    // received attachment gets, rather than a flash of the placeholder
    // emoji, while it's being re-derived after this reload.
    return (m.type === 'photo' || m.type === 'video' || m.type === 'file') ? { ...cleared, uploadProgress: 0 } : cleared;
  });
}

/**
 * Used by recall and view-once-open: revokes this device's local
 * decrypted blob: URL (so it's not left sitting in the browser's object
 * URL table) and clears the attachment sub-object entirely. Does NOT and
 * cannot revoke a file key already delivered to a peer's session — see
 * the callers' doc comments for what this actually protects against.
 */
function purgeAttachmentContent(m: any): any {
  const ref = getAttachmentRef(m);
  if (ref?.uri && ref.uri.startsWith('blob:')) {
    try { URL.revokeObjectURL(ref.uri); } catch {}
  }
  if ('photo' in m) m = { ...m, photo: undefined };
  if ('video' in m) m = { ...m, video: undefined };
  if ('file' in m) m = { ...m, file: undefined };
  if (m.type === 'voice') m = { ...m, uri: undefined, cdnUrl: undefined, fileKeyB64: undefined, fileIvB64: undefined, mimeType: undefined };
  return m;
}

/** New chats start empty — the old sample conversation was never really sent. */
export const MOCK_MESSAGES: Message[] = [];
// Kept only as a type/reference sample; never shown to users.
const SAMPLE_MESSAGES_UNUSED: Message[] = [
  { id: (Date.now() - 1250000).toString(), sender: "them", text: "Hey! Did you watch that new video? 🔥", time: "10:32 AM", type: "text", mood: "hype" },
  { id: (Date.now() - 1240000).toString(), sender: "me", text: "Yes!! It was so good 😂😂", time: "10:33 AM", type: "text", status: "read", mood: "hype" },
  { id: (Date.now() - 1230000).toString(), sender: "them", time: "10:34 AM", type: "voice", duration: 24, waveform: generateWaveform(), mood: "chill" },
  { id: (Date.now() - 1220000).toString(), sender: "me", time: "10:35 AM", type: "voice", duration: 8, waveform: generateWaveform(), status: "read", mood: "chill" },
  { id: (Date.now() - 1210000).toString(), sender: "me", text: "Sending you something 👀", time: "10:35 AM", type: "text", status: "delivered", mood: "chill" },
  { id: (Date.now() - 1205000).toString(), sender: "them", text: "Check this out! https://www.youtube.com/watch?v=dQw4w9WgXcQ", time: "10:36 AM", type: "text", mood: "hype", linkPreview: { url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", title: "Never Gonna Give You Up", description: "The classic hit by Rick Astley — remastered in 4K.", siteName: "YouTube", favicon: "🎬", image: "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg" } },
  { id: (Date.now() - 1200000).toString(), sender: "them", time: "10:38 AM", type: "voice", duration: 47, waveform: generateWaveform(), mood: "happy" },
  { id: (Date.now() - 10000).toString(), sender: "me", text: "HAHA this is amazing 😭🔥", time: "10:39 AM", type: "text", status: "read", mood: "happy" },
  { 
    id: "ch1", 
    type: "challenge", 
    sender: "them", 
    game: "emoji_guess", 
    gameLabel: "Emoji Guess", 
    gameEmoji: "🎯", 
    score: 850, 
    challengeMessage: "Bet you can't beat my 850! 😎🎯", 
    challengeStatus: "pending", 
    expiresAt: Date.now() + 82800000, 
    time: "10:40 AM" 
  }
];


/** Slow mode and disappearing messages aren't stored or enforced anywhere yet. */
const SHOW_GROUP_SETTINGS = false;

export default function ChatThreadScreen() {
  const navigate = useNavigate();
  const location = useLocation();
  const { id: chatId } = useParams();
  // SocialCalendarScreen's "Spark Wish" (and any future caller composing a
  // message on the user's behalf) navigates here with a pre-filled draft
  // rather than sending silently — same navigate(..., {state}) + read-once
  // convention PromoteScreen.tsx already established for prefillContentId.
  // Passed straight through to ChatInput below; the user still has to
  // review and tap Send themselves.
  // Low round 2 (CON-B50): read it once, then take it out of the page's
  // saved state, so a reload doesn't bring the wish back after it was sent.
  const [prefillMessage] = useState<string | undefined>(() => (location.state as any)?.prefillMessage as string | undefined);
  useEffect(() => {
    const st = location.state as any;
    if (st && typeof st === 'object' && 'prefillMessage' in st) {
      const { prefillMessage: _drop, ...rest } = st;
      navigate(`${location.pathname}${location.search}`, { replace: true, state: Object.keys(rest).length ? rest : null });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const startCall = useCallStore(state => state.startCall);
  const startGroupCall = useCallStore(state => state.startGroupCall);
  // Phase 12: whether the inline collaboration room (GroupCollabCallPanel,
  // below) should render in place of VideoCallScreen/AudioCallScreen's
  // full-screen overlay for an active group call in THIS chat specifically
  // — collabRoomActive alone isn't enough to gate rendering here, since
  // it's global callStore state and this screen must only show the panel
  // for the group call belonging to this chat's own room id (groupRoomId
  // === chatId is exactly the convention startGroupCall(chatId, ...)
  // below already establishes, so this doubles as "is a group call and is
  // it the one that belongs here").
  const collabRoomActive = useCallStore(state => state.collabRoomActive);
  const isGroupCallActive = useCallStore(state => state.isGroupCall);
  const groupRoomId = useCallStore(state => state.groupRoomId);
  const showCollabRoom = isGroupCallActive && collabRoomActive && groupRoomId === chatId;

  // Resolve who this chat is actually with, based on the :id route param,
  // instead of hardcoding a single name for every conversation.
  const resolvedChat = getChatById(chatId);
  const recipientUser = { displayName: resolvedChat.displayName, avatar: resolvedChat.avatar, username: resolvedChat.username };
  const isGroupChat = resolvedChat.isGroup;
  // Group messages Part 2: real server groups ("gconv-…") are end-to-end
  // encrypted (one copy per member device). Older device-only mock groups
  // keep the old behaviour.
  const isRealGroup = !!isGroupChat && isRealGroupId(chatId);
  const isLegacyGroup = !!isGroupChat && !isRealGroup;

  // The other person's REAL account id (Cognito sub) for E2E: devices, key
  // bundles, the pair room, block checks and notifications are all keyed by
  // it on the server. (Fix Nov 2026: this used to be the @username, so the
  // device lookup found nothing and 1:1 messages fell back to a key-bundle
  // lookup by username that the server can't resolve.) The username is only
  // a last resort for old device-only chats that never had a real account.
  const peerUserId = resolvedChat.signalingUserId || (recipientUser.username || chatId || 'unknown').replace('@', '');

  // Real conversations backend resilience: getChatById()'s dm-/gconv-
  // branch depends on conversationDirectory.ts's in-memory cache, which is
  // only ever primed by ConnectScreen's own listConversations() calls — a
  // direct navigation/refresh straight into a real conversation's thread
  // (no visit to Connect first this session) would otherwise resolve to
  // the generic placeholder with no signalingUserId, unable to send.
  // Self-heals by re-fetching the caller's own conversation list once on
  // mount whenever this chatId isn't already cached; non-blocking, mirrors
  // the "prefetch, re-render once resolved" convention this file's own
  // group-roster prefetch (fetchGroupMembers, below) already established.
  const [, forceConversationRerender] = useState(0);
  // SYS-B11: when the chat can't be found (or the lookup fails), show that
  // with a Retry instead of a "connecting" spinner that never ends.
  const [conversationLookup, setConversationLookup] = useState<'ok' | 'missing' | 'failed'>('ok');
  const [conversationRetryTick, setConversationRetryTick] = useState(0);
  useEffect(() => {
    setConversationLookup('ok');
    if (!chatId || !isRealConversationId(chatId) || getCachedConversation(chatId)) return;
    let cancelled = false;
    listConversations()
      .then(list => {
        if (cancelled) return;
        primeConversationCache(list);
        if (!getCachedConversation(chatId)) setConversationLookup('missing');
        forceConversationRerender(t => t + 1);
      })
      .catch(err => {
        console.warn(`[Conversations] Failed to resolve real conversation ${chatId}:`, err);
        if (!cancelled) setConversationLookup('failed');
      });
    return () => { cancelled = true; };
  }, [chatId, conversationRetryTick]);

  // Marks this real conversation as read on open (and again if the user
  // navigates between two real conversations without unmounting, e.g. via
  // an in-app link) — clears the unread indicator ConnectScreen derives
  // from lastReadAt vs lastMessageAt. Mock/legacy/group-call chatIds
  // aren't real conversationIds and are silently skipped. Does not touch
  // this screen's real message send/receive logic below.
  // CON-B53: a locked chat stays closed until the PIN is entered — no
  // joining the chat room, no loading its waiting messages, and no "read"
  // sent to the other person before then. (The lock screen itself is
  // further down; this is the same check, available to the effects below.)
  const [, setLockGateTick] = useState(0);
  useEffect(() => {
    const bump = () => setLockGateTick(t => t + 1);
    window.addEventListener('skrimchat_vault_unlocked', bump);
    window.addEventListener('skrimchat_vault_locked', bump);
    window.addEventListener('skrimchat_locked_chats_changed', bump);
    return () => {
      window.removeEventListener('skrimchat_vault_unlocked', bump);
      window.removeEventListener('skrimchat_vault_locked', bump);
      window.removeEventListener('skrimchat_locked_chats_changed', bump);
    };
  }, []);
  const lockedUntilPin = !!chatId && isChatLocked(chatId) && !isVaultUnlockedThisSession();

  useEffect(() => {
    if (!chatId || !isRealConversationId(chatId) || lockedUntilPin) return;
    markConversationRead(chatId).catch(err => {
      console.warn(`[Conversations] Failed to mark ${chatId} read:`, err);
    });
  }, [chatId, lockedUntilPin]);

  const [messages, setMessages] = useState<Message[]>(() => {
    try {
      const chatId = window.location.pathname.split('/chat/')[1] || 'default';
      const stored = localStorage.getItem(`skrimchat_messages_${chatId}`);
      let base: Message[] = MOCK_MESSAGES;
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) base = parsed;
      }
      // Merge in any Spark shares / reposts / story reactions/replies sent via SparkViewer/Connect (skrimchat_custom_chats)
      const customChatsStr = localStorage.getItem('skrimchat_custom_chats');
      if (customChatsStr) {
        const customChats = JSON.parse(customChatsStr);
        
        // Find potential keys for this conversation
        const keysToTry: string[] = [chatId];
        if (recipientUser.username) {
          keysToTry.push(recipientUser.username);
          keysToTry.push(recipientUser.username.replace('@', ''));
        }
        if (chatId.startsWith('custom_')) {
          const userKey = chatId.replace('custom_', '');
          keysToTry.push(userKey);
          keysToTry.push(`custom_${userKey}`);
        }
        
        // Collect all incoming messages across any matching keys
        let incoming: any[] = [];
        const matchedKeys: string[] = [];
        
        for (const k of keysToTry) {
          if (k && Array.isArray(customChats[k]) && customChats[k].length > 0) {
            incoming = [...incoming, ...customChats[k]];
            matchedKeys.push(k);
          }
        }
        
        if (incoming.length > 0) {
          const existingIds = new Set(base.map((m: any) => m.id));
          const fresh = incoming.filter((m: any) => !existingIds.has(m.id));
          if (fresh.length > 0) {
            base = [...base, ...fresh].sort((a: any, b: any) => {
              const timeA = a.timestamp || parseFloat(a.id) || Date.now();
              const timeB = b.timestamp || parseFloat(b.id) || Date.now();
              return timeA - timeB;
            });
            // Clear consumed custom chat entries so they don't duplicate on next load
            for (const k of matchedKeys) {
              delete customChats[k];
            }
            localStorage.setItem('skrimchat_custom_chats', JSON.stringify(customChats));
          }
        }
      }
      return clearStaleAttachmentUris(dropBrokenSavedMessages(base));
    } catch (e) {}
    return MOCK_MESSAGES;
  });

  // A message that arrives while this chat is open and visible counts as
  // read: mark read again (debounced) after a new incoming message, when the
  // tab becomes visible again, and when leaving the chat. The delay also
  // covers the server moving last_message_at slightly after relaying.
  let lastIncomingId: string | null = null;
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].sender === 'them') { lastIncomingId = messages[i].id; break; }
  }
  const seenIncomingIdRef = React.useRef(lastIncomingId);
  const readTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const unseenWhileHiddenRef = React.useRef(false);
  useEffect(() => {
    if (!chatId || !isRealConversationId(chatId)) return;
    const id = chatId;
    const markNow = () => {
      if (readTimerRef.current) { clearTimeout(readTimerRef.current); readTimerRef.current = null; }
      unseenWhileHiddenRef.current = false;
      markConversationRead(id).catch(() => { /* next open retries */ });
    };
    const onVisible = () => { if (document.visibilityState === 'visible' && unseenWhileHiddenRef.current) markNow(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      if (unseenWhileHiddenRef.current) {
        if (readTimerRef.current) { clearTimeout(readTimerRef.current); readTimerRef.current = null; }
        unseenWhileHiddenRef.current = false;
      } else {
        markNow();
      }
    };
  }, [chatId]);
  useEffect(() => {
    if (!chatId || !isRealConversationId(chatId) || !lastIncomingId || lastIncomingId === seenIncomingIdRef.current) return;
    seenIncomingIdRef.current = lastIncomingId;
    if (document.visibilityState !== 'visible') { unseenWhileHiddenRef.current = true; return; }
    if (readTimerRef.current) clearTimeout(readTimerRef.current);
    const id = chatId;
    readTimerRef.current = setTimeout(() => {
      readTimerRef.current = null;
      markConversationRead(id).catch(() => { /* next open retries */ });
    }, 1500);
  }, [chatId, lastIncomingId]);

  // Phase 5: fetch + decrypt any attachment that has ciphertext key
  // material but no local (already-decrypted) `uri` yet — covers both a
  // just-received attachment (constructed with no uri at all) and a
  // reload wiping out a previously-valid blob: URL (cleared to undefined
  // above by clearStaleAttachmentUris). Decryption happens ONLY here,
  // client-side, after fetching ciphertext from cdnUrl — the resulting
  // plaintext Blob only ever becomes a local, ephemeral object URL
  // (URL.createObjectURL), never uploaded or written anywhere the server
  // can read.
  const decryptingAttachmentIdsRef = React.useRef<Set<string>>(new Set());
  useEffect(() => {
    for (const m of messages) {
      const ref = getAttachmentRef(m);
      if (!ref || ref.uri || !ref.cdnUrl || !ref.fileKeyB64 || !ref.fileIvB64) continue;
      if (decryptingAttachmentIdsRef.current.has(m.id)) continue;
      decryptingAttachmentIdsRef.current.add(m.id);
      (async () => {
        try {
          // CON-B56: the link came from the other person's phone, so only
          // download from the app's own media storage.
          if (!isTrustedMediaUrl(ref.cdnUrl)) throw new Error('Attachment link is not on the app\'s media storage');
          const res = await fetch(ref.cdnUrl!);
          if (!res.ok) throw new Error(`Attachment fetch failed: ${res.status}`);
          const ciphertextBlob = await res.blob();
          const plaintextBlob = await decryptFileBlob(ciphertextBlob, ref.fileKeyB64!, ref.fileIvB64!, ref.mimeType || 'application/octet-stream');
          const localUrl = URL.createObjectURL(plaintextBlob);
          setMessages(prev => prev.map(pm => (pm.id === m.id ? withAttachmentUri(pm, localUrl) : pm)));
        } catch (err) {
          console.error('[E2E] Failed to fetch/decrypt attachment:', err);
          // Don't leave the bubble loading forever: mark it as unavailable.
          setMessages(prev => prev.map(pm => (pm.id === m.id ? ({ ...pm, uploadProgress: undefined, attachmentFailed: true } as any) : pm)));
        } finally {
          decryptingAttachmentIdsRef.current.delete(m.id);
        }
      })();
    }
  }, [messages]);

  const [showGamePicker, setShowGamePicker] = useState(false);
  const [socket, setSocket] = useState<WebSocket | null>(null);
  const [wsLoading, setWsLoading] = useState(true);
  // Medium round 12 (JRN-B24): Retry reconnects this chat only, instead of
  // reloading the whole app (which opened every socket again).
  const [wsRetryKey, setWsRetryKey] = useState(0);
  // Round 11 (ADM-I06): a dropped socket shows "Reconnecting…" and greys
  // presence; a first connect that takes over 8 s offers Back / Retry.
  const [wsReconnecting, setWsReconnecting] = useState(false);
  const [wsSlow, setWsSlow] = useState(false);
  useEffect(() => {
    setWsSlow(false);
    if (!wsLoading) return;
    const t = setTimeout(() => setWsSlow(true), 8000);
    return () => clearTimeout(t);
  }, [wsLoading, wsRetryKey]);
  const [wsError, setWsError] = useState<string | null>(null);
  // Real Privacy & Safety backend — true only for a "error"/USER_BLOCKED
  // payload (server.ts's isMessageBlockedByRecipient). Distinct from every
  // other wsError cause: it's permanent for this pair (not a transient
  // connection problem), so the banner below skips the "RETRY" action that
  // every other wsError shows.
  const [wsErrorIsBlocked, setWsErrorIsBlocked] = useState(false);
  // Correlates this device's own in-flight "poll-start" send with the
  // "poll-started" broadcast the server echoes back to the starter too (see
  // handlePollStart's doc comment — no excludeUserId). Room-scoped, so at
  // most one poll can be starting at a time anyway (the server itself
  // rejects a second concurrent poll with POLL_ALREADY_ACTIVE).
  const pendingPollLocalIdRef = React.useRef<string | null>(null);
  // Group messages Part 2: set once the server says we're no longer in this
  // group (removed / left) — stops the auto-reconnect loop.
  const roomAccessRevokedRef = React.useRef(false);
  const drainingInboxRef = React.useRef(false); // Part 3: one inbox drain at a time
  const pendingPollEventsRef = React.useRef<Map<string, { kind: string; actor: string; optionId?: string | null }[]>>(new Map());
  const historySyncRunningRef = React.useRef(false);
  const messagesRef = React.useRef<Message[]>([]);
  messagesRef.current = messages;
  // Group "seen by": userId -> newest message time (ms) they've seen in this chat.
  const [groupReads, setGroupReads] = useState<Record<string, number>>(() => {
    try { return chatId ? JSON.parse(localStorage.getItem(groupReadsKey(chatId)) || '{}') : {}; } catch { return {}; }
  });
  useEffect(() => {
    if (!chatId) return;
    try { localStorage.setItem(groupReadsKey(chatId), JSON.stringify(groupReads)); } catch { /* ignore */ }
  }, [chatId, groupReads]);
  const [groupAccessRevoked, setGroupAccessRevoked] = useState<null | 'removed' | 'left'>(null);

  const currentUser = useCurrentUser();
  // Phase 6: this account's own userId, for distinguishing "a self-sync
  // copy from one of my OTHER devices" from "a message from the peer" on
  // the receiving side, and as a fan-out target identity on the sending
  // side. Same fallback chain already used ad-hoc elsewhere in this file.
  const myUserId = currentUser?.id || currentUser?.username || "me";

  // Fix: 1:1 chat asymmetric room id (see chatRoomId.ts's doc comment for
  // the full bug — chatId is a per-account local identity, not guaranteed
  // to match between both participants' accounts for the same
  // conversation). For a 1:1 chat with a real resolved peer, join the
  // deterministic, symmetric pair room instead of a chatId-keyed room so
  // both sides actually land in the same real-time room. Group chats are
  // unaffected (roomId stays chatId, per startGroupCall's existing
  // convention). A contact never resolved via "Add Contact by Username"
  // has no real signalingUserId to derive from — falls back to the
  // legacy chatId-keyed room, i.e. the same non-functional-for-real-
  // delivery status quo that contact already had, not a new regression.
  const wsRoomId = (!isGroupChat && resolvedChat.signalingUserId)
    ? deriveChatPairRoomId(myUserId, resolvedChat.signalingUserId)
    : (chatId || 'unknown');

  // Phase 12: if this screen unmounts (navigating away) while the inline
  // collaboration room is still showing an active group call, fall back to
  // VideoCallScreen/AudioCallScreen's existing full-screen call UI instead
  // of the call having no visible UI anywhere — those screens are mounted
  // globally in App.tsx and will pick the call right back up once
  // collabRoomActive flips false. Does not end the call itself.
  useEffect(() => {
    return () => {
      if (useCallStore.getState().collabRoomActive) {
        useCallStore.getState().setCollabRoomActive(false);
      }
    };
  }, []);

  // Bootstrap this device's E2E identity + registration with skrimchat-signaling
  // as soon as we know this is a 1:1 chat — initiateSession()/decryptMessage()
  // below both depend on it (see deviceRegistration.ts's doc comment for why).
  // Group chats are out of scope for this phase, so skipped entirely.
  useEffect(() => {
    if (!chatId || isLegacyGroup) return;
    ensureDeviceRegistered().catch(err => {
      console.error('[E2E] Device registration failed — messages in this chat will not be encrypted:', err);
    });
  }, [chatId, isLegacyGroup]);

  // Real group-membership backend: prefetch this group's roster as soon
  // as the chat opens, so resolveGroupSenderDisplay (used by the
  // "live-chat-message"/"live-chat-attachment" receive handlers below)
  // has real role data available as early as possible without ever
  // blocking message rendering on it — fire-and-forget, matching this
  // file's existing "log and degrade" convention for other roster/device
  // lookups (e.g. broadcastEncryptedEnvelope's peer-device-list catch).
  // A 404 here just means this is an old, pre-this-feature mock-only
  // group (see mockChatDirectory.ts) — messages still render with
  // placeholder sender info (item 4), nothing to surface loudly for
  // attribution specifically (group CALLING's failure mode is the loud
  // one — see onVoiceCall/onVideoCall below).
  // Group messages Part 2: membership notices missed while this chat was
  // closed (live ones arrive as "group-member-event" on the socket).
  useEffect(() => {
    if (!chatId || !isRealGroup) return;
    let cancelled = false;
    const after = localStorage.getItem(groupEventsCursorKey(chatId)) || undefined;
    listGroupEvents(chatId, after)
      .then(events => { if (!cancelled) applyGroupEvents(events); })
      .catch(err => {
        if (err?.status === 403) handleRoomAccessRevoked('removed');
        else console.warn(`[GroupChat] Couldn't load notices for ${chatId}:`, err);
      });
    const onLocalChange = () => invalidateGroupRoster(chatId);
    window.addEventListener(GROUPS_CHANGED_EVENT, onLocalChange);
    return () => { cancelled = true; window.removeEventListener(GROUPS_CHANGED_EVENT, onLocalChange); };
  }, [chatId, isRealGroup]);

  // Low round 3 (CON-B122): the header shows "N members" under a group's name.
  const [groupMemberCount, setGroupMemberCount] = useState<number | null>(null);
  const [groupMemberIds, setGroupMemberIds] = useState<string[]>([]);
  useEffect(() => {
    if (!chatId || !isGroupChat) return;
    let cancelled = false;
    fetchGroupMembers(chatId)
      .then(rows => { if (!cancelled && Array.isArray(rows)) { setGroupMemberCount(rows.length); setGroupMemberIds(rows.map(r => r.userId)); } })
      .catch(err => {
        console.warn(`[GroupChat] Roster prefetch failed for ${chatId} — messages will show placeholder sender info until resolved:`, err);
      });
    return () => { cancelled = true; };
  }, [chatId, isGroupChat]);

  // CON-I27: people you can @mention in a real group (everyone but you).
  const mentionCandidates = React.useMemo<MentionCandidate[]>(() => {
    if (!isRealGroup || !chatId) return [];
    return groupMemberIds
      .filter(id => id && id !== myUserId)
      .map(id => { const d = resolveGroupSenderDisplay(chatId, id); return { id, name: d.resolved ? d.senderName : '' }; })
      .filter(c => c.name);
  }, [isRealGroup, chatId, groupMemberIds, myUserId]);

  // CON-I28: the group's pinned announcement (one per group, set by owner/admins).
  const [groupPinned, setGroupPinned] = useState<PinnedAnnouncement | null>(null);
  const [amGroupAdmin, setAmGroupAdmin] = useState(false);
  // CON-I34: the group's send rules, so members see why they can't type.
  const [groupOnlyAdminsSend, setGroupOnlyAdminsSend] = useState(false);
  useEffect(() => {
    if (!chatId || !isRealGroup) return;
    let cancelled = false;
    const load = () => {
      getGroup(chatId)
        .then(g => { if (cancelled) return; setGroupPinned(g.pinnedAnnouncement ?? null); setAmGroupAdmin(g.myRole === 'owner' || g.myRole === 'admin'); setGroupOnlyAdminsSend(!!g.onlyAdminsSend); })
        .catch(() => { /* bar just stays hidden */ });
    };
    load();
    window.addEventListener(GROUPS_CHANGED_EVENT, load);
    return () => { cancelled = true; window.removeEventListener(GROUPS_CHANGED_EVENT, load); };
  }, [chatId, isRealGroup]);
  const pinAnnouncementForAll = async (messageId: string | null) => {
    if (!chatId) return;
    try {
      const next = await setPinnedAnnouncement(chatId, messageId);
      setGroupPinned(next);
      flashToast(messageId ? '📣 Pinned for everyone' : 'Announcement unpinned');
    } catch (err: any) {
      flashToast(err?.status === 403 ? 'Only group admins can pin announcements.' : "Couldn't change the pinned announcement. Try again.");
    }
  };

  // Once the roster finishes loading (GROUP_ROSTER_CHANGED_EVENT) or a
  // previously-unresolvable member's username becomes known locally
  // (contactResolution.ts's RESOLVED_CONTACTS_CHANGED_EVENT, e.g. this
  // device just added them via "Add Contact by Username"), re-resolve
  // display info for every already-rendered message that carries a
  // senderId — upgrading a placeholder name/admin-badge in place rather
  // than requiring a reload (item 4: "a placeholder that updates once
  // resolved, rather than nothing").
  useEffect(() => {
    if (!chatId || !isGroupChat) return;
    const rerender = () => {
      setMessages(prev => prev.map(m => {
        if (!m.senderId) return m;
        const display = resolveGroupSenderDisplay(chatId, m.senderId);
        return { ...m, senderName: display.senderName, senderAvatar: display.senderAvatar, senderColor: display.senderColor, senderIsAdmin: display.senderIsAdmin };
      }));
    };
    window.addEventListener(GROUP_ROSTER_CHANGED_EVENT, rerender);
    window.addEventListener(RESOLVED_CONTACTS_CHANGED_EVENT, rerender);
    return () => {
      window.removeEventListener(GROUP_ROSTER_CHANGED_EVENT, rerender);
      window.removeEventListener(RESOLVED_CONTACTS_CHANGED_EVENT, rerender);
    };
  }, [chatId, isGroupChat]);

  useEffect(() => {
    if (!chatId || lockedUntilPin) return;
    // A 1:1 chat's real room is only known once we know who the other person
    // is — joining before that hit a stale room and got "Not authorized".
    if (String(chatId).startsWith('dm-') && !resolvedChat.signalingUserId) return;

    // Phase 4d: offline queue needs the socket to actually reconnect on its
    // own (previously onclose just logged and gave up) so queued messages
    // get a chance to flush automatically instead of requiring the user to
    // leave and reopen this chat. `cancelled`/`reconnectTimer` let cleanup
    // stop a reconnect loop that's in flight when this effect tears down.
    let cancelled = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let currentWs: WebSocket | null = null;
    // Medium round 12 (JRN-B24): wait longer after each failed try (2 s, 4 s,
    // 8 s ... up to 30 s) so a bad connection doesn't use up the server's
    // connect limit. A good connection resets it.
    let failedTries = 0;

    const connect = () => {
      if (cancelled) return;

      setWsLoading(true);
      setWsError(null);
      setWsErrorIsBlocked(false);

      // WS upgrade auth: the signaling server verifies a Cognito ACCESS
      // token from this ?token= query param before ever accepting the
      // connection (see getSignalingUrl's doc comment) — without it, this
      // connection was being rejected with an immediate 401 before any
      // "join" message could ever be sent.
      const wsAccessToken = useAuthStore.getState().accessToken || "";
      const wsUrl = getSignalingUrl(wsAccessToken);
      let ws: WebSocket;

      try {
        ws = new WebSocket(wsUrl);
      } catch (err: any) {
        console.error("Failed to construct WebSocket:", err);
        setWsError("Failed to establish real-time connection");
        setWsLoading(false);
        return;
      }
      currentWs = ws;
      setSocket(ws);

      ws.onopen = () => {
        if (cancelled) return;
        failedTries = 0;
        setWsReconnecting(false);
        console.log("[WebSocket] Connected to signaling at", wsUrl);
        // A successful (re)connect clears an earlier connection error.
        setWsError((prev) => (prev === "Real-time connection error" || prev === "Failed to establish real-time connection" ? null : prev));
        // This `token` field is NOT what authenticates the connection (the
        // ?token= query param above already did, at the upgrade) — the
        // server's JoinMessage type has no `token` field at all, so this is
        // vestigial. Left as the real access token rather than the old
        // "dummy"/idToken values purely so nothing here looks like a
        // still-broken credential if anyone reads this later.
        // FIX (found during send-to-chat verification, 2026-07-18): a
        // `chat_<a>_<b>` pair room (deriveChatPairRoomId, above) is
        // auto-provisioned as an AD_HOC_CALL_ROOM_TYPE room exactly like a
        // 1:1 CALL's room — subject to the SAME P1.1e invite boundary
        // (authorizationService.ts's canJoinRoom: only the room's creator
        // is auto-authorized; every other joiner needs an active
        // call_invites row). This join message never declared an invitee
        // before this fix, so whichever side's join won the room-creation
        // race became the room's permanent creator, and the OTHER real
        // account's join was silently rejected UNAUTHORIZED forever after
        // — 1:1 chat between two genuinely distinct real accounts could
        // never actually both join the same room. Mirrors GAP1's identical
        // fix for 1:1 CALLS (callEngine.ts's `call()` already sends
        // `inviteeIds: [targetUserId]` for exactly this reason) — sent
        // unconditionally on every join (safe: the server only ever
        // consumes it on the room's creator's own first join, ignored
        // otherwise, so both sides sending it is correct regardless of
        // which one wins the race).
        ws.send(JSON.stringify({
          type: "join",
          roomId: wsRoomId,
          userId: currentUser?.id || currentUser?.username || "me",
          token: wsAccessToken,
          ...(!isGroupChat && resolvedChat.signalingUserId ? { inviteeIds: [resolvedChat.signalingUserId] } : {})
        }));
        setWsLoading(false);

        // Flush anything queued while we were offline, oldest first,
        // strictly sequentially — never Promise.all. See
        // sessionSendLock.ts's doc comment for why concurrent
        // encryptMessage() calls on the same session are unsafe; awaiting
        // each flush before starting the next also naturally preserves
        // original compose order and avoids ever sending a duplicate.
        (async () => {
          const pending = getOutboxForChat(chatId)
            .filter(i => i.kind === 'offline')
            .sort((a, b) => a.createdAt - b.createdAt);
          for (const item of pending) {
            if (cancelled) return;
            // CON-B60: another tab may already be sending this one.
            if (!claimOutboxItem(item.id)) continue;
            const ok = await flushOutboxItem(item, ws).catch(() => false);
            if (ok) {
              removeOutboxItem(item.id);
              releaseOutboxClaim(item.id);
              if (item.localMessageId) {
                setMessages(prev => prev.map(m => m.id === item.localMessageId ? { ...m, status: 'sent' } : m));
              }
            } else {
              releaseOutboxClaim(item.id);
              // Stays in the outbox for the next reconnect; show it plainly.
              if (item.localMessageId) setMessages(prev => prev.map(m => m.id === item.localMessageId ? { ...m, status: 'failed' } as Message : m));
              // CON-B60: stop here so later messages never arrive before this one.
              break;
            }
          }
        })();
      };

      ws.onmessage = (event) => {
      let parsedFrame: any;
      try { parsedFrame = JSON.parse(event.data); } catch { return; }
      const handleData = async (data: any): Promise<void> => {
        // Offline delivery (Part 3): a 1:1 copy addressed to THIS device
        // carries the id of its saved inbox copy — skip it if this device
        // already processed it, otherwise confirm it once handled.
        let inboxAckId: string | null = null;
        if (data && data.inboxId && data.targetDeviceId) {
          if (data.targetDeviceId === await getMyDeviceId()) {
            if (isInboxSeen(data.inboxId)) return;
            inboxAckId = String(data.inboxId);
          }
        }
        try {
          if (data.type === "joined") {
            void drainInbox(handleData).then(() => runQueuedGroupAction(ws)).then(() => syncHistoryToMyOtherDevices(ws));
            return;
          }
          // Group messages Part 2 (real groups only — see handleGroupEnvelopesFrame).
          if (data.type === "group-envelopes") { await handleGroupEnvelopesFrame(data, handleData); return; }
          if (data.type === "group-envelopes-ack") return;
          if (data.type === GROUP_ANNOUNCEMENT_PINNED_TYPE) {
            if (isRealGroup && data.conversationId === chatId) setGroupPinned(data.pinnedAnnouncement ?? null);
            return;
          }
          if (data.type === "group-deleted") {
            if (isRealGroup && data.conversationId === chatId) {
              window.dispatchEvent(new CustomEvent('skrimchat_toast', { detail: 'The owner deleted this group.' }));
              window.dispatchEvent(new Event(GROUPS_CHANGED_EVENT));
              navigate('/connect');
            }
            return;
          }
          if (data.type === "group-member-event") { if (isRealGroup && data.conversationId === chatId) applyGroupEvents([data.event]); return; }
          if (data.type === "room-access-revoked") {
            if (data.roomId === wsRoomId) { handleRoomAccessRevoked(data.reason); try { ws.close(); } catch { /* ignore */ } }
            return;
          }
          // Real "typing…" from the other person (only sent when they have Typing Indicators on).
          if (data.type === "typing-update") {
            if (data.userId && data.userId !== myUserId) {
              // Improvements round 8 (SET-I09): with your Typing Indicators off you don't see theirs either.
              if (!useSettingsStore.getState().typingIndicatorsEnabled) { setIsOtherTyping(false); return; }
              setIsOtherTyping(!!data.isTyping);
              if (otherTypingTimeoutRef.current) clearTimeout(otherTypingTimeoutRef.current);
              if (data.isTyping) otherTypingTimeoutRef.current = setTimeout(() => setIsOtherTyping(false), 6000);
            }
            return;
          }
          if ((data.type === "live-chat-message" || data.type === "live-chat-attachment") && data.userId && data.userId !== myUserId) {
            setIsOtherTyping(false);
          }
          if (data.type === "live-chat-message") {
            if (data.envelope) {
              // 1:1 chat, E2E encrypted. Phase 6: this could be from the
              // peer OR a self-sync copy of a message THIS account sent
              // from one of its OTHER devices — resolveIncomingEnvelope
              // figures out which (and filters out copies fanned out to a
              // different target device, and echoes of this exact device's
              // own send).
              const resolved = await resolveIncomingEnvelope(data);
              if (resolved) {
                let text: string;
                // Group announcements only count from an admin or the owner.
                const isAnnouncement = !!data.announcement && isRealGroup && (resolved.fromSelf || await isGroupAdmin(data.userId));
                try {
                  await ensureDeviceRegistered();
                  text = await decryptIncoming(resolved.sessionId, data.envelope);
                } catch (decErr) {
                  console.error('[E2E] Failed to decrypt incoming message:', decErr);
                  text = '🔒 Unable to decrypt this message';
                }
                // CON-B44: a reply carries its quote inside the encrypted text.
                const decoded = decodeChatText(text);
                text = decoded.text;
                const quotedIsMine = decoded.replyTo ? (resolved.fromSelf ? decoded.replyTo.fromSender : !decoded.replyTo.fromSender) : false;
                const reply: Message = {
                  // Use the sender-assigned id when available (needed so a
                  // later recall/edit referencing this id can find it on
                  // THIS device too) — falls back to a locally-generated one
                  // for older/legacy senders that don't transmit one.
                  id: data.id || (Date.now().toString() + "_" + Math.floor(Math.random() * 1000000)),
                  sender: resolved.fromSelf ? 'me' : 'them',
                  type: 'text',
                  text,
                  mood: otherMood,
                  createdAt: new Date(data.timestamp).getTime(),
                  time: formatClock(new Date(data.timestamp)),
                  ...(isRealGroup && !resolved.fromSelf ? groupSenderFields(data.userId) : {}),
                  ...(isAnnouncement ? { announcement: true } : {}),
                  ...(isRealGroup && Array.isArray(data.mentions) && data.mentions.length ? (() => {
                    const ids = (data.mentions as unknown[]).filter((x): x is string => typeof x === 'string').slice(0, 50);
                    const names = ids.flatMap(id => {
                      const d = resolveGroupSenderDisplay(chatId || 'unknown', id);
                      const own = id === myUserId ? [currentUser?.displayName || '', currentUser?.username || ''] : [];
                      return [d.resolved ? d.senderName : '', ...own];
                    }).filter(Boolean);
                    return { mentionNames: names, ...(ids.includes(myUserId) && !resolved.fromSelf ? { mentionsMe: true } : {}) };
                  })() : {}),
                  ...(decoded.replyTo ? { replyTo: { id: decoded.replyTo.id, senderName: quotedIsMine ? 'You' : (isRealGroup ? 'Reply' : (recipientUser.displayName || 'Them')), text: decoded.replyTo.text } } : {}),
                  // "view once" is metadata, not content — sent alongside the
                  // encrypted envelope in the clear (same as `id` already is),
                  // exactly like Signal/WhatsApp don't hide disappearing-
                  // message FLAGS from the transport either, only the text.
                  ...(data.viewOnce ? { viewOnce: true, viewOnceOpened: false } : {})
                } as Message;
                // Phase 6: fan-out now sends one WS message per target
                // device, so a retried offline-queue flush (Phase 4d) could
                // redeliver an id this device already has — dedupe rather
                // than append a visible duplicate.
                setMessages(prev => (prev.some(m => m.id === reply.id) ? prev : [...prev, reply]));
              }
            } else {
              // Group chat — still plaintext (Sender Keys fan-out unwired
              // here), unchanged from before Phase 6. Sender attribution
              // (senderName/senderAvatar/senderColor/senderIsAdmin) is
              // real-roster-backed as of the group-membership-backend fix
              // — see groupChatMembership.ts's resolveGroupSenderDisplay.
              const remoteUserId = data.userId;
              if (remoteUserId !== myUserId) {
                const senderDisplay = resolveGroupSenderDisplay(chatId || "unknown", remoteUserId);
                const reply: Message = {
                  id: data.id || (Date.now().toString() + "_" + Math.floor(Math.random() * 1000000)),
                  sender: 'them',
                  type: 'text',
                  text: data.text,
                  mood: otherMood,
                  createdAt: new Date(data.timestamp).getTime(),
                  time: formatClock(new Date(data.timestamp)),
                  senderId: remoteUserId,
                  senderName: senderDisplay.senderName,
                  senderAvatar: senderDisplay.senderAvatar,
                  senderColor: senderDisplay.senderColor,
                  senderIsAdmin: senderDisplay.senderIsAdmin,
                  ...(data.viewOnce ? { viewOnce: true, viewOnceOpened: false } : {})
                } as Message;
                setMessages(prev => (prev.some(m => m.id === reply.id) ? prev : [...prev, reply]));
              }
            }
          } else if (data.type === "message-recall" && data.envelope) {
            const resolved = await resolveIncomingEnvelope(data);
            if (resolved) {
              try {
                await ensureDeviceRegistered();
                const plaintext = await decryptIncoming(resolved.sessionId, data.envelope);
                const { messageId, recalledAt } = JSON.parse(plaintext);
                setMessages(prev => prev.map(m => {
                  if (m.id !== messageId || !isOwnMessageOf(m, data.userId, resolved.fromSelf)) return m;
                  let cleared: any = { ...m, recalled: true, recalledAt };
                  if ('text' in cleared) cleared.text = undefined;
                  if ('editHistory' in cleared) cleared.editHistory = undefined;
                  // Phase 6: this receiving-side handler previously only
                  // cleared `text` — attachments were silently left intact
                  // here even though the SENDER's own local clearing
                  // already purged them (Phase 5). Fixed while touching
                  // this code for device fan-out, matching the sender side.
                  cleared = purgeAttachmentContent(cleared);
                  return cleared;
                }));
              } catch (recallErr) {
                console.error('[E2E] Failed to process incoming message recall:', recallErr);
              }
            }
          } else if (data.type === "message-edit" && data.envelope) {
            const resolved = await resolveIncomingEnvelope(data);
            if (resolved) {
              try {
                await ensureDeviceRegistered();
                const plaintext = await decryptIncoming(resolved.sessionId, data.envelope);
                const { messageId, text: newText, editedAt } = JSON.parse(plaintext);
                setMessages(prev => prev.map(m => {
                  if (m.id !== messageId || m.type !== 'text' || !isOwnMessageOf(m, data.userId, resolved.fromSelf)) return m;
                  const priorHistory = (m as TextMessage).editHistory || [];
                  return {
                    ...m,
                    editHistory: [...priorHistory, { text: (m as TextMessage).text, editedAt: (m as TextMessage).editedAt || m.createdAt || editedAt }],
                    text: newText,
                    editedAt
                  } as Message;
                }));
              } catch (editErr) {
                console.error('[E2E] Failed to process incoming message edit:', editErr);
              }
            }
          } else if (data.type === "view-once-opened" && data.envelope) {
            const resolved = await resolveIncomingEnvelope(data);
            if (resolved) {
              try {
                await ensureDeviceRegistered();
                const plaintext = await decryptIncoming(resolved.sessionId, data.envelope);
                const { messageId } = JSON.parse(plaintext);
                setMessages(prev => prev.map(m => {
                  if (m.id !== messageId) return m;
                  // Groups: someone else opening a view-once message only
                  // matters for the message's own sender.
                  if (isRealGroup && !resolved.fromSelf && m.sender !== 'me') return m;
                  if (resolved.fromSelf) {
                    // Phase 6: one of MY OWN other devices already opened
                    // its own copy of this view-once message — purge THIS
                    // device's copy for real too (not just the flag), so
                    // it can't be separately opened here after already
                    // being consumed elsewhere. Closes exactly the race
                    // condition a sender-only flag flip can't cover.
                    return purgeAttachmentContent({ ...m, viewOnceOpened: true });
                  }
                  // Peer opened a view-once message WE sent — only flips
                  // our own "not yet opened" -> "opened" label; never
                  // purges content on the sender's side (matches the
                  // pre-existing photo/video convention — "one-time"
                  // limits the RECIPIENT's access, not the sender's own).
                  return { ...m, viewOnceOpened: true } as Message;
                }));
              } catch (viewErr) {
                console.error('[E2E] Failed to process incoming view-once-opened notice:', viewErr);
              }
            }
          } else if (data.type === "history-sync" && data.envelope) {
            await receiveHistorySync(data);
          } else if (data.type === "group-read" && data.envelope) {
            const resolved = await resolveIncomingEnvelope(data);
            if (resolved && !resolved.fromSelf && isRealGroup) {
              try {
                const parsedRead = JSON.parse(await decryptIncoming(resolved.sessionId, data.envelope));
                // Low round 3 (CON-B105): the read mark is end-to-end encrypted, so
                // the server can't check it. Clamp it here: never later than now
                // (plus a minute of clock skew), so a future value can't mark
                // messages sent afterwards as seen.
                const upTo = typeof parsedRead?.upTo === 'number' ? Math.min(parsedRead.upTo, Date.now() + 60_000) : NaN;
                if (Number.isFinite(upTo) && upTo > 0) {
                  setGroupReads(prev => (prev[data.userId] && prev[data.userId] >= upTo) ? prev : { ...prev, [data.userId]: upTo });
                }
              } catch (readErr) {
                console.error('[E2E] Failed to process a group read receipt:', readErr);
              }
            }
          } else if (data.type === "message-read" && data.envelope) {
            const resolved = await resolveIncomingEnvelope(data);
            if (resolved) {
              try {
                await ensureDeviceRegistered();
                const plaintext = await decryptIncoming(resolved.sessionId, data.envelope);
                const parsedRead = JSON.parse(plaintext);
                const readIds = readReceiptIds(parsedRead);
                // Reciprocal privacy, same tradeoff as WhatsApp/Signal: if
                // WE have read receipts off for this chat, we don't apply
                // read confirmations from the peer either, even though they
                // sent one (their device can't know our local setting).
                if (isReadReceiptsEnabledForChat(chatId, useSettingsStore.getState().readReceiptsEnabled)) {
                  setMessages(prev => prev.map(m => (readIds.has(m.id) && m.sender === 'me' ? ({ ...m, status: 'read' } as Message) : m)));
                }
              } catch (readErr) {
                console.error('[E2E] Failed to process incoming read receipt:', readErr);
              }
            }
          } else if (
            (data.type === "message-reaction-added" || data.type === "message-reaction-removed") &&
            (data.envelope || (data.messageId !== undefined && data.emoji !== undefined))
          ) {
            // Feature: per-message reactions. Same dual-shape split as the
            // send side (sendReactionUpdate) — 1:1 chats carry a real E2EE
            // `envelope`, group chats carry plaintext `messageId`/`emoji`.
            // This server excludes only the originating CONNECTION from
            // this broadcast (not the whole user), so this branch only
            // ever fires for the peer's devices and this account's OWN
            // OTHER devices — never redundantly on the device that sent it.
            try {
              let reactMessageId: string | undefined;
              let reactEmoji: string | undefined;
              let actorId: string | undefined;

              if (data.envelope) {
                const resolved = await resolveIncomingEnvelope(data);
                if (resolved) {
                  await ensureDeviceRegistered();
                  const plaintext = await decryptIncoming(resolved.sessionId, data.envelope);
                  const parsed = JSON.parse(plaintext);
                  reactMessageId = parsed.messageId;
                  reactEmoji = parsed.emoji;
                  // fromSelf = one of THIS account's own other devices sent
                  // this (self-sync) — still "my" reaction either way, so
                  // it's tagged 'me', same identity handleReact's own local
                  // optimistic update already uses. Otherwise it's the
                  // peer, from THIS device's own point of view.
                  actorId = resolved.fromSelf ? 'me' : (isRealGroup ? data.userId : peerUserId);
                }
              } else {
                // Group chat: plaintext, matching group TEXT's own
                // boundary. Also matches group TEXT's own receive handler
                // above in never applying a broadcast that's this
                // account's own userId — group chat multi-device self-sync
                // was never wired anywhere in this app (Phase 6 was scoped
                // to 1:1 only, see CLAUDE.md), so this isn't a new gap.
                if (data.userId !== myUserId) {
                  reactMessageId = data.messageId;
                  reactEmoji = data.emoji;
                  actorId = data.userId;
                }
              }

              if (reactMessageId && reactEmoji && actorId) {
                const isAdd = data.type === "message-reaction-added";
                const finalEmoji = reactEmoji;
                const finalActor = actorId;
                setMessages(prev => prev.map(m => {
                  if (m.id !== reactMessageId) return m;
                  const reactions = m.reactions ? { ...m.reactions } : {};
                  const existing = reactions[finalEmoji] || [];
                  if (isAdd) {
                    if (existing.includes(finalActor)) return m;
                    reactions[finalEmoji] = [...existing, finalActor];
                  } else {
                    if (!existing.includes(finalActor)) return m;
                    reactions[finalEmoji] = existing.filter(u => u !== finalActor);
                    if (reactions[finalEmoji].length === 0) delete reactions[finalEmoji];
                  }
                  return { ...m, reactions };
                }));
              }
            } catch (reactErr) {
              console.error('[E2E] Failed to process incoming message reaction:', reactErr);
            }
          } else if (data.type === "live-chat-attachment" && (data.envelope || data.payload)) {
            try {
              let payload: any = null;
              let fromSelf = false;
              let groupSenderDisplay: ReturnType<typeof resolveGroupSenderDisplay> | null = null;
              if (data.envelope) {
                const resolved = await resolveIncomingEnvelope(data);
                if (resolved) {
                  fromSelf = resolved.fromSelf;
                  if (isRealGroup && !resolved.fromSelf) groupSenderDisplay = resolveGroupSenderDisplay(chatId || "unknown", data.userId);
                  await ensureDeviceRegistered();
                  const plaintext = await decryptIncoming(resolved.sessionId, data.envelope);
                  payload = JSON.parse(plaintext);
                }
              } else {
                // Group chats: unencrypted metadata (matches text's own
                // boundary — see sendAttachmentEnvelope's doc comment).
                // The FILE ITSELF is still ciphertext-only either way.
                // Sender attribution is real-roster-backed, same as the
                // text branch above.
                const remoteUserId = data.userId;
                if (remoteUserId !== myUserId) {
                  payload = data.payload;
                  groupSenderDisplay = resolveGroupSenderDisplay(chatId || "unknown", remoteUserId);
                }
              }

              if (payload && POLL_KINDS.has(payload.attachmentType)) {
                handleIncomingPollEvent(payload, fromSelf ? 'me' : String(data.userId || peerUserId), data);
                payload = null;
              }
              // Connect & Veil round 8: a shared highlight added or removed (1:1 only).
              if (payload && isHighlightEvent(payload)) {
                if (chatId && !isGroupChat) saveHighlightChange(chatId, payload, fromSelf ? 'me' : 'them', new Date(data.timestamp).getTime() || Date.now());
                payload = null;
              }
              // Connect & Veil round 9: a shared album photo added or removed (1:1 only).
              if (payload && isAlbumEvent(payload)) {
                if (chatId && !isGroupChat) saveAlbumEvent(chatId, payload, fromSelf ? 'me' : 'them', new Date(data.timestamp).getTime() || Date.now());
                payload = null;
              }
              if (payload) {
                const base = {
                  id: data.id || (Date.now().toString() + "_" + Math.floor(Math.random() * 1000000)),
                  sender: fromSelf ? ('me' as const) : ('them' as const),
                  mood: otherMood,
                  createdAt: new Date(data.timestamp).getTime(),
                  time: formatClock(new Date(data.timestamp)),
                  ...(groupSenderDisplay ? {
                    senderId: data.userId,
                    senderName: groupSenderDisplay.senderName,
                    senderAvatar: groupSenderDisplay.senderAvatar,
                    senderColor: groupSenderDisplay.senderColor,
                    senderIsAdmin: groupSenderDisplay.senderIsAdmin,
                  } : {}),
                  ...(data.viewOnce ? { viewOnce: true, viewOnceOpened: false } : {})
                };
                const attachmentRef = {
                  cdnUrl: payload.cdnUrl,
                  fileKeyB64: payload.fileKeyB64,
                  fileIvB64: payload.fileIvB64,
                  mimeType: payload.mimeType
                };

                // photo/video/file reuse the SAME blur+progress-bar UI
                // AttachmentPicker's own upload already shows (see
                // MessageBubble.tsx) — uploadProgress: 0 here means
                // "waiting to fetch+decrypt", cleared once that finishes.
                let reply: Message | null = null;
                if (payload.attachmentType === 'photo') {
                  reply = { ...base, type: 'photo', uploadProgress: 0, photo: { id: payload.fileName || base.id, color: '#2A2A38', emoji: '🖼️', caption: payload.caption, filter: payload.filter, ...attachmentRef } } as any;
                } else if (payload.attachmentType === 'video') {
                  reply = { ...base, type: 'video', uploadProgress: 0, video: { id: payload.fileName || base.id, duration: payload.duration || '0:00', color: '#2A2A38', emoji: '🎬', ...attachmentRef } } as any;
                } else if (payload.attachmentType === 'file') {
                  reply = { ...base, type: 'file', uploadProgress: 0, file: { name: payload.fileName || 'file', size: '', fileType: 'file', ...attachmentRef } } as any;
                } else if (payload.attachmentType === 'voice') {
                  reply = { ...base, type: 'voice', duration: payload.duration || 0, waveform: payload.waveform || [], ...attachmentRef } as any;
                } else if (payload.attachmentType === 'location') {
                  reply = { ...base, type: 'location', location: { name: payload.name, country: payload.country, lat: payload.lat, lon: payload.lon } } as any;
                } else if (payload.attachmentType === 'contact') {
                  reply = { ...base, type: 'contact_share', contact: { displayName: String(payload.displayName || payload.handle || ''), handle: String(payload.handle || '') } } as any;
                } else if (payload.attachmentType === 'gif') {
                  reply = { ...base, type: 'gif', gif: { id: payload.id, url: payload.url, previewUrl: payload.previewUrl } } as any;
                } else if (payload.attachmentType === 'sticker') {
                  reply = { ...base, type: 'sticker', sticker: { id: payload.id, emoji: payload.emoji, label: payload.label, bg: payload.bg } } as any;
                } else if (payload.attachmentType === 'song') {
                  // Uploaded audio carries real cdnUrl/fileKeyB64/fileIvB64
                  // — decrypted into `uri` by the existing attachment
                  // decrypt effect (getAttachmentRef/withAttachmentUri now
                  // cover 'song', see those functions above). A Trending
                  // Songs share carries no file at all, just previewUrl.
                  reply = {
                    ...base,
                    type: 'song',
                    ...(payload.cdnUrl ? { uploadProgress: 0 } : {}),
                    song: {
                      title: payload.title || 'Unknown',
                      movie: payload.movie || '',
                      artist: payload.artist || '',
                      duration: payload.duration || '0:00',
                      color: payload.color || '#8B0000',
                      previewUrl: payload.previewUrl ?? null,
                      isUpload: !!payload.isUpload,
                      ...attachmentRef
                    }
                  } as any;
                }
                if (reply) setMessages(prev => (prev.some(m => m.id === reply!.id) ? prev : [...prev, reply!]));
              }
            } catch (attErr) {
              console.error('[E2E] Failed to process incoming attachment:', attErr);
            }
          } else if (data.type === "content-share" && (data.envelope || data.contentType)) {
            // Send-to-chat feature: a Pulse post/Spark/Vibe shared into this
            // chat (PulseSendSheet's headless send, lib/e2e/chatSend.ts).
            // Same envelope-vs-plaintext split as live-chat-attachment just
            // above — 1:1 gets a real encrypted `envelope` wrapping
            // {contentType, contentId, snapshot}; group chat gets those
            // same fields as plaintext top-level fields (matching group
            // TEXT's existing plaintext boundary).
            try {
              let shareData: { contentType: string; contentId: string; snapshot?: any } | null = null;
              let fromSelf = false;
              let groupSenderDisplay: ReturnType<typeof resolveGroupSenderDisplay> | null = null;
              if (data.envelope) {
                const resolved = await resolveIncomingEnvelope(data);
                if (resolved) {
                  fromSelf = resolved.fromSelf;
                  if (isRealGroup && !resolved.fromSelf) groupSenderDisplay = resolveGroupSenderDisplay(chatId || "unknown", data.userId);
                  await ensureDeviceRegistered();
                  const plaintext = await decryptIncoming(resolved.sessionId, data.envelope);
                  shareData = JSON.parse(plaintext);
                }
              } else {
                const remoteUserId = data.userId;
                if (remoteUserId !== myUserId) {
                  shareData = { contentType: data.contentType, contentId: data.contentId, snapshot: data.snapshot };
                  groupSenderDisplay = resolveGroupSenderDisplay(chatId || "unknown", remoteUserId);
                }
              }

              if (shareData) {
                const base = {
                  id: data.id || (Date.now().toString() + "_" + Math.floor(Math.random() * 1000000)),
                  sender: fromSelf ? ('me' as const) : ('them' as const),
                  mood: otherMood,
                  createdAt: new Date(data.timestamp).getTime(),
                  time: formatClock(new Date(data.timestamp)),
                  ...(groupSenderDisplay ? {
                    senderId: data.userId,
                    senderName: groupSenderDisplay.senderName,
                    senderAvatar: groupSenderDisplay.senderAvatar,
                    senderColor: groupSenderDisplay.senderColor,
                    senderIsAdmin: groupSenderDisplay.senderIsAdmin,
                  } : {}),
                };
                const snapshot = shareData.snapshot || {};

                // Reuses the existing SparkShareMessage/PostShareMessage
                // display shapes (types.ts) rather than inventing a new
                // one — a real Spark maps onto spark_share exactly; a
                // real Pulse post OR a Vibe both map onto post_share (the
                // more generic of the two: no content-specific badge/CTA
                // copy that would mislabel a Vibe as a Spark). A Vibe is
                // marked shareKind 'vibe' and opens at /vibes?id=<id>.
                let reply: Message | null = null;
                if (shareData.contentType === 'spark') {
                  reply = {
                    ...base, type: 'spark_share',
                    sparkId: shareData.contentId,
                    sparkThumbnail: trustedMediaUrlOrUndefined(snapshot.thumbnailUrl) || '',
                    sparkCaption: snapshot.caption || '',
                    sparkUser: { user: snapshot.authorDisplayName || 'User', handle: '', avatar: trustedMediaUrlOrUndefined(snapshot.authorAvatar) || '' },
                  } as any;
                } else {
                  reply = {
                    ...base, type: 'post_share',
                    postId: shareData.contentId,
                    // CON-B58: a shared Vibe opens in the Vibes viewer, not /post/<id>.
                    shareKind: shareData.contentType === 'vibe' ? 'vibe' : 'post',
                    // Peer-supplied pictures are shown only from the app's own media hosts.
                    postThumbnail: trustedMediaUrlOrUndefined(snapshot.thumbnailUrl) || null,
                    postCaption: snapshot.caption || '',
                    postUser: { user: snapshot.authorDisplayName || 'User', handle: '', avatar: trustedMediaUrlOrUndefined(snapshot.authorAvatar) || '' },
                  } as any;
                }
                if (reply) setMessages(prev => (prev.some(m => m.id === reply!.id) ? prev : [...prev, reply!]));
              }
            } catch (shareErr) {
              console.error('[E2E] Failed to process incoming content-share:', shareErr);
            }
          } else if (data.type === "poll-started") {
            // Plaintext, room-scoped broadcast — polls ride the same
            // unencrypted relay as raise-hand/reaction (see
            // pollStartMessageSchema's doc comment in skrimchat-signaling),
            // not the per-device encrypted envelope text/attachments use.
            // No excludeUserId server-side, so the device that started this
            // poll also receives this broadcast — used here to upgrade its
            // own optimistic message with the real pollId rather than
            // creating a duplicate.
            const isMine = data.startedBy === myUserId;
            const pendingId = pendingPollLocalIdRef.current;
            if (isMine && pendingId) {
              pendingPollLocalIdRef.current = null;
              setMessages(prev => prev.map(m => (m.id === pendingId ? ({
                ...m,
                status: 'sent',
                poll: {
                  question: data.question,
                  options: data.options,
                  multiSelect: !!data.multiSelect,
                  pollId: data.pollId,
                },
              } as Message) : m)));
            } else {
              const reply: Message = {
                id: `poll_${data.pollId}`,
                type: 'poll',
                sender: isMine ? 'me' : 'them',
                time: formatClock(new Date(data.startedAt || Date.now())),
                status: 'sent',
                poll: {
                  question: data.question,
                  options: data.options,
                  multiSelect: !!data.multiSelect,
                  pollId: data.pollId,
                },
              } as Message;
              setMessages(prev => (prev.some(m => m.id === reply.id) ? prev : [...prev, reply]));
            }
          } else if (data.type === "poll-vote-update") {
            setMessages(prev => prev.map(m => (m.type === 'poll' && m.poll.pollId === data.pollId
              ? { ...m, poll: { ...m.poll, options: data.options } } as Message
              : m)));
          } else if (data.type === "poll-ended") {
            setMessages(prev => prev.map(m => (m.type === 'poll' && m.poll.pollId === data.pollId
              ? { ...m, poll: { ...m.poll, options: data.options, ended: true } } as Message
              : m)));
          } else if (data.type === "error") {
            console.error("[WebSocket] error payload:", data.message);
            if (data.code === "GROUP_ADMINS_ONLY" || data.code === "GROUP_SLOW_MODE") {
              // CON-I34: the message didn't go; say why and mark it.
              flashToast(String(data.message || "Your message wasn't sent."));
              if (data.code === "GROUP_ADMINS_ONLY") setGroupOnlyAdminsSend(true);
              setMessages(prev => {
                const idx = [...prev].reverse().findIndex(m => m.sender === 'me' && m.status === 'sending');
                if (idx < 0) return prev;
                const at = prev.length - 1 - idx;
                return prev.map((m, i) => i === at ? ({ ...m, status: 'failed' } as Message) : m);
              });
            } else if (data.code === "USER_BLOCKED") {
              setWsErrorIsBlocked(true);
              setWsError("You can't send messages to this user.");
            } else if (isGroupChat && typeof data.message === 'string' && /not authorized to join room|don't have access to this chat/i.test(data.message)) {
              // Removed from (or no longer in) this group: show that plainly
              // instead of a raw error with the room's id and a RETRY button.
              handleRoomAccessRevoked('removed');
            } else if (roomAccessRevokedRef.current) {
              // Already showing "you're no longer in this group"; later
              // "must join a room" errors add nothing.
            } else {
              setWsErrorIsBlocked(false);
              // Never show internal room ids.
              setWsError(String(data.message || 'Something went wrong.').replace(/'(?:gconv|chat|dm|room)[-_][^']*'/gi, 'this chat'));
            }
            // A poll-start we're waiting on was rejected (e.g.
            // POLL_ALREADY_ACTIVE) — drop the optimistic placeholder rather
            // than leaving it stuck in 'sending' forever with no real pollId
            // to vote/end against.
            if (pendingPollLocalIdRef.current) {
              const failedId = pendingPollLocalIdRef.current;
              pendingPollLocalIdRef.current = null;
              setMessages(prev => prev.filter(m => m.id !== failedId));
            }
          }
        } catch (err) {
          console.error("Failed to handle websocket message:", err);
        }
        if (inboxAckId) markInboxDone(inboxAckId);
      };
      void handleData(parsedFrame);
    };

      ws.onerror = (err) => {
        console.error("[WebSocket] connection error:", err);
        // An old socket (already replaced or closed on purpose) failing
        // shouldn't put an error banner on a chat that's working.
        if (cancelled) return;
        setWsError("Real-time connection error");
        setWsLoading(false);
      };

      ws.onclose = () => {
        console.log("[WebSocket] Closed connection for room", chatId);
        if (cancelled || roomAccessRevokedRef.current) return;
        // Best-effort auto-reconnect (mirrors callEngine.ts's fixed-delay
        // retry for the calling socket) — without this, a dropped
        // connection would just sit closed forever and the offline queue
        // would never get a chance to flush on its own.
        const delay = Math.min(30000, 2000 * 2 ** failedTries) + Math.floor(Math.random() * 500);
        failedTries += 1;
        setWsReconnecting(true);
        reconnectTimer = setTimeout(connect, delay);
      };
    };

    connect();

    // Also try reconnecting as soon as the browser reports connectivity is
    // back, rather than waiting for the next fixed-delay retry tick.
    const handleOnline = () => {
      if (cancelled) return;
      if (!currentWs || currentWs.readyState === WebSocket.CLOSED) {
        if (reconnectTimer) clearTimeout(reconnectTimer);
        connect();
      }
    };
    window.addEventListener('online', handleOnline);

    return () => {
      cancelled = true;
      window.removeEventListener('online', handleOnline);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      currentWs?.close();
    };
  }, [chatId, currentUser?.id, currentUser?.username, resolvedChat.signalingUserId, lockedUntilPin, wsRetryKey]);
  
  const [themeId, setThemeId] = useState<string>(() => {
     const stored = localStorage.getItem(`chat_theme_${chatId || 'default'}`);
     if (stored) {
        try { return JSON.parse(stored).themeId; } catch (e) {}
     }
     return 'dark_space';
  });
  
  const [energyOn, setEnergyOn] = useState<boolean>(() => {
     const stored = localStorage.getItem(`chat_theme_${chatId || 'default'}`);
     if (stored) {
        try { return JSON.parse(stored).energyOn; } catch (e) {}
     }
     return true;
  });

  const [showThemeSelector, setShowThemeSelector] = useState(false);
  const [previewThemeId, setPreviewThemeId] = useState<string>('');

  const moodStored = localStorage.getItem('chat_mood');
  const [mood, setMood] = useState<Mood>(() => {
    if (moodStored) {
      try {
        const parsed = JSON.parse(moodStored);
        if (new Date().toDateString() === new Date(parsed.timestamp).toDateString()) {
           return parsed.mood;
        }
      } catch (e) {}
    }
    return null;
  });
  
  const [otherMood, setOtherMood] = useState<Mood>(null);

  // Connect real-features pass: real mood status. Hydrate the peer's
  // actual current mood once their real userId is known (GET
  // /users/:userId/mood), then keep it live via the real
  // "user-mood-updated" WS push (pushToUser'd to every conversation
  // partner on a PATCH /users/me/mood) — replaces the old hardcoded
  // 'chill' default and the setTimeout-simulated fake mood flip in
  // handleSetMood below.
  useEffect(() => {
    const targetUserId = resolvedChat.signalingUserId;
    if (!targetUserId) return;
    let cancelled = false;
    getUserMood(targetUserId)
      .then(info => { if (!cancelled) setOtherMood((info.mood as Mood) || null); })
      .catch(err => console.warn('[Mood] Failed to fetch peer mood:', err));
    return () => { cancelled = true; };
  }, [resolvedChat.signalingUserId]);

  const [isOtherTyping, setIsOtherTyping] = useState(false);
  // Real online status (server presence), or null when it isn't shown.
  const [peerOnline, setPeerOnline] = useState<boolean | null>(null);
  // CON-B31: shows an offline banner, and hides the other person's
  // "Online now" while this phone itself has no connection.
  const [isBrowserOffline, setIsBrowserOffline] = useState(() => typeof navigator !== 'undefined' && navigator.onLine === false);
  useEffect(() => {
    const update = () => setIsBrowserOffline(navigator.onLine === false);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update); };
  }, []);
  const peerSignalingId = !isGroupChat ? resolvedChat.signalingUserId : undefined;
  useEffect(() => {
    setPeerOnline(null);
    if (!peerSignalingId) return;
    let alive = true;
    const check = () => getOnlineStatus(peerSignalingId).then((v) => alive && setPeerOnline(v)).catch(() => {});
    check();
    const t = setInterval(check, 30_000);
    return () => { alive = false; clearInterval(t); };
  }, [peerSignalingId]);
  const [isMeTyping, setIsMeTyping] = useState(false);
  const typingTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const otherTypingTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  // Real typing indicator: tells the other person "typing…" over the chat
  // connection (at most every 3s, "stopped" after 4s idle). Nothing is sent
  // when Typing Indicators is off in Privacy & Safety.
  const lastTypingSentRef = React.useRef(0);
  const sendTyping = (isTyping: boolean) => {
    if (!socket || socket.readyState !== WebSocket.OPEN) return;
    try { socket.send(JSON.stringify({ type: 'typing', isTyping })); } catch { /* ignore */ }
  };
  const handleUserTyping = (_isTyping?: boolean) => {
    if (!useSettingsStore.getState().typingIndicatorsEnabled) return;
    setIsMeTyping(true);
    const now = Date.now();
    if (now - lastTypingSentRef.current > 3000) {
      lastTypingSentRef.current = now;
      sendTyping(true);
    }
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      setIsMeTyping(false);
      lastTypingSentRef.current = 0;
      sendTyping(false);
    }, 4000);
  };
  const [moodSignal, setMoodSignal] = useState<{name: string, mood: string} | null>(null);
  const [reactionToast, setReactionToast] = useState<{name: string, emoji: string, moodEmoji: string, moodLabel: string} | null>(null);
  const [suggestedReplies, setSuggestedReplies] = useState<string[]>([]);

  // Real, live "user-mood-updated" push — the peer's actual current mood,
  // not the old setTimeout-simulated fake flip. Also surfaces the same
  // moodSignal toast that used to fire only from the fake simulation, so a
  // real live mood change stays visually confirmed the same way.
  useEffect(() => {
    const targetUserId = resolvedChat.signalingUserId;
    if (!targetUserId) return;
    return onUserMoodUpdated((userId, newMood) => {
      if (userId !== targetUserId) return;
      setOtherMood((newMood as Mood) || null);
      const moodObj = newMood ? CHAT_MOODS.find(m => m.id === newMood) : null;
      if (moodObj) {
        setMoodSignal({ name: recipientUser.displayName.split(' ')[0], mood: `${moodObj.emoji} ${moodObj.label}` });
        setTimeout(() => setMoodSignal(null), 3000);
      }
    });
  }, [resolvedChat.signalingUserId, recipientUser.displayName]);

  useEffect(() => {
    if (mood) {
      localStorage.setItem('chat_mood', JSON.stringify({ mood, timestamp: Date.now() }));
    } else {
      localStorage.removeItem('chat_mood');
    }
  }, [mood]);
  
  useEffect(() => {
     if (showThemeSelector) setPreviewThemeId(themeId);
  }, [showThemeSelector, themeId]);
  
  const handleApplyTheme = () => {
     setThemeId(previewThemeId);
     localStorage.setItem(`chat_theme_${chatId || 'default'}`, JSON.stringify({
        themeId: previewThemeId,
        energyOn: energyOn
     }));
     window.dispatchEvent(new Event('skrimchat_chat_theme_changed'));
     setShowThemeSelector(false);
  };
  
  const handleEnergyToggle = () => {
      const newVal = !energyOn;
      setEnergyOn(newVal);
      localStorage.setItem(`chat_theme_${chatId || 'default'}`, JSON.stringify({
        themeId: themeId,
        energyOn: newVal
     }));
      window.dispatchEvent(new Event('skrimchat_chat_theme_changed'));
  }

  const energyLevel = useChatEnergy(messages);

  const [replyingTo, setReplyingTo] = useState<Message | null>(null);
  const [editingMessage, setEditingMessage] = useState<{ id: string; text: string } | null>(null);
  // CON-B47: pins are kept as message ids per chat (they survive a reload)
  // and the bar always reads the message's current text.
  const [pinnedIds, setPinnedIdsState] = useState<string[]>(() => (chatId ? getPinnedIds(chatId) : []));
  useEffect(() => { setPinnedIdsState(chatId ? getPinnedIds(chatId) : []); }, [chatId]);
  const togglePinned = (messageId: string) => {
    setPinnedIdsState(prev => {
      const next = prev.includes(messageId) ? prev.filter(id => id !== messageId) : [...prev, messageId];
      if (chatId) setPinnedIds(chatId, next);
      return next;
    });
  };
  // CON-B51: messages deleted on this device only.
  const [deletedIds, setDeletedIds] = useState<Set<string>>(() => (chatId ? getDeletedForMe(chatId) : new Set()));
  useEffect(() => { setDeletedIds(chatId ? getDeletedForMe(chatId) : new Set()); }, [chatId]);
  const deleteForMe = (messageId: string) => {
    if (chatId) markDeletedForMe(chatId, messageId);
    setDeletedIds(prev => new Set(prev).add(messageId));
    setMessages(prev => prev.filter(m => String(m.id) !== messageId));
    togglePinnedOff(messageId);
  };
  const togglePinnedOff = (messageId: string) => {
    setPinnedIdsState(prev => {
      if (!prev.includes(messageId)) return prev;
      const next = prev.filter(id => id !== messageId);
      if (chatId) setPinnedIds(chatId, next);
      return next;
    });
  };
  const [pinnedIndex, setPinnedIndex] = useState(0);
  const [actionMessage, setActionMessage] = useState<Message | null>(null);
  const [reactionSheetMessage, setReactionSheetMessage] = useState<Message | null>(null);
  const [reactionFilter, setReactionFilter] = useState<string | null>(null);
  useEffect(() => { setReactionFilter(null); }, [reactionSheetMessage]);
  const [mediaViewer, setMediaViewer] = useState<any>(null);

  const [bond, setBond] = useState<BondData | null>(null);
  const [showSparkDetail, setShowSparkDetail] = useState(false);
  const [showMilestone, setShowMilestone] = useState<number | null>(null);
  const [showBrokenFlow, setShowBrokenFlow] = useState<number | null>(null);
  // Tracks the last real streak count seen, purely to detect a
  // milestone-crossed or a just-broken flow across refreshStreak() calls —
  // never persisted, never itself the source of truth (that's always the
  // real GET /conversations/:id/streak response).
  const lastKnownStreakCountRef = React.useRef<number | null>(null);
  // /chat/:id reuses this component across ids: a streak reply or send timer for the previous chat must not land on the new one.
  const streakChatIdRef = React.useRef(chatId);
  streakChatIdRef.current = chatId;
  const streakTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const [activeChallengeMessage, setActiveChallengeMessage] = useState<Message | null>(null);

  const [sendRipple, setSendRipple] = useState<{id: string, color: string} | null>(null);
  const [reportTarget, setReportTarget] = useState<{ userId: string; name: string; message: { id: string; text?: string; conversationId?: string } } | null>(null);
  // Round 1 (CON-I06 / CON-I02): fuller chat menu and search inside the chat.
  const [chatSearchOpen, setChatSearchOpen] = useState(false);
  const [chatSearchQuery, setChatSearchQuery] = useState('');
  const [chatSearchIndex, setChatSearchIndex] = useState(-1);
  const [jumpMessageId, setJumpMessageId] = useState<string | null>(null);
  const [showMediaSheet, setShowMediaSheet] = useState(false);
  const [showMuteSheet, setShowMuteSheet] = useState(false);
  const [chatMuted, setChatMuted] = useState(false);
  const [chatMutedUntil, setChatMutedUntil] = useState<string | null>(null);
  const [showBlockConfirm, setShowBlockConfirm] = useState(false);
  // Safety numbers round 2: the Security code sheet (1:1 chats with a real account only).
  const [showSafetyNumber, setShowSafetyNumber] = useState(false);
  const { t: snT } = useSnText();
  const safetyPeerId = !isGroupChat && resolvedChat.signalingUserId ? resolvedChat.signalingUserId : null;
  const { state: safetyState } = useContactKeys(safetyPeerId);
  // Safety numbers round 3: a message to a verified contact was held back.
  const [showSafetyPaused, setShowSafetyPaused] = useState(false);
  useEffect(() => {
    if (!safetyPeerId) return;
    const on = (e: Event) => { if ((e as CustomEvent).detail?.userId === safetyPeerId) setShowSafetyPaused(true); };
    window.addEventListener(SEND_PAUSED_EVENT, on);
    return () => window.removeEventListener(SEND_PAUSED_EVENT, on);
  }, [safetyPeerId]);
  // Safety numbers round 3: "X's security code changed" notices in the chat,
  // for every change the key memory recorded (also ones from while this chat
  // was closed). Each change is shown once.
  useEffect(() => {
    if (!safetyPeerId) return;
    let alive = true;
    const show = () => {
      takeUnshownChanges(safetyPeerId).then((changes) => {
        if (!alive || changes.length === 0) return;
        const name = recipientUser.displayName || 'They';
        const notices = changes.map((c) => ({
          id: `sn_${c.at}_${c.deviceId}`,
          sender: 'them',
          type: 'system',
          notice: 'security',
          text: snT(c.kind === 'keys_replaced' ? 'snNoticeReplaced' : 'snNoticeNew', { name }),
          createdAt: c.at,
          time: formatClock(new Date(c.at)),
        }) as unknown as Message);
        setMessages(prev => {
          let next = prev;
          for (const n of notices) {
            if (next.some(m => m.id === n.id)) continue;
            const idx = next.findIndex(m => typeof m.createdAt === 'number' && m.createdAt > (n.createdAt || 0));
            next = idx === -1 ? [...next, n] : [...next.slice(0, idx), n, ...next.slice(idx)];
          }
          return next;
        });
      }).catch(() => undefined);
    };
    show();
    const on = (e: Event) => { if ((e as CustomEvent).detail?.userId === safetyPeerId) show(); };
    window.addEventListener(CONTACT_KEYS_EVENT, on);
    return () => { alive = false; window.removeEventListener(CONTACT_KEYS_EVENT, on); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [safetyPeerId]);
  const [blockBusy, setBlockBusy] = useState(false);
  const [reportPersonOpen, setReportPersonOpen] = useState(false);
  const [groupSettings, setGroupSettings] = useState<{ slowModeCooldown: number; disappearingTTL: number }>({ slowModeCooldown: 0, disappearingTTL: 0 });
  const [showGroupSettings, setShowGroupSettings] = useState(false);
  const [showForwardSheet, setShowForwardSheet] = useState(false);
  const [forwardMessage, setForwardMessage] = useState<Message | null>(null);
  // Real people you chat with 1:1 (the Forward list used to be five made-up names).
  const [forwardTargets, setForwardTargets] = useState<ConversationSummary[] | null>(null);
  const [forwardState, setForwardState] = useState<Record<string, 'sending' | 'sent' | 'failed'>>({});
  const [showContactPicker, setShowContactPicker] = useState(false);
  // Real people you chat with (it used to be three made-up contacts).
  const [shareableContacts, setShareableContacts] = useState<{ userId: string; displayName: string; handle: string; avatar: string }[] | null>(null);
  const [shareableContactsFailed, setShareableContactsFailed] = useState(false);
  const [contactQuery, setContactQuery] = useState('');
  useEffect(() => {
    if (!showContactPicker) return;
    let alive = true;
    setShareableContactsFailed(false);
    listConversations()
      .then((list) => {
        if (!alive) return;
        const seen = new Set<string>();
        const people = list
          .flatMap((c) => c.participants)
          .filter((p) => p.username && p.userId !== peerSignalingId && !seen.has(p.userId) && seen.add(p.userId))
          .map((p) => ({ userId: p.userId, displayName: p.displayName || `@${p.username}`, handle: p.username as string, avatar: p.avatarUrl || '' }));
        setShareableContacts(people);
      })
      .catch(() => { if (alive) { setShareableContactsFailed(true); setShareableContacts([]); } });
    return () => { alive = false; };
  }, [showContactPicker, peerSignalingId]);
  const [showPollCreator, setShowPollCreator] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState(['', '']);

  // Phase 4b: secret vault / per-chat lock. Re-render on vault unlock/lock
  // and on the locked-chats set changing, so this screen reacts even
  // though the underlying state lives outside React (chatLock.ts).
  const [vaultTick, setVaultTick] = useState(0);
  useEffect(() => {
    const bump = () => setVaultTick(t => t + 1);
    window.addEventListener('skrimchat_vault_unlocked', bump);
    window.addEventListener('skrimchat_vault_locked', bump);
    window.addEventListener('skrimchat_locked_chats_changed', bump);
    return () => {
      window.removeEventListener('skrimchat_vault_unlocked', bump);
      window.removeEventListener('skrimchat_vault_locked', bump);
      window.removeEventListener('skrimchat_locked_chats_changed', bump);
    };
  }, []);
  void vaultTick;
  // Low round 2 (CON-B66): every chat sheet closes with Escape.
  useEscapeKey(showGamePicker, () => setShowGamePicker(false));
  useEscapeKey(!!reactionSheetMessage, () => setReactionSheetMessage(null));
  useEscapeKey(showContactPicker, () => setShowContactPicker(false));
  useEscapeKey(showPollCreator, () => setShowPollCreator(false));
  useEscapeKey(showThemeSelector, () => setShowThemeSelector(false));
  useEscapeKey(showForwardSheet, () => setShowForwardSheet(false));

  // Phase 4d: scheduled/delayed send + offline queue. Re-render whenever
  // the outbox changes (enqueue, cancel, edit, or a flush/fire removing an
  // item) — same reactivity pattern as vaultTick above, since the outbox
  // itself lives outside React state (messageOutbox.ts).
  const [outboxTick, setOutboxTick] = useState(0);
  useEffect(() => {
    const bump = () => setOutboxTick(t => t + 1);
    window.addEventListener(MESSAGE_OUTBOX_CHANGED_EVENT, bump);
    return () => window.removeEventListener(MESSAGE_OUTBOX_CHANGED_EVENT, bump);
  }, []);
  const scheduledItems = chatId
    ? getOutboxForChat(chatId).filter(i => i.kind === 'scheduled').sort((a, b) => (a.scheduledFor || 0) - (b.scheduledFor || 0))
    : [];
  const [scheduleDraft, setScheduleDraft] = useState<{ text: string; viewOnce: boolean } | null>(null);
  const [editingScheduledId, setEditingScheduledId] = useState<string | null>(null);

  const handleScheduleSend = (text: string, viewOnce?: boolean) => {
    setScheduleDraft({ text, viewOnce: !!viewOnce });
  };

  // Fires due scheduled messages while this chat is open (see CLAUDE.md
  // Phase 4d notes: firing is chat-scoped — a scheduled send needs a live
  // socket to THIS specific room, and there's no service worker/background
  // wake mechanism in this app, so a message due while the user is
  // elsewhere simply fires as soon as they next open this chat).
  useEffect(() => {
    if (!chatId) return;
    const interval = setInterval(() => {
      (async () => {
        const due = getOutboxForChat(chatId)
          .filter(i => i.kind === 'scheduled' && (i.scheduledFor || 0) <= Date.now())
          .sort((a, b) => (a.scheduledFor || 0) - (b.scheduledFor || 0));
        for (const item of due) {
          // Re-check the item still exists — a user cancel/edit could have
          // raced with this tick between reads.
          const stillThere = getOutboxForChat(chatId).find(i => i.id === item.id);
          if (!stillThere) continue;
          // CON-B60: claim it so a second tab doesn't send it too, and only
          // take it off the list once it was sent or moved to the offline queue.
          if (!claimOutboxItem(item.id)) continue;
          try {
            await sendQueuedMessage(stillThere);
            removeOutboxItem(item.id);
          } catch {
            // Left in place; the next tick tries again.
          } finally {
            releaseOutboxClaim(item.id);
          }
        }
      })();
    }, 1000);
    return () => clearInterval(interval);
  }, [chatId, socket]);

  // Phase 4e: read-receipt controls. Global default lives in
  // settingsStore.ts; per-chat overrides live in readReceiptSettings.ts
  // (localStorage, same pattern as chatLock.ts/chatFolders.ts). This
  // toggle is entirely client-side — the "seen" signal below is something
  // THIS device chooses to send or not; there's nothing for the signaling
  // server to suppress, since it never originates or requires one.
  const globalReadReceiptsEnabled = useSettingsStore(s => s.readReceiptsEnabled);
  const [readReceiptOverrideTick, setReadReceiptOverrideTick] = useState(0);
  useEffect(() => {
    const bump = () => setReadReceiptOverrideTick(t => t + 1);
    window.addEventListener(READ_RECEIPT_OVERRIDES_CHANGED_EVENT, bump);
    return () => window.removeEventListener(READ_RECEIPT_OVERRIDES_CHANGED_EVENT, bump);
  }, []);
  const readReceiptsEnabledForThisChat = isReadReceiptsEnabledForChat(chatId, globalReadReceiptsEnabled);

  const handleToggleReadReceiptsForChat = () => {
    if (!chatId) return;
    setChatReadReceiptOverride(chatId, !readReceiptsEnabledForThisChat);
  };

  // Sends a REAL "message-read" notification for each incoming message
  // from "them" that this device has actually displayed — through the
  // SAME 1:1 encrypted per-room relay as view-once-opened/message-recall/
  // message-edit (Phase 4b/4d precedent), gated by the toggle above.
  // Distinct from the pre-existing status-progression demo timers in
  // handleSendMessage, which simulate the PEER reading OUR OWN messages
  // and are left untouched (existing UX). This only fires while the tab
  // is actually visible, mirroring real "seen" semantics.
  const notifiedReadIdsRef = React.useRef<Set<string>>(new Set());
  // SET-B16: start from what this device already sent for this chat.
  const notifiedReadChatRef = React.useRef<string | null>(null);
  if (chatId && notifiedReadChatRef.current !== chatId) {
    notifiedReadChatRef.current = chatId;
    notifiedReadIdsRef.current = loadSentReadIds(chatId);
  }

  // A tab that was hidden when messages arrived gets no chance to notify
  // via the effect below (it bails out while document.hidden) — this tick
  // gives that effect a reason to re-run and catch up once the tab is
  // visible again, even though `messages` itself didn't change.
  const [visibilityTick, setVisibilityTick] = useState(0);
  useEffect(() => {
    const handleVisibility = () => {
      if (!document.hidden) setVisibilityTick(t => t + 1);
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  useEffect(() => {
    if (!chatId || isGroupChat) return;
    if (!readReceiptsEnabledForThisChat) return;
    if (lockedUntilPin) return;
    if (document.hidden) return;
    if (!socket || socket.readyState !== WebSocket.OPEN) return;

    const toNotify = messages.filter(m =>
      m.sender === 'them' &&
      !m.recalled &&
      !(m as any).viewOnce &&
      !notifiedReadIdsRef.current.has(m.id)
    );
    if (toNotify.length === 0) return;
    // One receipt for everything newly seen, not one per message: opening a
    // chat with many unread messages used to send a burst of receipts that
    // ran into the server's send limit, so later ones were dropped.
    // `messageId` is the newest one (what older app versions read);
    // `messageIds` lists them all (at most the last 200).
    const ids = toNotify.slice(-200).map(m => m.id);
    // Mark immediately (before the await) so an overlapping effect run or
    // visibilitychange firing never sends a duplicate receipt.
    for (const m of toNotify) notifiedReadIdsRef.current.add(m.id);
    const readAt = Date.now();
    // Phase 6: fans out to the peer's active devices AND this account's
    // own other active devices — see broadcastEncryptedEnvelope's doc
    // comment for why every encrypted send now does this. It resolves to
    // false (never rejects) if every target failed, so check the result
    // rather than relying on a catch.
    broadcastEncryptedEnvelope(socket, "message-read", JSON.stringify({ messageId: ids[ids.length - 1], messageIds: ids, readAt })).then(ok => {
      if (!ok) {
        console.error('[E2E] Failed to send read receipt for', ids.length, 'messages');
        for (const m of toNotify) notifiedReadIdsRef.current.delete(m.id); // allow retry next trigger
        return;
      }
      saveSentReadIds(chatId, notifiedReadIdsRef.current);
    });
  }, [chatId, isGroupChat, readReceiptsEnabledForThisChat, messages, socket, peerUserId, visibilityTick, lockedUntilPin]);

  // Group "seen by": when this chat is on screen, tell the group (encrypted,
  // silent) the time of the newest message from others that we've seen.
  // At most one notice every few seconds, only when it moved forward.
  const lastGroupReadSentRef = React.useRef(0);
  useEffect(() => {
    if (!isRealGroup || !readReceiptsEnabledForThisChat || document.hidden) return;
    if (!socket || socket.readyState !== WebSocket.OPEN) return;
    const newest = messages.reduce((t, m) => (m.sender === 'them' && (m as any).type !== 'system' && typeof m.createdAt === 'number' && m.createdAt > t ? m.createdAt : t), 0);
    if (!newest || newest <= lastGroupReadSentRef.current) return;
    const timer = setTimeout(() => {
      if (newest <= lastGroupReadSentRef.current) return;
      lastGroupReadSentRef.current = newest;
      sendGroupInner(socket, 'group-read', JSON.stringify({ upTo: newest }), {}).then(ok => {
        if (!ok) lastGroupReadSentRef.current = 0; // retry on the next change
      });
    }, 2500);
    return () => clearTimeout(timer);
  }, [isRealGroup, readReceiptsEnabledForThisChat, messages, socket, visibilityTick]);

  // My group messages: "read" once every other member has seen them, plus
  // the names of who has (shown in the message's menu).
  const pinnedMessages = React.useMemo(
    () => pinnedIds
      .map(id => messages.find(m => String(m.id) === id))
      .filter((m): m is Message => !!m && !(m as any).recalled && !deletedIds.has(String(m.id))),
    [pinnedIds, messages, deletedIds],
  );

  // Round 5 (CALL-I09): warm up the call screens so a call from this chat opens at once.
  useEffect(() => { preloadCallScreens(); }, []);
  // Round 5 (CALL-I05): this chat's calls, kept on this phone, shown among the messages.
  const [callLogTick, setCallLogTick] = useState(0);
  useEffect(() => {
    const bump = () => setCallLogTick(t => t + 1);
    window.addEventListener('skrim-call-log', bump);
    return () => window.removeEventListener('skrim-call-log', bump);
  }, []);
  const callRows = React.useMemo(
    () => (isGroupChat ? [] : callLogNotices(callsWith([chatId, resolvedChat.signalingUserId]))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isGroupChat, chatId, resolvedChat.signalingUserId, callLogTick],
  );

  const displayMessages = React.useMemo(() => {
    let visible = deletedIds.size ? messages.filter(m => !deletedIds.has(String(m.id))) : messages;
    if (callRows.length) visible = mergeByTime(visible as any[], callRows as any[]) as typeof visible;
    // Low round 3 (CON-B97): after you leave or are removed and are added back,
    // show only what happened since you came back. Older messages stay saved on
    // this device; they're just not shown in the re-joined chat.
    const rejoinAt = isRealGroup ? groupRejoinedAt(visible, myUserId) : 0;
    if (rejoinAt) visible = visible.filter(m => typeof m.createdAt !== 'number' || m.createdAt >= rejoinAt);
    return withGroupSeenBy(visible);
  }, [messages, deletedIds, groupReads, isRealGroup, chatId, myUserId, callRows]);

  // CON-I02: matches for the in-chat search, oldest first.
  const chatSearchMatches = React.useMemo(
    () => (chatSearchOpen ? findMessageMatches(displayMessages as any[], chatSearchQuery) : []),
    [chatSearchOpen, chatSearchQuery, displayMessages],
  );
  useEffect(() => {
    // New words: start from the newest match, like other chat apps.
    setChatSearchIndex(chatSearchMatches.length ? chatSearchMatches.length - 1 : -1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatSearchQuery, chatSearchOpen]);
  useEffect(() => {
    if (chatSearchIndex >= chatSearchMatches.length) setChatSearchIndex(chatSearchMatches.length - 1);
  }, [chatSearchMatches.length, chatSearchIndex]);
  const highlightMessageId = chatSearchOpen && chatSearchIndex >= 0 ? chatSearchMatches[chatSearchIndex] : jumpMessageId;
  useEffect(() => {
    if (!jumpMessageId) return;
    const t = setTimeout(() => setJumpMessageId(null), 2500);
    return () => clearTimeout(t);
  }, [jumpMessageId]);
  // Opening a chat from a chat-list search hit (?q=…) starts the search here.
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const q = params.get('q');
    if (q && q.trim().length >= 2) { setChatSearchQuery(q.slice(0, 100)); setChatSearchOpen(true); }
    else if (params.get('search') === '1') setChatSearchOpen(true); // Group Info's Search button
    // CON-I30: Group Info's gallery opens the chat at the message.
    const jump = params.get('jump');
    if (jump) setJumpMessageId(jump.slice(0, 120));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatId]);
  // Your own mute for this chat (saved on the server).
  const prefsChatId = isGroupChat ? (isRealGroup ? chatId : null) : (resolvedChat.signalingUserId ? chatId : null);
  useEffect(() => {
    let active = true;
    if (!prefsChatId) return;
    getChatPrefs(prefsChatId).then(p => { if (active) { setChatMuted(p.muted); setChatMutedUntil(p.mutedUntil ?? null); } }).catch(() => {});
    return () => { active = false; };
  }, [prefsChatId]);
  const applyChatMute = async (muted: boolean, hours?: number) => {
    setShowMuteSheet(false);
    if (!prefsChatId) { window.dispatchEvent(new CustomEvent('skrimchat_toast', { detail: "This chat can't be muted yet" })); return; }
    try {
      const p = await setChatPrefs(prefsChatId, muted ? { muted: true, ...(hours ? { muteForHours: hours } : {}) } : { muted: false });
      setChatMuted(p.muted);
      setChatMutedUntil(p.mutedUntil ?? null);
      window.dispatchEvent(new CustomEvent('skrimchat_toast', { detail: !p.muted ? '🔔 Unmuted' : hours ? `🔕 Muted for ${hours === 8 ? '8 hours' : '1 week'}` : '🔕 Muted' }));
    } catch (e: any) {
      window.dispatchEvent(new CustomEvent('skrimchat_toast', { detail: `⚠️ ${e?.message || "Couldn't change the mute"}` }));
    }
  };
  // CON-I23: starred messages (kept on this phone).
  const [starredList, setStarredList] = useState<StarredMessage[]>(() => readStarred());
  useEffect(() => {
    const sync = () => setStarredList(readStarred());
    window.addEventListener(STARRED_EVENT, sync);
    return () => window.removeEventListener(STARRED_EVENT, sync);
  }, []);
  const chatStarred = React.useMemo(() => (chatId ? starredForChat(chatId, starredList) : []), [chatId, starredList]);
  const starredIds = React.useMemo(() => chatStarred.map(s => s.messageId), [chatStarred]);
  const [showStarredSheet, setShowStarredSheet] = useState(false);
  // CON-I21: running score with this friend, shown on game results (1:1 only).
  const challengeTallyLine = React.useMemo(() => {
    if (isGroupChat) return undefined;
    const t = challengeTally(messages as any);
    return t.me + t.them + t.ties > 0 ? tallyText(t, recipientUser.displayName || 'Friend') : undefined;
  }, [messages, isGroupChat, recipientUser.displayName]);
  // CON-I22: note when each of my messages was sent, delivered and read.
  useEffect(() => { recordMessageTimes(messages as any); }, [messages]);
  // CON-I22: Message info sheet.
  const [infoMessage, setInfoMessage] = useState<Message | null>(null);
  // CON-I10: the full reaction picker behind "+".
  const [showFullReactions, setShowFullReactions] = useState(false);
  const fullReactionList = React.useMemo(
    () => (showFullReactions ? reactionPickerOrder([...QUICK_REACTIONS, ...EMOJI_LIST], readRecentReactions()) : []),
    [showFullReactions],
  );
  const reactFromMenu = (messageId: string, emoji: string) => {
    noteRecentReaction(emoji);
    setShowFullReactions(false);
    handleReact(messageId, emoji);
  };
  const handleToggleStar = (m: Message) => {
    if (!chatId) return;
    const senderName = m.sender === 'me'
      ? 'You'
      : isRealGroup
        ? resolveGroupSenderDisplay(chatId, String((m as any).senderId || '')).senderName
        : (recipientUser.displayName || recipientUser.username || 'Friend');
    const nowStarred = toggleStarred({
      chatId,
      messageId: String(m.id),
      chatName: recipientUser.displayName || 'Chat',
      senderName,
      preview: starPreview(m),
      sentAt: typeof m.createdAt === 'number' ? m.createdAt : undefined,
    });
    flashToast(nowStarred ? '⭐ Starred' : 'Removed from starred');
  };

  // Connect & Veil round 8: highlights both people in a 1:1 chat see. Each
  // change goes to the other person as an end-to-end encrypted event.
  const [highlights, setHighlights] = useState<ChatHighlight[]>(() => (chatId ? readHighlights(chatId) : []));
  useEffect(() => {
    setHighlights(chatId ? readHighlights(chatId) : []);
    const sync = (e: Event) => { const d = (e as CustomEvent).detail; if (!d || d.chatId === chatId) setHighlights(chatId ? readHighlights(chatId) : []); };
    window.addEventListener(HIGHLIGHTS_EVENT, sync);
    return () => window.removeEventListener(HIGHLIGHTS_EVENT, sync);
  }, [chatId]);
  const highlightIds = React.useMemo(() => new Set(highlights.map(h => h.messageId)), [highlights]);
  const [showHighlightsSheet, setShowHighlightsSheet] = useState(false);
  // Connect & Veil round 9: the chat's shared album (1:1 only). Photos are
  // encrypted before upload; adds/removes go to the other person as end-to-end
  // encrypted events.
  const [album, setAlbum] = useState<AlbumPhoto[]>(() => (chatId ? readAlbum(chatId) : []));
  useEffect(() => {
    setAlbum(chatId ? readAlbum(chatId) : []);
    const sync = (e: Event) => { const d = (e as CustomEvent).detail; if (!d || d.chatId === chatId) setAlbum(chatId ? readAlbum(chatId) : []); };
    window.addEventListener(ALBUM_EVENT, sync);
    return () => window.removeEventListener(ALBUM_EVENT, sync);
  }, [chatId]);
  const [showAlbumSheet, setShowAlbumSheet] = useState(false);
  const [albumBusy, setAlbumBusy] = useState(false);
  const sendAlbumEvent = (ev: AlbumEvent): boolean => {
    if (!chatId) return false;
    if (!socket || socket.readyState !== WebSocket.OPEN) { flashToast("You're offline. Try again in a moment."); return false; }
    saveAlbumEvent(chatId, ev, 'me');
    broadcastEncryptedEnvelope(socket, 'live-chat-attachment', JSON.stringify(ev), { id: `al_${Date.now()}_${Math.floor(Math.random() * 1e6)}`, silent: true }).then(ok => {
      if (!ok) flashToast("Couldn't share that with the other person. Try again.");
    });
    return true;
  };
  const addFileToAlbum = async (file: File) => {
    setAlbumBusy(true);
    try {
      const photo = await uploadAlbumPhoto(file);
      if (sendAlbumEvent({ kind: 'attachment', attachmentType: 'album', action: 'add', photoId: newAlbumPhotoId(), photo })) flashToast('Added to the shared album');
    } catch (err: any) {
      flashToast(err?.message || "Couldn't add the photo. Try again.");
    } finally {
      setAlbumBusy(false);
    }
  };
  /** "Add to album" on a photo already in the chat (reuses its encrypted file). */
  const addMessageToAlbum = (m: Message) => {
    const ref = getAttachmentRef(m);
    if (!ref?.cdnUrl || !ref.fileKeyB64 || !ref.fileIvB64 || !isTrustedMediaUrl(ref.cdnUrl)) { flashToast("This photo can't go in the album."); return; }
    if (sendAlbumEvent({ kind: 'attachment', attachmentType: 'album', action: 'add', photoId: `msg_${String(m.id).slice(0, 80)}`, photo: { url: ref.cdnUrl, keyB64: ref.fileKeyB64, ivB64: ref.fileIvB64, mimeType: ref.mimeType || 'image/jpeg' } })) flashToast('Added to the shared album');
  };
  const canHighlight = !isGroupChat && !!resolvedChat.signalingUserId;
  const handleToggleHighlight = (m: Message) => {
    if (!chatId || !canHighlight) return;
    if (!socket || socket.readyState !== WebSocket.OPEN) { flashToast("You're offline. Try again in a moment."); return; }
    const id = String(m.id);
    const ev = buildHighlightEvent(highlightIds.has(id) ? 'remove' : 'add', id, starPreview(m));
    saveHighlightChange(chatId, ev, 'me');
    flashToast(ev.action === 'add' ? '✨ Added to highlights' : 'Removed from highlights');
    broadcastEncryptedEnvelope(socket, 'live-chat-attachment', JSON.stringify(ev), { id: `hl_${Date.now()}_${Math.floor(Math.random() * 1e6)}`, silent: true }).then(ok => {
      if (!ok) flashToast("Couldn't share that with the other person. Try again.");
    });
  };

  // CON-I38: on a wide screen, Group info opens as a glass panel beside the chat.
  const [showGroupPanel, setShowGroupPanel] = useState(false);
  const openProfileOrInfo = () => {
    if (isGroupChat && isRealGroup && chatId && typeof window !== 'undefined' && window.matchMedia?.('(min-width: 1024px)').matches) { setShowGroupPanel(true); return; }
    if (isGroupChat) navigate(`/group/info?id=${chatId}`);
    else if (recipientUser.username) navigate(`/profile/${recipientUser.username}`);
  };
  // Connect & Veil round 1: chat lock moved to Veil. "Start a Veil chat"
  // opens Veil; after unlock, the invite sheet is already searching for
  // this person. (Old Connect history stays here; a Veil chat is a new,
  // separate chat.) Declared before chatMenuItems, which uses it while rendering.
  const startVeilChat = () => {
    requestOpenInviteAfterUnlock(recipientUser.username || undefined);
    navigate('/veil');
  };
  const chatMenuItems: ChatMenuItem[] = [
    { id: 'profile', label: isGroupChat ? 'Group info' : 'View profile', icon: isGroupChat ? <UsersIcon size={18} className="text-[#00F0FF]" aria-hidden /> : <UserIcon size={18} className="text-[#00F0FF]" aria-hidden />, onClick: openProfileOrInfo },
    { id: 'search', label: 'Search in chat', icon: <SearchIcon size={18} className="text-[#00F0FF]" aria-hidden />, onClick: () => setChatSearchOpen(true) },
    { id: 'mute', label: chatMuted ? 'Muted' : 'Mute notifications', hint: chatMuted ? 'Change' : undefined, icon: <BellOff size={18} className="text-[#00F0FF]" aria-hidden />, onClick: () => setShowMuteSheet(true) },
    { id: 'media', label: 'Media, links & docs', icon: <ImageIcon size={18} className="text-[#00F0FF]" aria-hidden />, onClick: () => setShowMediaSheet(true) },
    ...(canHighlight ? [
      { id: 'album', label: 'Shared album', hint: album.length ? String(album.length) : undefined, icon: <Images size={18} className="text-[#00F0FF]" aria-hidden />, onClick: () => setShowAlbumSheet(true) },
      { id: 'highlights', label: 'Highlights', hint: highlights.length ? String(highlights.length) : undefined, icon: <Sparkles size={18} className="text-[#00F0FF]" aria-hidden />, onClick: () => setShowHighlightsSheet(true) },
    ] as ChatMenuItem[] : []),
    { id: 'starred', label: 'Starred messages', hint: chatStarred.length ? String(chatStarred.length) : undefined, icon: <Star size={18} className="text-[#00F0FF]" aria-hidden />, onClick: () => setShowStarredSheet(true) },
    ...(!isGroupChat && resolvedChat.signalingUserId ? [
      { id: 'start-veil', label: 'Start a Veil chat', icon: <Lock size={18} className="text-[#00F0FF]" aria-hidden />, onClick: startVeilChat },
    ] as ChatMenuItem[] : []),
    ...(safetyPeerId ? [
      { id: 'security-code', label: snT('snMenu'), hint: safetyState === 'verified' ? snT('snVerified') : undefined, icon: <ShieldCheck size={18} className="text-[#00F0FF]" aria-hidden />, onClick: () => setShowSafetyNumber(true) },
    ] as ChatMenuItem[] : []),
    ...(!isGroupChat && resolvedChat.signalingUserId ? [
      { id: 'block', label: 'Block', danger: true, icon: <Ban size={18} aria-hidden />, onClick: () => setShowBlockConfirm(true) },
      { id: 'report', label: 'Report', danger: true, icon: <Flag size={18} aria-hidden />, onClick: () => setReportPersonOpen(true) },
    ] as ChatMenuItem[] : []),
  ];

  function withGroupSeenBy(messages: Message[]): Message[] {
    if (!isRealGroup || !chatId) return messages;
    const roster = getCachedGroupMembers(chatId) || [];
    const others = roster.map(r => r.userId).filter(u => u !== myUserId);
    if (!others.length) return messages;
    return messages.map(m => {
      if (m.sender !== 'me' || typeof m.createdAt !== 'number' || (m as any).type === 'system') return m;
      const seenBy = others.filter(u => (groupReads[u] || 0) >= (m.createdAt as number));
      if (!seenBy.length) return m;
      return { ...m, seenBy, ...(seenBy.length === others.length ? { status: 'read' } : {}) } as Message;
    });
  }


  useEffect(() => {

    const handleOpenMediaViewer = (e: any) => {
      const msg = e.detail;
      setMediaViewer(msg);
      if (msg.viewOnce && !msg.viewOnceOpened && msg.sender !== 'me') {
        const openedAt = Date.now();
        // Phase 4b: actually purge the decrypted content this time, not
        // just flip a flag — "opened" must mean permanently inaccessible
        // on THIS device, not merely hidden by the UI (see MessageBubble's
        // locked-card rendering, which never reveals content once this
        // flag flips regardless of what's left in state).
        setMessages(prev => prev.map(m => {
          if (m.id !== msg.id) return m;
          let consumed: any = { ...m, viewOnceOpened: true };
          if (m.type === 'text') consumed.text = undefined;
          // Phase 5: also revokes the local decrypted blob: URL (not just
          // clearing the field) — "opened" should mean the decrypted bytes
          // are no longer trivially re-accessible from this device's
          // browser either, not just that the UI won't re-render them.
          else if (m.type === 'photo' || m.type === 'video') consumed = purgeAttachmentContent(consumed);
          return consumed;
        }));

        // Let the sender's own device/UI learn this was opened, AND (Phase
        // 6) let this account's own OTHER devices know too, so a copy of
        // this same view-once message sitting on one of them gets purged
        // for real instead of staying separately viewable there — both via
        // broadcastEncryptedEnvelope's per-device fan-out over the same
        // generic per-room relay Phase 3/4a's live-chat-message/
        // message-recall already use (no signaling repo change needed).
        // Group chats stay local-only, same Phase 3 boundary.
        if (isRealGroup && socket && socket.readyState === WebSocket.OPEN && msg.senderId) {
          // Groups: tell only the sender (and this account's other devices).
          sendGroupInner(socket, "view-once-opened", JSON.stringify({ messageId: msg.id, openedAt }), {}, [msg.senderId, myUserId]).then(ok => {
            if (!ok) console.error('[E2E] Failed to tell the sender a view-once message was opened');
          });
        } else if (!isGroupChat && socket && socket.readyState === WebSocket.OPEN) {
          broadcastEncryptedEnvelope(socket, "view-once-opened", JSON.stringify({ messageId: msg.id, openedAt })).then(ok => {
            if (!ok) console.error('[E2E] Failed to notify other devices that a view-once message was opened');
          });
        }
      }
    };
    window.addEventListener('open-media-viewer', handleOpenMediaViewer as EventListener);
    return () => window.removeEventListener('open-media-viewer', handleOpenMediaViewer as EventListener);
  }, [socket, isGroupChat, isRealGroup, peerUserId]);

  // Disappearing messages: expire messages when TTL is set
  useEffect(() => {
    if (groupSettings.disappearingTTL === 0) return;
    const interval = setInterval(() => {
      setMessages(prev => prev.filter(m => !m.expiresAt || m.expiresAt > Date.now()));
    }, 5000);
    return () => clearInterval(interval);
  }, [groupSettings.disappearingTTL]);
  
  // Connect real-features pass: real streak, replacing bondEngine.ts's
  // localStorage-driven simulation. Only meaningful for a real 1:1
  // conversation (`GET /conversations/:id/streak` reads a real
  // `conversations` row) — a mock/legacy chatId simply shows no flame,
  // rather than a fabricated number.
  const MILESTONES = [3, 7, 14, 30, 60, 100, 365];
  const refreshStreak = React.useCallback(async () => {
    if (!chatId || isGroupChat || !isRealConversationId(chatId)) return;
    try {
      const summary = await getConversationStreak(chatId);
      if (streakChatIdRef.current !== chatId) return;
      const prevCount = lastKnownStreakCountRef.current;
      if (prevCount !== null && prevCount > 1 && summary.currentStreakDays <= 1 && summary.currentStreakDays < prevCount) {
        setShowBrokenFlow(summary.bestStreakDays);
      } else if (prevCount !== null && summary.currentStreakDays > prevCount && MILESTONES.includes(summary.currentStreakDays)) {
        setShowMilestone(summary.currentStreakDays);
      }
      lastKnownStreakCountRef.current = summary.currentStreakDays;
      // Calendar-date math in UTC so the device's own timezone can't shift the day.
      let startDate = '';
      if (summary.lastActivityDate && summary.currentStreakDays > 0) {
        const d = new Date(`${summary.lastActivityDate}T00:00:00Z`);
        d.setUTCDate(d.getUTCDate() - (summary.currentStreakDays - 1));
        startDate = d.toISOString().slice(0, 10);
      }
      setBond({
        count: summary.currentStreakDays,
        bestBond: summary.bestStreakDays,
        atRisk: summary.isAtRisk,
        doneToday: summary.doneToday,
        lastDate: summary.lastActivityDate ?? '',
        startDate,
        freezesLeft: 0,
        isFrozen: false,
      });
    } catch (err) {
      console.warn('[Streak] Failed to fetch conversation streak:', err);
    }
  }, [chatId, isGroupChat]);

  useEffect(() => {
    lastKnownStreakCountRef.current = null;
    setBond(null);
    refreshStreak();
    return () => {
      if (streakTimerRef.current) clearTimeout(streakTimerRef.current);
      streakTimerRef.current = null;
    };
  }, [refreshStreak]);

  // Retained name for every existing call site below (photo/video/file/
  // voice/gif/sticker/song/text sends) — refetches the real streak shortly
  // after a send, giving the server's own recordConversationActivity
  // (fired from server.ts's message handlers) time to land before reading
  // it back, rather than a WS push (none exists for this endpoint).
  const triggerBondUpdate = () => {
    if (streakTimerRef.current) clearTimeout(streakTimerRef.current);
    streakTimerRef.current = setTimeout(() => { streakTimerRef.current = null; refreshStreak(); }, 700);
  };

  const executeSendRipple = () => {
     let color = 'white';
     if (mood) {
         const obj = CHAT_MOODS.find(m => m.id === mood);
         if (obj) color = obj.bubbleGradient[0];
     } else {
         const tobj = CHAT_THEMES.find(t => t.id === themeId);
         if (tobj) color = tobj.orbs[0];
     }
     setSendRipple({ id: Date.now().toString(), color });
     setTimeout(() => setSendRipple(null), 600);
  }

  const handleSetMood = (newMood: Mood) => {
    setMood(newMood);
    // Real PATCH /users/me/mood — fires a live "user-mood-updated" push to
    // every OTHER user sharing a conversation with this account (see
    // onUserMoodUpdated above for how the peer's side reflects it live).
    // There is no server-side "clear mood" — the schema requires a
    // non-empty string — so clearing (newMood === null) only updates this
    // device's own local UI, matching the endpoint's real capability.
    if (newMood) {
      updateMyMood(newMood).catch(err => console.warn('[Mood] Failed to update mood on server:', err));
    }
  };

  // Persist messages to localStorage on every change
  React.useEffect(() => {
    try {
      const chatId = window.location.pathname.split('/chat/')[1] || 'default';
      // CON-B51: also save an empty list after "Delete for me" removed the
      // last message, so it doesn't come back on reload.
      if (messages.length > 0 || deletedIds.size > 0) {
        // Keep last 100 messages only
        const toStore = messages.filter(m => !deletedIds.has(String(m.id))).slice(-100).map(m => (m as any).createdAt ? m : { ...m, createdAt: Date.now() });
        // Group Info keeps its own list of announcements & polls so they
        // don't disappear once they scroll out of the last 100 messages.
        if (chatId.startsWith('gconv-')) rememberGroupItems(chatId, messages);
        localStorage.setItem(`skrimchat_messages_${chatId}`, JSON.stringify(toStore));
      }
    } catch (e) {}
  }, [messages, deletedIds]);

  // Show quick-reply suggestions whenever the conversation is waiting on
  // a reply from "me" — i.e. the most recent message is text from them.
  useEffect(() => {
    const last = messages[messages.length - 1];
    if (last && last.sender === 'them' && last.type === 'text' && last.text && !last.viewOnce && !last.recalled) {
      setSuggestedReplies(getSmartReplies(last.text, mood || 'default'));
    } else {
      setSuggestedReplies([]);
    }
  }, [messages, mood]);

  // Medium round 12 (JRN-B35): a Vyapora enquiry or quote the person just
  // wrote and sent arrives with `autoSendMessage`, and goes into this chat as
  // their first message (end-to-end encrypted like any other). If the chat
  // can't be reached, the words wait in the message box instead.
  const autoSendMessage = (location.state as any)?.autoSendMessage as string | undefined;
  const autoSentRef = React.useRef(false);
  const [autoSendTick, setAutoSendTick] = useState(0);
  const [autoSendFallback, setAutoSendFallback] = useState<string | null>(null);
  useEffect(() => {
    if (!autoSendMessage || autoSentRef.current) return;
    const ready = !isGroupChat && !!resolvedChat.signalingUserId && !!socket && socket.readyState === WebSocket.OPEN;
    if (!ready && autoSendTick < 16) {
      const t = window.setTimeout(() => setAutoSendTick((n) => n + 1), 500);
      return () => window.clearTimeout(t);
    }
    autoSentRef.current = true;
    navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
    if (!isGroupChat && resolvedChat.signalingUserId) handleSendMessage(autoSendMessage);
    else setAutoSendFallback(autoSendMessage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoSendMessage, autoSendTick, socket, resolvedChat.signalingUserId]);

  const handleSendMessage = (text: string, isPulsed: boolean = false, viewOnce: boolean = false) => {
    const online = !!(socket && socket.readyState === WebSocket.OPEN);
    // CON-I27: who was @mentioned (real groups only; ids go to the server, never the text).
    const mentionIds = isRealGroup ? extractMentionIds(text, mentionCandidates) : [];
    const mentionNames = mentionCandidates.filter(c => mentionIds.includes(c.id)).map(c => c.name);

    const newMessage: Message = {
      id: Date.now().toString() + "_" + Math.floor(Math.random() * 1000000),
      sender: 'me',
      text,
      time: formatClock(new Date()),
      createdAt: Date.now(),
      type: 'text',
      mood: mood || undefined,
      // Phase 4d: if the socket isn't open right now, this message goes
      // straight into the offline queue instead of the old behavior of
      // silently staying stuck at 'sending' forever.
      status: online ? 'sending' : 'queued',
      isPulsed,
      replyTo: replyingTo ? {
        id: replyingTo.id,
        senderName: replyingTo.sender === 'me' ? 'You' : recipientUser.displayName,
        text: replyingTo.type === 'text' ? replyingTo.text : 'Attachment'
      } : undefined,
      ...(viewOnce ? { viewOnce: true, viewOnceOpened: false } : {}),
      ...(mentionNames.length ? { mentionNames } : {})
    } as Message;

    setMessages(prev => [...prev, newMessage]);
    setReplyingTo(null);
    setSuggestedReplies([]);
    triggerBondUpdate();
    executeSendRipple();

    // CON-B44: in a 1:1 chat the reply quote goes inside the encrypted text.
    const wireText = !isGroupChat && replyingTo
      ? encodeChatText(text, {
          id: String(replyingTo.id),
          fromSender: replyingTo.sender === 'me',
          text: replyingTo.type === 'text' ? (replyingTo.viewOnce ? 'Photo' : (replyingTo.text || '')) : 'Attachment',
        })
      : text;

    if (online) {
      if (isLegacyGroup) {
        // Old device-only mock groups only (real groups are encrypted below) —
        // group messages still go over the wire as plaintext, unchanged.
        // `id` is included so a future group recall/edit phase has a
        // shared id to reference; it changes nothing about today's behavior.
        socket!.send(JSON.stringify({
          type: "live-chat-message",
          text,
          id: newMessage.id,
          viewOnce
        }));
      } else {
        // 1:1 chat: encrypt before it ever leaves this device, individually
        // per recipient device (Phase 6) — the peer's active devices AND
        // this account's own other active devices (self-sync), the same
        // Sender-Key-style model senderKeys.ts uses for groups. `id` is
        // sent alongside (not secret — an opaque local id) so the recipient
        // can later apply a recall/edit referencing this same message.
        broadcastEncryptedEnvelope(socket!, "live-chat-message", wireText, { id: newMessage.id, viewOnce, ...(mentionIds.length ? { mentions: mentionIds } : {}) }).then(ok => {
          if (!ok) {
            console.error('[E2E] Failed to encrypt/send message — it was not delivered to any device');
            // CON-B31: it used to be marked 'queued' without going into the
            // outbox, so it was never sent. Now it waits in the outbox (sent
            // again on reconnect) and shows "Not sent — tap to retry".
            enqueueOffline({ chatId: chatId || 'default', peerUserId, isGroupChat: !!isGroupChat, text: wireText, viewOnce, localMessageId: newMessage.id });
          }
          setMessages(prev => prev.map(m => m.id === newMessage.id && m.status !== 'read' ? { ...m, status: ok ? 'sent' : 'failed' } as Message : m));
        });
      }
    } else {
      // Phase 4d: offline queue — persist it locally and flush it (through
      // the SAME encrypt-then-send path, encrypting against whatever the
      // ratchet state is AT FLUSH TIME, not now) as soon as the socket
      // reconnects, in original order.
      enqueueOffline({
        chatId: chatId || 'default',
        peerUserId,
        isGroupChat: !!isGroupChat,
        text: wireText,
        viewOnce,
        localMessageId: newMessage.id
      });
    }

    // Detect URL and fetch link preview
    const url = extractFirstUrl(text);
    if (url) {
      fetchLinkPreview(url).then(preview => {
        setMessages(prev => prev.map(m =>
          m.id === newMessage.id ? { ...m, linkPreview: preview } as Message : m
        ));
      }).catch(() => {});
    }

    // (A demo "reply", fake reaction, fake typing and fake delivered/read
    // ticks used to be added here. Status now only changes on real events:
    // "sent" once the server accepted it, "read" from a real read receipt.)
  };

  // Phase 6: resolves an incoming envelope-bearing WS payload (any of
  // live-chat-message/live-chat-attachment/message-recall/message-edit/
  // view-once-opened/message-read) to whether THIS device should process
  // it at all, and if so which session to decrypt it with.
  //   - `targetDeviceId` (set by the sender's fan-out — see
  //     broadcastEncryptedEnvelope below) lets a device that received a
  //     copy meant for a DIFFERENT device of the same conversation skip
  //     it cheaply, before ever attempting a decrypt it couldn't do
  //     anyway.
  //   - `fromSelf` distinguishes "this account's OWN other device sent
  //     this" from "the peer sent this" — needed both to pick the right
  //     session (self-to-self vs self-to-peer) and, for callers that
  //     care (view-once), to react differently (see the
  //     "view-once-opened" branch above).
  //   - An echo of THIS EXACT device's own send (fromSelf AND
  //     senderDeviceId === our own) is filtered out entirely, same as
  //     the single-device "echo of our own send, ignore" check this
  //     replaces.
  // ---------------------------------------------------------------------------
  // Group messages, Part 2 (real "gconv-…" groups)
  // ---------------------------------------------------------------------------

  /** Sender name/avatar/colour/admin badge for a group member's message. */
  function groupSenderFields(userId: string) {
    const d = resolveGroupSenderDisplay(chatId || "unknown", userId);
    return { senderId: userId, senderName: d.senderName, senderAvatar: d.senderAvatar, senderColor: d.senderColor, senderIsAdmin: d.senderIsAdmin };
  }

  /** In a group, a recall/edit only applies to a message that the same person sent. */
  function isOwnMessageOf(m: Message, actorUserId: string, actorIsSelf: boolean): boolean {
    if (!isRealGroup) return true;
    return actorIsSelf ? m.sender === 'me' : (m.sender === 'them' && m.senderId === actorUserId);
  }

  async function decryptIncoming(sessionId: string, envelope: any): Promise<string> {
    if (sessionId === GROUP_PRE_DECRYPTED) return String(envelope.__groupPlain);
    return decryptMessage(sessionId, envelope);
  }

  /**
   * Sends one group action (text, attachment, reaction, recall, edit…)
   * end-to-end encrypted to every current member's devices. The kind of
   * action travels INSIDE the encryption, so the server can't tell a photo
   * from a reaction.
   */
  async function sendGroupInner(activeSocket: WebSocket, wsType: string, plaintext: string, extraFields: Record<string, any>, onlyUserIds?: string[]): Promise<boolean> {
    if (!chatId || roomAccessRevokedRef.current) return false;
    try {
      const members = await getGroupMemberIdsForSend(chatId);
      if (!members.includes(myUserId)) return false;
      const targets = onlyUserIds ? members.filter(u => onlyUserIds.includes(u)) : members;
      const silent = !!extraFields.silent || !GROUP_COUNTED_TYPES.has(wsType);
      const inner = JSON.stringify({ t: wsType, p: plaintext, x: extraFields });
      const mentions = Array.isArray(extraFields.mentions) ? extraFields.mentions.filter((x: unknown) => typeof x === 'string') : undefined;
      const result = await sendEncryptedToGroup(activeSocket, myUserId, targets, inner, { silent, mentions });
      if (result.membersWithoutDevices.length) {
        console.warn(`[E2E] Group: ${result.membersWithoutDevices.length} member(s) have never opened SkrimChat on a device yet — they can't receive this message.`);
      }
      return result.ok;
    } catch (err) {
      console.error('[E2E] Group send failed:', err);
      return false;
    }
  }

  /**
   * Receives a "group-envelopes" frame: picks this device's own copy,
   * decrypts it with the sender device's session, then hands the result to
   * the normal receive branches as if it were a 1:1 envelope.
   */
  async function handleGroupEnvelopesFrame(data: any, dispatch: (d: any) => Promise<void>): Promise<void> {
    if (!isRealGroup || (data.roomId && data.roomId !== chatId)) return;
    const myDeviceId = await getMyDeviceId();
    const fromSelf = data.userId === myUserId;
    if (fromSelf && data.senderDeviceId === myDeviceId) return;
    const entry = Array.isArray(data.envelopes) ? data.envelopes.find((e: any) => e && e.targetDeviceId === myDeviceId) : null;
    if (!entry) return;
    // Offline delivery (Part 3): process each saved copy once, then confirm it.
    const inboxId: string | null = entry.inboxId ? String(entry.inboxId) : null;
    if (inboxId && isInboxSeen(inboxId)) return;
    try {
      await openGroupEntry(data, entry, fromSelf, dispatch);
    } finally {
      if (inboxId) markInboxDone(inboxId);
    }
  }

  async function openGroupEntry(data: any, entry: any, fromSelf: boolean, dispatch: (d: any) => Promise<void>): Promise<void> {

    let inner: { t?: unknown; p?: unknown; x?: unknown } | null = null;
    try {
      await ensureDeviceRegistered();
      inner = JSON.parse(await decryptMessage(`${data.userId}|${data.senderDeviceId}`, entry.envelope));
    } catch (err) {
      console.error('[E2E] Group: could not decrypt a message on this device:', err);
      const at = new Date(data.timestamp || Date.now());
      const notice: Message = {
        id: `undecryptable_${data.userId}_${at.getTime()}`,
        sender: fromSelf ? 'me' : 'them',
        type: 'text',
        text: "🔒 This message couldn't be unlocked on this device",
        createdAt: at.getTime(),
        time: formatClock(at),
        ...(fromSelf ? {} : groupSenderFields(data.userId)),
      } as Message;
      setMessages(prev => (prev.some(m => m.id === notice.id) ? prev : [...prev, notice]));
      return;
    }
    if (!inner || typeof inner.t !== 'string' || !GROUP_INNER_TYPES.has(inner.t) || typeof inner.p !== 'string') return;
    const extra = (inner.x && typeof inner.x === 'object') ? inner.x as Record<string, unknown> : {};
    await dispatch({
      ...extra,
      type: inner.t,
      userId: data.userId,
      senderDeviceId: data.senderDeviceId,
      targetDeviceId: undefined,
      timestamp: data.timestamp,
      envelope: { __groupPlain: inner.p, __fromSelf: fromSelf },
    });
  }

  function personName(userId: string | null, name: string | null, capital: boolean): string {
    if (userId && userId === myUserId) return capital ? 'You' : 'you';
    if (name) return name;
    if (userId) return resolveGroupSenderDisplay(chatId || 'unknown', userId).senderName;
    return capital ? 'Someone' : 'someone';
  }

  function groupEventText(e: GroupEvent): string {
    const actor = personName(e.actorUserId, e.actorName, true);
    const target = personName(e.targetUserId, e.targetName, false);
    const groupName = typeof e.detail?.name === 'string' ? e.detail.name : '';
    switch (e.kind) {
      case 'created': return groupName ? `${actor} created “${groupName}”` : `${actor} created this group`;
      // Low round 11 (JRN-B33): joining by invite link records the joiner
      // as both actor and target, so it reads "joined" instead of "added".
      case 'added':
        if (e.actorUserId && e.actorUserId === e.targetUserId) {
          return `${actor} joined${e.detail?.via === 'link' || e.detail?.viaLink ? ' using the invite link' : ''}`;
        }
        return `${actor} added ${target}`;
      case 'removed': return `${actor} removed ${target}`;
      case 'left': return `${actor} left`;
      case 'role': return e.detail?.role === 'admin' ? `${actor} made ${target} an admin` : `${actor} removed ${target} as admin`;
      case 'owner': return `${personName(e.targetUserId, e.targetName, true)} ${e.targetUserId === myUserId ? 'are' : 'is'} now the group owner`;
      case 'renamed': return `${actor} renamed the group to “${groupName}”`;
      case 'photo': return `${actor} changed the group photo`;
      default: return '';
    }
  }

  /** Turns membership notices into centred chat notices (deduped, in time order). */
  function applyGroupEvents(events: GroupEvent[]) {
    // Keep names from notices, so people who leave still show by name on old messages (CON-B87).
    for (const ev of events) { rememberGroupMemberName(ev.actorUserId, ev.actorName); rememberGroupMemberName(ev.targetUserId, ev.targetName); }
    if (!chatId || !events.length) return;
    let maxId = Number(localStorage.getItem(groupEventsCursorKey(chatId)) || 0);
    const notices: Message[] = [];
    for (const e of events) {
      if (!e || !e.id) continue;
      maxId = Math.max(maxId, Number(e.id) || 0);
      const text = groupEventText(e);
      if (!text) continue;
      const at = new Date(e.createdAt);
      notices.push({ id: `gevt_${e.id}`, sender: 'them', type: 'system', notice: e.kind, noticeActor: e.actorUserId, noticeTarget: e.targetUserId, text, createdAt: at.getTime(), time: formatClock(at) } as Message);
    }
    // Low round 3 (CON-B97): place notices by the server's event time, oldest first.
    notices.sort((a, b) => (a.createdAt as number) - (b.createdAt as number));
    try { localStorage.setItem(groupEventsCursorKey(chatId), String(maxId)); } catch { /* ignore */ }
    // Membership changed: refresh who we encrypt for and member names.
    invalidateGroupRoster(chatId);
    fetchGroupMembers(chatId).catch(() => undefined);
    if (!notices.length) return;
    setMessages(prev => {
      let next = prev;
      for (const n of notices) {
        if (next.some(m => m.id === n.id)) continue;
        const idx = next.findIndex(m => typeof m.createdAt === 'number' && m.createdAt > (n.createdAt || 0));
        next = idx === -1 ? [...next, n] : [...next.slice(0, idx), n, ...next.slice(idx)];
      }
      return next;
    });
  }

  function handleRoomAccessRevoked(reason: unknown) {
    if (roomAccessRevokedRef.current) return;
    roomAccessRevokedRef.current = true;
    const why = reason === 'left' ? 'left' : 'removed';
    setGroupAccessRevoked(why);
    setWsErrorIsBlocked(true);
    setWsError(why === 'left' ? "You left this group." : "You're no longer a member of this group.");
    if (chatId) invalidateGroupRoster(chatId);
  }


  /**
   * Offline delivery (Part 3): on (re)joining this chat's room, process
   * every saved copy this device missed — oldest first, through the exact
   * same path as live frames — then confirm them.
   */
  async function drainInbox(dispatch: (d: any) => Promise<void>): Promise<void> {
    if (drainingInboxRef.current || !wsRoomId || isLegacyGroup) return;
    drainingInboxRef.current = true;
    try {
      await ensureDeviceRegistered();
      const myDeviceId = await getMyDeviceId();
      const entries = await fetchInbox(myDeviceId, wsRoomId);
      for (const { inboxId, frame } of entries) {
        if (!frame || typeof frame !== 'object') { markInboxDone(inboxId); continue; }
        if (isInboxSeen(inboxId)) { markInboxDone(inboxId); continue; }
        if (frame.type === 'group-envelopes' && Array.isArray(frame.envelopes)) {
          await dispatch({ ...frame, envelopes: frame.envelopes.map((e: any) => ({ ...e, inboxId })) });
        } else {
          await dispatch({ ...frame, inboxId });
        }
      }
    } catch (err) {
      console.warn('[Inbox] Could not load missed messages:', err);
    } finally {
      drainingInboxRef.current = false;
    }
  }

  // ---------------------------------------------------------------------------
  // Group announcements & polls queued from Group Info (groupChatActions.ts)
  // ---------------------------------------------------------------------------

  /** Admin or owner per the group's current roster (fetched if not loaded yet). */
  async function isGroupAdmin(userId: string): Promise<boolean> {
    if (!chatId || !userId) return false;
    let roster = getCachedGroupMembers(chatId);
    if (!roster) roster = await fetchGroupMembers(chatId).catch(() => []);
    // Real groups map the owner to 'admin' in this roster (groupChatMembership.ts).
    return roster.find(m => m.userId === userId)?.role === 'admin';
  }

  /** Posts an announcement: a normal encrypted group message, flagged. Admins/owner only. */
  async function sendAnnouncement(activeSocket: WebSocket, text: string): Promise<void> {
    if (!isRealGroup || !(await isGroupAdmin(myUserId))) {
      setWsError("Only group admins can post announcements.");
      return;
    }
    const now = new Date();
    const msg: Message = {
      id: `ann_${now.getTime()}_${Math.floor(Math.random() * 1000000)}`,
      sender: 'me',
      type: 'text',
      text,
      announcement: true,
      status: 'sending',
      createdAt: now.getTime(),
      time: formatClock(now),
    } as Message;
    setMessages(prev => [...prev, msg]);
    const ok = await broadcastEncryptedEnvelope(activeSocket, "live-chat-message", text, { id: msg.id, announcement: true });
    setMessages(prev => prev.map(m => m.id === msg.id ? { ...m, status: ok ? 'sent' : 'queued' } as Message : m));
  }

  /** Sends whatever Group Info queued for this chat, once the room is joined. */
  async function runQueuedGroupAction(activeSocket: WebSocket): Promise<void> {
    if (!chatId || !isRealGroup) return;
    const action = takeGroupAction(chatId);
    if (!action) return;
    if (action.kind === 'announcement') await sendAnnouncement(activeSocket, action.text);
    else handleSendPoll(action.question, action.options, activeSocket);
  }

  // ---------------------------------------------------------------------------
  // End-to-end-encrypted polls
  // ---------------------------------------------------------------------------

  /** Applies an incoming encrypted poll / vote / close. `actor` is 'me' or the sender's account id. */
  function handleIncomingPollEvent(payload: any, actor: string, data: any) {
    const pollId = String(payload.pollId || '');
    if (!pollId || pollId.length > 128) return;
    if (payload.attachmentType === 'poll') {
      let poll = parsePollPayload(payload, actor);
      if (!poll) return;
      const at = new Date(data.timestamp || Date.now());
      const pending = pendingPollEventsRef.current.get(pollId) || [];
      pendingPollEventsRef.current.delete(pollId);
      for (const ev of pending) poll = applyPollEvent(poll, ev.kind, ev.actor, ev.optionId);
      const msg = {
        id: pollId,
        type: 'poll',
        sender: actor === 'me' ? 'me' : 'them',
        createdAt: at.getTime(),
        time: formatClock(at),
        status: 'sent',
        poll,
        ...(isRealGroup && actor !== 'me' ? groupSenderFields(actor) : {}),
      } as Message;
      setMessages(prev => (prev.some(m => m.id === pollId) ? prev : [...prev, msg]));
      return;
    }
    const kind = payload.attachmentType;
    const optionId = kind === 'poll-vote' ? (typeof payload.optionId === 'string' ? payload.optionId : null) : undefined;
    setMessages(prev => {
      const target = prev.find(m => m.id === pollId && m.type === 'poll');
      if (!target) {
        const list = pendingPollEventsRef.current.get(pollId) || [];
        if (list.length < 500) list.push({ kind, actor, optionId });
        pendingPollEventsRef.current.set(pollId, list);
        return prev;
      }
      return prev.map(m => {
        if (m.id !== pollId || m.type !== 'poll') return m;
        const before: any = m.poll;
        if (!before.e2e) return m;
        const after = applyPollEvent(before, kind, actor, optionId);
        return after === before ? m : { ...m, poll: after } as Message;
      });
    });
  }

  // ---------------------------------------------------------------------------
  // History sync: this device shares the chat's history with this account's
  // OTHER devices (e.g. a newly signed-in phone), end-to-end encrypted to
  // each device. Runs once per (chat, device); a device that sent us its
  // history is counted as already having it.
  // ---------------------------------------------------------------------------

  function readSynced(): string[] {
    try { return chatId ? JSON.parse(localStorage.getItem(historySyncedKey(chatId)) || '[]') : []; } catch { return []; }
  }
  function markSynced(deviceId: string) {
    if (!chatId) return;
    const list = readSynced();
    if (!list.includes(deviceId)) {
      list.push(deviceId);
      try { localStorage.setItem(historySyncedKey(chatId), JSON.stringify(list.slice(-50))); } catch { /* ignore */ }
    }
  }

  async function syncHistoryToMyOtherDevices(activeSocket: WebSocket): Promise<void> {
    if (!chatId || isLegacyGroup || historySyncRunningRef.current) return;
    if (!isRealGroup && !resolvedChat.signalingUserId) return;
    historySyncRunningRef.current = true;
    try {
      const myDeviceId = await getMyDeviceId();
      const mine = (await lookupActiveDeviceIds([myUserId])).get(myUserId) || [];
      const synced = readSynced();
      const targets = mine.filter(d => d !== myDeviceId && !synced.includes(d));
      const history = prepareHistory(messagesRef.current, 100);
      if (!targets.length || !history.length) return;
      const chunks = chunkHistory(history);
      for (const deviceId of targets) {
        if (activeSocket.readyState !== WebSocket.OPEN) return;
        await withSessionLock(`${myUserId}|${deviceId}`, async () => {
          const sessionId = await initiateSession(myUserId, deviceId);
          for (let i = 0; i < chunks.length; i++) {
            const envelope = await encryptMessage(sessionId, JSON.stringify({ chatId, part: i, total: chunks.length, messages: chunks[i] }));
            activeSocket.send(JSON.stringify({ type: 'history-sync', envelope, senderDeviceId: myDeviceId, targetDeviceId: deviceId }));
          }
        });
        markSynced(deviceId);
      }
    } catch (err) {
      console.warn('[History] Could not share history with your other devices:', err);
    } finally {
      historySyncRunningRef.current = false;
    }
  }

  async function receiveHistorySync(data: any): Promise<void> {
    if (!chatId || data.userId !== myUserId) return;
    const myDeviceId = await getMyDeviceId();
    if (data.targetDeviceId !== myDeviceId || data.senderDeviceId === myDeviceId) return;
    let parsed: any;
    try {
      await ensureDeviceRegistered();
      parsed = JSON.parse(await decryptMessage(`${myUserId}|${data.senderDeviceId}`, data.envelope));
    } catch (err) {
      console.error('[History] Could not unlock history from your other device:', err);
      return;
    }
    if (!parsed || parsed.chatId !== chatId || !Array.isArray(parsed.messages)) return;
    markSynced(String(data.senderDeviceId)); // that device already has this history
    setMessages(prev => mergeHistory(prev, parsed.messages));
  }

  async function resolveIncomingEnvelope(data: any): Promise<{ sessionId: string; fromSelf: boolean } | null> {
    // Group messages Part 2: content already decrypted from this device's
    // own "group-envelopes" copy.
    if (data.envelope && data.envelope.__groupPlain !== undefined) {
      return isRealGroup ? { sessionId: GROUP_PRE_DECRYPTED, fromSelf: !!data.envelope.__fromSelf } : null;
    }
    const myDeviceId = await getMyDeviceId();
    if (data.targetDeviceId && data.targetDeviceId !== myDeviceId) return null;
    const fromSelf = data.userId === myUserId;
    const senderDeviceId: string | undefined = data.senderDeviceId;
    if (fromSelf && (!senderDeviceId || senderDeviceId === myDeviceId)) return null;
    const sessionId = fromSelf
      ? (senderDeviceId ? `${myUserId}|${senderDeviceId}` : myUserId)
      : (senderDeviceId ? `${peerUserId}|${senderDeviceId}` : peerUserId);
    return { sessionId, fromSelf };
  }

  // Phase 6 / send-to-chat extraction: the shared per-device encryption
  // fan-out step every encrypted send in this file goes through now lives
  // in lib/e2e/chatSend.ts (sendEncryptedEnvelopeToPeer) — pulled out so
  // PulseSendSheet's headless "send in chat" flow can call the SAME
  // implementation instead of duplicating it (see that file's module doc
  // comment for the full extraction rationale). This wrapper preserves the
  // exact call signature every existing call site in this screen already
  // uses (activeSocket, wsType, plaintext, extraFields) and keeps the
  // group-chat guard, which is specific to this screen's own group/1:1
  // distinction, not something the headless module needs to know about.
  async function broadcastEncryptedEnvelope(
    activeSocket: WebSocket,
    wsType: string,
    plaintext: string,
    extraFields: Record<string, any> = {}
  ): Promise<boolean> {
    if (isRealGroup) return sendGroupInner(activeSocket, wsType, plaintext, extraFields);
    if (isGroupChat) return false; // old device-only mock groups: no encryption path
    return sendEncryptedEnvelopeToPeer(activeSocket, myUserId, peerUserId, wsType, plaintext, extraFields);
  }

  // Phase 4d: shared network-send step for both the offline queue (flush on
  // reconnect) and scheduled send (fire at the chosen time) — the SAME
  // encrypt-then-send path as handleSendMessage above, executed at actual
  // flush/fire time against whatever the current Double Ratchet state is
  // then, never against state captured when the message was composed.
  // `function` (not const) so it's hoisted and safely callable from the
  // WS-connect effect above, which runs before this line is evaluated.
  async function flushOutboxItem(item: OutboxItem, activeSocket: WebSocket): Promise<boolean> {
    if (activeSocket.readyState !== WebSocket.OPEN) return false;
    if (item.isGroupChat && !isRealGroupId(item.chatId)) {
      activeSocket.send(JSON.stringify({
        type: "live-chat-message",
        text: item.text,
        id: item.localMessageId || item.id,
        viewOnce: item.viewOnce
      }));
      return true;
    }
    // Phase 6: fans out to the peer's active devices AND this account's
    // own other active devices — same as every other encrypted send.
    return broadcastEncryptedEnvelope(activeSocket, "live-chat-message", item.text, {
      id: item.localMessageId || item.id,
      viewOnce: item.viewOnce
    });
  }

  // CON-B31: "Not sent — tap to retry" on a failed text message.
  const retryFailedMessageRef = React.useRef<(id: string) => void>(() => {});
  retryFailedMessageRef.current = (messageId: string) => {
    const msg = messages.find(m => String(m.id) === messageId);
    if (!msg || msg.sender !== 'me' || msg.status !== 'failed') return;
    if (msg.type === 'poll' && (msg.poll as any).e2e) {
      if (!socket || socket.readyState !== WebSocket.OPEN) { flashToast("You're offline. Try again once you're back online."); return; }
      setMessages(prev => prev.map(m => String(m.id) === messageId ? { ...m, status: 'sending' } as Message : m));
      const options = msg.poll.options.map(o => ({ id: o.id, text: o.text }));
      broadcastEncryptedEnvelope(socket, 'live-chat-attachment', JSON.stringify({ kind: 'attachment', attachmentType: 'poll', pollId: msg.id, question: msg.poll.question, options }), { id: msg.id }).then(ok => {
        setMessages(prev => prev.map(m => String(m.id) === messageId ? { ...m, status: ok ? 'sent' : 'failed' } as Message : m));
        if (!ok) flashToast("Still couldn't send it. Check your connection and try again.");
      });
      return;
    }
    let item = getOutboxForChat(chatId || 'default').find(i => i.localMessageId === messageId);
    if (!item) {
      if (msg.type !== 'text' || !msg.text) { flashToast("This can't be sent again. Try sending it as a new message."); return; }
      item = enqueueOffline({ chatId: chatId || 'default', peerUserId, isGroupChat: !!isGroupChat, text: msg.text, viewOnce: !!msg.viewOnce, localMessageId: messageId });
    }
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      setMessages(prev => prev.map(m => String(m.id) === messageId ? { ...m, status: 'queued' } as Message : m));
      flashToast("You're offline. It will send when you're back online.");
      return;
    }
    const queued = item;
    setMessages(prev => prev.map(m => String(m.id) === messageId ? { ...m, status: 'sending' } as Message : m));
    flushOutboxItem(queued, socket).then(ok => {
      if (ok) removeOutboxItem(queued.id);
      setMessages(prev => prev.map(m => String(m.id) === messageId ? { ...m, status: ok ? 'sent' : 'failed' } as Message : m));
      if (!ok) flashToast("Still couldn't send it. Check your connection and try again.");
    });
  };
  useEffect(() => {
    const onRetry = (e: Event) => {
      const id = (e as CustomEvent<{ id?: string }>).detail?.id;
      if (id) retryFailedMessageRef.current(String(id));
    };
    window.addEventListener('skrimchat:retry-message', onRetry);
    return () => window.removeEventListener('skrimchat:retry-message', onRetry);
  }, []);

  // Fires a due scheduled item: creates its (previously not-yet-shown)
  // optimistic Message now — never before this moment — then sends it
  // through flushOutboxItem exactly like a live send. If the socket isn't
  // open right at fire time, it falls back into the offline queue instead
  // of being lost, so it still goes out on the next reconnect.
  async function sendQueuedMessage(item: OutboxItem) {
    const newMessage: Message = {
      id: item.localMessageId || item.id,
      sender: 'me',
      text: item.text,
      time: formatClock(new Date()),
      createdAt: Date.now(),
      type: 'text',
      mood: mood || undefined,
      status: 'sending',
      ...(item.viewOnce ? { viewOnce: true, viewOnceOpened: false } : {})
    } as Message;
    setMessages(prev => (prev.some(m => m.id === newMessage.id) ? prev : [...prev, newMessage]));

    if (socket && socket.readyState === WebSocket.OPEN) {
      const ok = await flushOutboxItem(item, socket).catch(() => false);
      if (ok) {
        setMessages(prev => prev.map(m => m.id === newMessage.id ? { ...m, status: 'sent' } : m));
        return;
      }
    }
    // Socket wasn't open, or the send failed right at fire time — don't
    // drop it, queue it for the normal offline-reconnect flush instead.
    setMessages(prev => prev.map(m => m.id === newMessage.id ? { ...m, status: 'queued' } : m));
    enqueueOffline({
      chatId: item.chatId,
      peerUserId: item.peerUserId,
      isGroupChat: item.isGroupChat,
      text: item.text,
      viewOnce: item.viewOnce,
      localMessageId: newMessage.id
    });
  }

  // Phase 4a: sender-only recall — hides the message's content on this
  // device immediately, and (for 1:1 chats, where the encrypted path from
  // Phase 3 exists) notifies the peer's device(s) through that SAME
  // session so their copy is hidden too, rather than only locally.
  const handleRecallMessage = (message: Message) => {
    if (message.sender !== 'me' || isLegacyGroup || !canRecallMessage(message)) return;
    // CON-B54: recalling while offline used to change only this phone, so
    // you thought it was gone while the other person still saw it.
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      setActionMessage(null);
      flashToast("You're offline. You can recall this once you're back online.");
      return;
    }
    const recalledAt = Date.now();

    setMessages(prev => prev.map(m => {
      if (m.id !== message.id) return m;
      let cleared: any = { ...m, recalled: true, recalledAt };
      if ('text' in cleared) cleared.text = undefined;
      if ('editHistory' in cleared) cleared.editHistory = undefined;
      // Phase 5: recall previously only cleared `text` — attachments were
      // silently left fully intact (a pre-existing gap). Recall doesn't
      // (and can't) revoke a file key already delivered to the peer's
      // session; what it protects against is a random third party who
      // might obtain the still-live ciphertext URL, since without the
      // key it's just opaque bytes to them. Locally, also revoke the
      // decrypted blob: URL so it's not left sitting in this device's
      // browser either.
      cleared = purgeAttachmentContent(cleared);
      return cleared;
    }));
    setActionMessage(null);

    if (socket && socket.readyState === WebSocket.OPEN) {
      // Phase 6: fans out to the peer's active devices AND this account's
      // own other active devices, so recall reaches every device this
      // account has (not just the recipient's).
      broadcastEncryptedEnvelope(socket, "message-recall", JSON.stringify({ messageId: message.id, recalledAt })).then(ok => {
        if (!ok) {
          console.error('[E2E] Failed to send recall notification — it only took effect locally');
          flashToast("The recall didn't reach their phone, so they may still see this message.");
        }
      });
    }
  };

  // Phase 4a: sender-only edit — appends the message's CURRENT text to its
  // own edit history, then updates it to the new text, and (1:1 chats only)
  // sends the new text through the SAME encrypted session as any other
  // message, tagged with which message it replaces.
  const handleEditMessage = (newText: string) => {
    const target = editingMessage;
    setEditingMessage(null);
    if (!target) return;

    const original = messages.find(m => m.id === target.id) as TextMessage | undefined;
    if (!original || original.sender !== 'me' || original.type !== 'text' || original.recalled || original.viewOnce) return;

    const trimmed = newText.trim();
    if (!trimmed || trimmed === original.text) return;
    // CON-B54: same as recall — don't change only this phone while offline.
    if (!isLegacyGroup && (!socket || socket.readyState !== WebSocket.OPEN)) {
      flashToast("You're offline. You can edit this once you're back online.");
      return;
    }

    const editedAt = Date.now();
    const priorHistory = original.editHistory || [];

    setMessages(prev => prev.map(m => (m.id === original.id
      ? { ...m, text: trimmed, editedAt, editHistory: [...priorHistory, { text: original.text, editedAt: original.editedAt || original.createdAt || editedAt }] } as Message
      : m
    )));

    if (!isLegacyGroup && socket && socket.readyState === WebSocket.OPEN) {
      // Phase 6: fans out to the peer's active devices AND this account's
      // own other active devices, same as recall above.
      broadcastEncryptedEnvelope(socket, "message-edit", JSON.stringify({ messageId: original.id, text: trimmed, editedAt })).then(ok => {
        if (!ok) {
          console.error('[E2E] Failed to send edit notification — it only took effect locally');
          flashToast("The edit didn't reach their phone, so they may still see the old text.");
        }
      });
    }
  };

  // --- Game challenges (fix round 10) --------------------------------------
  // Every card and result here comes from the server's game_challenges row,
  // so both players see the same thing: on chat open (listGameChallenges),
  // on every live push, and after a game ends (the game screen asks the
  // server to record the result; the server sends it to both players).

  const challengeCardStatus = (c: GameChallenge): 'pending' | 'accepted' | 'declined' | 'expired' | 'completed' => {
    if (c.completedAt) return 'completed';
    if (c.status === 'pending' && new Date(c.expiresAt).getTime() < Date.now()) return 'expired';
    return c.status;
  };

  const challengeToCard = (c: GameChallenge): Message => {
    const clientGame = AVAILABLE_GAMES.find(g => mapClientGameIdToServerGameType(g.id) === c.gameType);
    return {
      id: `challenge_${c.id}`,
      sender: c.challengerUserId === myUserId ? 'me' : 'them',
      type: 'challenge',
      game: clientGame?.id || c.gameType,
      gameLabel: clientGame?.label || c.gameType,
      gameEmoji: clientGame?.emoji || '🎮',
      score: c.scoreToBeat ?? undefined,
      challengeMessage: c.challengeMessage || 'Challenge!',
      challengeStatus: challengeCardStatus(c),
      expiresAt: new Date(c.expiresAt).getTime(),
      time: formatClock(new Date(c.createdAt)),
      challengeId: c.id,
      delivered: true,
    } as Message;
  };

  /** The shared result card, worded from this person's side. Winner/scores are the server's. */
  const challengeToResult = (c: GameChallenge): Message => {
    const clientGame = AVAILABLE_GAMES.find(g => mapClientGameIdToServerGameType(g.id) === c.gameType);
    const iAmChallenger = c.challengerUserId === myUserId;
    const winnerId: 'me' | 'them' | 'tie' = !c.winnerUserId ? 'tie' : c.winnerUserId === myUserId ? 'me' : 'them';
    const otherName = recipientUser.displayName;
    const forfeitNote = c.forfeitedBy ? (c.forfeitedBy === myUserId ? 'You gave up this one.' : `${otherName} gave up.`) : '';
    const outcome = winnerId === 'me' ? 'You won! 🔥' : winnerId === 'them' ? `${otherName} won this one.` : "It's a draw! 🤝";
    return {
      id: `challenge_result_${c.id}`,
      sender: iAmChallenger ? 'me' : 'them',
      type: 'challenge_result',
      game: clientGame?.id || c.gameType,
      gameLabel: clientGame?.label || c.gameType,
      gameEmoji: clientGame?.emoji || '🎮',
      challengeId: c.id,
      challengerId: iAmChallenger ? 'me' : 'them',
      opponentId: iAmChallenger ? 'them' : 'me',
      challengerName: iAmChallenger ? 'You' : otherName,
      opponentName: iAmChallenger ? otherName : 'You',
      challengerScore: c.challengerScore ?? undefined,
      opponentScore: c.opponentScore ?? undefined,
      winnerId,
      resultMessage: forfeitNote ? `${forfeitNote} ${outcome}` : outcome,
      time: formatClock(new Date(c.completedAt || c.createdAt)),
      status: 'sent',
    } as Message;
  };

  /**
   * Merges server challenges into the chat. A card already on screen (by its
   * challengeId) gets the server's status; a missing card is added only while
   * it can still be acted on; a result card is added once, for results from
   * the last 7 days.
   */
  const mergeChallenges = (list: GameChallenge[]) => {
    setMessages(prev => {
      let next = prev;
      for (const c of list) {
        const status = challengeCardStatus(c);
        const idx = next.findIndex(m => m.type === 'challenge' && (m.challengeId === c.id || m.id === `challenge_${c.id}`));
        if (idx >= 0) {
          const m = next[idx];
          if (m.type === 'challenge' && m.challengeStatus !== status) {
            next = next.slice();
            next[idx] = { ...m, challengeStatus: status, challengeId: c.id, delivered: true } as Message;
          }
        } else if (status === 'pending' || status === 'accepted') {
          next = [...next, challengeToCard(c)];
        }
        if (c.completedAt && Date.now() - new Date(c.completedAt).getTime() < 7 * 24 * 3600_000 && !next.some(m => m.id === `challenge_result_${c.id}`)) {
          next = [...next, challengeToResult(c)];
        }
      }
      return next;
    });
  };

  const respondErrorText = (result: { reason: string; message: string; status?: string }) => {
    if (result.reason === 'conflict') {
      if (result.status === 'expired') return 'This challenge has expired.';
      if (result.status === 'accepted' || result.status === 'declined') return `You already ${result.status} this challenge.`;
    }
    if (result.reason === 'not_found') return 'This challenge is no longer available.';
    return result.message || "Couldn't answer this challenge. Try again.";
  };

  const handleAcceptChallenge = (message: Message) => {
    if (message.type !== 'challenge') return;
    // An accepted challenge's button opens (or re-opens) the match for either player.
    if (message.challengeStatus === 'accepted') {
      navigateToChallengeGame(message);
      return;
    }
    if (!message.challengeId) {
      flashToast("This challenge didn't reach the server, so it can't be played.");
      return;
    }
    respondToGameChallenge(message.challengeId, true).then(result => {
      if (result.ok === false) {
        flashToast(respondErrorText(result));
        const st = result.status;
        if (st === 'expired' || st === 'accepted' || st === 'declined') {
          setMessages(prev => prev.map(m => m.id === message.id ? { ...m, challengeStatus: st } as Message : m));
        }
        return;
      }
      setMessages(prev => prev.map(m => m.id === message.id ? { ...m, challengeStatus: 'accepted' } as Message : m));
      navigateToChallengeGame({ ...message, challengeStatus: 'accepted' } as Message);
    }).catch(() => flashToast("Couldn't accept the challenge. Check your connection and try again."));
  };

  const handleDeclineChallenge = (message: Message) => {
    if (message.type !== 'challenge') return;
    if (!message.challengeId) {
      setMessages(prev => prev.map(m => m.id === message.id ? { ...m, challengeStatus: 'declined' } as Message : m));
      return;
    }
    respondToGameChallenge(message.challengeId, false).then(result => {
      if (result.ok === false) {
        flashToast(respondErrorText(result));
        const st = result.status;
        if (st === 'expired' || st === 'accepted' || st === 'declined') {
          setMessages(prev => prev.map(m => m.id === message.id ? { ...m, challengeStatus: st } as Message : m));
        }
        return;
      }
      setMessages(prev => prev.map(m => m.id === message.id ? { ...m, challengeStatus: 'declined' } as Message : m));
    }).catch(() => flashToast("Couldn't decline the challenge. Check your connection and try again."));
  };

  /** CON-I21: Rematch sends the same game straight back, no picker. */
  const handleRematchChallenge = (message: Message) => {
    const m = message as any;
    if (!m.game) { setShowGamePicker(true); return; }
    handleSendChallenge({
      game: m.game,
      gameLabel: m.gameLabel,
      gameEmoji: m.gameEmoji,
      challengeMessage: 'Rematch?',
      expiresAt: Date.now() + 24 * 60 * 60 * 1000,
    });
    flashToast(`🔄 Rematch sent: ${m.gameLabel || 'game'}`);
  };

  // Load this chat's challenges from the server when it opens, so a
  // challenge sent while this person was elsewhere still shows up (CON-B39).
  useEffect(() => {
    if (!chatId || isGroupChat || !isRealConversationId(chatId) || myUserId === 'me') return;
    let cancelled = false;
    listGameChallenges(chatId).then(list => { if (!cancelled) mergeChallenges(list); }).catch(() => {});
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatId, isGroupChat, myUserId]);

  // Live pushes for this conversation.
  useEffect(() => {
    if (!chatId || isGroupChat || !isRealConversationId(chatId)) return;
    return onGameChallengeEvent((event) => {
      if (event.challenge.conversationId !== chatId) return;
      if (event.type === 'game-challenge-won') {
        // A won push carries the winner but may not be recorded yet; fetch the shared result.
        listGameChallenges(chatId).then(mergeChallenges).catch(() => {});
        return;
      }
      mergeChallenges([event.challenge]);
      // The challenger only learns of the accept from this push, so it opens
      // the match here. The card is read from the ref, not from inside a state
      // update (CON-B37), and the card's "Join match" button does the same.
      if (event.type === 'game-challenge-accepted' && event.challenge.challengerUserId === myUserId) {
        const card = messagesRef.current.find(m => m.type === 'challenge' && m.challengeId === event.challenge.id);
        navigateToChallengeGame({ ...(card || challengeToCard(event.challenge)), challengeStatus: 'accepted' } as Message);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatId, isGroupChat, myUserId]);

  /**
   * Polls are end-to-end encrypted (Nov 2026): votes and closing travel as
   * encrypted, "silent" attachment kinds and every device counts them
   * itself — the server never sees questions, options or votes. Older
   * server-counted polls (legacy device-only groups) still use poll-vote.
   */
  const handleVotePoll = (messageId: string, optionId: string) => {
    const msg = messages.find(m => m.id === messageId);
    if (!msg || msg.type !== 'poll' || msg.poll.ended) return;
    // CON-B57: these used to do nothing at all while offline.
    if (!socket || socket.readyState !== WebSocket.OPEN) { flashToast("You're offline. Vote again once you're back online."); return; }
    if ((msg.poll as any).e2e) {
      const already = msg.poll.options.some(o => o.id === optionId && o.votes.includes('me'));
      const choice = already ? null : optionId;
      const before = msg.poll;
      setMessages(prev => prev.map(m => (m.id === messageId && m.type === 'poll') ? { ...m, poll: tallyVote(m.poll as any, 'me', choice) } as Message : m));
      broadcastEncryptedEnvelope(socket, 'live-chat-attachment', JSON.stringify({ kind: 'attachment', attachmentType: 'poll-vote', pollId: msg.id, optionId: choice }), { id: `pv_${Date.now()}_${Math.floor(Math.random() * 1e6)}`, silent: true }).then(ok => {
        if (!ok) {
          console.error('[E2E] Failed to send poll vote');
          // Put the count back so this phone doesn't show a vote others never got.
          setMessages(prev => prev.map(m => (m.id === messageId && m.type === 'poll') ? { ...m, poll: before } as Message : m));
          flashToast("Your vote wasn't sent. Try again.");
        }
      });
      return;
    }
    if (!msg.poll.pollId) return;
    socket.send(JSON.stringify({ type: 'poll-vote', pollId: msg.poll.pollId, optionId }));
  };

  /** Only the poll's creator can close it (every device checks). */
  const handleEndPoll = (messageId: string) => {
    const msg = messages.find(m => m.id === messageId);
    if (!msg || msg.type !== 'poll' || msg.poll.ended) return;
    if (!socket || socket.readyState !== WebSocket.OPEN) { flashToast("You're offline. End the poll once you're back online."); return; }
    if ((msg.poll as any).e2e) {
      if ((msg.poll as any).creatorId !== 'me') return;
      setMessages(prev => prev.map(m => (m.id === messageId && m.type === 'poll') ? { ...m, poll: { ...m.poll, ended: true } } as Message : m));
      broadcastEncryptedEnvelope(socket, 'live-chat-attachment', JSON.stringify({ kind: 'attachment', attachmentType: 'poll-close', pollId: msg.id }), { id: `pc_${Date.now()}`, silent: true }).then(ok => {
        if (!ok) {
          setMessages(prev => prev.map(m => (m.id === messageId && m.type === 'poll') ? { ...m, poll: { ...m.poll, ended: false } } as Message : m));
          flashToast("The poll wasn't ended for everyone. Try again.");
        }
      });
      return;
    }
    if (!msg.poll.pollId) return;
    socket.send(JSON.stringify({ type: 'poll-end', pollId: msg.poll.pollId }));
  };

  /**
   * For the three real, server-authoritative multiplayer games
   * (tic_tac_toe/snakes_ladders/quiz_battle — see multiplayerGamesApi.ts),
   * converts this ACCEPTED challenge into a real room first
   * (POST /multiplayer/from-challenge/:challengeId) and carries the real
   * roomId through to the game screen, which then attaches directly to it
   * (useMultiplayerRoom's attachRoom) instead of going through anonymous
   * matchmaking. Safe to call from BOTH sides independently — the server
   * is idempotent (whichever side calls first gets "created", the other
   * gets "already_converted" with the SAME room). Every other game keeps
   * the pre-existing local-only behavior unchanged.
   */
  const navigateToChallengeGame = async (message: Message) => {
    if (message.type !== 'challenge') return;
    const gameId = message.game || 'emoji_guess';
    const serverGameType = mapClientGameIdToServerGameType(gameId);
    let roomId: string | undefined;
    if (message.challengeId && isMultiplayerGameType(serverGameType)) {
      try {
        const result = await startFromChallenge(message.challengeId);
        if (result.ok === false) {
          flashToast(result.message || "Couldn't open the match. Try again.");
          return;
        }
        roomId = result.room.roomId;
      } catch (err) {
        flashToast("Couldn't open the match. Check your connection and try again.");
        return;
      }
    }
    const url = buildChallengeGameUrl(gameId, {
      chatId: chatId || 'default',
      messageId: message.id,
      scoreToBeat: message.score || 0,
      opponentName: recipientUser.displayName,
      isChallenger: message.sender === 'me',
      roomId,
      challengeId: message.challengeId,
    });
    if (url) {
      navigate(url);
    } else {
      // Fallback for any game id without a dedicated screen yet
      setActiveChallengeMessage(message);
    }
  };

  /**
   * The in-chat game window (only for games without their own screen) ends
   * here. The result is never made up on this device: when the challenge
   * went through the server, ask the server to record it, and the shared
   * result card arrives for both players.
   */
  const handleFinishGame = (_myScore: number, _opponentScore: number, challengeMessage?: Message) => {
    const source = challengeMessage || activeChallengeMessage;
    setActiveChallengeMessage(null);
    if (!source || source.type !== 'challenge' || !source.challengeId) return;
    recordGameChallengeResult(source.challengeId).then(r => {
      if (r.ok) mergeChallenges([r.challenge]);
    }).catch(() => {});
  };

  /**
   * Connect real-features pass: real delivery via POST /game-challenges.
   * Only possible for a real 1:1 conversation (game_challenges rows are
   * conversation-scoped, 1:1-only server-side) AND a game whose id maps
   * onto the server's real, fixed 5-value GAME_TYPES enum — see
   * gameChallengesApi.ts's mapClientGameIdToServerGameType. Every other
   * case (group chat, mock/legacy chat, an unsupported game like "chess")
   * stays exactly as honest as before: a local-only card that the
   * recipient never actually sees, now explicitly marked `delivered: false`
   * rather than silently implying delivery.
   */
  const handleSendChallenge = (challengeData: any) => {
    setShowGamePicker(false);
    const newMessageId = Date.now().toString();
    const serverGameType = mapClientGameIdToServerGameType(challengeData.game);
    const canDeliverReal = !isGroupChat && !!chatId && isRealConversationId(chatId) && !!serverGameType;
    if (!canDeliverReal) {
      flashToast(isGroupChat
        ? 'Game challenges work in one-to-one chats for now.'
        : !serverGameType
          ? `${challengeData.gameLabel || 'This game'} can't be sent as a challenge yet. Try Snake, Emoji Guess, Tic Tac Toe, Quiz or Snakes & Ladders.`
          : "This chat can't receive game challenges yet.");
      return;
    }

    const newMessage: Message = {
      id: newMessageId,
      sender: 'me',
      type: 'challenge',
      game: challengeData.game,
      gameLabel: challengeData.gameLabel,
      gameEmoji: challengeData.gameEmoji,
      score: challengeData.score,
      challengeMessage: challengeData.challengeMessage,
      challengeStatus: 'pending',
      expiresAt: challengeData.expiresAt,
      time: formatClock(new Date()),
      status: 'sending',
      delivered: false,
    };

    setMessages(prev => [...prev, newMessage]);
    triggerBondUpdate();
    executeSendRipple();

    if (canDeliverReal) {
      const expiresInSeconds = Math.max(60, Math.min(7 * 24 * 60 * 60, Math.round((challengeData.expiresAt - Date.now()) / 1000)));
      createGameChallenge(chatId!, serverGameType!, {
        challengeMessage: challengeData.challengeMessage,
        scoreToBeat: typeof challengeData.score === 'number' ? challengeData.score : undefined,
        expiresInSeconds,
      }).then(result => {
        if (result.ok === false) {
          flashToast(result.message || "The challenge wasn't sent.");
          setMessages(prev => prev.map(m => m.id === newMessageId ? { ...m, status: 'failed', delivered: false } as Message : m));
          return;
        }
        // The server is the source of truth for scoreToBeat — for a
        // real-score-backed game (snake/emoji_guess) it's computed
        // server-side from the challenger's own real stored best
        // (gameChallengesService.ts's createChallenge), which may differ
        // from whatever GameChallengePicker happened to show when this
        // card was composed (e.g. a stale fetch, or no real score at
        // all yet). Sync the outgoing card to the real value now that
        // it's known.
        setMessages(prev => prev.map(m => m.id === newMessageId ? { ...m, status: 'sent', delivered: true, challengeId: result.challenge.id, score: result.challenge.scoreToBeat ?? undefined } : m));
      }).catch(() => {
        flashToast("The challenge wasn't sent. Check your connection and try again.");
        setMessages(prev => prev.map(m => m.id === newMessageId ? { ...m, status: 'failed', delivered: false } as Message : m));
      });
    }
  };

  const handleSendVoice = (duration: number, waveform: number[], uri?: string, attachmentMeta?: { cdnUrl?: string; fileKeyB64?: string; fileIvB64?: string; mimeType?: string }) => {
    const newMessage: Message = {
      id: Date.now().toString(),
      sender: 'me',
      type: 'voice',
      duration,
      waveform,
      uri,
      ...(attachmentMeta || {}),
      mood: mood || undefined,
      time: formatClock(new Date()),
      status: 'sending'
    };
    setMessages(prev => [...prev, newMessage]);
    triggerBondUpdate();
    executeSendRipple();
    sendAttachmentEnvelope('voice', newMessage.id, undefined, { ...attachmentMeta, duration, waveform });
  };

  const handleSendGif = (gif: { id: string; url: string; previewUrl: string }) => {
    const newMessageId = Date.now().toString();
    const newMessage: Message = {
      id: newMessageId,
      sender: 'me',
      type: 'gif',
      gif,
      mood: mood || undefined,
      time: formatClock(new Date()),
      status: 'sending'
    };
    setMessages(prev => [...prev, newMessage]);
    triggerBondUpdate();
    executeSendRipple();
    // Real delivery: a real Giphy URL is inline metadata, same non-file-based
    // path location/contact already use — nothing to encrypt-and-upload,
    // the GIF itself already lives on Giphy's public CDN.
    sendAttachmentEnvelope('gif', newMessageId, false, { id: gif.id, url: gif.url, previewUrl: gif.previewUrl });
    // Status turns to sent (or failed) when the send really finishes.
  };

  const handleSendSticker = (sticker: { id: string; emoji: string; label: string; bg: string }) => {
    const newMessageId = Date.now().toString();
    const newMessage: Message = {
      id: newMessageId,
      sender: 'me',
      type: 'sticker',
      sticker,
      mood: mood || undefined,
      time: formatClock(new Date()),
      status: 'sending'
    };
    setMessages(prev => [...prev, newMessage]);
    triggerBondUpdate();
    executeSendRipple();
    sendAttachmentEnvelope('sticker', newMessageId, false, { id: sticker.id, emoji: sticker.emoji, label: sticker.label, bg: sticker.bg });
    // Status turns to sent (or failed) when the send really finishes.
  };

  const handleSendAttachment = (type: string, data: any) => {
    const newMessageId = Date.now().toString();
    const baseMessage = {
      id: newMessageId,
      sender: 'me' as const,
      mood: mood || undefined,
      time: formatClock(new Date()),
      status: 'sending' as const,
      uploadProgress: 0
    };

    let appendedMessage: Message | null = null;
    if (type === 'photo') appendedMessage = { ...baseMessage, type: 'photo', photo: data, viewOnce: !!data.viewOnce, viewOnceOpened: false } as any;
    else if (type === 'video') appendedMessage = { ...baseMessage, type: 'video', video: data } as any;
    else if (type === 'file') appendedMessage = { ...baseMessage, type: 'file', file: data } as any;
    else if (type === 'song') { appendedMessage = { ...baseMessage, type: 'song', song: data } as any; delete appendedMessage?.uploadProgress; }
    else if (type === 'location') { appendedMessage = { ...baseMessage, type: 'location', location: data } as any; delete appendedMessage?.uploadProgress; }

    if (appendedMessage) {
      setMessages(prev => [...prev, appendedMessage!]);
      triggerBondUpdate();
      executeSendRipple();

      // Phase 5: deliver encrypted photo/video/file attachments to the
      // peer the SAME way text already does — a small envelope over the
      // per-room WS relay wrapping the file key/IV/CDN pointer/mimeType
      // (never the file bytes, which already went to S3 as ciphertext via
      // AttachmentPicker.tsx's encryptFileBlob call). Location (scoping
      // pass, 2026-07-15) sends its inline name/country through the same
      // live-chat-attachment pipeline — see sendAttachmentEnvelope's doc
      // comment for why no cdnUrl/fileKey is needed for this type. Song
      // (Connect real-features pass) now sends real data too: uploaded
      // audio carries the same cdnUrl/fileKeyB64/fileIvB64/mimeType as
      // photo/video/file (encrypted+uploaded in AttachmentPicker.tsx); a
      // Trending Songs share carries no file, just its real
      // title/artist/previewUrl from GET /media/trending-songs.
      if (type === 'photo' || type === 'video' || type === 'file') {
        sendAttachmentEnvelope(type, newMessageId, !!data.viewOnce, {
          cdnUrl: data.cdnUrl,
          fileKeyB64: data.fileKeyB64,
          fileIvB64: data.fileIvB64,
          mimeType: data.mimeType,
          fileName: data.name || data.file?.name,
          caption: data.caption,
          filter: data.filter,
          duration: data.duration
        });
      } else if (type === 'location') {
        sendAttachmentEnvelope('location', newMessageId, false, {
          name: data.name,
          country: data.country,
          lat: data.lat,
          lon: data.lon
        });
      } else if (type === 'song') {
        sendAttachmentEnvelope('song', newMessageId, false, {
          title: data.title,
          movie: data.movie,
          artist: data.artist,
          duration: data.duration,
          color: data.color,
          previewUrl: data.previewUrl ?? null,
          isUpload: !!data.isUpload,
          cdnUrl: data.cdnUrl,
          fileKeyB64: data.fileKeyB64,
          fileIvB64: data.fileIvB64,
          mimeType: data.mimeType
        });
      }

      // The file was already uploaded before this point, so there's no
      // upload left to show (this used to run a made-up progress bar and
      // then say "sent" whatever happened). The status turns to sent (or
      // failed) when the send really finishes.
      if (appendedMessage.uploadProgress !== undefined) {
        setMessages(prev => prev.map(m => m.id === newMessageId ? { ...m, uploadProgress: undefined } : m));
      }
    }
  };

  /**
   * Phase 5/6: shared "send the small key/IV/pointer envelope for an
   * already-uploaded ciphertext attachment" step for photo/video/file/
   * voice, extended (scoping pass, 2026-07-15) to also cover location/
   * contact shares. Those two carry their data INLINE (a name/country
   * pair, or a contact card's display fields) rather than a CDN pointer —
   * there is no uploaded file to protect with fileEncryption.ts's
   * per-file AES-256-GCM key, so the cdnUrl/fileKeyB64/fileIvB64 gate
   * below only applies to the four file-based types. Whatever plaintext
   * is passed as `meta` still gets the SAME protection every other
   * attachment/text send gets: for 1:1 chats, `broadcastEncryptedEnvelope`
   * JSON.stringifies the whole attachmentPayload and runs it through
   * `encryptMessage` (the real Double Ratchet session, not a separate
   * scheme) before it ever reaches the socket — location/contact data is
   * therefore just as E2E-encrypted as message text. For file-based
   * types, no-ops if this attachment was never actually encrypted+
   * uploaded (mock/local-only picker items, or an upload that failed and
   * fell back to a local-only blob:). 1:1 chats fan this out per-device
   * via broadcastEncryptedEnvelope (Phase 6) — the peer's active devices
   * AND this account's own other active devices get their own envelope,
   * each wrapping the SAME plaintext, exactly like text. Group chats get
   * the same metadata UNENCRYPTED — matching group TEXT's own current
   * boundary (Sender Keys aren't wired into this screen yet) — which at
   * least gives group attachments a wire transport for the first time;
   * the FILE ITSELF (for photo/video/file/voice) is still ciphertext-only
   * on the storage backend either way, since AttachmentPicker.tsx/
   * ChatInput.tsx always encrypt before upload regardless of chat type.
   */
  function sendAttachmentEnvelope(
    attachmentType: 'photo' | 'video' | 'file' | 'voice' | 'location' | 'contact' | 'gif' | 'sticker' | 'song',
    messageId: string,
    viewOnce: boolean | undefined,
    meta: { cdnUrl?: string; fileKeyB64?: string; fileIvB64?: string; mimeType?: string; [key: string]: any }
  ) {
    // gif/sticker/song (Trending Songs) carry inline metadata only — no
    // file to protect with fileEncryption.ts's per-file key, same category
    // as location/contact (see this function's own doc comment above).
    // An uploaded song DOES carry real cdnUrl/fileKeyB64/fileIvB64 in
    // `meta` (encrypted+uploaded the same way photo/video/file are, see
    // AttachmentPicker.tsx's "Upload Audio File" handler) — those fields
    // just aren't REQUIRED for 'song' the way they are for the four
    // strictly file-based types, since a Trending Songs share has none.
    const isFileBased = attachmentType === 'photo' || attachmentType === 'video' || attachmentType === 'file' || attachmentType === 'voice';
    // Never fail silently: show the message as not sent.
    const markFailed = () => setMessages(prev => prev.map(m => m.id === messageId && m.sender === 'me' && m.status !== 'read' ? ({ ...m, status: 'failed', uploadProgress: undefined } as Message) : m));
    if (isFileBased && (!meta.cdnUrl || !meta.fileKeyB64 || !meta.fileIvB64)) { markFailed(); return; }
    if (!socket || socket.readyState !== WebSocket.OPEN) { markFailed(); return; }

    const attachmentPayload = { kind: 'attachment', attachmentType, ...meta };

    if (isLegacyGroup) {
      socket.send(JSON.stringify({ type: "live-chat-attachment", payload: attachmentPayload, id: messageId, viewOnce: !!viewOnce }));
      setMessages(prev => prev.map(m => m.id === messageId && m.sender === 'me' && m.status === 'sending' ? ({ ...m, status: 'sent' } as Message) : m));
      return;
    }

    broadcastEncryptedEnvelope(socket, "live-chat-attachment", JSON.stringify(attachmentPayload), { id: messageId, viewOnce: !!viewOnce }).then(ok => {
      if (!ok) console.error('[E2E] Failed to encrypt/send attachment — it was not delivered to any device');
      // Real status: "sent" only once it actually went out.
      setMessages(prev => prev.map(m => m.id === messageId && m.sender === 'me' && m.status !== 'read' ? ({ ...m, status: ok ? 'sent' : 'failed' } as Message) : m));
    });
  }

  // Only plain text can be forwarded for now. A view-once or deleted
  // message is never forwarded.
  const canForward = (msg: Message | null): boolean =>
    !!msg && msg.type === 'text' && !!(msg as any).text && !(msg as any).viewOnce && !msg.recalled;

  const handleForwardMessage = (msg: Message) => {
    if (!canForward(msg)) { flashToast("This message can't be forwarded."); return; }
    setForwardMessage(msg);
    setForwardState({});
    setForwardTargets(null);
    setShowForwardSheet(true);
    setActionMessage(null);
    listConversations()
      .then(list => setForwardTargets(list.filter(c => !c.isGroup && c.participants[0]?.userId && c.conversationId !== chatId)))
      .catch(() => setForwardTargets([]));
  };

  // Sends the text, end-to-end encrypted, to the chosen person's chat.
  const executeForward = async (msg: Message, target: ConversationSummary) => {
    const peer = target.participants[0];
    if (!peer?.userId || forwardState[target.conversationId] === 'sending' || forwardState[target.conversationId] === 'sent') return;
    const name = peer.displayName || peer.username || 'them';
    setForwardState(prev => ({ ...prev, [target.conversationId]: 'sending' }));
    const ok = await sendChatMessageHeadless(myUserId, peer.userId, 'live-chat-message', (msg as any).text, { id: `fwd_${Date.now()}_${Math.random().toString(36).slice(2, 8)}` }).catch(() => false);
    setForwardState(prev => ({ ...prev, [target.conversationId]: ok ? 'sent' : 'failed' }));
    flashToast(ok ? `Forwarded to ${name}` : `Couldn't forward to ${name}. Try again.`);
  };

  const handleSendContact = (contact: { userId: string; displayName: string; handle: string; avatar: string; mutualFriends?: number }) => {
    const contactMsg: Message = {
      id: Date.now().toString(),
      type: 'contact_share',
      sender: 'me',
      time: formatClock(new Date()),
      status: 'sending',
      contact: { displayName: contact.displayName, handle: contact.handle, avatar: contact.avatar }
    };
    setMessages(prev => [...prev, contactMsg]);
    executeSendRipple();
    // Scoping pass, 2026-07-15: contact cards are display metadata only
    // (no CDN file involved), so this rides the same live-chat-attachment
    // pipeline as location — see sendAttachmentEnvelope's doc comment.
    // CON-B55: only the public @handle and name go in the message — never
    // the person's account id. Opening the card goes through the normal
    // profile page, which applies their privacy and block settings.
    sendAttachmentEnvelope('contact', contactMsg.id, false, {
      displayName: contact.displayName,
      handle: contact.handle,
    });
    // Status turns to sent (or failed) when the send really finishes.
  };

  /**
   * Real "poll-start" send (pollStartMessageSchema) — any already-joined
   * room member may start a poll (the earlier canManageStreamChat-based
   * gate was found to only let an ad hoc room's accidental first-joiner
   * ever succeed, see CLAUDE.md's "Fix: poll-authorization gap" section;
   * fixed signaling-side, no client gating needed here). This composer has
   * no multiSelect toggle (unlike StreamPoll.tsx's collab-room polls), so
   * it always sends `multiSelect: false` — the schema itself supports
   * multiSelect as optional either way, so this is a UI choice, not a
   * wire-format limitation. Option ids include a timestamp (not a plain
   * index) to satisfy POLL_OPTION_ID_RE and avoid any risk of collision.
   * The local message is appended optimistically as 'sending' and only
   * flips to 'sent' (with its real server pollId attached) once the
   * "poll-started" broadcast confirms it — see the ws.onmessage handler.
   */
  const handleSendPoll = (question: string, options: string[], viaSocket?: WebSocket) => {
    const sock = viaSocket || socket;
    const trimmedOptions = options.map(o => o.trim()).filter(Boolean).slice(0, 10);
    if (!question.trim() || trimmedOptions.length < 2) return;
    if (!sock || sock.readyState !== WebSocket.OPEN) {
      setWsError('Not connected — try sending this poll again once reconnected');
      return;
    }
    const now = Date.now();
    const optionInputs = trimmedOptions.map((text, i) => ({ id: `opt-${now}-${i}`, text: text.slice(0, 100) }));

    if (isLegacyGroup) {
      // Old device-only groups: the server-counted poll, as before.
      const localId = now.toString();
      setMessages(prev => [...prev, { id: localId, type: 'poll', sender: 'me', time: formatClock(new Date(now)), status: 'sending', poll: { question, options: optionInputs.map(o => ({ ...o, votes: [] })), multiSelect: false } } as Message]);
      pendingPollLocalIdRef.current = localId;
      sock.send(JSON.stringify({ type: 'poll-start', question, options: optionInputs, multiSelect: false }));
      return;
    }

    const pollId = `poll_${now}_${Math.floor(Math.random() * 1e6)}`;
    const pollMsg: Message = {
      id: pollId,
      type: 'poll',
      sender: 'me',
      createdAt: now,
      time: formatClock(new Date(now)),
      status: 'sending',
      poll: { question: question.trim().slice(0, 300), options: optionInputs.map(o => ({ ...o, votes: [] })), multiSelect: false, pollId, e2e: true, creatorId: 'me' } as any,
    } as Message;
    setMessages(prev => [...prev, pollMsg]);
    executeSendRipple();
    broadcastEncryptedEnvelope(sock, 'live-chat-attachment', JSON.stringify({ kind: 'attachment', attachmentType: 'poll', pollId, question: question.trim().slice(0, 300), options: optionInputs }), { id: pollId }).then(ok => {
      // CON-B57: 'queued' here was never sent again. 'failed' shows
      // "Not sent · Tap to retry", which sends the same poll again.
      setMessages(prev => prev.map(m => m.id === pollId ? { ...m, status: ok ? 'sent' : 'failed' } as Message : m));
    });
  };

  /**
   * Feature: per-message reactions (message-reaction-added/
   * message-reaction-removed). Sends over the real signaling connection
   * using the SAME encrypted-vs-plaintext split live-chat-message already
   * draws: 1:1 chats get a REAL E2EE `envelope` (messageId/emoji/action
   * encoded inside, via broadcastEncryptedEnvelope's existing per-device
   * fan-out — same peer + self-sync delivery every other encrypted chat
   * action already gets); group chats get plaintext top-level `messageId`/
   * `emoji` fields, matching group TEXT's own current plaintext boundary
   * (see CLAUDE.md's "Feature: per-message reactions" section — encrypting
   * only the reaction while the message it reacts to stays plaintext would
   * be a false sense of protection, not real confidentiality). Unlike the
   * room-wide "reaction" burst type, this server does NOT echo either new
   * type back to the originating connection (excludeConnectionId) — the
   * local optimistic update in handleReact below is this device's only
   * confirmation, matching message-recall/message-edit's existing "apply
   * locally, then fire and forget" pattern.
   */
  function sendReactionUpdate(action: 'add' | 'remove', messageId: string, emoji: string) {
    if (!socket || socket.readyState !== WebSocket.OPEN) return;
    const wsType = action === 'add' ? 'message-reaction-added' : 'message-reaction-removed';

    if (isLegacyGroup) {
      socket.send(JSON.stringify({ type: wsType, messageId, emoji }));
      return;
    }

    broadcastEncryptedEnvelope(socket, wsType, JSON.stringify({ kind: 'reaction', messageId, emoji, action })).then(ok => {
      if (!ok) console.error(`[E2E] Failed to send reaction ${action} — it only took effect locally`);
    });
  }

  const handleReact = (messageId: string, emoji: string) => {
    const target = messages.find(m => m.id === messageId);
    if (!target) return;
    const alreadyMine = (target.reactions?.[emoji] || []).includes('me');
    const action: 'add' | 'remove' = alreadyMine ? 'remove' : 'add';

    setMessages(prev => prev.map(m => {
      if (m.id === messageId) {
        const reactions = m.reactions ? { ...m.reactions } : {};
        const currentUsers = reactions[emoji] || [];
        if (action === 'remove') {
          reactions[emoji] = currentUsers.filter(u => u !== 'me');
          if (reactions[emoji].length === 0) delete reactions[emoji];
        } else {
          reactions[emoji] = [...currentUsers, 'me'];
        }
        return { ...m, reactions };
      }
      return m;
    }));
    setActionMessage(null);

    sendReactionUpdate(action, messageId, emoji);
  };

  // Real group-membership backend fix: starts a group call with REAL
  // inviteeIds fetched from GET /group-chats/:chatId/members (Fix P1.1e's
  // call_invites boundary), replacing the `[]` this screen sent before —
  // see onVoiceCall/onVideoCall below, which previously flagged this as
  // an unresolved gap ("only whichever member's tap wins the room's
  // auto-provisioning race can join"). A 'not_found' roster fetch means
  // this chatId has no real backend group at all (an old, pre-this-
  // feature mock-only group — see mockChatDirectory.ts's `group_<ts>`
  // local-only groups) — per this fix's own "fail clearly, not silently"
  // requirement, that case surfaces a real callError via the existing
  // CallErrorBanner instead of silently starting a call only the local
  // tapper can join. Any OTHER roster-fetch failure (network, rate
  // limit, transient 403) degrades to the pre-existing best-effort
  // behavior (start with inviteeIds: []) rather than blocking the call
  // outright — those are the same class of transient failures
  // broadcastEncryptedEnvelope's own peer-device-list lookup already
  // tolerates the same way.
  const startGroupCallWithRealInvitees = async (type: "audio" | "video") => {
    const groupChatId = chatId || "unknown";
    useCallStore.getState().setCollabRoomActive(true);
    let inviteeIds: string[] = [];
    try {
      const members = await fetchGroupMembers(groupChatId);
      inviteeIds = members.map(m => m.userId).filter(id => id !== myUserId);
    } catch (err) {
      if (err instanceof GroupChatApiError && err.code === "not_found") {
        useCallStore.getState().setCallError("This group hasn't been set up for calling yet — recreate it to enable group calls with real invites.");
        useCallStore.getState().setCollabRoomActive(false);
        return;
      }
      console.error('[GroupCall] Failed to fetch real member roster for invites — starting with no invitees:', err);
    }
    await startGroupCall(groupChatId, [], type, true, inviteeIds);
  };

  // Answering a group call ring opens this chat; join its call here, inside
  // the group's own call panel (not a 1:1 call screen).
  useEffect(() => {
    if (!chatId || !isGroupChat) return;
    const type = useCallStore.getState().takePendingGroupJoin(chatId);
    if (type && !useCallStore.getState().isActive) void startGroupCallWithRealInvitees(type);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatId, isGroupChat]);

  return (
    <div className="w-full h-full flex flex-col relative z-[999] bg-black overflow-hidden">
      <ChatBackground themeId={showThemeSelector ? previewThemeId : themeId} mood={mood} energyLevel={energyLevel} energyOn={energyOn} />
      
      {/* Energy Level Indicator */}
      <div className="absolute top-16 right-4 z-[45] flex items-center gap-1 opacity-70 pointer-events-none">
        <span className="text-[10px] text-white/50 mr-1 select-none">⚡</span>
        <div className="flex gap-0.5">
           {[...Array(5)].map((_, i) => (
             <motion.div 
               key={i} 
               animate={
                  energyLevel > i * 20 
                    ? { backgroundColor: energyLevel >= 80 ? [COLORS.gold, '#FFA500', COLORS.gold] : '#FFF', scale: energyLevel >= 80 ? [1, 1.2, 1] : 1 } 
                    : { backgroundColor: 'rgba(255,255,255,0.2)' }
               }
               transition={{ repeat: Infinity, duration: 1 }}
               className="w-1.5 h-1.5 rounded-full"
             />
           ))}
        </div>
      </div>

      <ChatHeader 
        name={recipientUser.displayName}
        avatar={recipientUser.avatar}
        // SYS-B10: no "Online now" while our own live connection is down.
        isOnline={!isGroupChat && peerOnline === true && !isBrowserOffline && !wsLoading && !wsError && !wsReconnecting}
        isTyping={isOtherTyping}
        currentMood={otherMood}
        onThemeSelectClick={() => setShowThemeSelector(true)}
        onBack={() => navigate(-1)}
        bond={bond!}
        onBondClick={() => bond && setShowSparkDetail(true)}
        isGroup={isGroupChat}
        subtitle={isGroupChat && groupMemberCount ? groupMembersLine(
          // CON-I13: names of the people in the group (you last), not only a count.
          [...groupMemberIds.filter(id => id !== myUserId), ...groupMemberIds.filter(id => id === myUserId)].map(id => { if (id === myUserId) return 'You'; const d = resolveGroupSenderDisplay(chatId!, id); return d.resolved ? d.senderName : ''; }),
          groupMemberCount,
        ) : undefined}
        // CON-B43 + DECISIONS.md #5: the Group Settings sheet only offered
        // slow mode and disappearing messages, and neither was ever saved
        // or sent to anyone. Hidden until they're real.
        onGroupSettingsClick={SHOW_GROUP_SETTINGS ? () => setShowGroupSettings(true) : undefined}
        readReceiptsEnabled={readReceiptsEnabledForThisChat}
        onToggleReadReceipts={handleToggleReadReceiptsForChat}
        onProfileClick={openProfileOrInfo}
        extraMenuItems={chatMenuItems}
        securityState={safetyPeerId ? safetyState : undefined}
        securityLabel={safetyState === 'changed' ? snT('snChangedBadge') : snT('snVerifiedBadge')}
        onSecurityClick={() => setShowSafetyNumber(true)}
        pinnedText={pinnedMessages.length > 0 ? (pinnedMessages[pinnedIndex % pinnedMessages.length].type === 'text' ? (pinnedMessages[pinnedIndex % pinnedMessages.length] as any).text : '📎 Media') : undefined}
        pinnedCount={pinnedMessages.length}
        onPinnedBannerClick={() => { if (pinnedMessages.length > 1) setPinnedIndex(i => (i + 1) % pinnedMessages.length); }}
        onReactToMood={(emoji) => {
           const myMoodObj = CHAT_MOODS.find(m => m.id === mood);
           if (!myMoodObj) return;

           setTimeout(() => {
              setReactionToast({
                name: recipientUser.displayName.split(' ')[0],
                emoji: "💜",
                moodEmoji: myMoodObj.emoji,
                moodLabel: myMoodObj.label
              });
              
              setTimeout(() => {
                setReactionToast(null);
              }, 4000);
           }, 1500);
        }}
        onVoiceCall={() => {
          // Phase 11.5: previously always called the 1:1 startCall, even
          // for a group chat — startGroupCall was never called ANYWHERE in
          // the app (confirmed by grepping the whole src/ tree), so a
          // group chat's call button silently started a fake "1:1 call"
          // shaped for a single person even though the chat has many
          // members, and the real group/mesh calling engine (already built
          // in Phase 10/11) had no way to ever be reached. roomId = chatId
          // so every member of this group who taps this button joins the
          // SAME room. No formal "host" concept exists for an ad hoc group
          // chat call (unlike a live stream's real host/co-host roles), so
          // isLocalHost is always false here — host-only controls simply
          // don't show for anyone.
          if (isGroupChat) {
            // Phase 12: render inline (GroupCollabCallPanel, alongside
            // chat) instead of VideoCallScreen/AudioCallScreen's
            // full-screen takeover — see collabRoomActive's doc comment
            // on callStore.ts. startGroupCallWithRealInvitees sets it
            // before starting the call so there's no frame where the
            // full-screen overlay could flash on first.
            void startGroupCallWithRealInvitees("audio");
          } else {
            startCall("audio", {
              id: chatId || "unknown",
              name: recipientUser.displayName,
              avatar: recipientUser.avatar,
              online: true,
              // Real signaling userId, if this contact was ever resolved via
              // "add contact by username" (contactResolution.ts, merged into
              // getChatById by mockChatDirectory.ts). Absent for old/unresolved
              // mock contacts — callStore.startCall's own check surfaces a
              // clear error in that case rather than dialing the mock chatId.
              signalingUserId: resolvedChat.signalingUserId,
            });
          }
        }}
        onVideoCall={() => {
          if (isGroupChat) {
            void startGroupCallWithRealInvitees("video");
          } else {
            startCall("video", {
              id: chatId || "unknown",
              name: recipientUser.displayName,
              avatar: recipientUser.avatar,
              online: true,
              signalingUserId: resolvedChat.signalingUserId,
            });
          }
        }}
      />

      {isRealGroup && groupPinned && (() => {
        const found = messages.find(m => String(m.id) === groupPinned.messageId && !m.recalled && !deletedIds.has(String(m.id)));
        const label = found && found.type === 'text' ? (found as any).text : 'Announcement pinned. Open Group Info to read it.';
        return (
          <div className="mx-3 mt-2 flex items-center gap-2 rounded-xl bg-neon-blue/10 border border-neon-blue/30 px-3 py-2" data-testid="pinned-announcement-bar">
            <button
              type="button"
              className="flex-1 min-w-0 flex items-center gap-2 text-left"
              onClick={() => { if (found) setJumpMessageId(String(found.id)); else navigate(`/group/info?id=${chatId}`); }}
              aria-label="Go to pinned announcement"
            >
              <Megaphone size={16} className="text-neon-blue shrink-0" aria-hidden />
              <span className="text-[13px] text-white truncate">{label}</span>
            </button>
            {amGroupAdmin && (
              <button type="button" onClick={() => pinAnnouncementForAll(null)} className="hit-44 p-1 text-white/60 hover:text-white shrink-0" aria-label="Unpin announcement for everyone">
                <XIcon size={16} />
              </button>
            )}
          </div>
        );
      })()}

      {chatSearchOpen && (
        <ChatSearchBar
          query={chatSearchQuery}
          onQueryChange={setChatSearchQuery}
          index={chatSearchIndex}
          count={chatSearchMatches.length}
          onPrev={() => setChatSearchIndex(i => stepMatch(i, chatSearchMatches.length, -1))}
          onNext={() => setChatSearchIndex(i => stepMatch(i, chatSearchMatches.length, 1))}
          onClose={() => { setChatSearchOpen(false); setChatSearchQuery(''); }}
        />
      )}

      {/* Phase 12: inline collaboration room — real E2E-path chat (this
          screen's own MessageList/ChatInput below, NOT StreamChat) side by
          side with the group call grid, reactions, raise-hand, and polls,
          instead of a full-screen call takeover. Only ever shown for a
          group call scoped to THIS chat's own room id. */}
      {showCollabRoom && (
        <GroupCollabCallPanel
          chatId={chatId || "unknown"}
          myUserId={myUserId}
          myName={currentUser?.displayName || currentUser?.username}
          myAvatar={currentUser?.avatar}
        />
      )}

      {moodSignal && (
        <AnimatePresence>
          <motion.div 
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: -20 }}
            className="absolute top-24 inset-x-0 mx-auto w-max z-40 bg-white/10 backdrop-blur-md px-4 py-1.5 rounded-full border border-white/10 shadow-lg"
          >
             <span className="text-white/90 text-sm font-medium">{moodSignal.name} is feeling {moodSignal.mood}!</span>
          </motion.div>
        </AnimatePresence>
      )}

      {reactionToast && (
        <AnimatePresence>
          <motion.div 
            initial={{ opacity: 0, y: 50, scale: 0.5 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -50, scale: 0.5 }}
            className="absolute bottom-24 inset-x-0 mx-auto w-max z-50 bg-skrim-surface-2 border border-white/10 shadow-2xl px-5 py-3 rounded-2xl flex items-center gap-3"
          >
             <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-2xl">
                {reactionToast.emoji}
             </div>
             <div>
                <div className="text-white font-medium text-sm">
                   {reactionToast.name} reacted {reactionToast.emoji}
                </div>
                <div className="text-white/50 text-xs">
                   to your {reactionToast.moodEmoji} {reactionToast.moodLabel} mood!
                </div>
             </div>
          </motion.div>
        </AnimatePresence>
      )}

      {conversationLookup !== 'ok' && (
        <div className="absolute top-[60px] inset-x-0 z-40 px-4 pt-2" role="alert" data-testid="chat-not-found">
          <div className="bg-skrim-surface-2 border border-white/10 rounded-xl p-3 flex items-center justify-between gap-3">
            <span className="text-white/80 text-xs font-medium">
              {conversationLookup === 'missing' ? "This chat isn't available. It may not have started yet." : "Couldn't load this chat."}
            </span>
            <div className="flex gap-2 shrink-0">
              <button onClick={() => setConversationRetryTick(t => t + 1)} className="text-xs font-bold text-neon-purple">Retry</button>
              <button onClick={() => navigate('/connect')} className="text-xs font-bold text-white/60">Chats</button>
            </div>
          </div>
        </div>
      )}

      {wsLoading && conversationLookup === 'ok' && (
        <div className="absolute top-[60px] inset-x-0 z-40 px-4 pt-2">
           <div className="bg-white/5 backdrop-blur-md border border-white/10 rounded-xl p-3 flex justify-center items-center gap-2 shadow-lg" role="status">
              <div className="w-3.5 h-3.5 rounded-full border-2 border-t-transparent border-neon-purple animate-spin" />
              <span className="text-white/60 font-medium text-xs">{wsSlow ? 'This is taking longer than usual.' : 'Connecting…'}</span>
              {wsSlow && (
                <span className="flex gap-3 ml-2" data-testid="chat-open-slow">
                  <button onClick={() => setWsRetryKey(k => k + 1)} className="text-xs font-bold text-neon-purple">Retry</button>
                  <button onClick={() => navigate(-1)} className="text-xs font-bold text-white/60">Back</button>
                </span>
              )}
           </div>
        </div>
      )}

      {!wsLoading && wsReconnecting && !wsError && !isBrowserOffline && conversationLookup === 'ok' && (
        <div className="absolute top-[60px] inset-x-0 z-40 px-4 pt-2" role="status" data-testid="reconnecting-banner">
          <div className="bg-skrim-surface-2 border border-white/10 rounded-xl px-3 py-2 flex items-center gap-2 text-white/70 text-xs font-medium">
            <div className="w-3 h-3 rounded-full border-2 border-t-transparent border-white/50 animate-spin" />
            Reconnecting… messages you send will go out once you're back.
          </div>
        </div>
      )}

      {isBrowserOffline && !groupAccessRevoked && (
        <div className="absolute top-[60px] inset-x-0 z-40 px-4 pt-2" role="status" data-testid="offline-banner">
          <div className="bg-skrim-surface-2 border border-white/10 rounded-xl px-3 py-2 text-white/80 text-xs font-medium">
            You're offline. Messages you send now will go out when you're back online.
          </div>
        </div>
      )}

      {wsError && !groupAccessRevoked && !isBrowserOffline && (
        <div className="absolute top-[60px] inset-x-0 z-40 px-4 pt-2">
           <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3 flex justify-between items-center shadow-lg">
              <span className="text-red-400 font-medium text-xs">{wsError}</span>
              {/* Blocked is permanent for this pair, not a transient connection
                  problem — retrying/reloading won't help, so skip the action. */}
              {!wsErrorIsBlocked && (
                <button onClick={() => setWsRetryKey((k) => k + 1)} className="text-[10px] bg-white/10 hover:bg-white/20 px-2 py-1 rounded text-white font-bold">RETRY</button>
              )}
           </div>
        </div>
      )}

      {bond?.atRisk && (
        <div className="absolute top-[60px] inset-x-0 z-40 px-4 pt-2">
           {/* Low round 12 (VIS-B10/B15): app colours, and no button that does nothing. */}
           <div className="bg-gradient-to-r from-neon-purple/90 to-neon-blue/80 rounded-xl p-3 flex items-center gap-2 shadow-lg">
              <Flame className="w-5 h-5 text-white shrink-0" aria-hidden="true" />
              <span className="text-white font-medium text-sm">Your {bond.count}-day flow ends at midnight ({streakLeftLabel()}). Send a message to keep it going.</span>
           </div>
        </div>
      )}

      {/* Pinned banner is now in ChatHeader */}

      {(() => {
        // The note the other person (or you) wrote with the chat request —
        // kept on the server so it isn't lost once the request is accepted.
        const intro = chatId && isRealConversationId(chatId) ? getCachedConversation(chatId)?.requestIntro : null;
        if (!intro?.text) return null;
        const fromPeer = intro.fromUserId === peerUserId;
        return (
          <div className="px-4 pt-2 shrink-0" data-testid="request-intro-note">
            <div className="bg-white/5 border border-white/10 rounded-xl px-3 py-2">
              <p className="text-white/40 text-[10px] font-bold uppercase tracking-wider mb-0.5">
                {fromPeer ? `${recipientUser.displayName || 'They'} wrote with their chat request` : 'You wrote with your chat request'}
              </p>
              <p className="text-white/80 text-sm whitespace-pre-wrap break-words">{intro.text}</p>
            </div>
          </div>
        );
      })()}

      {/* Low round 2 (CON-B79): an empty chat says what to do and that it is private. */}
      {displayMessages.length === 0 && !wsLoading && (
        <div className="mx-auto mt-10 max-w-xs text-center px-6" data-testid="empty-chat-hint">
          <p className="text-white font-semibold">Say hi to {(recipientUser.displayName || 'them').split(' ')[0]}</p>
          {!isLegacyGroup && <p className="text-white/60 text-xs mt-1">Messages here are end-to-end encrypted. Only the people in this chat can read them.</p>}
        </div>
      )}
      <MessageList 
        messages={displayMessages}
        myMood={mood}
        theme={"dark"}
        isOtherTyping={isOtherTyping}
        pinnedMessageIds={pinnedMessages.map(m => m.id)}
        onLongPress={(msg) => setActionMessage(msg)}
        onReactionClick={(msg) => setReactionSheetMessage(msg)}
        onAcceptChallenge={handleAcceptChallenge}
        onDeclineChallenge={handleDeclineChallenge}
        onRematchChallenge={handleRematchChallenge}
        onReply={(msg) => { setEditingMessage(null); setReplyingTo(msg); }}
        onDoubleTap={(msg) => { if (!msg.recalled) handleReact(String(msg.id), '❤️'); }}
        tallyText={challengeTallyLine}
        starredIds={starredIds}
        onVotePoll={handleVotePoll}
        onEndPoll={handleEndPoll}
        highlightMessageId={highlightMessageId}
      />

      <SuggestedReplies 
        replies={suggestedReplies}
        onSelect={(text) => {
          setSuggestedReplies([]);
          handleSendMessage(text);
        }}
      />

      {/* Phase 4d: scheduled messages waiting to fire — pure local
          metadata, never shown as if already sent. Tap to edit/reschedule
          or cancel; cancelling here guarantees nothing gets sent. */}
      {scheduledItems.length > 0 && (
        <div className="px-4 pb-2 flex flex-col gap-1.5 shrink-0" data-testid="scheduled-strip">
          {/* CON-I17: how many are waiting, and an honest note on when they go. */}
          <div className="flex items-center gap-2 text-[11px] text-white/55 px-1">
            <Clock className="w-3 h-3 text-neon-purple shrink-0" aria-hidden />
            <span className="font-bold text-white/75">Scheduled ({scheduledItems.length})</span>
            <span className="truncate">· sends while this chat is open</span>
          </div>
          {scheduledItems.map(item => (
            <button
              key={item.id}
              onClick={() => setEditingScheduledId(item.id)}
              className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-left hover:bg-white/10 transition-colors"
            >
              <Clock className="w-3.5 h-3.5 text-neon-purple shrink-0" />
              <span className="flex-1 text-white/80 text-xs truncate">{item.text}</span>
              {(item.scheduledFor || 0) <= Date.now() ? (
                <span className="text-amber-300 text-[10px] font-bold shrink-0">Sending now</span>
              ) : (
              <span className="text-white/40 text-[10px] shrink-0">
                {new Date(item.scheduledFor || 0).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
              </span>
              )}
              <span
                role="button"
                aria-label="Cancel scheduled message"
                onClick={(e) => { e.stopPropagation(); removeOutboxItem(item.id); }}
                className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white/50 hover:text-white shrink-0"
              >
                ✕
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Ripple effect container */}
      <div className="relative w-full shrink-0">
         {sendRipple && (
            <motion.div
               key={sendRipple.id}
               className="absolute bottom-0 left-1/2 rounded-full pointer-events-none z-0 mix-blend-screen"
               initial={{ width: 0, height: 0, x: '-50%', y: '50%', opacity: 0.5, border: `2px solid ${sendRipple.color}` }}
               animate={{ width: 600, height: 600, opacity: 0, border: `10px solid ${sendRipple.color}` }}
               transition={{ duration: 0.6, ease: 'easeOut' }}
            />
         )}

{groupAccessRevoked ? (
         <div className="px-4 py-4 border-t border-white/10 bg-skrim-surface-2 flex items-center justify-between gap-3" role="status">
            <span className="text-white/80 text-sm font-medium">
              {groupAccessRevoked === 'left' ? 'You left this group, so you can\'t send messages here.' : 'You were removed from this group, so you can\'t send messages here.'}
            </span>
            <button onClick={() => navigate(-1)} className="shrink-0 text-xs font-bold px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white">Back</button>
         </div>
         ) : isRealGroup && groupOnlyAdminsSend && !amGroupAdmin ? (
         <div className="px-4 py-4 border-t border-white/10 bg-skrim-surface-2 flex items-center justify-center gap-2 text-white/70 text-sm" role="status" data-testid="admins-only-bar">
            <Lock size={16} aria-hidden /> Only admins can send messages in this group.
         </div>
         ) : (
         <ChatInput
            key={chatId || 'chat'}
            draftKey={chatId || undefined}
            mentionCandidates={mentionCandidates}
            currentMood={mood}
            onSetMood={handleSetMood}
            onSendMessage={handleSendMessage}
            onScheduleSend={handleScheduleSend}
            onSendVoice={handleSendVoice}
            onSendGif={handleSendGif}
            onSendSticker={handleSendSticker}
            onSendAttachment={handleSendAttachment}
            onOpenGamePicker={() => setShowGamePicker(true)}
            onTyping={handleUserTyping}
            slowModeCooldown={SHOW_GROUP_SETTINGS && isGroupChat ? groupSettings.slowModeCooldown : 0}
            onOpenContactPicker={() => setShowContactPicker(true)}
            onOpenPollCreator={() => setShowPollCreator(true)}
            replyingTo={replyingTo ? {
               senderName: replyingTo.sender === 'me' ? 'You' : recipientUser.displayName,
               text: replyingTo.type === 'text' ? (replyingTo.text || '') : 'Attachment'
            } : null}
            onCancelReply={() => setReplyingTo(null)}
            editingMessage={editingMessage}
            onEditMessage={handleEditMessage}
            onCancelEdit={() => setEditingMessage(null)}
            initialDraftText={prefillMessage || autoSendFallback || undefined}
         />
         )}
      </div>

      <AnimatePresence>
        {showGamePicker && (
          <GameChallengePicker
            onClose={() => setShowGamePicker(false)}
            onSendChallenge={handleSendChallenge}
            opponentName={recipientUser.displayName.split(' ')[0]}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {scheduleDraft && (
          <ScheduleSendSheet
            initialText={scheduleDraft.text}
            onConfirm={(text, scheduledFor) => {
              if (chatId) {
                enqueueScheduled({
                  chatId,
                  peerUserId,
                  isGroupChat: !!isGroupChat,
                  text,
                  viewOnce: scheduleDraft.viewOnce,
                  scheduledFor
                });
              }
              setScheduleDraft(null);
            }}
            onClose={() => setScheduleDraft(null)}
          />
        )}
        {editingScheduledId && (() => {
          const item = scheduledItems.find(i => i.id === editingScheduledId);
          if (!item) return null;
          return (
            <ScheduleSendSheet
              key={item.id}
              initialText={item.text}
              initialScheduledFor={item.scheduledFor}
              onConfirm={(text, scheduledFor) => {
                updateScheduledItem(item.id, { text, scheduledFor });
                setEditingScheduledId(null);
              }}
              onDelete={() => {
                removeOutboxItem(item.id);
                setEditingScheduledId(null);
              }}
              onClose={() => setEditingScheduledId(null)}
            />
          );
        })()}
      </AnimatePresence>

      <AnimatePresence>
        {activeChallengeMessage && activeChallengeMessage.type === 'challenge' && (
          <GameModal
            game={AVAILABLE_GAMES.find(g => g.id === activeChallengeMessage.game) || AVAILABLE_GAMES[0]}
            scoreToBeat={activeChallengeMessage.score}
            opponentName={recipientUser.displayName}
            onClose={() => setActiveChallengeMessage(null)}
            onFinish={handleFinishGame}
          />
        )}
      </AnimatePresence>

      {showThemeSelector && (
         <div className="fixed inset-0 z-[9999] flex flex-col justify-end">
            <div className="absolute inset-0 z-0 bg-transparent" onClick={() => setShowThemeSelector(false)} />
            <motion.div 
               initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
               transition={{ type: 'spring', damping: 25, stiffness: 200 }}
               className="sheet-panel w-full relative z-10 bg-[#0A0A0A]/95 backdrop-blur-xl border-t border-white/10 rounded-t-3xl p-6 flex flex-col max-h-[85vh] shadow-[0_-20px_50px_rgba(0,0,0,0.5)]"
            >
               <div className="w-12 h-1.5 bg-white/20 rounded-full mx-auto mb-6" />
               <div className="flex justify-between items-center mb-6">
                  <button onClick={() => setShowThemeSelector(false)} aria-label="Back" className="min-w-11 min-h-11 justify-center min-h-[44px] text-white hover:text-white/70 flex items-center gap-2">
                     <ChevronLeft size={24} /> 
                     <span className="font-bold text-lg">Chat Background</span>
                  </button>
               </div>
               
               {/* Medium round 13 (CON-B72): the list scrolls above the button, so
                   the button never covers the Energy Animation switch. */}
               <div className="flex-1 min-h-0 overflow-y-auto pr-2 no-scrollbar">
                  <div className="text-white/50 text-xs font-bold uppercase tracking-wider mb-3">Live Preview</div>
                  
                  <div 
                     className="w-full h-32 rounded-2xl mb-6 relative overflow-hidden border border-white/10"
                     style={{ backgroundColor: CHAT_THEMES.find(t => t.id === previewThemeId)?.preview }}
                  >
                     <div className="absolute inset-0 bg-black/20" />
                     <div className="absolute inset-0 p-3 flex flex-col justify-end gap-2 text-xs">
                        <div className="bg-white/10 backdrop-blur-md px-3 py-2 rounded-2xl rounded-tl-sm self-start text-white/90">
                           How do you like this theme?
                        </div>
                        <div 
                           className="px-3 py-2 rounded-2xl rounded-tr-sm self-end text-white font-semibold [text-shadow:0_1px_2px_rgba(0,0,0,0.45)]"
                           style={{ background: `linear-gradient(to right, ${CHAT_THEMES.find(t => t.id === previewThemeId)?.orbs[0] || '#fff'}, ${CHAT_THEMES.find(t => t.id === previewThemeId)?.orbs[1] || '#ccc'})` }}
                        >
                           It looks beautiful! ✨
                        </div>
                     </div>
                  </div>

                  <div className="text-white/50 text-xs font-bold uppercase tracking-wider mb-3">Choose Theme</div>
                  <div className="grid grid-cols-4 gap-3 mb-8">
                     {CHAT_THEMES.map(t => (
                        <button 
                           key={t.id}
                           onClick={() => setPreviewThemeId(t.id)}
                           className={`flex flex-col items-center gap-2 p-2 rounded-xl border transition-all ${previewThemeId === t.id ? 'border-neon-purple bg-white/10' : 'border-transparent hover:bg-white/5'}`}
                        >
                           <div className="w-12 h-12 rounded-full relative overflow-hidden border border-white/10 shadow-lg flex items-center justify-center font-bold text-lg" style={{ backgroundColor: t.preview }}>
                              <div className="absolute top-0 right-0 w-8 h-8 rounded-full filter blur-md" style={{ backgroundColor: t.orbs[0] }} />
                              <div className="absolute bottom-0 left-0 w-8 h-8 rounded-full filter blur-md" style={{ backgroundColor: t.orbs[1] }} />
                              <span className="relative z-10 drop-shadow-md">{t.emoji}</span>
                           </div>
                           <span className="text-[10px] text-center font-medium leading-tight text-white/80">{t.name}</span>
                        </button>
                     ))}
                  </div>
                  
                  <div className="bg-white/5 rounded-2xl p-4 border border-white/5 mb-6 flex justify-between items-center">
                     <div>
                        <div className="text-white font-medium mb-1">Energy Animation</div>
                        <div className="text-white/50 text-[11px]">Chat activity speeds up elements</div>
                     </div>
                     <button 
                        onClick={handleEnergyToggle}
                        role="switch"
                        aria-checked={energyOn}
                        aria-label="Energy Animation"
                        className={`hit-44 w-12 h-6 rounded-full relative transition-colors shrink-0 ${energyOn ? 'bg-neon-purple' : 'bg-white/20'}`}
                     >
                        <motion.div 
                           className="w-5 h-5 bg-white rounded-full absolute top-0.5 shadow-md"
                           animate={{ left: energyOn ? 'calc(100% - 22px)' : '2px' }}
                        />
                     </button>
                  </div>
               </div>

               <button 
                  onClick={handleApplyTheme}
                  className="btn-primary w-full mt-4 shrink-0 !rounded-xl !py-3.5"
               >
                  <Check size={18} /> Apply Theme
               </button>
            </motion.div>
         </div>
      )}

      {/* existing modals  */}
      {showSparkDetail && bond && (
        <BondDetailModal 
          chatId={chatId!}
          contactName={recipientUser.displayName}
          flow={bond}
          onClose={() => setShowSparkDetail(false)}
          onUpdate={(f) => setBond(f)}
        />
      )}

      {showMilestone && (
        <BondMilestoneModal 
          milestone={showMilestone}
          contactName={recipientUser.displayName}
          onDismiss={() => setShowMilestone(null)}
        />
      )}

      {showBrokenFlow && (
        <BrokenBondScreen 
          contactName={recipientUser.displayName}
          bestScore={showBrokenFlow}
          onDismiss={() => setShowBrokenFlow(null)}
        />
      )}

      {mediaViewer && (
        <AnimatePresence>
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[10000] bg-black/95 flex flex-col"
          >
            {/* Header */}
            <div className="flex justify-between items-center p-4 bg-gradient-to-b from-black/50 to-transparent z-10 absolute top-0 inset-x-0">
               <div className="flex items-center gap-4">
                 <button onClick={() => setMediaViewer(null)} className="text-white hover:text-white/70">
                   <span className="text-2xl leading-none">✕</span>
                 </button>
                 <div>
                   <span className="text-white font-medium">{mediaViewer.sender === 'me' ? 'You' : recipientUser.displayName}</span>
                   {mediaViewer.viewOnce && (
                     <div className="flex items-center gap-1 mt-0.5">
                       <span className="text-[10px] text-neon-purple font-bold uppercase tracking-wider">👁️ View once · disappears after closing</span>
                     </div>
                   )}
                 </div>
               </div>
               {!mediaViewer.viewOnce && (
                 <div className="flex items-center gap-4 text-xl">
                   <button className="text-white hover:opacity-70">⬇️</button>
                   <button className="text-white hover:opacity-70">📤</button>
                 </div>
               )}
            </div>
            
            {/* Media Content */}
            <div className="flex-1 overflow-hidden relative flex items-center justify-center">
               {mediaViewer.type === 'text' && (
                 <div className="max-w-[85%] px-6 py-8 text-center">
                   <p className="text-white text-2xl leading-relaxed break-words">{mediaViewer.text}</p>
                 </div>
               )}
               {mediaViewer.type === 'post_photo' && (
                 <TransformWrapper>
                   <TransformComponent wrapperClass="!w-screen !h-screen flex items-center justify-center relative">
                     <img 
                       src={mediaViewer.photoUrl || null} 
                       alt="Pulse Preview" 
                       className="max-w-full max-h-[85vh] object-contain select-none cursor-zoom-in" 
                     />
                   </TransformComponent>
                 </TransformWrapper>
               )}
               {mediaViewer.type === 'photo' && (
                 mediaViewer.photo.uri ? (
                   <TransformWrapper>
                     <TransformComponent wrapperClass="!w-screen !h-screen flex items-center justify-center relative">
                       <img 
                         src={mediaViewer.photo.uri || null} 
                         alt="Viewer" 
                         className="max-w-full max-h-[85vh] object-contain select-none cursor-zoom-in" 
                         style={{ filter: mediaViewer.photo.filter === 'Vivid' ? 'saturate(200%)' : mediaViewer.photo.filter === 'Cool' ? 'hue-rotate(90deg)' : mediaViewer.photo.filter === 'Warm' ? 'sepia(50%)' : 'none' }}
                       />
                     </TransformComponent>
                   </TransformWrapper>
                 ) : (
                   <div 
                     className="w-full flex-1 flex items-center justify-center text-[150px] relative"
                     style={{ backgroundColor: mediaViewer.photo.color, filter: mediaViewer.photo.filter === 'Vivid' ? 'saturate(200%)' : mediaViewer.photo.filter === 'Cool' ? 'hue-rotate(90deg)' : mediaViewer.photo.filter === 'Warm' ? 'sepia(50%)' : 'none' }}
                   >
                     {mediaViewer.photo.emoji}
                   </div>
                 )
               )}
               {mediaViewer.type === 'video' && (
                 mediaViewer.video.uri ? (
                   <div className="w-full flex-1 flex items-center justify-center relative max-h-[85vh]">
                     <video 
                       src={mediaViewer.video.uri || null} 
                       controls 
                       autoPlay 
                       loop 
                       playsInline
                       className="max-w-full max-h-full object-contain" 
                     />
                   </div>
                 ) : (
                   <div 
                     className="w-full flex-1 flex items-center justify-center text-[150px] relative"
                     style={{ backgroundColor: mediaViewer.video.color }}
                   >
                     {mediaViewer.video.emoji}
                     <div className="absolute inset-0 bg-black/20 flex items-center justify-center pointer-events-none">
                       <Play fill="white" size={80} className="text-white opacity-80" />
                     </div>
                   </div>
                 )
               )}
            </div>
            
            {/* Footer */}
            <div className="p-4 bg-gradient-to-t from-black/80 to-transparent absolute bottom-0 inset-x-0 text-center pointer-events-none transition-opacity">
               <span className="text-white/70 text-sm">Today, {mediaViewer.time}</span>
               {mediaViewer.type === 'photo' && mediaViewer.photo.caption && (
                 <div className="text-white mt-2 font-medium">{mediaViewer.photo.caption}</div>
               )}
               {mediaViewer.type === 'post_photo' && mediaViewer.postCaption && (
                 <div className="text-white mt-2 font-medium">{mediaViewer.postCaption}</div>
               )}
            </div>
          </motion.div>
        </AnimatePresence>
      )}

      {actionMessage && (
        <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center p-4 gap-3">
           {/* Backdrop: dimmed but not blurred, so the held message stays sharp (CON-I10). */}
           <div 
             className="absolute inset-0 bg-black/55" 
             onClick={() => { setActionMessage(null); setShowFullReactions(false); }} 
           />

           {/* The message you're holding, shown clearly. */}
           <div className={`relative max-w-[80%] ${actionMessage.sender === 'me' ? 'self-end mr-4' : 'self-start ml-4'} bg-white/10 border border-white/15 rounded-2xl px-4 py-2.5 text-white text-sm shadow-2xl line-clamp-4`} data-testid="held-message">
             {starPreview(actionMessage)}
           </div>
           
           {/* Floating Reaction Bar */}
           <div className="relative bg-white/10 backdrop-blur-xl border border-white/20 p-2 rounded-full flex gap-1 shadow-2xl">
             {([['❤️', 'Love'], ['😂', 'Laugh'], ['😮', 'Wow'], ['😢', 'Sad'], ['😤', 'Angry'], ['👑', 'Crown'], ['⚡', 'Zap']] as const).map(([emoji, label]) => (
               <button 
                 key={emoji}
                 aria-label={`React with ${label}`}
                 className={`w-11 h-11 flex items-center justify-center text-2xl hover:scale-125 transition-transform origin-bottom ${emoji === '⚡' ? 'text-yellow-400 drop-shadow-[0_0_8px_rgba(255,215,0,0.8)]' : ''}`}
                 onClick={() => reactFromMenu(String(actionMessage.id), emoji)}
               >
                 {emoji}
               </button>
             ))}
             <button
               aria-label="More reactions"
               data-testid="more-reactions"
               className="w-11 h-11 flex items-center justify-center rounded-full bg-white/10 text-white/80 hover:bg-white/20"
               onClick={() => setShowFullReactions(v => !v)}
             >
               <Plus size={20} aria-hidden />
             </button>
           </div>

           {showFullReactions ? (
           <div className="relative w-72 max-h-64 overflow-y-auto bg-skrim-surface-2/95 border border-white/10 rounded-2xl p-2 grid grid-cols-7 gap-1 shadow-2xl" data-testid="full-reactions">
             {fullReactionList.map(emoji => (
               <button key={emoji} aria-label={`React with ${emoji}`} className="w-9 h-9 flex items-center justify-center text-xl rounded-lg hover:bg-white/10" onClick={() => reactFromMenu(String(actionMessage.id), emoji)}>
                 {emoji}
               </button>
             ))}
           </div>
           ) : (
           /* Action Menu */
           <div className="relative w-64 bg-skrim-surface-2/90 backdrop-blur-xl border border-white/10 rounded-2xl overflow-hidden shadow-2xl">
             <button className="w-full flex items-center gap-3 px-4 py-3 text-white/90 hover:bg-white/10 transition-colors border-b border-white/5" onClick={() => { setEditingMessage(null); setReplyingTo(actionMessage); setActionMessage(null); }}>
               <Reply size={18} aria-hidden /> Reply
             </button>
             {actionMessage.type === 'text' && !actionMessage.viewOnce && !actionMessage.recalled && (
             <button className="w-full flex items-center gap-3 px-4 py-3 text-white/90 hover:bg-white/10 transition-colors border-b border-white/5" onClick={() => {
                // CON-B45: this used to only close the menu.
                const text = actionMessage!.text || '';
                setActionMessage(null);
                const copied = navigator.clipboard?.writeText
                  ? navigator.clipboard.writeText(text)
                  : Promise.reject(new Error('clipboard unavailable'));
                copied.then(() => flashToast('Copied')).catch(() => flashToast("Couldn't copy this message."));
             }}>
               <Copy size={18} aria-hidden /> Copy
             </button>
             )}
             {canForward(actionMessage) && (
             <button className="w-full flex items-center gap-3 px-4 py-3 text-white/90 hover:bg-white/10 transition-colors border-b border-white/5" onClick={() => { handleForwardMessage(actionMessage); setActionMessage(null); }}>
               <Forward size={18} aria-hidden /> Forward
             </button>
             )}
             <button className="w-full flex items-center gap-3 px-4 py-3 text-white/90 hover:bg-white/10 transition-colors border-b border-white/5" onClick={() => {
               togglePinned(String(actionMessage.id));
               setActionMessage(null);
             }}>
               <Pin size={18} aria-hidden />
               {pinnedIds.includes(String(actionMessage.id)) ? 'Unpin Message' : 'Pin Message'}
             </button>
             {!actionMessage.recalled && canHighlight && actionMessage.type === 'photo' && (
             <button className="w-full flex items-center gap-3 px-4 py-3 text-white/90 hover:bg-white/10 transition-colors border-b border-white/5" data-testid="album-add-message" onClick={() => { addMessageToAlbum(actionMessage!); setActionMessage(null); }}>
               <Images size={18} aria-hidden /> Add to album
             </button>
             )}
             {!actionMessage.recalled && canHighlight && (
             <button className="w-full flex items-center gap-3 px-4 py-3 text-white/90 hover:bg-white/10 transition-colors border-b border-white/5" data-testid="highlight-message" onClick={() => { handleToggleHighlight(actionMessage!); setActionMessage(null); }}>
               <Sparkles size={18} aria-hidden />
               {highlightIds.has(String(actionMessage.id)) ? 'Remove from highlights' : 'Add to highlights'}
             </button>
             )}
             {!actionMessage.recalled && (
             <button className="w-full flex items-center gap-3 px-4 py-3 text-white/90 hover:bg-white/10 transition-colors border-b border-white/5" data-testid="star-message" onClick={() => { handleToggleStar(actionMessage!); setActionMessage(null); }}>
               <Star size={18} aria-hidden />
               {starredIds.includes(String(actionMessage.id)) ? 'Unstar' : 'Star'}
             </button>
             )}
             {actionMessage.sender === 'me' && (
             <button className="w-full flex items-center gap-3 px-4 py-3 text-white/90 hover:bg-white/10 transition-colors border-b border-white/5" data-testid="message-info" onClick={() => { setInfoMessage(actionMessage); setActionMessage(null); }}>
               <Info size={18} aria-hidden /> Message info
             </button>
             )}
             {isRealGroup && amGroupAdmin && actionMessage.type === 'text' && (actionMessage as any).announcement && !actionMessage.recalled && (
             <button className="w-full flex items-center gap-3 px-4 py-3 text-white/90 hover:bg-white/10 transition-colors border-b border-white/5" data-testid="pin-announcement-all" onClick={() => {
               const isPinned = groupPinned?.messageId === String(actionMessage.id);
               void pinAnnouncementForAll(isPinned ? null : String(actionMessage.id));
               setActionMessage(null);
             }}>
               <Megaphone size={18} aria-hidden />
               {groupPinned?.messageId === String(actionMessage.id) ? 'Unpin for everyone' : 'Pin at top for everyone'}
             </button>
             )}
             {actionMessage.sender === 'me' ? (
               <>
                 {isRealGroup && (
                   <div className="w-full px-4 py-3 text-xs text-white/60 border-b border-white/5">
                     <span className="text-neon-blue font-bold">👁 Seen by</span>{' '}
                     {actionMessage.seenBy && actionMessage.seenBy.length
                       ? actionMessage.seenBy.map(u => resolveGroupSenderDisplay(chatId || 'unknown', u).senderName).join(', ')
                       : 'no one yet'}
                   </div>
                 )}
                 {/* Edit/Recall are 1:1-only for this phase — Phase 3's E2E
                     encryption (which both features route through) isn't
                     wired for group chats yet, and offering a button that
                     wouldn't actually propagate to other members would be
                     misleading. */}
                 {!isLegacyGroup && !actionMessage.recalled && actionMessage.type === 'text' && !actionMessage.viewOnce && (
                 <button className="w-full flex items-center gap-3 px-4 py-3 text-white/90 hover:bg-white/10 transition-colors border-b border-white/5" onClick={() => {
                   setReplyingTo(null);
                   setEditingMessage({ id: actionMessage!.id, text: actionMessage!.text || '' });
                   setActionMessage(null);
                 }}>
                   <Pencil size={18} aria-hidden /> Edit
                 </button>
                 )}
                 {!isLegacyGroup && !(actionMessage.type === 'text' && actionMessage.viewOnce) && canRecallMessage(actionMessage) && (
                 <button className="w-full flex items-center gap-3 px-4 py-3 text-[#00F0FF] hover:bg-white/10 transition-colors border-b border-white/5" onClick={() => handleRecallMessage(actionMessage!)}>
                   <Undo2 size={18} aria-hidden /> Recall for everyone
                 </button>
                 )}
                 <button className="w-full flex items-center gap-3 px-4 py-3 text-red-500 hover:bg-white/10 transition-colors" onClick={() => { deleteForMe(String(actionMessage!.id)); setActionMessage(null); }}>
                   <Trash2 size={18} aria-hidden /> Delete for me
                 </button>
               </>
             ) : (
               <>
                <button className="w-full flex items-center gap-3 px-4 py-3 text-red-500 hover:bg-white/10 transition-colors border-b border-white/5" onClick={() => { deleteForMe(String(actionMessage!.id)); setActionMessage(null); }}>
                  <Trash2 size={18} aria-hidden /> Delete for me
                </button>
                <button className="w-full flex items-center gap-3 px-4 py-3 text-orange-500 hover:bg-white/10 transition-colors" onClick={() => {
                  // CON-B18: this used to only close the menu.
                  const m = actionMessage!;
                  const reportedUserId = isRealGroup ? m.senderId : resolvedChat.signalingUserId;
                  setActionMessage(null);
                  if (!reportedUserId) { flashToast("This message can't be reported."); return; }
                  setReportTarget({
                    userId: String(reportedUserId),
                    name: isRealGroup ? resolveGroupSenderDisplay(chatId || 'unknown', String(m.senderId)).senderName : (recipientUser.displayName || recipientUser.username || 'this person'),
                    message: { id: String(m.id), text: m.type === 'text' && !m.viewOnce ? m.text || undefined : undefined, conversationId: isRealGroup ? chatId : undefined },
                  });
                }}>
                  <span>⚠️</span> Report
                </button>
               </>
             )}
           </div>
           )}
        </div>
      )}

      {/* CON-I22: Message info — when your message was sent, delivered and read. */}
      {infoMessage && (() => {
        const t = getMessageTimes(String(infoMessage.id));
        const fmt = (ms?: number) => ms ? new Date(ms).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—';
        const live = displayMessages.find(m => m.id === infoMessage.id) || infoMessage;
        const roster = isRealGroup && chatId ? (getCachedGroupMembers(chatId) || []).filter(r => r.userId !== myUserId) : [];
        const readers = new Set((live.seenBy || []).map(String));
        const nameOf = (u: string) => resolveGroupSenderDisplay(chatId || 'unknown', u).senderName;
        return (
        <div className="fixed inset-0 z-[10010] flex flex-col justify-end" data-testid="message-info-sheet">
          <div className="absolute inset-0 bg-black/60" onClick={() => setInfoMessage(null)} />
          <div className="sheet-panel w-full relative bg-[#0A0A0A]/95 backdrop-blur-xl border-t border-white/10 rounded-t-3xl p-5 max-h-[75vh] overflow-y-auto flex flex-col gap-3">
            <div className="flex justify-between items-center">
              <h2 className="text-white text-lg font-bold flex items-center gap-2"><Info size={20} className="text-[#00F0FF]" aria-hidden /> Message info</h2>
              <button aria-label="Close" onClick={() => setInfoMessage(null)} className="hit-44 w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white/70 hover:text-white">✕</button>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white/85 text-sm line-clamp-3">{starPreview(live)}</div>
            <div className="flex flex-col divide-y divide-white/5 bg-white/5 rounded-xl border border-white/10">
              <div className="flex justify-between px-4 py-3 text-sm"><span className="text-white/70">Sent</span><span className="text-white">{fmt(t.sentAt)}</span></div>
              {!isRealGroup && <div className="flex justify-between px-4 py-3 text-sm"><span className="text-white/70">Delivered</span><span className="text-white">{fmt(t.deliveredAt)}</span></div>}
              {!isRealGroup && <div className="flex justify-between px-4 py-3 text-sm"><span className="text-white/70">Read</span><span className="text-white">{fmt(t.readAt)}</span></div>}
            </div>
            {isRealGroup && (
              <div className="flex flex-col gap-2">
                <p className="text-xs font-bold text-white/60 uppercase tracking-wide">Read by ({readers.size})</p>
                <p className="text-sm text-white/85">{readers.size ? [...readers].map(nameOf).join(', ') : 'No one yet'}</p>
                {roster.length > readers.size && (
                  <>
                    <p className="text-xs font-bold text-white/60 uppercase tracking-wide mt-1">Not read yet ({roster.length - readers.size})</p>
                    <p className="text-sm text-white/60">{roster.filter(r => !readers.has(String(r.userId))).map(r => nameOf(String(r.userId))).join(', ')}</p>
                  </>
                )}
              </div>
            )}
            <p className="text-[11px] text-white/45">Times are when this phone first saw each step.</p>
          </div>
        </div>
        );
      })()}

      {showGroupPanel && chatId && (
        <div className="fixed inset-0 z-[9500]" data-testid="group-info-panel">
          <div className="absolute inset-0 bg-black/30" onClick={() => setShowGroupPanel(false)} />
          <aside className="absolute right-0 top-0 bottom-0 w-[420px] max-w-full bg-[rgba(16,16,28,0.78)] backdrop-blur-2xl border-l border-white/10 shadow-[-20px_0_60px_rgba(0,0,0,0.5)] overflow-hidden" aria-label="Group info">
            <React.Suspense fallback={<div className="p-6 text-white/60 text-sm">Loading…</div>}>
              <GroupInfoPanel embeddedId={chatId} onClose={() => setShowGroupPanel(false)} onJumpToMessage={(id) => { setShowGroupPanel(false); setJumpMessageId(id); }} />
            </React.Suspense>
          </aside>
        </div>
      )}

      {/* Connect & Veil round 9: the chat's shared album. */}
      {showAlbumSheet && (
        <SharedAlbumSheet
          photos={album}
          peerName={recipientUser.displayName || 'your friend'}
          busy={albumBusy}
          onAdd={(f) => { void addFileToAlbum(f); }}
          onRemove={(photoId) => { sendAlbumEvent({ kind: 'attachment', attachmentType: 'album', action: 'remove', photoId }); }}
          onClose={() => setShowAlbumSheet(false)}
        />
      )}

      {/* Connect & Veil round 8: this chat's shared highlights; tap one to jump to it. */}
      {showHighlightsSheet && (
        <div className="fixed inset-0 z-[10010] flex flex-col justify-end" data-testid="highlights-sheet">
          <div className="absolute inset-0 bg-black/60" onClick={() => setShowHighlightsSheet(false)} />
          <div className="sheet-panel w-full relative bg-[#0A0A0A]/95 backdrop-blur-xl border-t border-white/10 rounded-t-3xl p-5 max-h-[75vh] overflow-y-auto flex flex-col gap-3">
            <div className="flex justify-between items-center">
              <h2 className="text-white text-lg font-bold flex items-center gap-2"><Sparkles size={20} className="text-[#00F0FF]" aria-hidden /> Highlights</h2>
              <button aria-label="Close" onClick={() => setShowHighlightsSheet(false)} className="hit-44 w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white/70 hover:text-white">✕</button>
            </div>
            <p className="text-xs text-white/50">You and {recipientUser.displayName || 'your friend'} both see these.</p>
            {highlights.length === 0 ? (
              <p className="text-sm text-white/60 py-6 text-center">Hold a message and tap "Add to highlights" to keep a favourite moment here.</p>
            ) : [...highlights].reverse().map(item => (
              <div key={item.messageId} className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-xl px-3 py-2">
                <button className="flex-1 min-w-0 text-left min-h-11" onClick={() => { setShowHighlightsSheet(false); setJumpMessageId(item.messageId); }}>
                  <p className="text-xs text-neon-blue font-bold truncate">Added by {item.addedBy === 'me' ? 'you' : (recipientUser.displayName || 'them')}</p>
                  <p className="text-sm text-white/85 truncate">{item.preview}</p>
                </button>
                <button
                  aria-label="Remove from highlights"
                  className="hit-44 w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white/60 hover:text-white shrink-0"
                  onClick={() => { const m = messages.find(x => String(x.id) === item.messageId); if (m) handleToggleHighlight(m); else if (chatId) { saveHighlightChange(chatId, { action: 'remove', messageId: item.messageId }, 'me'); if (socket && socket.readyState === WebSocket.OPEN) void broadcastEncryptedEnvelope(socket, 'live-chat-attachment', JSON.stringify(buildHighlightEvent('remove', item.messageId)), { id: `hl_${Date.now()}`, silent: true }); } }}
                >✕</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CON-I23: this chat's starred messages; tap one to jump to it. */}
      {showStarredSheet && (
        <div className="fixed inset-0 z-[10010] flex flex-col justify-end" data-testid="starred-sheet">
          <div className="absolute inset-0 bg-black/60" onClick={() => setShowStarredSheet(false)} />
          <div className="sheet-panel w-full relative bg-[#0A0A0A]/95 backdrop-blur-xl border-t border-white/10 rounded-t-3xl p-5 max-h-[75vh] overflow-y-auto flex flex-col gap-3">
            <div className="flex justify-between items-center">
              <h2 className="text-white text-lg font-bold flex items-center gap-2"><Star size={20} className="text-yellow-300" aria-hidden /> Starred messages</h2>
              <button aria-label="Close" onClick={() => setShowStarredSheet(false)} className="hit-44 w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white/70 hover:text-white">✕</button>
            </div>
            {chatStarred.length === 0 ? (
              <p className="text-sm text-white/60 py-6 text-center">Hold a message and tap Star to keep it here.</p>
            ) : chatStarred.map(item => (
              <div key={item.messageId} className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-xl px-3 py-2">
                <button className="flex-1 min-w-0 text-left min-h-11" onClick={() => { setShowStarredSheet(false); setJumpMessageId(item.messageId); }}>
                  <p className="text-xs text-neon-blue font-bold truncate">{item.senderName}</p>
                  <p className="text-sm text-white/85 truncate">{item.preview}</p>
                </button>
                <button aria-label="Unstar" className="hit-44 w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white/60 hover:text-white shrink-0" onClick={() => removeStarred(item.chatId, item.messageId)}>✕</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Reaction Summary Sheet */}
      {reactionSheetMessage && (
        <div className="fixed inset-0 z-[9999] flex flex-col justify-end">
           <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setReactionSheetMessage(null)} />
           <div className="sheet-panel w-full relative bg-[#0A0A0A]/95 backdrop-blur-xl border-t border-white/10 rounded-t-3xl p-4 min-h-[50vh] max-h-[80vh] flex flex-col">
              <div className="flex justify-between items-center mb-6">
                 <h2 className="text-white text-lg font-bold">Reactions</h2>
                 <button aria-label="Close" onClick={() => setReactionSheetMessage(null)} className="hit-44 w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white/70 hover:text-white">✕</button>
              </div>
              <div className="flex gap-2 mb-6 overflow-x-auto no-scrollbar">
                 <button onClick={() => setReactionFilter(null)} aria-pressed={reactionFilter === null} className={`min-h-11 px-4 rounded-full text-white text-sm font-medium whitespace-nowrap border ${reactionFilter === null ? 'bg-white/15 border-[#00F0FF]/50' : 'bg-white/5 border-white/5'}`}>
                   All {Object.values(reactionSheetMessage.reactions || {}).reduce((acc: number, arr) => acc + (arr as string[]).length, 0)}
                 </button>
                 {Object.entries(reactionSheetMessage.reactions || {}).map(([emoji, users]) => (
                   <button key={emoji} onClick={() => setReactionFilter(emoji)} aria-pressed={reactionFilter === emoji} className={`min-h-11 px-4 rounded-full hover:bg-white/10 text-white text-sm font-medium whitespace-nowrap border flex items-center gap-1.5 ${reactionFilter === emoji ? 'bg-white/15 border-[#00F0FF]/50' : 'bg-white/5 border-white/5'} ${emoji === '⚡' ? 'text-yellow-400' : ''}`}>
                     {emoji} <span>{(users as string[]).length}</span>
                   </button>
                 ))}
              </div>
              <div className="flex flex-col gap-4 overflow-y-auto">
                 {/* Low round 2 (CON-B65): real names and pictures, and the tabs filter the list. */}
                 {Object.entries(reactionSheetMessage.reactions || {}).filter(([emoji]) => reactionFilter === null || emoji === reactionFilter).flatMap(([emoji, users]) => 
                    (users as string[]).map((userId, idx) => {
                      const who = userId === 'me'
                        ? { name: 'You', avatar: currentUser?.avatar as string | undefined }
                        : isRealGroup
                          ? (() => { const d = resolveGroupSenderDisplay(chatId || 'unknown', userId); return { name: d.senderName, avatar: d.senderAvatar }; })()
                          : { name: recipientUser.displayName, avatar: recipientUser.avatar };
                      return (
                      <div key={`${emoji}-${idx}`} className="flex items-center justify-between">
                         <div className="flex items-center gap-3 min-w-0">
                           <UserAvatar src={who.avatar} name={who.name} size={40} />
                           <span className="text-white font-medium truncate">{who.name}</span>
                         </div>
                         <span className="text-2xl">{emoji}</span>
                      </div>
                      );
                    })
                 )}
              </div>
           </div>
        </div>
      )}

      {/* Forward to Multiple Sheet */}
      {showForwardSheet && forwardMessage && (
        <div className="fixed inset-0 z-[9999] flex flex-col justify-end">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowForwardSheet(false)} />
          <div className="sheet-panel w-full relative bg-[#0A0A0A]/95 backdrop-blur-xl border-t border-white/10 rounded-t-3xl p-4 max-h-[75vh] flex flex-col">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-white text-lg font-bold">Forward to</h2>
              <button aria-label="Close" onClick={() => setShowForwardSheet(false)} className="hit-44 w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white/70 hover:text-white">✕</button>
            </div>
            <div className="flex flex-col gap-3 overflow-y-auto">
              {forwardTargets === null && <p className="text-white/50 text-sm p-3">Loading your chats…</p>}
              {forwardTargets !== null && forwardTargets.length === 0 && <p className="text-white/50 text-sm p-3">No other chats to forward to yet.</p>}
              {(forwardTargets || []).map(target => {
                const peer = target.participants[0];
                const name = peer.displayName || peer.username || 'SkrimChat user';
                const state = forwardState[target.conversationId];
                return (
                  <button key={target.conversationId} disabled={state === 'sending' || state === 'sent'} onClick={() => { void executeForward(forwardMessage!, target); }} className="flex items-center gap-3 p-3 rounded-xl hover:bg-white/10 transition-colors text-left disabled:opacity-70">
                    {peer.avatarUrl
                      ? <img src={peer.avatarUrl} alt="" className="w-10 h-10 rounded-full object-cover shrink-0" />
                      : <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center text-white font-bold shrink-0">{name[0]?.toUpperCase()}</div>}
                    <span className="text-white font-medium flex-1 truncate">{name}</span>
                    <span className="text-xs font-semibold text-white/60">{state === 'sending' ? 'Sending…' : state === 'sent' ? 'Sent ✓' : state === 'failed' ? 'Retry' : 'Send'}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {showMediaSheet && (
        <ChatMediaSheet
          messages={displayMessages as any[]}
          onClose={() => setShowMediaSheet(false)}
          onShowMessage={(id) => { setShowMediaSheet(false); setJumpMessageId(id); }}
        />
      )}
      {showMuteSheet && (
        <MuteChatSheet isMuted={chatMuted} mutedUntil={chatMutedUntil} onChoose={applyChatMute} onClose={() => setShowMuteSheet(false)} />
      )}
      {showBlockConfirm && (
        <div className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center" role="dialog" aria-label={`Block ${recipientUser.displayName}?`}>
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => !blockBusy && setShowBlockConfirm(false)} />
          <div className="relative w-full max-w-sm bg-[#0A0A12] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 flex flex-col gap-3">
            <h2 className="text-white text-base font-bold">Block {recipientUser.displayName}?</h2>
            <p className="text-white/60 text-sm">{BLOCK_EXPLANATION} You can unblock them from their profile or Settings, People.</p>
            <div className="flex gap-2">
              <button type="button" disabled={blockBusy} onClick={() => setShowBlockConfirm(false)} className="flex-1 min-h-[44px] rounded-full bg-white/10 text-white text-sm font-semibold">Cancel</button>
              <button
                type="button"
                disabled={blockBusy}
                data-testid="confirm-block"
                onClick={async () => {
                  if (!resolvedChat.signalingUserId) return;
                  setBlockBusy(true);
                  try {
                    await blockUser(resolvedChat.signalingUserId);
                    window.dispatchEvent(new CustomEvent('skrimchat_toast', { detail: `🚫 ${recipientUser.displayName} is blocked` }));
                    setShowBlockConfirm(false);
                  } catch (e: any) {
                    window.dispatchEvent(new CustomEvent('skrimchat_toast', { detail: `⚠️ ${e?.message || "Couldn't block right now"}` }));
                  } finally {
                    setBlockBusy(false);
                  }
                }}
                className="flex-1 min-h-[44px] rounded-full bg-red-500/90 text-white text-sm font-semibold disabled:opacity-60"
              >
                {blockBusy ? 'Blocking…' : 'Block'}
              </button>
            </div>
          </div>
        </div>
      )}
      {safetyPeerId && (
        <SafetyPausedSheet
          isOpen={showSafetyPaused}
          peerName={recipientUser.displayName}
          onCancel={() => setShowSafetyPaused(false)}
          onCheckCode={() => { setShowSafetyPaused(false); setShowSafetyNumber(true); }}
          onSendAnyway={async () => {
            setShowSafetyPaused(false);
            const rec = await getContactKeys(safetyPeerId).catch(() => undefined);
            const since = rec?.pausedSince ?? 0;
            await acknowledgeChange(safetyPeerId).catch(() => undefined);
            // Send what was held back, oldest first (sends to one person are queued in order).
            messages
              .filter(m => m.sender === 'me' && m.status === 'failed' && typeof m.createdAt === 'number' && m.createdAt >= since - 60_000)
              .sort((a, b) => (a.createdAt as number) - (b.createdAt as number))
              .forEach(m => retryFailedMessageRef.current(String(m.id)));
          }}
        />
      )}
      {safetyPeerId && (
        <SafetyNumberSheet
          isOpen={showSafetyNumber}
          onClose={() => setShowSafetyNumber(false)}
          myUserId={myUserId}
          peerUserId={safetyPeerId}
          peerName={recipientUser.displayName}
        />
      )}
      {reportPersonOpen && resolvedChat.signalingUserId && (
        <ReportUserSheet
          isOpen
          onClose={() => setReportPersonOpen(false)}
          reportedUserId={resolvedChat.signalingUserId}
          displayName={recipientUser.displayName}
          mode="profile"
          onAlsoBlock={async () => { await blockUser(resolvedChat.signalingUserId!); }}
        />
      )}

      <ReportUserSheet
        isOpen={!!reportTarget}
        onClose={() => setReportTarget(null)}
        reportedUserId={reportTarget?.userId || ''}
        displayName={reportTarget?.name || ''}
        mode="message"
        message={reportTarget?.message}
      />

      {/* Group Settings Sheet */}
      {SHOW_GROUP_SETTINGS && showGroupSettings && isGroupChat && (
        <div className="fixed inset-0 z-[9999] flex flex-col justify-end">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowGroupSettings(false)} />
          <div className="sheet-panel w-full relative bg-[#0A0A0A]/95 backdrop-blur-xl border-t border-white/10 rounded-t-3xl p-5 max-h-[75vh] flex flex-col gap-5">
            <div className="flex justify-between items-center">
              <h2 className="text-white text-lg font-bold">⚙️ Group Settings</h2>
              <button aria-label="Close" onClick={() => setShowGroupSettings(false)} className="hit-44 w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white/70 hover:text-white">✕</button>
            </div>
            <div>
              <div className="text-white/70 text-xs font-semibold uppercase tracking-widest mb-2">🐢 Slow Mode</div>
              <div className="flex gap-2 flex-wrap">
                {[0, 10, 30, 60, 300].map(s => (
                  <button key={s} onClick={() => setGroupSettings(g => ({ ...g, slowModeCooldown: s }))} className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${groupSettings.slowModeCooldown === s ? 'bg-purple-600 text-white' : 'bg-white/10 text-white/70 hover:bg-white/20'}`}>
                    {s === 0 ? 'Off' : s < 60 ? `${s}s` : `${s/60}m`}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="text-white/70 text-xs font-semibold uppercase tracking-widest mb-2">⏳ Disappearing Messages</div>
              <div className="flex gap-2 flex-wrap">
                {[0, 3600000, 86400000, 604800000].map(ms => (
                  <button key={ms} onClick={() => setGroupSettings(g => ({ ...g, disappearingTTL: ms }))} className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${groupSettings.disappearingTTL === ms ? 'bg-purple-600 text-white' : 'bg-white/10 text-white/70 hover:bg-white/20'}`}>
                    {ms === 0 ? 'Off' : ms === 3600000 ? '1h' : ms === 86400000 ? '24h' : '7d'}
                  </button>
                ))}
              </div>
            </div>
            <button onClick={() => setShowGroupSettings(false)} className="w-full py-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold transition-colors">Save Settings</button>
          </div>
        </div>
      )}

      {/* Contact Share Picker */}
      {showContactPicker && (
        <div className="fixed inset-0 z-[9999] flex flex-col justify-end">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowContactPicker(false)} />
          <div className="sheet-panel w-full relative bg-[#0A0A0A]/95 backdrop-blur-xl border-t border-white/10 rounded-t-3xl p-4 max-h-[75vh] flex flex-col">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-white text-lg font-bold">Share Contact</h2>
              <button aria-label="Close" onClick={() => setShowContactPicker(false)} className="hit-44 w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white/70 hover:text-white">✕</button>
            </div>
            {/* Low round 2 (CON-B78): search and room at the bottom. */}
            {shareableContacts && shareableContacts.length > 6 && (
              <input type="search" value={contactQuery} onChange={(e) => setContactQuery(e.target.value)} aria-label="Search contacts" placeholder="Search contacts" className="mb-3 w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder-white/40 outline-none focus:border-[#00F0FF]/50" />
            )}
            <div className="flex flex-col gap-2 overflow-y-auto pb-[calc(env(safe-area-inset-bottom)+24px)]">
              {shareableContacts === null ? (
                <p className="text-white/50 text-sm text-center py-6">Loading…</p>
              ) : shareableContactsFailed ? (
                <p className="text-white/50 text-sm text-center py-6">Couldn't load your contacts. Check your connection and try again.</p>
              ) : shareableContacts.length === 0 ? (
                <p className="text-white/50 text-sm text-center py-6">No contacts yet — people you chat with show up here.</p>
              ) : shareableContacts.filter(c => !contactQuery.trim() || `${c.displayName} ${c.handle}`.toLowerCase().includes(contactQuery.trim().toLowerCase())).map(contact => (
                <button key={contact.userId} onClick={() => { handleSendContact(contact); setShowContactPicker(false); }} className="flex items-center gap-3 p-3 rounded-xl hover:bg-white/10 transition-colors text-left" data-testid="share-contact-row">
                  <UserAvatar src={contact.avatar} name={contact.displayName} size={40} />
                  <div>
                    <div className="text-white font-medium text-sm">{contact.displayName}</div>
                    <div className="text-white/50 text-xs">@{contact.handle}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Poll Creator */}
      {showPollCreator && (
        <div className="fixed inset-0 z-[10010] flex flex-col justify-end">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowPollCreator(false)} />
          <div className="sheet-panel w-full relative bg-[#0A0A0A]/95 backdrop-blur-xl border-t border-white/10 rounded-t-3xl p-5 max-h-[85vh] flex flex-col gap-4">
            <div className="flex justify-between items-center">
              <h2 className="text-white text-lg font-bold flex items-center gap-2"><BarChart3 size={20} className="text-[#00F0FF]" aria-hidden /> Create Poll</h2>
              <button aria-label="Close" onClick={() => setShowPollCreator(false)} className="hit-44 w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white/70 hover:text-white">✕</button>
            </div>
            <input
              className="bg-white/10 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-white/30 text-sm outline-none focus:border-purple-500/50"
              placeholder="Ask a question..."
              value={pollQuestion}
              onChange={e => setPollQuestion(e.target.value)}
            />
            {/* CON-I24: ready-made polls, one tap to fill. */}
            <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-1 px-1" data-testid="poll-templates">
              {POLL_TEMPLATES.map(t => (
                <button key={t.label} className="shrink-0 text-xs font-semibold px-3 py-2 rounded-full bg-white/10 border border-white/10 text-white/85 hover:bg-white/20" onClick={() => { setPollQuestion(t.question); setPollOptions(t.options.slice(0, 5)); }}>
                  {t.label}
                </button>
              ))}
            </div>
            <div className="flex flex-col gap-2">
              {pollOptions.map((opt, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input
                    className="flex-1 bg-white/10 border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder-white/30 text-sm outline-none focus:border-purple-500/50"
                    placeholder={`Option ${i + 1}`}
                    value={opt}
                    onChange={e => { const o = [...pollOptions]; o[i] = e.target.value; setPollOptions(o); }}
                  />
                  {pollOptions.length > 2 && (
                    <button aria-label="Close" onClick={() => setPollOptions(pollOptions.filter((_, j) => j !== i))} className="hit-44 w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white/50 hover:text-white">✕</button>
                  )}
                </div>
              ))}
              {pollOptions.length < 5 && (
                <button onClick={() => setPollOptions([...pollOptions, ''])} className="text-purple-400 text-sm font-medium py-2 text-left hover:text-purple-300">+ Add option</button>
              )}
            </div>
            <button
              onClick={() => {
                if (pollQuestion.trim() && pollOptions.filter(o => o.trim()).length >= 2) {
                  handleSendPoll(pollQuestion, pollOptions);
                  setPollQuestion('');
                  setPollOptions(['', '']);
                  setShowPollCreator(false);
                }
              }}
              className="w-full py-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold transition-colors disabled:opacity-40"
            >
              Send Poll
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
