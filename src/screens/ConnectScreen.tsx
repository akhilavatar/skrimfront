import { formatClock, formatAgo } from '../lib/timeFormat';
import { useEscapeKey } from '../hooks/useEscapeKey';
import React, { useEffect, useState, useRef, useCallback } from 'react';
import { EmptyState } from '../components/ui/EmptyState';
import { Lock, Search, MessageCircle, CheckCircle, XCircle, Play, Zap, Settings, Pin, Users, Megaphone, Mic, Volume2, VolumeX, Square, Trash2, Folder, UserPlus, Bookmark, Bell, BellOff, FolderInput, MoreVertical, ChevronLeft, SquarePen } from 'lucide-react';
import { motion, AnimatePresence, useMotionValue, animate as animateValue } from 'motion/react';
import { GlassCard, FollowButton } from '../components/ui';
import { listResolvedContacts, resolveAndSaveContact, type ResolvedContact } from '../lib/contactResolution';
import { useSearchParams, useNavigate, useParams } from 'react-router-dom';
import {
  listConversations,
  listConversationStreaks,
  sendMessageRequest,
  listMessageRequests,
  acceptMessageRequest,
  declineMessageRequest,
  setChatPrefs,
  ConversationsApiError,
  type ConversationSummary,
  type IncomingMessageRequestView,
} from '../lib/conversationsApi';
import { primeConversationCache, cacheConversation } from '../lib/conversationDirectory';
import { openOrRequestDirectChat } from '../lib/directChat';
import { getFollowing, getFollowers, UserProfileApiError, type UserProfile } from '../lib/userProfileApi';
import { BadgeRow } from '../components/BadgeComponents';
import { generateMockStatsForBadge } from '../lib/mock/mockBadges';
import { useWindowDimensions } from '../hooks/useWindowDimensions';
import { getBond, applyServerStreaks } from '../lib/bondEngine';

const CHAT_LIST_CACHE_KEY = () => {
  try {
    const u = JSON.parse(localStorage.getItem('skrimchat_user') || 'null');
    return `skrimchat_chat_list_${u?.id || 'me'}`;
  } catch { return 'skrimchat_chat_list_me'; }
};
import { BondIcon } from '../components/BondIcon';
import { GroupCreateFlow } from '../components/GroupCreateFlow';
import { useCurrentUser } from '../hooks/useCurrentUser';
import { AudioWaveformPlayer } from '../components/AudioWaveformPlayer';
import { isChatLocked, isVaultUnlockedThisSession, retireChatLock, takeChatLockMovedNotice } from '../lib/chatLock';
import { getFolders, getFolderForChat, CHAT_FOLDERS_CHANGED_EVENT } from '../lib/chatFolders';
import { FolderPickerSheet } from '../components/FolderPickerSheet';
import { AddContactByUsernameSheet } from '../components/AddContactByUsernameSheet';
import { listMyGroups, GROUPS_CHANGED_EVENT } from '../lib/groupsApi';
import { fetchInboxSummary } from '../lib/inboxApi';
import { getMyDeviceId } from '../lib/e2e/deviceDirectory';
import { deriveChatPairRoomId } from '../lib/chatRoomId';
import { UserAvatar } from '../components/ui/UserAvatar';
import { searchDiscover } from '../lib/discoverApi';
import { listVibeStories, postVibeStory, deleteMyVibeStory, type VibeStory } from '../lib/conversationsApi';
import { sendChatMessageHeadless } from '../lib/e2e/chatSend';
import { getBlockedUsers, getRestrictedUsers } from '../lib/privacyApi';
import { friendlyError } from '../lib/friendlyError';
import { groupAvatar } from '../lib/groupAvatar';
import { useChatDraft } from '../hooks/useChatDraft';
import { draftPreview } from '../lib/chat/chatDrafts';
import { chipUnreadCounts, chipBadge } from '../lib/chat/chatFilters';
import { isStreakAtRisk, streakLeftLabel } from '../lib/chat/streakRisk';
import { searchSavedChat } from '../lib/chat/chatSearch';
import { profileLink } from '../lib/profileLink';
import { moodEmoji, pinLimitReached, PIN_LIMIT, useInboxTyping, usePeerMoods } from '../lib/chat/chatListLive';


function SwipeableChatRow({ chat, onClick, folderId, onOpenFolderPicker, onMute, onPin, onDelete, selected, typing, mood }: { chat: any, onClick: any, folderId?: string | null, onOpenFolderPicker?: () => void, onMute?: () => void, onPin?: () => void, onDelete?: () => void, selected?: boolean, typing?: boolean, mood?: string | null, key?: React.Key }) {
    const navigate = useNavigate();
    const { width } = useWindowDimensions();
    const isMobile = width < 768;
    const [dragX, setDragX] = useState(0);
    // Medium round 13 (CON-B16): a swipe either opens the actions fully or
    // closes them (no half-open row), and letting go of a drag doesn't also
    // open the chat. On a computer there's a ⋮ menu and right-click instead.
    const ACTIONS_WIDTH = 216;
    const x = useMotionValue(0);
    const draggedRef = React.useRef(false);
    const [menuOpen, setMenuOpen] = useState(false);
    // CON-I09: half-typed text waiting in this chat.
    const draft = useChatDraft(chat.id);
    const settle = (open: boolean) => {
        setDragX(open ? -ACTIONS_WIDTH : 0);
        void animateValue(x, open ? -ACTIONS_WIDTH : 0, { type: 'spring', stiffness: 400, damping: 36 });
    };
    const runAction = (fn?: () => void) => (e: React.MouseEvent) => {
        e.stopPropagation();
        settle(false);
        setMenuOpen(false);
        fn?.();
    };
   
    const getReadReceiptIcon = (lastMessage: string, unread: number) => {
        if (unread > 0) return null;
        if (lastMessage.startsWith('You:')) {
            return <span className="text-neon-blue text-[10px] ml-1 opacity-80 shrink-0 select-none tracking-tight">✓✓</span>;
        }
        return null;
    };

    return (
        <div className={`group relative bg-[#0A0A12] ${isMobile ? 'overflow-hidden' : ''}`}>
            {/* Background Actions (Underneath the row) */}
            <div className="absolute inset-0 flex justify-between items-center px-4">
                {/* Left Action (Swipe Right) */}
                <div className={`flex items-center text-blue-400 transition-opacity ${dragX > 20 ? 'opacity-100' : 'opacity-0'}`}>
                    <MessageCircle className="w-5 h-5 mr-2" />
                    <span className="text-xs font-bold">Reply</span>
                </div>
                
                {/* Right Actions (Swipe Left) */}
                <div className={`flex items-center gap-2 text-gray-300 transition-opacity ${dragX < -20 ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
                    <button
                        onClick={runAction(onMute)}
                        aria-label={chat.muted ? 'Unmute chat' : 'Mute chat'}
                        className="flex flex-col items-center gap-1 hover:text-white transition group/action pointer-events-auto"
                    >
                        <div className="bg-white/10 w-11 h-11 rounded-full flex items-center justify-center group-hover/action:bg-white/20">
                            {chat.muted ? <Bell className="w-4 h-4" /> : <BellOff className="w-4 h-4" />}
                        </div>
                    </button>
                    <button
                        onClick={runAction(onPin)}
                        aria-label={chat.pinned ? 'Unpin chat' : 'Pin chat'}
                        className="flex flex-col items-center gap-1 hover:text-white transition group/action pointer-events-auto"
                    >
                        <div className="bg-neon-purple/20 w-11 h-11 rounded-full flex items-center justify-center group-hover/action:bg-neon-purple/40 text-neon-purple">
                            <Pin className="w-4 h-4" />
                        </div>
                    </button>
                    <button
                        onClick={runAction(onDelete)}
                        aria-label="Delete chat"
                        className="flex flex-col items-center gap-1 hover:text-white transition group/action pointer-events-auto"
                    >
                        <div className="bg-red-500/20 w-11 h-11 rounded-full flex items-center justify-center group-hover/action:bg-red-500/40 text-red-400">
                            <Trash2 className="w-4 h-4" />
                        </div>
                    </button>
                    <button
                        onClick={runAction(onOpenFolderPicker)}
                        aria-label="Move to folder"
                        className="flex flex-col items-center gap-1 text-gray-300 hover:text-white transition group/action pointer-events-auto"
                    >
                        <div className="bg-white/10 w-11 h-11 rounded-full flex items-center justify-center group-hover/action:bg-white/20">
                            <FolderInput className="w-4 h-4" />
                        </div>
                    </button>
                </div>
            </div>

            {/* Draggable Top Layer */}
            <motion.div 
                className={`flex items-center gap-3 px-4 py-3 relative z-10 hover:bg-white/[0.03] transition-colors border-b border-white/[0.04] ${selected ? 'bg-white/[0.07]' : 'bg-[#0A0A12]'} ${chat.pinned && !selected ? 'bg-neon-purple/[0.03]' : ''} ${isMobile ? '' : 'cursor-pointer'}`}
                aria-current={selected ? 'true' : undefined}
                drag={isMobile ? "x" : false}
                dragConstraints={{ left: -ACTIONS_WIDTH, right: 80 }}
                dragElastic={0.1}
                onDragStart={() => { draggedRef.current = true; }}
                onDrag={() => setDragX(x.get())}
                onDragEnd={() => {
                    const pos = x.get();
                    if (pos > 50) {
                        // Swipe right: open the chat to reply.
                        settle(false);
                        onClick();
                    } else {
                        settle(pos < -ACTIONS_WIDTH / 2);
                    }
                    // The click that follows a drag isn't a tap on the row.
                    window.setTimeout(() => { draggedRef.current = false; }, 0);
                }}
                whileDrag={{ scale: 1.01, boxShadow: "0 10px 30px rgba(0,0,0,0.5)", zIndex: 20 }}
                onClick={() => {
                    if (draggedRef.current) return;
                    if (dragX !== 0) { settle(false); return; }
                    onClick();
                }}
                onContextMenu={(e) => {
                    if (isMobile) return;
                    e.preventDefault();
                    setMenuOpen(true);
                }}
                style={{ touchAction: 'pan-y', x }}
            >
                {/* CON-I25: pinned chats get a purple edge on the left. */}
                {chat.pinned && <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-neon-purple shadow-[0_0_8px_rgba(176,38,255,0.7)]" aria-hidden data-testid="row-pinned-edge" />}
                {/* Avatar Area */}
                {/* CON-B27: the name opens the chat; the photo opens the profile. */}
                <div 
                    className={`relative shrink-0 w-12 h-12 ${!chat.isGroup && chat.username ? 'cursor-pointer hover:opacity-80 transition-opacity' : ''}`}
                    {...(!chat.isGroup && chat.username ? { role: 'button', tabIndex: 0, 'aria-label': `Open ${chat.name}'s profile`, title: 'Open profile', onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); navigate(`/profile/${chat.username}`); } } } : {})}
                    onClick={(e) => {
                        if (!chat.isGroup && chat.username) {
                            e.stopPropagation();
                            navigate(`/profile/${chat.username}`);
                        }
                    }}
                >
                    {chat.isGroup ? (
                        <div className="relative w-full h-full">
                            <UserAvatar src={chat.avatar2} name={chat.name} size={32} className="absolute top-0 right-0 border-2 border-[#0A0A12]" />
                            <UserAvatar src={chat.avatar} name={chat.name} size={32} className="absolute bottom-0 left-0 border-2 border-[#0A0A12]" />
                        </div>
                    ) : (
                        <>
                            <UserAvatar src={chat.avatar} name={chat.name} size={48} />
                            {chat.online && (
                                <div className="absolute right-0 bottom-0 w-3.5 h-3.5 bg-emerald-500 rounded-full border-[2.5px] border-[#0A0A12]" />
                            )}
                            {/* CON-I19: their mood, on the photo's top corner. */}
                            {mood && (
                                <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-[#0A0A12] flex items-center justify-center text-[12px] leading-none" aria-label="Their mood" data-testid="row-mood">{mood}</span>
                            )}
                        </>
                    )}
                </div>

                {/* Center Info */}
                <div className="flex-1 min-w-0 pr-2 pb-0.5 pt-0.5 flex flex-col justify-between h-[44px]">
                    <div className="flex items-center">
                        <h3 className="text-[15px] font-bold text-white truncate max-w-[80%] leading-tight">
                          {chat.name}
                        </h3>
                        <div className="ml-2 mt-[1px]">
                          {(() => {
                            const flow = getBond(chat.id);
                            if (flow && flow.count > 0) {
                              // CON-I18: amber dot when the streak is about to break.
                              const risk = isStreakAtRisk(flow);
                              return (
                                <span className="flex items-center gap-1">
                                  <BondIcon flow={flow} />
                                  {risk && <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse shadow-[0_0_6px_rgba(251,191,36,0.9)]" aria-label={`Streak ends in ${streakLeftLabel().replace(' left', '')}`} data-testid="row-streak-risk" />}
                                </span>
                              );
                            }
                            return null;
                          })()}
                        </div>
                        {chat.pinned && <Pin className="w-3 h-3 text-[10px] fill-gray-500 text-gray-500 ml-1.5 shrink-0" />}
                        {chat.muted && <span className="text-[11px] ml-1.5 shrink-0 opacity-70" role="img" aria-label="Muted" data-testid="row-muted">🔕</span>}
                        {isChatLocked(chat.id) && <Lock className="w-3 h-3 text-neon-purple ml-1.5 shrink-0" />}
                        {folderId && <Folder className="w-3 h-3 text-gray-500 ml-1.5 shrink-0" />}
                    </div>
                    <div className="flex items-center">
                        {typing ? (
                        <p className="text-[13px] truncate leading-tight mt-1 text-neon-blue font-semibold" data-testid="row-typing">typing…</p>
                        ) : draft && !(chat.unread > 0) ? (
                        <p className="text-[13px] truncate leading-tight mt-1 text-gray-400" data-testid="chat-row-draft">
                            <span className="text-[#FF2E9F] font-semibold mr-1">Draft:</span>
                            {draftPreview(draft)}
                        </p>
                        ) : (
                        <p className={`text-[13px] truncate leading-tight mt-1 ${chat.unread > 0 ? 'text-white font-medium' : 'text-gray-400'}`}>
                            {chat.lastMessage.includes('You:') ? <span className="text-gray-500 mr-0.5">You:</span> : ''}
                            {chat.lastMessage.replace('You: ', '')}
                        </p>
                        )}
                    </div>
                </div>

                {/* Right Accents */}
                <div className="flex flex-col items-end justify-between h-[44px] pb-0.5 pt-0.5 pointer-events-none">
                    <span className={`text-[11px] ${chat.unread > 0 ? 'text-neon-purple font-bold' : 'text-gray-500'} leading-none`}>{chat.time}</span>
                    <div className="flex items-center mt-auto">
                        {getReadReceiptIcon(chat.lastMessage, chat.unread)}
                        {chat.hasUnreadMention && (
                            <span
                              className="w-5 h-5 rounded-full bg-amber-400 text-black text-[12px] font-black flex items-center justify-center ml-1 shrink-0"
                              aria-label="You were mentioned"
                              data-testid="row-mention-badge"
                            >@</span>
                        )}
                        <AnimatePresence>
                            {chat.unread > 0 && (
                                <motion.div 
                                    initial={{ scale: 0 }}
                                    animate={{ scale: 1 }}
                                    className="w-5 h-5 rounded-full bg-neon-purple flex items-center justify-center ml-1 shrink-0"
                                >
                                    <span className="text-white text-[10px] font-bold font-mono">
                                        {chat.unread > 9 ? '9+' : chat.unread}
                                    </span>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                </div>
                {!isMobile && (
                    <div className="relative shrink-0">
                        <button
                            type="button"
                            aria-label={`More actions for ${chat.name}`}
                            aria-haspopup="menu"
                            aria-expanded={menuOpen}
                            onClick={(e) => { e.stopPropagation(); setMenuOpen((v) => !v); }}
                            className="w-11 h-11 -mr-2 rounded-full flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
                        >
                            <MoreVertical className="w-5 h-5" />
                        </button>
                    </div>
                )}
            </motion.div>
            {!isMobile && menuOpen && (
                <>
                    <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
                    <div role="menu" className="absolute right-4 top-12 z-40 min-w-[180px] py-1 rounded-xl bg-skrim-surface-2 border border-white/10 shadow-2xl">
                        {[
                            { label: chat.muted ? 'Unmute' : 'Mute', icon: chat.muted ? Bell : BellOff, fn: onMute },
                            { label: chat.pinned ? 'Unpin' : 'Pin', icon: Pin, fn: onPin },
                            { label: 'Move to folder', icon: FolderInput, fn: onOpenFolderPicker },
                            { label: 'Delete chat', icon: Trash2, fn: onDelete, danger: true },
                        ].map((item) => (
                            <button
                                key={item.label}
                                role="menuitem"
                                onClick={runAction(item.fn)}
                                className={`w-full min-h-[40px] px-4 flex items-center gap-3 text-sm hover:bg-white/10 ${item.danger ? 'text-red-400' : 'text-white'}`}
                            >
                                <item.icon className="w-4 h-4" /> {item.label}
                            </button>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
}

function formatConversationTime(iso: string): string {
  try {
    const date = new Date(iso);
    const now = new Date();
    if (date.toDateString() === now.toDateString()) {
      return formatClock(date);
    }
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

/**
 * Adapts a real ConversationSummary (conversationsApi.ts) into the row
 * shape SwipeableChatRow already expects. `lastMessagePreview` is always
 * null for a 1:1 (this server never sees 1:1 plaintext) and, for a group,
 * null until a future task wires the WS chat-message relay to populate it
 * — see conversationsApi.ts's module doc comment — so a placeholder line
 * is shown instead of a fabricated preview. `unread` has no real per-message
 * COUNT from this backend, only lastMessageAt vs the caller's own
 * lastReadAt, so it's rendered as a boolean presence (1 = unread, 0 = read)
 * rather than a fake number.
 */
function conversationToChatRow(conversation: ConversationSummary) {
  const isGroup = conversation.isGroup;
  const other = !isGroup ? conversation.participants[0] : undefined;
  const name = isGroup
    ? (conversation.name || 'Group Chat')
    : (other?.displayName || (other?.username ? `@${other.username}` : null) || 'Chat');
  const avatar = isGroup
    ? groupAvatar(conversation.conversationId)
    : (other?.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(other?.userId || conversation.conversationId)}`);
  // Low round 3 (CON-B122): a chat with no message yet (e.g. the group you just
  // made, showing only "Group created") isn't unread.
  const isUnread = !!conversation.lastMessagePreview
    && (!conversation.lastReadAt || new Date(conversation.lastReadAt).getTime() < new Date(conversation.lastMessageAt).getTime());
  return {
    id: conversation.conversationId,
    name,
    avatar,
    isGroup,
    username: other?.username || undefined,
    peerUserId: other?.userId || undefined,
    lastMessage: conversation.lastMessagePreview || (isGroup ? 'Group created' : (conversation.requestIntro?.text || 'Say hi 👋')),
    time: formatConversationTime(conversation.lastMessageAt),
    unread: isUnread ? 1 : 0,
    online: false,
    blazeGrind: 0,
    pinned: false,
  };
}

/**
 * The last message saved on this phone for a chat (messages are end-to-end
 * encrypted, so the server can't give a preview). Used for the chat list's
 * preview line and time.
 */
function localLastMessage(chatId: string): { text: string; at: number } | null {
  try {
    const list = JSON.parse(localStorage.getItem(`skrimchat_messages_${chatId}`) || '[]');
    for (let i = list.length - 1; i >= 0; i--) {
      const m = list[i];
      if (!m || m.type === 'system' || m.isSystem || m.recalled) continue;
      const label =
        m.type === 'photo' ? '📷 Photo' : m.type === 'video' ? '🎬 Video' : m.type === 'voice' ? '🎤 Voice message'
        : m.type === 'file' ? '📎 File' : m.type === 'location' ? '📍 Location' : m.type === 'contact_share' ? '👤 Contact'
        : m.type === 'poll' ? '📊 Poll' : m.type === 'gif' ? 'GIF' : m.type === 'sticker' ? 'Sticker' : m.type === 'song' ? '🎵 Song'
        : (m.text || '').trim();
      if (!label) continue;
      const who = m.sender === 'me' ? 'You: ' : (m.senderName && String(chatId).startsWith('gconv-') ? `${String(m.senderName)}: ` : '');
      return { text: `${who}${m.viewOnce ? '👁 View once' : label}`, at: Number(m.createdAt) || 0 };
    }
  } catch { /* ignore */ }
  return null;
}

export default function ConnectScreen() {
  // CON-I01: in the computer split view, the open chat's row is highlighted.
  const { id: openChatId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const targetUserParam = searchParams.get('user');

  // Moved up from further down in this component (was declared inside the
  // old "STORY STATES & LOGIC" block) — the real conversations/message-
  // requests wiring below needs the caller's own real signalingUserId
  // before any of that story-related state, so this now runs first.
  // Convention matches every other real-backend call site in this app
  // (ChatThreadScreen.tsx, PulseSheets.tsx, etc.): currentUser?.id falls
  // back to username, then a literal "me" placeholder for a not-yet-loaded
  // session (in which case every real fetch below simply no-ops/aborts).
  const currentUser = useCurrentUser();
  const myUserId = currentUser?.id || currentUser?.username || 'me';

  const [showCreateMenu, setShowCreateMenu] = useState(false);
  const [showGroupCreate, setShowGroupCreate] = useState(false);
  const [showNewChatPicker, setShowNewChatPicker] = useState(false);
  const [showAddContactByUsername, setShowAddContactByUsername] = useState(false);
  useEscapeKey(showNewChatPicker, () => setShowNewChatPicker(false));
  // Real, resolved contacts (see contactResolution.ts — "Add Contact by
  // Username", the only source of a real signalingUserId anywhere in this
  // screen). Shown as a distinct section in the New Chat picker, separate
  // from and never merged into the real follow-graph candidates below.
  const [resolvedContacts, setResolvedContacts] = useState<ResolvedContact[]>(() => listResolvedContacts());
  useEffect(() => {
    const refresh = () => setResolvedContacts(listResolvedContacts());
    window.addEventListener('skrimchat_resolved_contacts_changed', refresh);
    return () => window.removeEventListener('skrimchat_resolved_contacts_changed', refresh);
  }, []);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2200);
  };

  // CON-B11: the last list loaded on this device shows straight away, and
  // stays on screen if a refresh fails.
  const [conversations, setConversations] = useState<ConversationSummary[]>(() => {
    try {
      const raw = localStorage.getItem(CHAT_LIST_CACHE_KEY());
      const parsed = raw ? JSON.parse(raw) : null;
      return Array.isArray(parsed) ? parsed : [];
    } catch { return []; }
  });
  // Chats you deleted (hidden for you until a new message arrives).
  const [hiddenChatIds, setHiddenChatIds] = useState<Set<string>>(new Set());
  const [deleteChatTarget, setDeleteChatTarget] = useState<any | null>(null);
  const updateChatPrefs = async (chatId: string, patch: { muted?: boolean; pinned?: boolean; hidden?: boolean }) => {
    const before = conversations;
    setConversations((list) => list.map((c) => (c.conversationId === chatId ? { ...c, ...('muted' in patch ? { muted: patch.muted } : {}), ...('pinned' in patch ? { pinned: patch.pinned } : {}) } : c)));
    if (patch.hidden) setHiddenChatIds((s) => new Set(s).add(chatId));
    try {
      await setChatPrefs(chatId, patch);
      if (patch.muted !== undefined) showToast(patch.muted ? '🔕 Muted — no notifications from this chat' : '🔔 Unmuted');
      if (patch.pinned !== undefined) showToast(patch.pinned ? '📌 Pinned to the top' : 'Unpinned');
      if (patch.hidden) {
        try { localStorage.removeItem(`skrimchat_messages_${chatId}`); } catch { /* ignore */ }
        showToast('🗑️ Chat deleted');
      }
    } catch {
      setConversations(before);
      if (patch.hidden) setHiddenChatIds((s) => { const n = new Set(s); n.delete(chatId); return n; });
      showToast("Couldn't update the chat. Try again.");
    }
  };
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [, setStreakTick] = useState(0);
  const [activeTab, setActiveTab] = useState<'all' | 'requests'>(() => (searchParams.get('tab') === 'requests' ? 'requests' : 'all'));
  const [messageRequests, setMessageRequests] = useState<IncomingMessageRequestView[]>([]);
  const [requestsLoading, setRequestsLoading] = useState(false);
  const [requestActionError, setRequestActionError] = useState<string | null>(null);
  const [respondingRequestId, setRespondingRequestId] = useState<string | null>(null);
  const [requestsError, setRequestsError] = useState<string | null>(null);
  // Medium round 12 (JRN-B01): chats with people you blocked leave the list,
  // and chats with people you restricted wait under Requests.
  const [blockedIds, setBlockedIds] = useState<Set<string>>(new Set());
  const [restrictedIds, setRestrictedIds] = useState<Set<string>>(new Set());
  const refreshRelations = useCallback(async () => {
    const [blocked, restricted] = await Promise.allSettled([getBlockedUsers(), getRestrictedUsers()]);
    if (blocked.status === 'fulfilled') setBlockedIds(new Set(blocked.value.map((u) => u.userId)));
    if (restricted.status === 'fulfilled') setRestrictedIds(new Set(restricted.value.map((u) => u.userId)));
  }, []);
  useEffect(() => { void refreshRelations(); }, [refreshRelations]);

  // `silent`: background refresh — keeps the current list on screen (no
  // spinner, and a failure doesn't replace the list with an error).
  const lastStreakFetchRef = useRef(0);
  const refreshConversations = useCallback(async (opts?: { silent?: boolean }) => {
    const silent = !!opts?.silent;
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      const list = await listConversations();
      primeConversationCache(list);
      setConversations(list);
      try { localStorage.setItem(CHAT_LIST_CACHE_KEY(), JSON.stringify(list)); } catch {}
      // CON-B07: the list shows the same streaks as the chat header (checked at most every 2 minutes).
      if (Date.now() - lastStreakFetchRef.current < 120_000) return;
      lastStreakFetchRef.current = Date.now();
      listConversationStreaks()
        .then((streaks) => { applyServerStreaks(list.filter((c) => !c.isGroup).map((c) => c.conversationId), streaks); setStreakTick((t) => t + 1); })
        .catch(() => { /* keep the cached flames */ });
    } catch (err: any) {
      console.error('Failed to fetch conversations:', err);
      if (!silent) setError(friendlyError(err, "Couldn't load your chats. Check your internet and try again."));
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshConversations();
  }, [refreshConversations]);

  // Low round 2 (CON-B35): an open list picks up new chats and unread
  // badges without a reload: it checks again every 30 seconds while the page
  // is on screen, and whenever you come back to it.
  useEffect(() => {
    const tick = () => { if (!document.hidden) void refreshConversations({ silent: true }); };
    const timer = setInterval(tick, 30_000);
    window.addEventListener('focus', tick);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(timer); window.removeEventListener('focus', tick); document.removeEventListener('visibilitychange', tick); };
  }, [refreshConversations]);

  const refreshMessageRequests = useCallback(async () => {
    setRequestsLoading(true);
    try {
      const list = await listMessageRequests();
      setMessageRequests(list);
      setRequestsError(null);
    } catch (err) {
      console.error('Failed to fetch message requests:', err);
      setRequestsError(friendlyError(err, 'Could not load your requests.'));
    } finally {
      setRequestsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMessageRequests();
    // Diff-on-poll, not realtime — same honest limitation this app's other
    // notification-shaped features already carry (Phase 7's
    // deviceSessionWatcher.ts, Orbit's incoming-request polling in
    // useOrbit.ts) since there's no push/WS channel for message requests.
    const interval = setInterval(refreshMessageRequests, 20000);
    return () => clearInterval(interval);
  }, [refreshMessageRequests]);

  const handleAcceptRequest = async (requestId: string) => {
    setRequestActionError(null);
    setRespondingRequestId(requestId);
    try {
      const conversation = await acceptMessageRequest(requestId);
      cacheConversation(conversation);
      setMessageRequests(prev => prev.filter(r => r.id !== requestId));
      // JRN-B06: open the chat you just accepted.
      navigate(`/chat/${conversation.conversationId}`);
      void refreshConversations({ silent: true });
    } catch (err: any) {
      setRequestActionError(friendlyError(err, 'Could not accept the request.'));
    } finally {
      setRespondingRequestId(null);
    }
  };

  const handleDeclineRequest = async (requestId: string) => {
    setRequestActionError(null);
    setRespondingRequestId(requestId);
    try {
      await declineMessageRequest(requestId);
      setMessageRequests(prev => prev.filter(r => r.id !== requestId));
    } catch (err: any) {
      setRequestActionError(friendlyError(err, 'Could not decline the request.'));
    } finally {
      setRespondingRequestId(null);
    }
  };

  // "New Chat" picker — real candidates sourced from the follow graph
  // (userProfileApi.ts's getFollowing/getFollowers), replacing the old
  // MOCK_CHATS-backed list. Only fetched while the picker sheet is open.
  const [newChatCandidates, setNewChatCandidates] = useState<Array<UserProfile & { iFollow: boolean; followsMe: boolean; mutual: boolean }>>([]);
  const [newChatLoading, setNewChatLoading] = useState(false);
  const [newChatError, setNewChatError] = useState<string | null>(null);
  const [sendingRequestToId, setSendingRequestToId] = useState<string | null>(null);
  const [requestSentIds, setRequestSentIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!showNewChatPicker || !myUserId || myUserId === 'me') return;
    let cancelled = false;
    (async () => {
      setNewChatLoading(true);
      setNewChatError(null);
      try {
        const [following, followers] = await Promise.all([
          getFollowing(myUserId, { limit: 50 }),
          getFollowers(myUserId, { limit: 50 }),
        ]);
        if (cancelled) return;
        const followingIds = new Set(following.map(u => u.userId));
        const followerIds = new Set(followers.map(u => u.userId));
        const byId = new Map<string, UserProfile>();
        for (const u of following) byId.set(u.userId, u);
        for (const u of followers) byId.set(u.userId, u);
        const combined = Array.from(byId.values())
          .filter(u => u.userId !== myUserId)
          .map(u => ({
            ...u,
            iFollow: followingIds.has(u.userId),
            followsMe: followerIds.has(u.userId),
            mutual: followingIds.has(u.userId) && followerIds.has(u.userId),
          }));
        setNewChatCandidates(combined);
      } catch (err: any) {
        if (!cancelled) setNewChatError(err?.message || 'Failed to load your contacts.');
      } finally {
        if (!cancelled) setNewChatLoading(false);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showNewChatPicker, myUserId]);

  // NOTE: branches below use explicit `=== true`/`=== false` checks on
  // these discriminated-union results rather than a plain truthy/`!`
  // check — this codebase has an established, confirmed quirk (see
  // CLAUDE.md's Orbit publicId/reveal section) where TS's control-flow
  // narrowing on an `ok: true | false` union doesn't always narrow via
  // `if (!result.ok)` but does via `if (result.ok === false)`; matching
  // that existing convention rather than fighting the narrowing again.
  const tryCreateConversationAndNavigate = async (participantUserId: string) => {
    setSendingRequestToId(participantUserId);
    try {
      // Shared with OtherUserProfileScreen's Message button (lib/directChat.ts):
      // create/open the real dm- conversation, or fall back to a real message
      // request when the server says the pair isn't mutual (stale snapshot).
      const outcome = await openOrRequestDirectChat(participantUserId);
      if (outcome.kind === 'conversation') {
        setShowNewChatPicker(false);
        navigate(`/chat/${outcome.conversation.conversationId}`);
        refreshConversations();
        return;
      }
      if (outcome.kind === 'request_sent') {
        setRequestSentIds(prev => new Set(prev).add(participantUserId));
        showToast("Request sent — you don't follow each other yet.");
        return;
      }
      showToast(outcome.message);
    } catch (err: any) {
      showToast(err?.message || 'Failed to start chat.');
    } finally {
      setSendingRequestToId(null);
    }
  };

  // New Chat search (find anyone, not only people you follow) and the
  // "message request" compose sheet (with an optional first hello).
  const [newChatQuery, setNewChatQuery] = useState('');
  const [newChatResults, setNewChatResults] = useState<(UserProfile & { mutual: boolean; iFollow: boolean; followsMe: boolean })[] | null>(null);
  const [newChatSearchError, setNewChatSearchError] = useState<string | null>(null);
  useEffect(() => {
    const q = newChatQuery.trim();
    if (!showNewChatPicker || q.length < 2) { setNewChatResults(null); return; }
    let alive = true;
    const t = setTimeout(() => {
      searchDiscover(q, { limit: 15 })
        .then((r) => {
          if (!alive) return;
          const known = new Map(newChatCandidates.map((c: any) => [c.userId, c]));
          setNewChatResults((r.users ?? []).filter((u) => u.userId !== myUserId).map((u) => (known.get(u.userId) as any) ?? { ...u, iFollow: false, followsMe: false, mutual: false }));
        })
        .then(() => { if (alive) setNewChatSearchError(null); })
        .catch((err) => { if (!alive) return; setNewChatResults([]); setNewChatSearchError(friendlyError(err, 'Search did not work. Check your connection and try again.')); });
    }, 300);
    return () => { alive = false; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newChatQuery, showNewChatPicker]);
  const [requestTarget, setRequestTarget] = useState<(UserProfile & { mutual: boolean }) | null>(null);
  const [requestIntro, setRequestIntro] = useState('');

  const handleStartChatWith = async (candidate: UserProfile & { mutual: boolean }, introText?: string) => {
    if (candidate.mutual) {
      await tryCreateConversationAndNavigate(candidate.userId);
      return;
    }
    if (introText === undefined) {
      // Not following each other yet: write a short hello to go with the request.
      setRequestIntro('');
      setRequestTarget(candidate);
      return;
    }
    setSendingRequestToId(candidate.userId);
    try {
      const result = await sendMessageRequest(candidate.userId, introText.trim() || undefined);
      if (result.ok === false && result.reason === 'already_mutual_follow') {
        await tryCreateConversationAndNavigate(candidate.userId);
        return;
      }
      if (result.ok === false) {
        showToast(result.message);
        return;
      }
      if (result.alreadyAccepted) {
        await tryCreateConversationAndNavigate(candidate.userId);
        return;
      }
      setRequestSentIds(prev => new Set(prev).add(candidate.userId));
      showToast(`Request sent to ${candidate.displayName || (candidate.username ? '@' + candidate.username : 'user')}`);
    } catch (err: any) {
      showToast(err instanceof UserProfileApiError ? err.message : (err?.message || 'Failed to send request.'));
    } finally {
      setSendingRequestToId(null);
    }
  };

  const renderNewChatCandidate = (candidate: any) => {
    const name = candidate.displayName || (candidate.username ? `@${candidate.username}` : `User ${candidate.userId.slice(-6)}`);
    const busy = sendingRequestToId === candidate.userId;
    const statusLabel = requestSentIds.has(candidate.userId)
      ? 'Request sent'
      : candidate.mutual
        ? 'Tap to chat'
        : candidate.followsMe
          ? 'Follows you · Send a message request'
          : candidate.iFollow
            ? 'You follow · Send a message request'
            : 'Send a message request';
    return (
      <button
        key={candidate.userId}
        onClick={() => handleStartChatWith(candidate)}
        disabled={busy || requestSentIds.has(candidate.userId)}
        className="w-full flex items-center gap-3 p-3 rounded-2xl hover:bg-white/5 transition-colors text-left disabled:opacity-50"
        data-testid="new-chat-candidate"
      >
        <UserAvatar src={candidate.avatarUrl} name={name} size={48} />
        <div className="flex-1 min-w-0">
          <div className="text-white font-semibold text-sm truncate">{name}</div>
          <div className="text-white/40 text-xs truncate">{busy ? 'Working...' : `${candidate.username && candidate.displayName ? '@' + candidate.username + ' · ' : ''}${statusLabel}`}</div>
        </div>
      </button>
    );
  };

  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState('All');

  // Phase 4b: secret vault — locked chats are hidden from the normal list
  // until the vault PIN is entered (same underlying mechanism as
  // per-chat lock in ChatThreadScreen, see chatLock.ts).
  const [vaultTick, setVaultTick] = useState(0);
  // Connect & Veil round 1: chat lock moved to Veil. The first time Connect
  // opens after the update, locked chats come back to the list and a
  // one-time notice says how many.
  const [lockMovedCount, setLockMovedCount] = useState(0);
  useEffect(() => {
    retireChatLock();
    const n = takeChatLockMovedNotice();
    if (n > 0) setLockMovedCount(n);
  }, []);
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
  const vaultUnlocked = isVaultUnlockedThisSession();

  // Phase 4c: chat folders — organizational metadata only (see
  // chatFolders.ts). Re-render on change the same way vault state does.
  const [folderTick, setFolderTick] = useState(0);
  useEffect(() => {
    const bump = () => setFolderTick(t => t + 1);
    window.addEventListener(CHAT_FOLDERS_CHANGED_EVENT, bump);
    return () => window.removeEventListener(CHAT_FOLDERS_CHANGED_EVENT, bump);
  }, []);
  const folders = getFolders();
  const [folderPickerChatId, setFolderPickerChatId] = useState<string | null>(null);

  // STORY STATES & LOGIC
  const [userStory, setUserStory] = useState<{ emoji: string; text: string; caption: string; audio?: { type: 'mic' | 'synth'; data?: string; preset?: string } } | null>(() => {
    const stored = localStorage.getItem('skrimchat_user_story');
    if (stored) {
      try {
        return JSON.parse(stored);
      } catch (e) {
        return null;
      }
    }
    return null;
  });
  // Vibe stories are saved on the server for 24h so the people you chat with
  // see them (they used to stay on this phone only).
  const [serverStories, setServerStories] = useState<VibeStory[]>([]);
  const loadStories = useCallback(() => {
    listVibeStories().then((list) => {
      setServerStories(list);
      const mine = list.find((x) => x.userId === myUserId);
      if (mine) {
        setUserStory((prev) => ({ emoji: mine.content.emoji || '⚡', text: mine.content.text || '', caption: mine.content.caption || '', audio: prev?.audio ?? (mine.content.audioPreset ? { type: 'synth', preset: mine.content.audioPreset } : undefined) }));
      } else {
        setUserStory(null);
        localStorage.removeItem('skrimchat_user_story');
      }
    }).catch(() => {});
  }, [myUserId]);
  useEffect(() => {
    loadStories();
    const t = setInterval(loadStories, 60_000);
    return () => clearInterval(t);
  }, [loadStories]);
  const otherStories = serverStories.filter((x) => x.userId !== myUserId);
  const [showCreateStoryModal, setShowCreateStoryModal] = useState(false);
  const [activeStoryViewer, setActiveStoryViewer] = useState<any | null>(null);
  const [customVibe, setCustomVibe] = useState('');
  const [customEmoji, setCustomEmoji] = useState('⚡');
  const [customCaption, setCustomCaption] = useState('');

  // Audio Recording & Synthesizer States
  const [selectedAudioOption, setSelectedAudioOption] = useState<'none' | 'mic' | 'synth'>('none');
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [tempAudioUrl, setTempAudioUrl] = useState<string | null>(null);
  const [recordedBase64, setRecordedBase64] = useState<string | null>(null);
  
  // Cleanup object URL to prevent memory leaks
  useEffect(() => {
    return () => {
      if (tempAudioUrl) {
        URL.revokeObjectURL(tempAudioUrl);
      }
    };
  }, [tempAudioUrl]);
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingIntervalRef = useRef<any>(null);

  const PRESET_STORIES = [
    { text: 'COOKING', emoji: '🍲', label: 'Cooking' },
    { text: 'SELFIE', emoji: '🌸', label: 'Selfie' },
    { text: 'CHAI TIME', emoji: '☕', label: 'Chai Time' },
    { text: 'GYM SELFIE', emoji: '🏋️', label: 'Gym Selfie' },
    { text: 'SAMOSAS', emoji: '🥟', label: 'Samosas' },
    { text: 'IN LOBBY', emoji: '🎮', label: 'In Lobby' },
    { text: 'REEL EDIT', emoji: '🎬', label: 'Reel Edit' },
    { text: 'CRAMMING', emoji: '📚', label: 'Cramming' },
  ];

  const playSynthMelody = (preset: string) => {
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return null;
      const ctx = new AudioContextClass();
      const now = ctx.currentTime;
      
      const playTone = (freq: number, start: number, duration: number, type: OscillatorType = 'sine') => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, start);
        
        gain.gain.setValueAtTime(0.12, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
        
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + duration);
      };

      const cleanPreset = preset.toUpperCase().trim();
      switch (cleanPreset) {
        case 'COOKING':
          for (let i = 0; i < 6; i++) {
            playTone(450 + (i * 90), now + i * 0.12, 0.15, 'triangle');
          }
          break;
        case 'CRAMMING':
          playTone(200, now, 0.35, 'sine');
          playTone(220, now + 0.3, 0.35, 'sine');
          playTone(240, now + 0.6, 0.5, 'sine');
          break;
        case 'CHAI TIME':
          playTone(261.63, now, 0.6, 'sine'); // C4
          playTone(329.63, now + 0.08, 0.5, 'sine'); // E4
          playTone(392.00, now + 0.16, 0.4, 'sine'); // G4
          playTone(523.25, now + 0.24, 0.5, 'sine'); // C5
          break;
        case 'GYM SELFIE':
          playTone(260, now, 0.12, 'sawtooth');
          playTone(320, now + 0.12, 0.12, 'sawtooth');
          playTone(390, now + 0.24, 0.12, 'sawtooth');
          playTone(520, now + 0.36, 0.35, 'sawtooth');
          break;
        case 'SAMOSAS':
          playTone(392, now, 0.15, 'triangle'); // G4
          playTone(440, now + 0.15, 0.15, 'triangle'); // A4
          playTone(494, now + 0.3, 0.15, 'triangle'); // B4
          playTone(587, now + 0.45, 0.3, 'triangle'); // D5
          break;
        case 'IN LOBBY':
          playTone(523.25, now, 0.08, 'square');
          playTone(659.25, now + 0.08, 0.08, 'square');
          playTone(783.99, now + 0.16, 0.08, 'square');
          playTone(1046.50, now + 0.24, 0.25, 'square');
          break;
        case 'SELFIE':
          playTone(880, now, 0.08, 'sine');
          playTone(1174, now + 0.08, 0.08, 'sine');
          playTone(1396, now + 0.16, 0.12, 'sine');
          playTone(1760, now + 0.24, 0.35, 'sine');
          break;
        case 'REEL EDIT': {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(320, now);
          osc.frequency.exponentialRampToValueAtTime(1100, now + 0.6);
          gain.gain.setValueAtTime(0.08, now);
          gain.gain.linearRampToValueAtTime(0.001, now + 0.6);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.6);
          break;
        }
        default:
          playTone(440, now, 0.4, 'sine');
          playTone(554, now + 0.15, 0.35, 'sine');
          playTone(659, now + 0.3, 0.35, 'sine');
          playTone(880, now + 0.45, 0.5, 'sine');
          break;
      }
      return ctx;
    } catch (err) {
      console.warn("AudioContext blocked or failed", err);
      return null;
    }
  };

  const startRecording = async () => {
    try {
      audioChunksRef.current = [];
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const blobUrl = URL.createObjectURL(audioBlob);
        setTempAudioUrl(blobUrl);

        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = () => {
          setRecordedBase64(reader.result as string);
        };

        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordingDuration(0);

      if (recordingIntervalRef.current) clearInterval(recordingIntervalRef.current);
      recordingIntervalRef.current = setInterval(() => {
        setRecordingDuration(prev => {
          if (prev >= 8) {
            clearInterval(recordingIntervalRef.current);
            stopRecording();
            return 8;
          }
          return prev + 1;
        });
      }, 1000);
    } catch (err) {
      console.error("Microphone record error:", err);
      showToast("❌ Mic blocked or unavailable. Trying 'Synth Chime' fallback!");
      setSelectedAudioOption('synth');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    if (recordingIntervalRef.current) {
      clearInterval(recordingIntervalRef.current);
      recordingIntervalRef.current = null;
    }
    setIsRecording(false);
  };

  const getCaptionForActivity = (activityText: string, name: string) => {
    switch (activityText) {
      case 'COOKING':
        return `Cooking some secret recipe today! 🍲😋 Smells delicious!`;
      case 'CRAMMING':
        return `Studying for the exams... send coffee! 📚☕️💀`;
      case 'CHAI TIME':
        return `Quick cutting chai break with friends! ☕️⚡️`;
      case 'GAZING':
        return `Looking up at the beautiful starry sky tonight. 🌌✨`;
      case 'GYM SELFIE':
        return `Sweat is just fat crying! No excuses. 🏋️‍♂️💪`;
      case 'GARAGE':
        return `Working on restoring my classic bike engine! 🔧🛠️`;
      case 'SAMOSAS':
        return `Rainy evening calls for fresh, hot samosas! 🥟🌧️`;
      case 'IN LOBBY':
        return `Waiting in lobby. Hop on the squad, let's play! 🎮🔥`;
      case 'SELFIE':
        return `Golden hour hits just right! 🌸🤳✨`;
      case 'REEL EDIT':
        return `Editing a fresh transition video for my next reel! 🎬💃`;
      default:
        return `Just vibing and having a great day! ⚡️`;
    }
  };

  const handleCreateStory = (emoji: string, text: string, caption: string, audioData?: any) => {
    const newStory = { emoji, text, caption, audio: audioData };
    setShowCreateStoryModal(false);
    postVibeStory({
      emoji,
      text: text.slice(0, 300),
      caption: caption.slice(0, 300) || undefined,
      ...(audioData?.type === 'synth' && audioData.preset ? { audioPreset: String(audioData.preset).slice(0, 40) } : {}),
    })
      .then(() => {
        setUserStory(newStory);
        // A recorded voice clip stays on this phone (only the sound preset is shared).
        localStorage.setItem('skrimchat_user_story', JSON.stringify(newStory));
        loadStories();
        showToast(audioData?.type === 'mic' ? '⚡ Story posted for 24h. (Your voice clip plays only on this phone.)' : '⚡ Story posted — people you chat with can see it for 24h.');
      })
      .catch((err) => showToast(err?.message || "Couldn't post your story. Try again."));
    
    // Reset states
    setSelectedAudioOption('none');
    setRecordedBase64(null);
    setTempAudioUrl(null);
    setRecordingDuration(0);
  };

  const handleDeleteStory = () => {
    setActiveStoryViewer(null);
    deleteMyVibeStory()
      .then(() => {
        setUserStory(null);
        localStorage.removeItem('skrimchat_user_story');
        loadStories();
        showToast('🗑️ Story deleted.');
      })
      .catch(() => showToast("Couldn't delete the story. Try again."));
  };

  // Story replies/reactions are sent as real (encrypted) chat messages.
  const sendStoryMessage = async (targetUserId: string | undefined, text: string, okToast: string, opts?: { keepOpen?: boolean }) => {
    if (!opts?.keepOpen) setActiveStoryViewer(null);
    if (!targetUserId) { showToast("Couldn't send — open a chat with them first."); return; }
    const ok = await sendChatMessageHeadless(myUserId, targetUserId, 'live-chat-message', text, { id: `story_${Date.now()}_${targetUserId}` }).catch(() => false);
    showToast(ok ? okToast : "Couldn't send right now. Try again.");
  };
  const sendStoryReply = (_username: string, replyText: string, targetUserId?: string) => {
    if (!replyText.trim()) return;
    void sendStoryMessage(targetUserId, `Replied to your vibe: "${replyText.trim()}"`, '💬 Reply sent');
  };
  // CON-B14: a reaction keeps the story open, so you can still reply.
  const sendStoryReaction = (_username: string, emoji: string, targetUserId?: string) => {
    void sendStoryMessage(targetUserId, `Reacted to your vibe: ${emoji}`, `Reacted with ${emoji}`, { keepOpen: true });
  };
  const [customGroups, setCustomGroups] = useState<any[]>([]);

  // Offline delivery (Part 3): how many encrypted copies are waiting for this
  // device in each chat (refreshed every 30 s and when the tab regains focus).
  const [inboxCounts, setInboxCounts] = useState<Record<string, number>>({});
  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const rooms = await fetchInboxSummary(await getMyDeviceId());
        if (alive) setInboxCounts(rooms);
      } catch { /* offline or not signed in yet */ }
    };
    void load();
    const timer = setInterval(load, 30_000);
    window.addEventListener('focus', load);
    return () => { alive = false; clearInterval(timer); window.removeEventListener('focus', load); };
  }, []);

  // Your real groups (server) first, then any older groups that only ever
  // existed on this device.
  useEffect(() => {
    let active = true;
    const load = async () => {
      let legacy: any[] = [];
      try { legacy = JSON.parse(localStorage.getItem('skrimchat_custom_groups') || '[]'); } catch { legacy = []; }
      let real: any[] = [];
      try {
        const groups = await listMyGroups();
        localStorage.setItem('skrimchat_server_groups', JSON.stringify(groups));
        real = groups.map(g => ({
          id: g.conversationId,
          name: g.name,
          avatar: g.avatarUrl || `https://api.dicebear.com/7.x/shapes/svg?seed=${encodeURIComponent(g.conversationId)}`,
          avatar2: g.avatarUrl || undefined,
          isGroup: true,
          lastMessage: `${g.memberCount} ${g.memberCount === 1 ? 'member' : 'members'}`,
          time: '',
          unread: 0,
          online: false,
          blazeGrind: 0,
          pinned: false,
        }));
      } catch { /* offline: show what we have */ }
      if (active) setCustomGroups([...real, ...legacy.filter((g: any) => !String(g.id).startsWith('gconv-'))]);
    };
    void load();
    window.addEventListener(GROUPS_CHANGED_EVENT, load);
    return () => { active = false; window.removeEventListener(GROUPS_CHANGED_EVENT, load); };
  }, []);

  const handleGroupCreated = (groupData: any) => {
    const newGroup = {
       id: `group_${Date.now()}`,
       name: groupData.name,
       avatar: groupData.avatar,
       avatar2: groupData.avatar, // for stacked layout if needed
       isGroup: true,
       lastMessage: `Group created · ${groupData.members.length + 1} members`,
       time: formatClock(new Date()),
       unread: 0,
       online: false,
       blazeGrind: 0,
       pinned: false,
       ...groupData
    };
    // Real groups are saved on the server (the list reloads via GROUPS_CHANGED_EVENT).
    if (!String(newGroup.id).startsWith('gconv-')) {
      const updatedGroups = [newGroup, ...customGroups];
      setCustomGroups(updatedGroups);
      localStorage.setItem('skrimchat_custom_groups', JSON.stringify(updatedGroups));
    } else {
      setCustomGroups(prev => [newGroup, ...prev.filter((g: any) => g.id !== newGroup.id)]);
    }
    setShowGroupCreate(false);
    void refreshConversations({ silent: true });

    // Round 1 (CON-I04): open the new group straight away.
    if (String(newGroup.id).startsWith('gconv-')) navigate(`/chat/${newGroup.id}`);
  };

  const { width } = useWindowDimensions();
  const isMobile = width < 768;

  // CON-I19: live "typing…" and moods for the chat list (before any early return).
  const typingRooms = useInboxTyping();
  const peerMoods = usePeerMoods(conversations.map((c) => conversationToChatRow(c)).filter((r: any) => !r.isGroup && r.peerUserId).map((r: any) => String(r.peerUserId)));

  if (targetUserParam) {
    // Legacy entry point (?user=username) — redirect to the canonical chat
    // thread screen so messages (including shared Sparks) render correctly
    // through MessageBubble instead of duplicating that logic here.
    useEffect(() => {
      // Resolve the username to the real account and open the real dm- chat
      // (or send a message request) instead of a /chat/<username> thread
      // whose messages never arrive.
      let cancelled = false;
      (async () => {
        try {
          const contact = await resolveAndSaveContact(targetUserParam);
          const outcome = await openOrRequestDirectChat(contact.signalingUserId);
          if (cancelled) return;
          if (outcome.kind === 'conversation') { navigate(`/chat/${outcome.conversation.conversationId}`, { replace: true }); return; }
          showToast(outcome.kind === 'request_sent' ? "Request sent — you don't follow each other yet." : outcome.message);
        } catch (err: any) {
          if (!cancelled) showToast(err?.message || "Couldn't open that chat.");
        }
        if (!cancelled) navigate('/connect', { replace: true });
      })();
      return () => { cancelled = true; };
    }, [targetUserParam]);
    return <div className="w-full h-full bg-[#0A0A12]" />;
  }



  const getActivityForUser = (username?: string, displayName?: string) => {
    const name = (username || displayName || '').toLowerCase();
    if (name.includes('dolly')) return { emoji: '🍲', text: 'COOKING', color: 'from-pink-500/20 to-purple-500/10 border-pink-500/20 text-pink-400' };
    if (name.includes('pappu')) return { emoji: '📚', text: 'CRAMMING', color: 'from-blue-500/20 to-indigo-500/10 border-blue-500/20 text-blue-400' };
    if (name.includes('bappu')) return { emoji: '☕', text: 'CHAI TIME', color: 'from-amber-500/20 to-yellow-600/10 border-amber-500/20 text-amber-400' };
    if (name.includes('sunita')) return { emoji: '🌌', text: 'GAZING', color: 'from-indigo-600/20 to-purple-900/10 border-indigo-500/20 text-indigo-300' };
    if (name.includes('chikoo')) return { emoji: '🏋️', text: 'GYM SELFIE', color: 'from-emerald-500/20 to-teal-500/10 border-emerald-500/20 text-emerald-400' };
    if (name.includes('bablu')) return { emoji: '🔧', text: 'GARAGE', color: 'from-orange-500/20 to-red-500/10 border-orange-500/20 text-orange-400' };
    if (name.includes('golu')) return { emoji: '🥟', text: 'SAMOSAS', color: 'from-yellow-500/20 to-amber-500/10 border-yellow-500/20 text-yellow-400' };
    if (name.includes('raju')) return { emoji: '🎮', text: 'IN LOBBY', color: 'from-cyan-500/20 to-blue-500/10 border-cyan-500/20 text-cyan-400' };
    if (name.includes('pinky')) return { emoji: '🌸', text: 'SELFIE', color: 'from-rose-400/20 to-pink-500/10 border-rose-400/20 text-rose-400' };
    if (name.includes('munni')) return { emoji: '🎬', text: 'REEL EDIT', color: 'from-fuchsia-500/20 to-purple-600/10 border-fuchsia-500/20 text-fuchsia-400' };
    return { emoji: '⚡', text: 'VIBING', color: 'from-purple-500/20 to-cyan-500/10 border-neon-purple/20 text-neon-purple' };
  };

  // Real chat list — customGroups is kept separately (per instruction: it
  // still does something real, POST /group-chats via GroupCreateFlow's
  // createGroupChatOnBackend, a DIFFERENT real backend than this screen's
  // new conversations/message-requests wiring — see conversationsApi.ts's
  // module doc comment for why those two are deliberately separate
  // concepts). MOCK_CHATS is no longer part of the chat list itself — it's
  // still used below for the untouched "Live Vibe Stories" mock row only.
  const serverGroupsById = new Map(customGroups.map((g: any) => [g.id, g]));
  const realChatRows = conversations.map((c) => {
    const row = conversationToChatRow(c);
    const g = serverGroupsById.get(row.id);
    const local = localLastMessage(row.id);
    const serverAt = new Date(c.lastMessageAt).getTime();
    return {
      ...row,
      avatar: g?.avatar || row.avatar,
      lastMessage: local?.text || (row.isGroup ? (g?.lastMessage || 'Group created') : (c.requestIntro?.text || 'Say hi 👋')),
      time: formatConversationTime(new Date(Math.max(serverAt, local?.at || 0)).toISOString()),
      muted: !!c.muted,
      pinned: !!c.pinned,
      // CON-I27: someone @mentioned you here since you last opened it.
      hasUnreadMention: !!c.hasUnreadMention,
    };
  });
  const withInbox = (row: any) => {
    const room = row.isGroup ? row.id : (row.peerUserId && currentUser?.id ? deriveChatPairRoomId(currentUser.id, row.peerUserId) : null);
    const waiting = room ? inboxCounts[room] || 0 : 0;
    return waiting > 0 ? { ...row, unread: Math.max(row.unread || 0, waiting), lastMessage: '🔒 New messages waiting' } : row;
  };
  // Server groups also come back in the conversation list — show each once.
  const realIds = new Set(realChatRows.map((r) => r.id));
  const peerOf = (c: any): string | undefined => (c.isGroup ? undefined : c.peerUserId);
  const restrictedChats = realChatRows
    .filter((c: any) => !hiddenChatIds.has(c.id) && peerOf(c) && restrictedIds.has(peerOf(c)!) && !blockedIds.has(peerOf(c)!))
    .map(withInbox);
  const ALL_CHATS = [...customGroups.filter((g: any) => !realIds.has(g.id)), ...realChatRows]
    .filter((c: any) => !hiddenChatIds.has(c.id))
    .filter((c: any) => { const p = peerOf(c); return !p || (!blockedIds.has(p) && !restrictedIds.has(p)); })
    .map(withInbox)
    .sort((a: any, b: any) => Number(!!b.pinned) - Number(!!a.pinned));
  const totalUnread = ALL_CHATS.reduce((sum, c) => sum + (c.unread || 0), 0);

  const isFolderFilter = folders.some(f => f.id === filter);

  const filteredChats = ALL_CHATS.filter(c => {
    // Hidden from the normal list until the vault PIN unlocks this
    // session — that's the whole point of a "secret" vault.
    if (isChatLocked(c.id) && !vaultUnlocked) return false;
    if (searchQuery && !c.name.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    if (filter === 'Unread' && c.unread === 0) return false;
    if (filter === 'Groups' && !c.isGroup) return false;
    if (isFolderFilter && getFolderForChat(c.id) !== filter) return false;
    return true;
  });

  // CON-I02: search also looks through the words of chats saved on this
  // phone (chats are end-to-end encrypted, so the server can't search them).
  const trimmedSearch = searchQuery.trim();
  const messageHits = React.useMemo(() => {
    if (trimmedSearch.length < 2) return [] as { chat: any; snippet: string }[];
    const out: { chat: any; snippet: string }[] = [];
    for (const c of ALL_CHATS) {
      if (isChatLocked(c.id) && !vaultUnlocked) continue;
      const hit = searchSavedChat(c.id, trimmedSearch);
      if (hit) out.push({ chat: c, snippet: hit.snippet });
      if (out.length >= 30) break;
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trimmedSearch, ALL_CHATS.map(c => c.id).join(','), vaultUnlocked]);

  // CON-I05: unread counts on the filter chips (locked chats stay hidden).
  const chipCounts = chipUnreadCounts(
    ALL_CHATS.filter(c => !(isChatLocked(c.id) && !vaultUnlocked)),
    folders.map(f => f.id),
    getFolderForChat,
  );

  const atRiskChat = ALL_CHATS.find(c => isStreakAtRisk(getBond(c.id)));

  return (
    <div className="w-full h-full flex flex-col pt-4 pb-24 relative overflow-hidden bg-[#0A0A12] text-white">
      {/* Top subtle purple gradient */}
      <div className="absolute top-0 inset-x-0 h-48 bg-gradient-to-b from-neon-purple/[0.08] to-transparent pointer-events-none" />

      {/* Header */}
      <header className="flex justify-between items-center px-4 mb-4 z-10 relative mt-2">
        <div>
          <h1 className="text-2xl font-black tracking-tight bg-gradient-to-r from-neon-purple to-neon-blue bg-clip-text text-transparent">Connect</h1>
          <p className="text-[11px] text-white/55 font-medium">
            {totalUnread > 0 ? `${totalUnread} unread chat${totalUnread === 1 ? '' : 's'} 💬` : 'All caught up 💬'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={() => setShowCreateMenu(true)} aria-label="New chat or group" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center hover:bg-white/10 transition-colors">
            <SquarePen className="w-4 h-4 text-white" />
          </button>
          <button onClick={() => navigate('/saved-calls')} aria-label="Saved calls" title="Saved calls" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center hover:bg-white/10 transition-colors">
            <Bookmark className="w-4 h-4 text-white" />
          </button>
          <button onClick={() => navigate('/identity?openSettings=1')} aria-label="App settings" title="App settings (opens in Identity)" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center hover:bg-white/10 transition-colors">
            <Settings className="w-4 h-4 text-white" />
          </button>
        </div>
      </header>

      {/* Search Bar */}
      <div className="px-4 mb-5 z-10 relative">
        <div className={`flex items-center bg-white/5 rounded-3xl px-4 py-2.5 border transition-all duration-300 ${isSearchFocused ? 'border-neon-purple shadow-[0_0_15px_rgba(176,38,255,0.2)]' : 'border-transparent'}`}>
          <Search className={`w-4 h-4 ${isSearchFocused ? 'text-neon-purple' : 'text-gray-400'} mr-2`} />
          <input 
            type="text" 
            placeholder="Search chats and messages" 
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            onFocus={() => setIsSearchFocused(true)}
            onBlur={() => setIsSearchFocused(false)}
            className="bg-transparent flex-1 outline-none text-[15px] placeholder-gray-500 text-white"
          />
        </div>
        
        {/* Filters — always visible so Unread, Groups and folders are one tap away. */}
            <div className="flex gap-2 overflow-x-auto no-scrollbar mt-3" data-testid="chat-filter-chips">
              {['All', 'Unread', 'Groups'].map(f => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  aria-pressed={filter === f}
                  aria-label={chipBadge(chipCounts[f]) ? `${f}, ${chipCounts[f]} unread` : f}
                  className={`min-h-[36px] px-3 py-1.5 rounded-full text-xs font-bold transition-colors shrink-0 flex items-center gap-1.5 ${filter === f ? 'bg-neon-purple/20 text-neon-purple border border-neon-purple/30' : 'bg-white/5 text-gray-400 border border-transparent'}`}
                >
                  {f}
                  {f !== 'All' && chipBadge(chipCounts[f]) && (
                    <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-neon-purple text-white text-[10px] font-bold flex items-center justify-center" aria-hidden>{chipBadge(chipCounts[f])}</span>
                  )}
                </button>
              ))}
              {folders.map(folder => (
                <button
                  key={folder.id}
                  onClick={() => setFilter(folder.id)}
                  aria-pressed={filter === folder.id}
                  className={`min-h-[36px] px-3 py-1.5 rounded-full text-xs font-bold transition-colors shrink-0 whitespace-nowrap flex items-center gap-1.5 ${filter === folder.id ? 'bg-neon-purple/20 text-neon-purple border border-neon-purple/30' : 'bg-white/5 text-gray-400 border border-transparent'}`}
                >
                  {folder.emoji} {folder.name}
                  {chipBadge(chipCounts[folder.id]) && (
                    <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-neon-purple text-white text-[10px] font-bold flex items-center justify-center" aria-label={`${chipCounts[folder.id]} unread`}>{chipBadge(chipCounts[folder.id])}</span>
                  )}
                </button>
              ))}
            </div>
      </div>

      <div className="flex-1 overflow-y-auto w-full flex flex-col no-scrollbar pb-20 relative z-10">
          {/* Round 1 (CON-I13): a slim row of avatar rings for Vibe stories,
              in place of the tall cards, so more chats fit on the screen. */}
          {!isSearchFocused && (
              <div className="mb-2" data-testid="story-ring-row">
                 <div className="flex gap-3 overflow-x-auto no-scrollbar px-4 pb-2 pt-1 w-full snap-x">
                    <button
                      type="button"
                      onClick={() => {
                        if (userStory) {
                          setActiveStoryViewer({
                            id: 'me',
                            name: currentUser?.displayName || 'You',
                            username: currentUser?.username || 'you',
                            avatar: currentUser?.avatar || "https://api.dicebear.com/7.x/avataaars/svg?seed=You",
                            emoji: userStory.emoji,
                            text: userStory.text,
                            caption: userStory.caption || '',
                            isMe: true,
                            audio: userStory.audio
                          });
                        } else {
                          setShowCreateStoryModal(true);
                        }
                      }}
                      aria-label={userStory ? 'View your story' : 'Add a story'}
                      className="w-[64px] shrink-0 flex flex-col items-center gap-1 snap-start"
                    >
                      <span className={`relative w-14 h-14 rounded-full p-[2px] ${userStory ? 'bg-gradient-to-tr from-neon-purple to-[#00F0FF]' : 'bg-white/10'}`}>
                        <UserAvatar src={currentUser?.avatar} name={currentUser?.displayName || 'You'} size={52} className="border-2 border-[#0A0A12] block" />
                        {!userStory && (
                          <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-neon-purple border-2 border-[#0A0A12] text-white text-xs font-black flex items-center justify-center" aria-hidden>+</span>
                        )}
                        {userStory && (
                          <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-black/70 border border-white/10 text-[11px] flex items-center justify-center" aria-hidden>{userStory.emoji}</span>
                        )}
                      </span>
                      <span className="text-[11px] text-white/75 font-semibold truncate w-full text-center">Your story</span>
                    </button>

                    {otherStories.map(st => {
                      const contact = { id: st.userId, name: st.displayName || (st.username ? `@${st.username}` : 'SkrimChat user'), username: st.username || undefined, avatar: st.avatarUrl || '' };
                      const activity = { ...getActivityForUser(st.username || '', st.displayName || ''), emoji: st.content.emoji || '⚡', text: (st.content.text || 'VIBING').toUpperCase() };
                      return (
                        <button
                          key={contact.id}
                          type="button"
                          aria-label={`View ${contact.name}'s story`}
                          onClick={() => {
                            setActiveStoryViewer({
                              id: contact.id,
                              userId: st.userId,
                              name: contact.name,
                              username: contact.username,
                              avatar: contact.avatar,
                              emoji: activity.emoji,
                              text: activity.text,
                              caption: st.content.caption || '',
                              isMe: false,
                              createdAt: st.createdAt,
                              audio: st.content.audioPreset ? { type: 'synth', preset: st.content.audioPreset } : undefined
                            });
                          }}
                          className="w-[64px] shrink-0 flex flex-col items-center gap-1 snap-start"
                        >
                          <span className="relative w-14 h-14 rounded-full p-[2px] bg-gradient-to-tr from-emerald-400 to-[#00F0FF]">
                            <UserAvatar src={contact.avatar} name={contact.name} size={52} className="border-2 border-[#0A0A12] block" />
                            <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-black/70 border border-white/10 text-[11px] flex items-center justify-center" aria-hidden>{activity.emoji}</span>
                          </span>
                          <span className="text-[11px] text-white/75 font-semibold truncate w-full text-center">{contact.name.split(' ')[0]}</span>
                        </button>
                      );
                    })}
                 </div>
              </div>
          )}

          {/* Connect & Veil round 1: one-time notice that chat lock moved to Veil. */}
          {lockMovedCount > 0 && (
            <div className="px-4 mb-2" data-testid="chat-lock-moved-notice">
              <div className="w-full flex items-start gap-3 bg-white/5 border border-white/10 rounded-2xl p-3">
                <div className="w-10 h-10 rounded-full bg-neon-purple/15 border border-neon-purple/30 flex items-center justify-center shrink-0">
                  <Lock className="w-4 h-4 text-neon-purple" aria-hidden />
                </div>
                <div className="flex-1 text-left">
                  <div className="text-white font-bold text-sm">Chat lock has moved to Veil</div>
                  <div className="text-white/60 text-xs mt-0.5">
                    Your {lockMovedCount} locked chat{lockMovedCount === 1 ? ' is' : 's are'} back in this list. For hidden chats, open the chat's menu and tap "Start a Veil chat".
                  </div>
                  <div className="flex gap-2 mt-2">
                    <button onClick={() => navigate('/veil')} className="text-xs font-bold text-neon-purple">Open Veil</button>
                    <button onClick={() => setLockMovedCount(0)} className="text-xs font-bold text-white/60">Got it</button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Messages / Requests tabs */}
          <div className="px-4 mt-6 mb-2 flex items-center gap-2">
              <button
                onClick={() => setActiveTab('all')}
                aria-pressed={activeTab === 'all'}
                className={`min-h-11 px-4 rounded-full text-xs font-black tracking-widest uppercase transition-colors ${activeTab === 'all' ? 'bg-neon-purple/20 text-neon-purple border border-neon-purple/30' : 'bg-transparent text-gray-400 border border-transparent'}`}
              >
                Messages
              </button>
              <button
                onClick={() => setActiveTab('requests')}
                aria-pressed={activeTab === 'requests'}
                className={`relative min-h-11 px-4 rounded-full text-xs font-black tracking-widest uppercase transition-colors ${activeTab === 'requests' ? 'bg-neon-purple/20 text-neon-purple border border-neon-purple/30' : 'bg-transparent text-gray-400 border border-transparent'}`}
              >
                Requests
                {messageRequests.length + restrictedChats.length > 0 && (
                  <span className="ml-1.5 inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full bg-neon-purple text-white text-[10px] font-bold align-middle">
                    {messageRequests.length + restrictedChats.length > 9 ? '9+' : messageRequests.length + restrictedChats.length}
                  </span>
                )}
              </button>
          </div>

          {activeTab === 'requests' ? (
              <div className="flex flex-col px-4">
                  {requestActionError && (
                    <div className="mb-2 text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">{requestActionError}</div>
                  )}
                  {requestsError && (
                    <div className="mb-2 flex items-center justify-between gap-2 text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2" role="alert">
                      <span>{requestsError}</span>
                      <button onClick={() => { void refreshMessageRequests(); }} className="font-bold text-white/80 underline">Try again</button>
                    </div>
                  )}
                  {restrictedChats.length > 0 && (
                    <div className="mb-3" data-testid="restricted-chats">
                      <div className="py-2 text-[10px] font-black text-gray-500 uppercase tracking-widest">From people you restricted</div>
                      {restrictedChats.map((chat: any) => (
                        <button key={chat.id} onClick={() => navigate(`/chat/${chat.id}`)} className="w-full flex items-center gap-3 py-3 border-b border-white/[0.04] text-left">
                          <UserAvatar src={chat.avatar} name={chat.name} size={48} />
                          <div className="flex-1 min-w-0">
                            <div className="text-white font-semibold text-sm truncate">{chat.name}</div>
                            <div className="text-white/40 text-xs truncate">{chat.unread ? 'New messages' : 'Open the chat'}</div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                  {requestsLoading && messageRequests.length === 0 && restrictedChats.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-20 text-center px-8">
                         <div className="w-8 h-8 rounded-full border-4 border-t-transparent border-neon-purple animate-spin mb-4" />
                         <p className="text-white/60 text-sm">Loading requests...</p>
                      </div>
                  ) : messageRequests.length === 0 ? (
                      restrictedChats.length > 0 || requestsError ? null :
                      <div className="flex flex-col items-center justify-center py-20 text-center px-8">
                         <MessageCircle className="w-12 h-12 text-[#00F0FF]/60 mb-4" />
                         <p className="text-white font-medium mb-1">No message requests</p>
                         <p className="text-sm text-white/65">Requests from people who don't follow you yet show up here.</p>
                      </div>
                  ) : (
                      messageRequests.map(req => {
                        const name = req.requester.displayName || (req.requester.username ? `@${req.requester.username}` : `User ${req.requester.userId.slice(-6)}`);
                        const busy = respondingRequestId === req.id;
                        return (
                          <div key={req.id} className="flex items-center gap-3 py-3 border-b border-white/[0.04]" data-testid="message-request-row">
                            <UserAvatar src={req.requester.avatarUrl} name={name} size={48} />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-baseline gap-2">
                                <div className="text-white font-semibold text-sm truncate">{name}</div>
                                <span className="text-white/45 text-[11px] shrink-0">{formatAgo(req.createdAt)}</span>
                              </div>
                              {req.introText ? (
                                <div className="text-white/80 text-xs line-clamp-2 break-words" data-testid="message-request-intro">“{req.introText}”</div>
                              ) : (
                                <div className="text-white/40 text-xs truncate">wants to message you</div>
                              )}
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                onClick={() => handleDeclineRequest(req.id)}
                                aria-label={`Decline request from ${name}`}
                                disabled={busy}
                                className="min-h-11 px-4 rounded-full bg-white/5 hover:bg-white/10 flex items-center gap-1 text-[12px] font-bold text-white/70 hover:text-white disabled:opacity-40 transition-colors"
                              >
                                <XCircle className="w-3.5 h-3.5" /> Decline
                              </button>
                              <button
                                onClick={() => handleAcceptRequest(req.id)}
                                aria-label={`Accept request from ${name}`}
                                disabled={busy}
                                className="min-h-11 px-4 rounded-full bg-neon-purple/20 hover:bg-neon-purple/30 border border-neon-purple/30 flex items-center gap-1 text-[12px] font-bold text-neon-purple disabled:opacity-40 transition-colors"
                              >
                                <CheckCircle className="w-3.5 h-3.5" /> Accept
                              </button>
                            </div>
                          </div>
                        );
                      })
                  )}
              </div>
          ) : loading && conversations.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center px-8">
                 <div className="w-8 h-8 rounded-full border-4 border-t-transparent border-neon-purple animate-spin mb-4" />
                 <p className="text-white/60 text-sm">Loading chats...</p>
              </div>
          ) : error && conversations.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center px-8">
                 <p className="text-red-300 font-medium mb-3">{error}</p>
                 <button onClick={() => refreshConversations()} className="min-h-11 px-5 bg-white/10 hover:bg-white/20 text-white font-bold rounded-full text-xs">Try again</button>
              </div>
          ) : filteredChats.length === 0 && messageHits.length === 0 && trimmedSearch ? (
              <p className="px-6 py-12 text-center text-white/55 text-sm" data-testid="search-no-results">No chats or messages match “{trimmedSearch}”.</p>
          ) : filteredChats.length === 0 && messageHits.length === 0 ? (
              <div className="px-4 py-8">
                 {/* Improvement round 5 (VIS-I03): the shared empty card. */}
                 <EmptyState
                   icon={MessageCircle}
                   title="No chats yet"
                   line="Start a chat with a friend. Messages are end-to-end encrypted."
                   actionLabel="Start a chat"
                   onAction={() => setShowNewChatPicker(true)}
                   testId="connect-empty"
                 />
              </div>
          ) : (
              <div className="flex flex-col">
                  {error && (
                    <div role="status" className="mx-4 mb-2 flex items-center justify-between gap-3 rounded-xl bg-white/5 border border-white/10 px-3 py-2">
                      <p className="text-xs text-white/70">Showing your last saved chats. {error}</p>
                      <button onClick={() => refreshConversations()} className="min-h-11 px-3 text-xs font-bold text-neon-purple shrink-0">Retry</button>
                    </div>
                  )}
                  {atRiskChat && (
                     <div className="px-4 mb-2">
                       <div onClick={() => navigate(`/chat/${atRiskChat.id}`)} className="bg-gradient-to-r from-orange-500/20 to-red-500/10 border border-orange-500/30 rounded-2xl p-3 flex items-center justify-between cursor-pointer shadow-[0_0_15px_rgba(255,165,0,0.1)]">
                          <div>
                             <div className="flex items-center gap-2 mb-0.5 text-orange-400">
                               <BondIcon flow={getBond(atRiskChat.id)!} />
                               <span className="text-white font-bold text-sm ml-1">{atRiskChat.name}</span>
                               <span className="text-yellow-500 font-bold ml-1">⚠️</span>
                             </div>
                             <p className="text-orange-200/80 text-xs">{streakLeftLabel()} · message now to keep your flow ⏰</p>
                          </div>
                          <div className="px-3 py-1.5 bg-orange-500 text-white font-bold text-xs rounded-full">Message</div>
                       </div>
                     </div>
                  )}
                  <div className="content-width">
                  {filteredChats.map(chat => (
                     <SwipeableChatRow
                       key={chat.id}
                       chat={chat}
                       onClick={() => navigate(`/chat/${chat.id}`)}
                       folderId={getFolderForChat(chat.id)}
                       onOpenFolderPicker={() => setFolderPickerChatId(chat.id)}
                       onMute={() => updateChatPrefs(chat.id, { muted: !chat.muted })}
                       onPin={() => {
                         // CON-I25: at most 3 pinned chats.
                         if (!chat.pinned && pinLimitReached(ALL_CHATS.filter((c: any) => c.pinned).length)) {
                           showToast(`You can pin up to ${PIN_LIMIT} chats. Unpin one first.`);
                           return;
                         }
                         updateChatPrefs(chat.id, { pinned: !chat.pinned });
                       }}
                       onDelete={() => setDeleteChatTarget(chat)}
                       selected={openChatId === chat.id}
                       typing={!chat.isGroup && !!chat.peerUserId && !!currentUser?.id && typingRooms.has(deriveChatPairRoomId(currentUser.id, chat.peerUserId))}
                       mood={!chat.isGroup && chat.peerUserId ? moodEmoji(peerMoods[chat.peerUserId]) : null}
                     />
                  ))}
                  {messageHits.length > 0 && (
                    <div className="mt-2" data-testid="message-search-results">
                      <div className="px-4 py-2 text-white/45 text-[11px] font-semibold uppercase tracking-wider">Messages</div>
                      {messageHits.map(({ chat, snippet }) => (
                        <button
                          key={`hit-${chat.id}`}
                          type="button"
                          onClick={() => navigate(`/chat/${chat.id}?q=${encodeURIComponent(trimmedSearch)}`)}
                          className="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-white/[0.04]"
                        >
                          <UserAvatar src={chat.avatar} name={chat.name} size={40} />
                          <span className="flex-1 min-w-0">
                            <span className="block text-white text-sm font-semibold truncate">{chat.name}</span>
                            <span className="block text-white/60 text-xs truncate">{snippet}</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                  </div>
              </div>
          )}
      </div>

      {/* Low round 2 (CON-B76): the floating New Chat button repeated the header's pencil and hid the last row's time, so it's gone. */}

      <AnimatePresence>
        {showCreateMenu && (
          <div className="fixed inset-0 z-[9999] flex flex-col justify-end">
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm z-0" 
              onClick={() => setShowCreateMenu(false)}
            />
            <motion.div 
              initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="sheet-panel w-full relative z-10 bg-[rgba(18,18,28,0.85)] backdrop-blur-xl rounded-t-3xl p-4 pb-8 shadow-[0_-8px_40px_rgba(0,240,255,0.08)] border-t border-white/10"
            >
              <div className="w-12 h-1.5 bg-white/20 rounded-full mx-auto mb-6" />
              {/* CON-B75: palette colours and a glass sheet. */}
              <div className="space-y-3">
                 <button 
                   onClick={() => { setShowCreateMenu(false); setShowNewChatPicker(true); }}
                   className="w-full flex items-center gap-4 p-4 rounded-2xl bg-white/5 hover:bg-white/10 transition-colors"
                 >
                    <div className="w-12 h-12 rounded-full bg-[#00F0FF]/15 text-[#00F0FF] flex items-center justify-center">
                       <MessageCircle />
                    </div>
                    <div className="text-left flex-1">
                       <div className="text-white font-bold text-lg">New Chat</div>
                       <div className="text-white/50 text-sm">Start a simple 1-on-1 chat</div>
                    </div>
                 </button>
                 <button 
                   onClick={() => { setShowCreateMenu(false); setShowGroupCreate(true); }}
                   className="w-full flex items-center gap-4 p-4 rounded-2xl bg-white/5 border border-neon-purple/30 hover:bg-white/10 hover:border-neon-purple/60 transition-colors"
                 >
                    <div className="w-12 h-12 rounded-full bg-neon-purple text-white flex items-center justify-center shadow-[0_0_15px_rgba(176,38,255,0.5)]">
                       <Users />
                    </div>
                    <div className="text-left flex-1">
                       <div className="text-white font-bold text-lg">New Group</div>
                       <div className="text-white/70 text-sm">Create a squad, invite friends</div>
                    </div>
                 </button>
                 <button
                   onClick={() => { setShowCreateMenu(false); setShowAddContactByUsername(true); }}
                   className="w-full flex items-center gap-4 p-4 rounded-2xl bg-white/5 hover:bg-white/10 transition-colors"
                 >
                    <div className="w-12 h-12 rounded-full bg-neon-blue/20 text-neon-blue flex items-center justify-center">
                       <UserPlus />
                    </div>
                    <div className="text-left flex-1">
                       <div className="text-white font-bold text-lg">Add Contact by Username</div>
                       <div className="text-white/50 text-sm">Find someone by their exact username</div>
                    </div>
                 </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {showAddContactByUsername && (
        <AddContactByUsernameSheet
          onClose={() => setShowAddContactByUsername(false)}
          onResolved={(contact) => {
            setShowAddContactByUsername(false);
            // Open the real dm- conversation (or send a message request when
            // you don't follow each other), never a local custom_ thread.
            void tryCreateConversationAndNavigate(contact.signalingUserId);
          }}
        />
      )}

      <AnimatePresence>
        {showGroupCreate && (
          <GroupCreateFlow 
            onClose={() => setShowGroupCreate(false)}
            onGroupCreated={handleGroupCreated}
          />
        )}
      </AnimatePresence>

      {/* New Chat — pick a person to start a 1-on-1 chat with */}
      <AnimatePresence>
        {showNewChatPicker && (
          <div className="fixed inset-0 z-[9999] flex flex-col bg-skrim-bg">
            <div className="flex items-center justify-between p-4 border-b border-white/10 shrink-0">
              <button onClick={() => setShowNewChatPicker(false)} aria-label="Back" className="min-w-11 min-h-11 inline-flex items-center justify-center text-white/70 hover:text-white">
                <ChevronLeft />
              </button>
              <h2 className="text-white font-bold text-lg">New Chat</h2>
              <button
                onClick={() => { setShowNewChatPicker(false); setShowGroupCreate(true); }}
                className="text-neon-purple text-sm font-bold flex items-center gap-1"
              >
                <Users className="w-4 h-4" /> Group
              </button>
            </div>
            <div className="px-4 pt-3 shrink-0">
              <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-xl px-3 py-2.5">
                <Search className="w-4 h-4 text-white/40" />
                <input
                  value={newChatQuery}
                  onChange={(e) => setNewChatQuery(e.target.value)}
                  placeholder="Search people by name or @username"
                  aria-label="Search people"
                  className="flex-1 bg-transparent outline-none text-sm text-white placeholder-white/30"
                />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-2">
              {newChatResults !== null && (
                <div className="mb-2" data-testid="new-chat-search-results">
                  <div className="px-3 py-2 text-[10px] font-black text-gray-500 uppercase tracking-widest">Search results</div>
                  {newChatSearchError ? (
                    <div className="text-center py-6 text-red-400 text-sm" role="alert">{newChatSearchError}</div>
                  ) : newChatResults.length === 0 ? (
                    <div className="text-center py-6 text-white/40 text-sm">No one found.</div>
                  ) : newChatResults.map((candidate) => renderNewChatCandidate(candidate))}
                  <div className="h-px bg-white/5 my-2 mx-2" />
                </div>
              )}
              {/* Round 1 (CON-I20): people you chatted with lately, one tap away,
                  and a link to invite a friend who isn't on Skrim yet. */}
              {newChatResults === null && (() => {
                const recent = ALL_CHATS.filter(c => !c.isGroup && !(isChatLocked(c.id) && !vaultUnlocked)).slice(0, 8);
                return (
                  <div className="mb-2">
                    {recent.length > 0 && (
                      <>
                        <div className="px-3 py-2 text-[10px] font-black text-gray-500 uppercase tracking-widest">Recent</div>
                        <div className="flex gap-3 overflow-x-auto no-scrollbar px-3 pb-2" data-testid="new-chat-recents">
                          {recent.map(c => (
                            <button key={`recent-${c.id}`} type="button" onClick={() => { setShowNewChatPicker(false); navigate(`/chat/${c.id}`); }} className="w-[60px] shrink-0 flex flex-col items-center gap-1" aria-label={`Open chat with ${c.name}`}>
                              <UserAvatar src={c.avatar} name={c.name} size={48} />
                              <span className="text-[11px] text-white/75 truncate w-full text-center">{String(c.name).split(' ')[0]}</span>
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                    <button
                      type="button"
                      data-testid="invite-friend"
                      onClick={async () => {
                        const link = currentUser?.username ? profileLink(currentUser.username) : window.location.origin;
                        const text = `Chat with me on Skrim: ${link}`;
                        try {
                          if (typeof navigator !== 'undefined' && (navigator as any).share) { await (navigator as any).share({ title: 'Skrim', text }); return; }
                          await navigator.clipboard.writeText(text);
                          showToast('🔗 Invite link copied');
                        } catch { /* closed the share sheet */ }
                      }}
                      className="w-full flex items-center gap-3 p-3 rounded-2xl hover:bg-white/5 transition-colors text-left"
                    >
                      <span className="w-12 h-12 rounded-full bg-[#00F0FF]/15 text-[#00F0FF] flex items-center justify-center shrink-0" aria-hidden><UserPlus className="w-5 h-5" /></span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-white font-semibold text-sm">Invite a friend</span>
                        <span className="block text-white/45 text-xs">Share your Skrim link</span>
                      </span>
                    </button>
                    <div className="h-px bg-white/5 my-2 mx-2" />
                  </div>
                );
              })()}
              {newChatResults === null && resolvedContacts.some(c => !newChatCandidates.some(p => p.userId === c.signalingUserId)) && (
                <div className="mb-2">
                  <div className="px-3 py-2 text-[10px] font-black text-gray-500 uppercase tracking-widest">Your Contacts</div>
                  {resolvedContacts.filter(c => !newChatCandidates.some(p => p.userId === c.signalingUserId)).map(contact => (
                    <div key={contact.signalingUserId} className="w-full flex items-center gap-3 p-3 rounded-2xl hover:bg-white/5 transition-colors">
                      <button
                        onClick={() => { void tryCreateConversationAndNavigate(contact.signalingUserId); }}
                        disabled={sendingRequestToId === contact.signalingUserId}
                        className="flex-1 flex items-center gap-3 text-left min-w-0"
                      >
                        <UserAvatar src={null} name={contact.username} size={48} />
                        <div className="flex-1 min-w-0">
                          <div className="text-white font-semibold text-sm truncate">@{contact.username}</div>
                          <div className="text-white/40 text-xs truncate">Resolved contact</div>
                        </div>
                      </button>
                      <FollowButton userId={contact.signalingUserId} />
                    </div>
                  ))}
                  <div className="h-px bg-white/5 my-2 mx-2" />
                </div>
              )}
              {newChatResults === null && (<>
              <div className="px-3 py-2 text-[10px] font-black text-gray-500 uppercase tracking-widest">Your People</div>
              {newChatLoading ? (
                <div className="flex flex-col items-center justify-center py-12 text-center px-8">
                  <div className="w-6 h-6 rounded-full border-4 border-t-transparent border-neon-purple animate-spin mb-3" />
                  <p className="text-white/50 text-xs">Loading your follow graph...</p>
                </div>
              ) : newChatError ? (
                <div className="text-center py-8 px-6 text-red-400 text-sm">{newChatError}</div>
              ) : newChatCandidates.length === 0 ? (
                <div className="text-center py-8 px-6 text-white/40 text-sm">
                  Follow people, or get followed, to start chatting with them here.
                </div>
              ) : (
                newChatCandidates.map(candidate => renderNewChatCandidate(candidate))
              )}
              </>)}
            </div>
          </div>
        )}
      </AnimatePresence>


      {requestTarget && (
        <div className="fixed inset-0 z-[10000] bg-black/70 flex items-end justify-center" onClick={() => setRequestTarget(null)} data-testid="message-request-sheet">
          <div className="w-full max-w-md bg-skrim-surface-2 rounded-t-3xl border-t border-white/10 p-5 pb-8" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-3 mb-3">
              <UserAvatar src={requestTarget.avatarUrl} name={requestTarget.displayName || requestTarget.username || '?'} size={40} />
              <div className="min-w-0">
                <p className="text-white font-bold truncate">Message {requestTarget.displayName || `@${requestTarget.username}`}</p>
                <p className="text-white/50 text-xs">You don't follow each other, so this goes to their Requests.</p>
              </div>
            </div>
            <textarea
              value={requestIntro}
              onChange={(e) => setRequestIntro(e.target.value.slice(0, 200))}
              rows={3}
              autoFocus
              placeholder="Say hi and why you're reaching out (optional)"
              aria-label="First message"
              className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white placeholder-white/30 outline-none resize-none"
            />
            <p className="text-white/35 text-[11px] mt-1 mb-4">{requestIntro.length}/200 · This first hello isn't end-to-end encrypted. Once they accept, your chat is.</p>
            <button
              onClick={() => { const t = requestTarget; setRequestTarget(null); void handleStartChatWith(t, requestIntro); }}
              className="w-full py-3 rounded-2xl font-bold text-sm text-black bg-gradient-to-r from-neon-purple to-neon-blue"
            >
              Send request
            </button>
          </div>
        </div>
      )}

      {deleteChatTarget && (
        <div className="fixed inset-0 z-[300] bg-black/70 flex items-end justify-center" onClick={() => setDeleteChatTarget(null)} data-testid="delete-chat-sheet">
          <div className="w-full max-w-md bg-skrim-surface-2 rounded-t-3xl border-t border-white/10 p-5 pb-8" onClick={(e) => e.stopPropagation()}>
            <p className="text-white font-bold mb-1">Delete chat with {deleteChatTarget.name}?</p>
            <p className="text-white/50 text-sm mb-5">The messages are removed from this phone. The chat comes back if they message you again. They won't be told.</p>
            <button
              onClick={() => {
                const target = deleteChatTarget;
                setDeleteChatTarget(null);
                if (String(target.id).startsWith('dm-') || String(target.id).startsWith('gconv-')) {
                  void updateChatPrefs(target.id, { hidden: true });
                } else {
                  try { localStorage.removeItem(`skrimchat_messages_${target.id}`); } catch { /* ignore */ }
                  setHiddenChatIds((st) => new Set(st).add(target.id));
                  showToast('🗑️ Chat deleted');
                }
              }}
              className="w-full py-3 rounded-2xl font-bold text-sm text-white bg-red-500 mb-2"
            >
              Delete
            </button>
            <button onClick={() => setDeleteChatTarget(null)} className="w-full py-3 rounded-2xl font-bold text-sm text-white bg-white/10">Cancel</button>
          </div>
        </div>
      )}
      <AnimatePresence>
        {folderPickerChatId && (
          <FolderPickerSheet
            chatId={folderPickerChatId}
            currentFolderId={getFolderForChat(folderPickerChatId)}
            onClose={() => setFolderPickerChatId(null)}
          />
        )}
      </AnimatePresence>

      {/* Lightweight toast */}
      <AnimatePresence>
        {toastMsg && (
          <motion.div
            initial={{ opacity: 0, y: 20, x: '-50%' }}
            animate={{ opacity: 1, y: 0, x: '-50%' }}
            exit={{ opacity: 0, y: 20, x: '-50%' }}
            className="fixed bottom-24 left-1/2 z-[10050] bg-skrim-surface-2 border border-white/10 text-white text-sm font-medium px-4 py-2.5 rounded-full shadow-xl"
          >
            {toastMsg}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Create Story Modal */}
      <AnimatePresence>
        {showCreateStoryModal && (
          <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="relative w-full max-w-md bg-[#161622] border border-white/10 rounded-3xl overflow-hidden p-6 shadow-2xl max-h-[90vh] overflow-y-auto no-scrollbar"
            >
              {/* Top header */}
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-black text-white bg-gradient-to-r from-neon-purple to-neon-blue bg-clip-text text-transparent">Share Your Vibe</h3>
                <button
                  onClick={() => setShowCreateStoryModal(false)}
                  aria-label="Close"
                  className="w-11 h-11 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors text-white/70 hover:text-white"
                >
                  ✕
                </button>
              </div>

              <p className="text-xs text-white/40 mb-4 font-bold tracking-wider uppercase font-mono">PRESET VIBES</p>
              
              {/* Preset Stories Grid */}
              <div className="grid grid-cols-2 gap-3 mb-6">
                {PRESET_STORIES.map((preset) => (
                  <button
                    key={preset.text}
                    onClick={() => {
                      handleCreateStory(preset.emoji, preset.text, getCaptionForActivity(preset.text, currentUser?.displayName || 'You'), { type: 'synth', preset: preset.text });
                    }}
                    className="flex items-center gap-2.5 p-3.5 rounded-2xl bg-white/5 hover:bg-white/10 border border-transparent hover:border-neon-purple/40 text-left transition-all group"
                  >
                    <span className="text-2xl group-hover:scale-125 transition-transform duration-300">{preset.emoji}</span>
                    <div className="flex-1 min-w-0">
                      <div className="text-white font-extrabold text-[11px] font-mono tracking-wider">{preset.text}</div>
                      <div className="text-white/40 text-[11px] truncate">{preset.label}</div>
                    </div>
                  </button>
                ))}
              </div>

              <div className="border-t border-white/5 my-6 pt-5">
                <p className="text-xs text-white/40 mb-4 font-bold tracking-wider uppercase font-mono">CUSTOM VIBE</p>
                
                <form 
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!customVibe.trim()) return;

                    let audioData = undefined;
                    if (selectedAudioOption === 'mic' && recordedBase64) {
                      audioData = { type: 'mic', data: recordedBase64 };
                    } else if (selectedAudioOption === 'synth') {
                      audioData = { type: 'synth', preset: customVibe.toUpperCase().trim() };
                    }

                    handleCreateStory(customEmoji, customVibe.toUpperCase().trim(), customCaption.trim(), audioData);
                    setCustomVibe('');
                    setCustomCaption('');
                  }}
                  className="space-y-4"
                >
                  <div className="flex gap-2">
                    {/* Emoji selector */}
                    <div className="flex flex-col gap-1.5 shrink-0">
                      <label className="text-[10px] text-white/40 font-bold font-mono tracking-wider">EMOJI</label>
                      <select
                        value={customEmoji}
                        onChange={(e) => setCustomEmoji(e.target.value)}
                        className="bg-white/5 border border-white/10 text-xl p-2.5 rounded-xl outline-none text-white focus:border-neon-purple cursor-pointer"
                      >
                        {['⚡', '🔥', '🍲', '🤳', '🏋️', '☕', '🥟', '🎮', '🎬', '📚', '🎧', '✈️', '🎨', '🍿', '💡', '💭', '😴'].map(emo => (
                          <option key={emo} value={emo} className="bg-[#161622] text-white text-base">{emo}</option>
                        ))}
                      </select>
                    </div>

                    {/* Vibe input */}
                    <div className="flex-1 flex flex-col gap-1.5">
                      <label className="text-[10px] text-white/40 font-bold font-mono tracking-wider">VIBE TEXT</label>
                      <input
                        type="text"
                        maxLength={15}
                        required
                        placeholder="E.g. SLEEPY, CODING..."
                        value={customVibe}
                        onChange={(e) => setCustomVibe(e.target.value)}
                        className="bg-white/5 border border-white/10 p-2.5 rounded-xl outline-none text-white text-sm focus:border-neon-purple uppercase font-mono placeholder:lowercase"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] text-white/40 font-bold font-mono tracking-wider">STORY CAPTION (OPTIONAL)</label>
                    <input
                      type="text"
                      maxLength={80}
                      placeholder="What's happening? (max 80 chars)"
                      value={customCaption}
                      onChange={(e) => setCustomCaption(e.target.value)}
                      className="bg-white/5 border border-white/10 p-2.5 rounded-xl outline-none text-white text-sm focus:border-neon-purple"
                    />
                  </div>

                  {/* Audio Vibe Clip Section */}
                  <div className="flex flex-col gap-1.5 border-t border-white/5 pt-4">
                    <label className="text-[10px] text-white/40 font-bold font-mono tracking-wider">ATTACH AUDIO VIBE CLIP (OPTIONAL)</label>
                    <div className="flex gap-2 p-1 bg-white/5 rounded-xl border border-white/5">
                      <button
                        type="button"
                        onClick={() => { setSelectedAudioOption('none'); stopRecording(); }}
                        className={`flex-1 py-1.5 rounded-lg text-[10px] font-bold transition-all ${selectedAudioOption === 'none' ? 'bg-neon-purple/20 text-neon-purple border border-neon-purple/20' : 'text-white/60'}`}
                      >
                        None
                      </button>
                      <button
                        type="button"
                        onClick={() => { setSelectedAudioOption('mic'); }}
                        className={`flex-1 py-1.5 rounded-lg text-[10px] font-bold transition-all flex items-center justify-center gap-1 ${selectedAudioOption === 'mic' ? 'bg-neon-purple/20 text-neon-purple border border-neon-purple/20' : 'text-white/60'}`}
                      >
                        <Mic className="w-3 h-3" /> Mic Note
                      </button>
                      <button
                        type="button"
                        onClick={() => { setSelectedAudioOption('synth'); stopRecording(); }}
                        className={`flex-1 py-1.5 rounded-lg text-[10px] font-bold transition-all flex items-center justify-center gap-1 ${selectedAudioOption === 'synth' ? 'bg-neon-purple/20 text-neon-purple border border-neon-purple/20' : 'text-white/60'}`}
                      >
                        <Zap className="w-3 h-3" /> Chime Synth
                      </button>
                    </div>

                    {/* Mic Option details */}
                    {selectedAudioOption === 'mic' && (
                      <div className="bg-white/5 p-3 rounded-2xl border border-white/5 flex flex-col items-center gap-2.5 mt-2">
                        {isRecording ? (
                          <div className="flex items-center gap-3">
                            <span className="relative flex h-3.5 w-3.5">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-red-500"></span>
                            </span>
                            <span className="text-white text-xs font-black font-mono">RECORDING Voice Clip... {recordingDuration}s / 8s</span>
                            <button
                              type="button"
                              onClick={stopRecording}
                              className="px-3 py-1 bg-red-500 hover:bg-red-600 text-white text-[11px] font-extrabold rounded-lg uppercase tracking-wider"
                            >
                              Stop
                            </button>
                          </div>
                        ) : recordedBase64 ? (
                          <div className="flex items-center justify-between w-full">
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-emerald-400 font-extrabold font-mono">✓ VOICE NOTE READY</span>
                              <button
                                type="button"
                                onClick={() => {
                                  if (tempAudioUrl) {
                                    const audio = new Audio(tempAudioUrl);
                                    audio.play().catch(e => console.warn(e));
                                  }
                                }}
                                className="px-2.5 py-1 bg-white/10 hover:bg-white/20 text-white text-[10px] font-extrabold rounded-md flex items-center gap-1"
                              >
                                Play Preview
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setRecordedBase64(null);
                                setTempAudioUrl(null);
                              }}
                              className="text-red-400 hover:text-red-300 text-xs font-bold"
                            >
                              Reset
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={startRecording}
                            className="w-full flex items-center justify-center gap-2 p-2.5 rounded-xl border border-dashed border-white/20 hover:border-neon-purple text-white hover:text-neon-purple text-xs font-extrabold transition-all bg-white/[0.02]"
                          >
                            <Mic className="w-4 h-4" /> Start Recording Voice Note
                          </button>
                        )}
                      </div>
                    )}

                    {/* Synth Option details */}
                    {selectedAudioOption === 'synth' && (
                      <div className="bg-white/5 p-3 rounded-2xl border border-white/5 flex flex-col items-center gap-2 mt-2 text-center">
                        <span className="text-[11px] text-neon-blue font-black font-mono uppercase tracking-widest">✨ CHIME SYNTHESIZER ACTIVE</span>
                        <span className="text-[11px] text-white/50 leading-normal max-w-xs">
                          Generates a cute instrumental chiptune sequence matched to your vibe title!
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            playSynthMelody(customVibe || 'VIBING');
                          }}
                          className="px-3 py-1.5 bg-neon-purple/20 hover:bg-neon-purple/30 border border-neon-purple/30 text-white text-[10px] font-extrabold rounded-lg flex items-center gap-1.5 mt-1"
                        >
                          🔊 Test Sound Preview
                        </button>
                      </div>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={!customVibe.trim()}
                    className="w-full bg-gradient-to-r from-neon-purple to-[#D869FF] text-white font-extrabold text-sm py-3 rounded-xl shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-transform disabled:opacity-50 disabled:pointer-events-none"
                  >
                    Share Custom Story
                  </button>
                </form>
              </div>

            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Story Viewer Modal */}
      <AnimatePresence>
        {activeStoryViewer && (
          <StoryViewerOverlay
            story={activeStoryViewer}
            onClose={() => setActiveStoryViewer(null)}
            onDelete={handleDeleteStory}
            onReply={sendStoryReply}
            onReact={sendStoryReaction}
          />
        )}
      </AnimatePresence>

    </div>
  );
}

interface StoryViewerOverlayProps {
  story: any;
  onClose: () => void;
  onDelete: () => void;
  onReply: (username: string, text: string, userId?: string) => void;
  onReact: (username: string, emoji: string, userId?: string) => void;
}

function SoundwaveBars({ active }: { active: boolean }) {
  return (
    <div className="flex items-end justify-center gap-0.5 h-4 px-1">
      {[1, 2, 3, 4, 5].map((i) => (
        <motion.div
          key={i}
          animate={
            active
              ? { height: [4, 14, 8, 16, 6][i % 5] }
              : { height: 3 }
          }
          transition={{
            duration: 0.4 + i * 0.08,
            repeat: active ? Infinity : 0,
            repeatType: "reverse",
          }}
          className="w-0.5 bg-gradient-to-t from-neon-purple to-neon-blue rounded-full"
          style={{ originY: 1 }}
        />
      ))}
    </div>
  );
}

function StoryViewerOverlay({ story, onClose, onDelete, onReply, onReact }: StoryViewerOverlayProps) {
  const [progress, setProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [replyText, setReplyText] = useState('');
  // CON-B14: the story waits while you type a reply.
  const [typingReply, setTypingReply] = useState(false);
  
  // Audio playback states
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isSynthPlaying, setIsSynthPlaying] = useState(false);

  const localPlaySynthMelody = (preset: string) => {
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = new AudioContextClass();
      const now = ctx.currentTime;
      
      const playTone = (freq: number, start: number, duration: number, type: OscillatorType = 'sine') => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, start);
        
        gain.gain.setValueAtTime(0.12, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
        
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + duration);
      };

      const cleanPreset = preset.toUpperCase().trim();
      switch (cleanPreset) {
        case 'COOKING':
          for (let i = 0; i < 6; i++) {
            playTone(450 + (i * 90), now + i * 0.12, 0.15, 'triangle');
          }
          break;
        case 'CRAMMING':
          playTone(200, now, 0.35, 'sine');
          playTone(220, now + 0.3, 0.35, 'sine');
          playTone(240, now + 0.6, 0.5, 'sine');
          break;
        case 'CHAI TIME':
          playTone(261.63, now, 0.6, 'sine');
          playTone(329.63, now + 0.08, 0.5, 'sine');
          playTone(392.00, now + 0.16, 0.4, 'sine');
          playTone(523.25, now + 0.24, 0.5, 'sine');
          break;
        case 'GYM SELFIE':
          playTone(260, now, 0.12, 'sawtooth');
          playTone(320, now + 0.12, 0.12, 'sawtooth');
          playTone(390, now + 0.24, 0.12, 'sawtooth');
          playTone(520, now + 0.36, 0.35, 'sawtooth');
          break;
        case 'SAMOSAS':
          playTone(392, now, 0.15, 'triangle');
          playTone(440, now + 0.15, 0.15, 'triangle');
          playTone(494, now + 0.3, 0.15, 'triangle');
          playTone(587, now + 0.45, 0.3, 'triangle');
          break;
        case 'IN LOBBY':
          playTone(523.25, now, 0.08, 'square');
          playTone(659.25, now + 0.08, 0.08, 'square');
          playTone(783.99, now + 0.16, 0.08, 'square');
          playTone(1046.50, now + 0.24, 0.25, 'square');
          break;
        case 'SELFIE':
          playTone(880, now, 0.08, 'sine');
          playTone(1174, now + 0.08, 0.08, 'sine');
          playTone(1396, now + 0.16, 0.12, 'sine');
          playTone(1760, now + 0.24, 0.35, 'sine');
          break;
        case 'REEL EDIT': {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(320, now);
          osc.frequency.exponentialRampToValueAtTime(1100, now + 0.6);
          gain.gain.setValueAtTime(0.08, now);
          gain.gain.linearRampToValueAtTime(0.001, now + 0.6);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.6);
          break;
        }
        default:
          playTone(440, now, 0.4, 'sine');
          playTone(554, now + 0.15, 0.35, 'sine');
          playTone(659, now + 0.3, 0.35, 'sine');
          playTone(880, now + 0.45, 0.5, 'sine');
          break;
      }
    } catch (e) {
      console.warn("Synth playback failed:", e);
    }
  };

  const triggerSynth = () => {
    if (story.audio?.type === 'synth' && story.audio.preset) {
      setIsSynthPlaying(true);
      localPlaySynthMelody(story.audio.preset);
      setTimeout(() => {
        setIsSynthPlaying(false);
      }, 1500);
    }
  };

  // Trigger synth automatically on mount, or load microphone recording
  useEffect(() => {
    if (story.audio) {
      if (story.audio.type === 'synth') {
        triggerSynth();
      } else if (story.audio.type === 'mic' && story.audio.data) {
        const audio = new Audio(story.audio.data);
        audioRef.current = audio;
        setIsPlaying(true);
        audio.play().catch((err) => {
          console.warn("Autoplay blocked, click play to listen:", err);
          setIsPlaying(false);
        });

        audio.onended = () => {
          setIsPlaying(false);
        };
      }
    }

    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, [story.audio]);

  // Handle progress timer
  useEffect(() => {
    if (isPaused || isPlaying || typingReply || replyText) return; // Pause while a mic note plays or a reply is being typed
    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          return 100;
        }
        return prev + 1;
      });
    }, 50); // 100 * 50ms = 5000ms (5 seconds)

    return () => clearInterval(interval);
  }, [isPaused, isPlaying, typingReply, replyText]);

  // Handle auto-close when progress reaches 100
  useEffect(() => {
    if (progress >= 100) {
      onClose();
    }
  }, [progress, onClose]);

  return (
    <div 
      className="fixed inset-0 z-[10000] bg-black flex flex-col justify-between p-4"
      onMouseDown={() => setIsPaused(true)}
      onMouseUp={() => setIsPaused(false)}
      onTouchStart={() => setIsPaused(true)}
      onTouchEnd={() => setIsPaused(false)}
    >
      {/* Top Bar: Progress & User Info */}
      <div className="w-full space-y-3 z-10 relative">
        {/* Progress bar container */}
        <div className="w-full h-1 bg-white/20 rounded-full overflow-hidden">
          <div 
            className="h-full bg-gradient-to-r from-neon-purple to-neon-blue transition-all duration-75"
            style={{ width: `${progress}%` }}
          />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src={story.avatar || null} className="w-10 h-10 rounded-full object-cover border border-white/20" alt={story.name} />
            <div>
              <div className="text-white font-extrabold text-sm">{story.name}</div>
              <div className="text-white/60 text-[11px] font-mono">@{story.username}{story.createdAt ? <span className="font-sans"> · {formatAgo(story.createdAt)}</span> : null}</div>
            </div>
          </div>
          <button 
            onClick={(e) => { e.stopPropagation(); onClose(); }}
            aria-label="Close story"
            className="w-11 h-11 rounded-full bg-white/10 flex items-center justify-center text-white/80 hover:text-white"
          >
            ✕
          </button>
        </div>
      </div>

      {/* Audio Control Floating Badge */}
      {story.audio && (
        <div 
          onClick={(e) => e.stopPropagation()}
          className="absolute top-20 left-1/2 -translate-x-1/2 z-20 bg-[#161622]/90 backdrop-blur-md border border-white/10 px-4 py-2 rounded-full flex items-center gap-3 shadow-2xl"
        >
          {story.audio.type === 'mic' ? (
            <AudioWaveformPlayer
              src={story.audio.data}
              isMe={false}
              barCount={20}
              className="!p-0 min-w-[200px]"
              speedControl={false}
              onPlayStateChange={(playing) => setIsPlaying(playing)}
            />
          ) : (
            <>
              <button aria-label="React"
                onClick={(e) => {
                  e.stopPropagation();
                  triggerSynth();
                }}
                className="w-7 h-7 rounded-full bg-neon-purple hover:bg-[#D869FF] flex items-center justify-center text-white transition-colors cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5 fill-white" />
              </button>
              <div className="flex flex-col">
                <span className="text-[8px] font-black tracking-wider text-white/40 font-mono uppercase">SYNTH CHIME</span>
                <span className="text-[10px] font-black text-neon-blue uppercase font-mono tracking-wide">
                  {story.audio.preset || 'VIBE'}
                </span>
              </div>
              <SoundwaveBars active={isSynthPlaying} />
            </>
          )}
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col items-center justify-center text-center p-6 select-none">
        {/* Huge glowing pulsing emoji */}
        <motion.div
          animate={{ scale: [1, 1.1, 1] }}
          transition={{ duration: 3, repeat: Infinity }}
          className="text-8xl mb-6 filter drop-shadow-[0_0_25px_rgba(255,255,255,0.2)]"
        >
          {story.emoji}
        </motion.div>

        {/* Bold uppercase activity text */}
        <span className="text-sm font-black text-neon-purple font-mono tracking-widest uppercase mb-2 block bg-neon-purple/10 px-4 py-1 rounded-full border border-neon-purple/20">
          {story.text}
        </span>

        {/* Story caption */}
        {story.caption && (
          <p className="text-white/90 text-lg font-bold leading-relaxed max-w-xs drop-shadow px-2">
            {story.caption}
          </p>
        )}
      </div>

      {/* Footer controls */}
      <div className="w-full space-y-4 z-10 relative mb-4">
        {story.isMe ? (
          <div className="flex justify-center">
            <button
              onClick={(e) => { e.stopPropagation(); onDelete(); }}
              className="bg-red-500/20 hover:bg-red-500 text-red-400 hover:text-white border border-red-500/30 px-6 py-2.5 rounded-full font-bold text-xs transition-all uppercase tracking-wider cursor-pointer"
            >
              Delete My Story
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Quick reaction emojis */}
            <div className="flex justify-center gap-4">
              {['❤️', '🔥', '😂', '😮', '👏'].map((emoji) => (
                <button
                  key={emoji}
                  onClick={(e) => {
                    e.stopPropagation();
                    onReact(story.username, emoji, story.userId);
                  }}
                  className="text-2xl hover:scale-125 active:scale-95 transition-transform bg-white/5 hover:bg-white/10 p-2.5 rounded-full cursor-pointer"
                >
                  {emoji}
                </button>
              ))}
            </div>

            {/* Direct message text box */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onReply(story.username, replyText, story.userId);
              }}
              onClick={(e) => e.stopPropagation()}
              className="flex gap-2 items-center bg-white/10 rounded-full px-4 py-2 border border-white/10"
            >
              <input
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                onFocus={() => setTypingReply(true)}
                onBlur={() => setTypingReply(false)}
                aria-label={`Reply to @${story.username}`}
                placeholder={`Send reply to @${story.username}...`}
                className="bg-transparent flex-1 outline-none text-white text-sm placeholder-white/40"
              />
              <button
                type="submit"
                disabled={!replyText.trim()}
                className="text-neon-blue font-bold text-sm disabled:opacity-40 cursor-pointer"
              >
                Send
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
