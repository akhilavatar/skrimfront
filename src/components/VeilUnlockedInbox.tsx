import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { VeilInviteSheet } from './VeilInviteSheet';
import { VeilMatrixRevealText } from './VeilMatrixRevealText';
import { Search, Settings, X, Pin, BellOff, Flame, Trash2 } from 'lucide-react';
import { VeilConversationRow } from './VeilConversationRow';
import { VeilChatThread } from './VeilChatThread';
import { VeilSettings } from './VeilSettings';
import { useCurrentUser } from '../hooks/useCurrentUser';
import { deriveVeilPairRoomId } from '../lib/veilChatConnection';
import { clearVeilMessages } from '../lib/veilMessageStore';
import { fetchInboxSummary } from '../lib/inboxApi';
import { getMyDeviceId } from '../lib/e2e/deviceDirectory';
import { useHideBottomTabs } from '../store/bottomTabsStore';
import { takeOpenInviteRequest, takeOpenInviteSearch, inviteFromParam } from '../lib/veil/round11';
import { veilAvatarUrl } from '../lib/veil/veilAvatars';
import { VeilIdentitySheet } from './VeilIdentitySheet';
import { getVeilAccount } from '../lib/veilAccountApi';
import {
  getPendingVeilInvites,
  getSentVeilInvites,
  acceptVeilInvite,
  declineVeilInvite,
  onVeilInviteEvent,
  resolveVeilCounterpartDisplay,
  getVeilConnections,
  removeVeilConnection,
  veilDisplayName,
  onVeilServerEvent,
  type VeilInviteRow,
  type VeilConnection,
} from '../lib/veilInvitesApi';

interface VeilUnlockedInboxProps {
  key?: React.Key;
  isDecoyMode: boolean;
}

export interface VeilConversationItem {
  id: string;
  contact: string;
  initial: string;
  avatar?: string | null;
  lastMessageTime: string;
  unread: boolean;
  pinned: boolean;
  muted: boolean;
  signalingUserId?: string;
  connectedAt?: string;
  /** Low round 9 (VEL-B19): when the row last changed, so its time label can keep counting. */
  lastActivityAt?: string;
}

// Pin/mute are this device's own choices for a Veil chat (kept by the other
// person's user id so they survive a reload).
// Low round 9 (VEL-B20): kept under a scrambled form of the id, not the
// plain account id, so this phone's storage doesn't list who you Veil-chat with.
const VEIL_PREFS_KEY = 'veil_conversation_prefs';
export function veilPrefKey(userId: string): string {
  let h = 0x811c9dc5;
  const s = `veil:${userId}`;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return `h${h.toString(36)}`;
}
function readVeilPrefs(): Record<string, { pinned?: boolean; muted?: boolean }> {
  try { return JSON.parse(localStorage.getItem(VEIL_PREFS_KEY) || '{}') || {}; } catch { return {}; }
}
function prefsFor(userId: string): { pinned?: boolean; muted?: boolean } {
  const all = readVeilPrefs();
  const hashed = all[veilPrefKey(userId)];
  if (hashed) return hashed;
  const legacy = all[userId];
  if (legacy) {
    // move an old plain-id entry over to the scrambled key
    delete all[userId];
    all[veilPrefKey(userId)] = legacy;
    try { localStorage.setItem(VEIL_PREFS_KEY, JSON.stringify(all)); } catch { /* storage unavailable */ }
  }
  return legacy || {};
}
function writeVeilPref(userId: string | undefined, patch: { pinned?: boolean; muted?: boolean }) {
  if (!userId) return;
  try {
    const all = readVeilPrefs();
    const k = veilPrefKey(userId);
    all[k] = { ...all[k], ...all[userId], ...patch };
    delete all[userId];
    localStorage.setItem(VEIL_PREFS_KEY, JSON.stringify(all));
  } catch { /* storage unavailable */ }
}

function shortAgo(iso?: string): string {
  if (!iso) return '';
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return '';
  const mins = Math.max(0, Math.floor((Date.now() - t) / 60000));
  if (mins < 1) return 'NOW';
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  return `${Math.floor(hrs / 24)}d`;
}

function connectionToConversation(c: VeilConnection): VeilConversationItem {
  const name = veilDisplayName(c.counterpart, c.counterpart.userId);
  const prefs = prefsFor(c.counterpart.userId);
  return {
    id: `vc_${c.counterpart.userId}`,
    contact: name,
    initial: (name.replace(/^@/, '')[0] || '?').toUpperCase(),
    avatar: veilAvatarUrl(c.counterpart.veilAvatar) ?? c.counterpart.avatarUrl,
    lastMessageTime: shortAgo(c.connectedAt),
    unread: false,
    pinned: !!prefs.pinned,
    muted: !!prefs.muted,
    signalingUserId: c.counterpart.userId,
    connectedAt: c.connectedAt,
  };
}

function inviteToConversation(invite: VeilInviteRow, counterpartId: string): VeilConversationItem {
  const name = veilDisplayName(invite.counterpart, counterpartId);
  return {
    id: `vc_${counterpartId}`,
    contact: name,
    initial: (name.replace(/^@/, '')[0] || '?').toUpperCase(),
    avatar: veilAvatarUrl(invite.counterpart?.veilAvatar) ?? invite.counterpart?.avatarUrl ?? null,
    lastMessageTime: 'NOW',
    unread: false,
    pinned: false,
    muted: false,
    signalingUserId: counterpartId,
    connectedAt: new Date().toISOString(),
  };
}

export function VeilUnlockedInbox({ isDecoyMode }: VeilUnlockedInboxProps) {
  const currentUser = useCurrentUser();
  const myUserId = currentUser?.id || currentUser?.username || "me";

  // Connect & Veil round 4: until you pick a Veil name, Veil shows your real
  // profile to your Veil contacts. A one-time card offers to pick one.
  const [identityOpen, setIdentityOpen] = useState(false);
  const [showNamePrompt, setShowNamePrompt] = useState(false);
  const namePromptKey = `skrim_veil_name_prompt_done_${myUserId}`;
  useEffect(() => {
    if (isDecoyMode) return;
    try { if (localStorage.getItem(namePromptKey) === '1') return; } catch { /* ignore */ }
    let cancelled = false;
    getVeilAccount().then((a) => { if (!cancelled && !a.veilName) setShowNamePrompt(true); }).catch(() => { /* offline: ask another time */ });
    return () => { cancelled = true; };
  }, [isDecoyMode, namePromptKey]);
  const doneNamePrompt = () => {
    setShowNamePrompt(false);
    try { localStorage.setItem(namePromptKey, '1'); } catch { /* ignore */ }
  };

  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  // Improvements round 11 (VEL-I02): "New secret chat" on the locked screen
  // opens this sheet right after unlock (never in decoy mode).
  const [isInviteSheetOpen, setIsInviteSheetOpen] = useState(false);
  const [inviteSearch, setInviteSearch] = useState('');
  useEffect(() => {
    const wanted = takeOpenInviteRequest();
    const search = takeOpenInviteSearch();
    if (wanted && !isDecoyMode) { setInviteSearch(search); setIsInviteSheetOpen(true); }
  }, [isDecoyMode]);
  const [isSettingsSheetOpen, setIsSettingsSheetOpen] = useState(false);
  // VEL-B03: the phone's tab bar covered the chat's message box and these sheets.
  useHideBottomTabs(!!activeConversationId || isInviteSheetOpen || isSettingsSheetOpen);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [isSearching, setIsSearching] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Real Veil chats (accepted invites, from the server). Decoy mode always
  // shows an empty inbox and never fetches anything.
  const [conversations, setConversations] = useState<VeilConversationItem[]>([]);
  const [isLoadingChats, setIsLoadingChats] = useState(!isDecoyMode);

  // Real pending/sent Veil invites (skrimchat-signaling's veil_invites
  // table — see veilInvitesApi.ts). `inviteUiState` layers purely-local UI
  // state (the Reveal ceremony gate, in-flight accept/decline spinners) on
  // top of the real rows fetched below — the server itself has no concept
  // of "revealed", that's a client-side theatrical gate before allowing a
  // real accept/decline action, same trust model view-once already has.
  const [sentInvites, setSentInvites] = useState<VeilInviteRow[]>([]);
  const [pendingInvites, setPendingInvites] = useState<VeilInviteRow[]>([]);
  const [inviteUiState, setInviteUiState] = useState<Record<string, { revealed?: boolean; isAccepting?: boolean; isDeclining?: boolean; confirmDecline?: boolean }>>({});

  const [contextMenuState, setContextMenuState] = useState<{ isOpen: boolean, conversation: any | null }>({ isOpen: false, conversation: null });
  // Medium round 12 (JRN-B32): the tab bar covered the long-press menu.
  useHideBottomTabs(contextMenuState.isOpen);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Initial real fetch. Decoy mode shows an empty inbox (same posture as
  // the pre-existing `conversations` seed above) — real invite data is
  // never fetched at all while in decoy mode, not just hidden client-side.
  useEffect(() => {
    if (isDecoyMode) {
      setPendingInvites([]);
      setSentInvites([]);
      setConversations([]);
      setIsLoadingChats(false);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const [pending, sent, connections] = await Promise.all([getPendingVeilInvites(), getSentVeilInvites(), getVeilConnections()]);
        if (cancelled) return;
        setPendingInvites(pending);
        // VEL-I02: opened from the sender's invite link, so their name shows
        // straight away and there is no Reveal step for that invite.
        const from = typeof window !== 'undefined' ? inviteFromParam(window.location.search) : null;
        if (from) {
          const match = pending.find(i => i.senderUserId === from);
          if (match) setInviteUiState(prev => ({ ...prev, [match.id]: { ...prev[match.id], revealed: true } }));
        }
        setSentInvites(sent);
        const convs = connections.map(connectionToConversation);
        // Chats with messages waiting for this phone show as unread.
        try {
          const waiting = await fetchInboxSummary(await getMyDeviceId());
          for (const c of convs) {
            if (c.signalingUserId && waiting[deriveVeilPairRoomId(myUserId, c.signalingUserId)]) c.unread = true;
          }
        } catch { /* offline */ }
        if (cancelled) return;
        setConversations(convs);
      } catch (err) {
        console.error('[Veil] Failed to load Veil chats', err);
        if (!cancelled) showToast("⚠ Couldn't load your Veil chats");
      } finally {
        if (!cancelled) setIsLoadingChats(false);
      }
    })();
    return () => { cancelled = true; };
  }, [isDecoyMode]);

  // Live "veil-invite-*" push — see veilInvitesApi.ts's onVeilInviteEvent
  // doc comment for why this rides callEngine's app-lifetime connection.
  useEffect(() => {
    if (isDecoyMode) return;
    const unsubscribe = onVeilInviteEvent((event) => {
      if (event.type === 'veil-invite-received') {
        setPendingInvites(prev => (prev.some(i => i.id === event.invite.id) ? prev : [event.invite, ...prev]));
        showToast('🕶 New Veil invitation received');
      } else if (event.type === 'veil-invite-accepted') {
        // Our own sent invite was accepted — surface the new, real, working
        // conversation immediately (this file has no polling fallback).
        setSentInvites(prev => prev.filter(i => i.id !== event.invite.id));
        const counterpartId = event.invite.senderUserId === myUserId ? event.invite.recipientUserId : event.invite.senderUserId;
        // The live push carries no name, so reuse the one from our sent list.
        const known = sentInvitesRef.current.find(i => i.id === event.invite.id);
        const conv = inviteToConversation({ ...event.invite, counterpart: event.invite.counterpart ?? known?.counterpart }, counterpartId);
        setConversations(prev => (prev.some(c => c.id === conv.id) ? prev : [conv, ...prev]));
        showToast(`🕶 Veil chat with ${conv.contact} is active`);
      } else if (event.type === 'veil-invite-declined') {
        // VEL-B05: tell the sender, kindly, that the invite wasn't taken up.
        const known = sentInvitesRef.current.find(i => i.id === event.invite.id);
        const name = known?.counterpart?.displayName || known?.counterpart?.username || 'They';
        setSentInvites(prev => prev.filter(i => i.id !== event.invite.id));
        if (known) showToast(`${name === 'They' ? 'Your Veil invitation' : `Your Veil invitation to ${name}`} was declined`);
      }
    });
    return unsubscribe;
  }, [isDecoyMode, myUserId]);

  // A Veil message waiting in a chat you don't have open -> unread dot;
  // a Veil chat ended by either person -> gone from the list.
  // Re-draw once a minute so "5m" doesn't stay "5m" (VEL-B19).
  const [, setMinuteTick] = useState(0);
  useEffect(() => { const t = setInterval(() => setMinuteTick((n) => n + 1), 60_000); return () => clearInterval(t); }, []);
  const activeIdRef = React.useRef<string | null>(null);
  useEffect(() => { activeIdRef.current = activeConversationId; }, [activeConversationId]);
  useEffect(() => {
    if (isDecoyMode) return;
    const roomOf = (c: VeilConversationItem) => (c.signalingUserId ? deriveVeilPairRoomId(myUserId, c.signalingUserId) : '');
    return onVeilServerEvent((event) => {
      if (event.type === 'veil-message-waiting') {
        setConversations(prev => prev.map(c => (roomOf(c) === event.roomId && c.id !== activeIdRef.current ? { ...c, unread: true, lastMessageTime: 'NOW', lastActivityAt: new Date().toISOString() } : c)));
      } else if (event.type === 'veil-connection-removed') {
        clearVeilMessages(event.roomId);
        setConversations(prev => {
          const gone = prev.find(c => roomOf(c) === event.roomId);
          if (gone && event.byUserId !== myUserId) showToast(`Veil chat with ${gone.contact} ended`);
          if (gone && gone.id === activeIdRef.current) setActiveConversationId(null);
          return prev.filter(c => roomOf(c) !== event.roomId);
        });
      }
    });
  }, [isDecoyMode, myUserId]);

  const sentInvitesRef = React.useRef<VeilInviteRow[]>([]);
  useEffect(() => { sentInvitesRef.current = sentInvites; }, [sentInvites]);

  const refreshSentInvites = async () => {
    try {
      setSentInvites(await getSentVeilInvites());
    } catch (err) {
      console.error('[Veil] Failed to refresh sent invites', err);
    }
  };

  const handleReveal = (id: string) => {
    setInviteUiState(prev => ({ ...prev, [id]: { ...prev[id], revealed: true } }));
  };

  // VEL-B05: tap Decline twice (no pop-up box), and the invite only leaves
  // the list once the server has really declined it.
  const handleDecline = async (invite: VeilInviteRow) => {
    if (!inviteUiState[invite.id]?.confirmDecline) {
      setInviteUiState(prev => ({ ...prev, [invite.id]: { ...prev[invite.id], confirmDecline: true } }));
      window.setTimeout(() => setInviteUiState(prev => (prev[invite.id] ? { ...prev, [invite.id]: { ...prev[invite.id], confirmDecline: false } } : prev)), 4000);
      return;
    }
    setInviteUiState(prev => ({ ...prev, [invite.id]: { ...prev[invite.id], isDeclining: true } }));
    let declined = false;
    try {
      const result = await declineVeilInvite(invite.id);
      if (result.ok === false) showToast(`⚠ ${result.message}`);
      else declined = true;
    } catch (err: any) {
      showToast(`⚠ ${err?.message || "Couldn't decline invite."}`);
    }
    if (declined) {
      setPendingInvites(prev => prev.filter(i => i.id !== invite.id));
      setInviteUiState(prev => {
        const { [invite.id]: _removed, ...rest } = prev;
        return rest;
      });
    } else {
      setInviteUiState(prev => ({ ...prev, [invite.id]: { ...prev[invite.id], isDeclining: false, confirmDecline: false } }));
    }
  };

  /** Real accept — provisions the mutual ad hoc room server-side (see
   *  veilInvitesApi.ts's acceptVeilInvite doc comment). The 1.5s delay
   *  before the invite disappears/conversation appears is kept purely for
   *  visual continuity with the existing ceremony animation below — it
   *  now only ever runs AFTER a real accept has already succeeded, never
   *  as decoration with nothing behind it. */
  const handleAccept = async (invite: VeilInviteRow) => {
    setInviteUiState(prev => ({ ...prev, [invite.id]: { ...prev[invite.id], isAccepting: true } }));
    try {
      const result = await acceptVeilInvite(invite.id);
      if (result.ok === false) {
        setInviteUiState(prev => ({ ...prev, [invite.id]: { ...prev[invite.id], isAccepting: false } }));
        showToast(`⚠ ${result.message}`);
        return;
      }

      const conv = inviteToConversation(invite, invite.senderUserId);
      setTimeout(() => {
        setPendingInvites(prev => prev.filter(i => i.id !== invite.id));
        setInviteUiState(prev => {
          const { [invite.id]: _removed, ...rest } = prev;
          return rest;
        });
        setConversations(prev => (prev.some(c => c.id === conv.id) ? prev : [conv, ...prev]));
        showToast(`🕶 Veil chat with ${conv.contact} is active`);
        // Improvements round 11 (VEL-I06): accepting opens the new chat.
        setActiveConversationId(conv.id);
      }, 900);
    } catch (err: any) {
      setInviteUiState(prev => ({ ...prev, [invite.id]: { ...prev[invite.id], isAccepting: false } }));
      showToast(`⚠ ${err?.message || "Couldn't accept invite."}`);
    }
  };

  const handlePin = (id: string) => {
    setConversations(prev => prev.map(c => {
      if (c.id !== id) return c;
      writeVeilPref(c.signalingUserId, { pinned: !c.pinned });
      return { ...c, pinned: !c.pinned };
    }));
    setContextMenuState({ isOpen: false, conversation: null });
  };

  const handleMute = (id: string) => {
    setConversations(prev => prev.map(c => {
      if (c.id !== id) return c;
      writeVeilPref(c.signalingUserId, { muted: !c.muted });
      return { ...c, muted: !c.muted };
    }));
    setContextMenuState({ isOpen: false, conversation: null });
  };

  // "Destroy" deletes the messages kept on this phone and keeps the contact.
  const handleDestroy = (id: string) => {
    setContextMenuState({ isOpen: false, conversation: null });
    const conv = conversations.find(c => c.id === id);
    if (conv?.signalingUserId) clearVeilMessages(deriveVeilPairRoomId(myUserId, conv.signalingUserId));
    showToast('🔥 Messages destroyed');
  };

  // Real leave: ends the Veil chat for both people on the server.
  const handleRemove = async (id: string) => {
    setContextMenuState({ isOpen: false, conversation: null });
    const conv = conversations.find(c => c.id === id);
    if (!conv?.signalingUserId) {
      setConversations(prev => prev.filter(c => c.id !== id));
      return;
    }
    try {
      await removeVeilConnection(conv.signalingUserId);
      clearVeilMessages(deriveVeilPairRoomId(myUserId, conv.signalingUserId));
      setConversations(prev => prev.filter(c => c.id !== id));
      showToast(`${conv.contact} removed from Veil`);
    } catch (err: any) {
      showToast(`⚠ ${err?.message || "Couldn't remove this Veil contact."}`);
    }
  };

  // Sorting: Pinned first, then Unread, then rest
  const sortedConversations = useMemo(() => {
    let filtered = conversations;
    
    if (searchQuery.trim() !== '') {
      filtered = conversations.filter(c => 
        c.contact.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }
    
    return [...filtered].sort((a, b) => {
      if (a.pinned && !b.pinned) return -1;
      if (!a.pinned && b.pinned) return 1;
      if (a.unread && !b.unread) return -1;
      if (!a.unread && b.unread) return 1;
      return 0; // Simple fallback, timestamps usually require parsing
    });
  }, [conversations, searchQuery]);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95, filter: 'blur(10px)' }}
      animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
      transition={{ duration: 0.8, ease: [0.25, 0.46, 0.45, 0.94] }}
      className="absolute inset-0 w-full h-full pt-safe-top bg-skrim-surface-5 overflow-hidden"
    >
      <AnimatePresence mode="wait">
        {activeConversationId ? (
          <VeilChatThread
            key="chat"
            conversation={conversations.find(c => c.id === activeConversationId) || conversations[0]}
            onBack={() => setActiveConversationId(null)}
            onRemoveContact={(id) => {
              handleRemove(id);
              setActiveConversationId(null);
            }}
            onDestroyAll={(id) => {
              handleDestroy(id);
            }}
          />
        ) : (
          <motion.div
            key="main"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="absolute inset-0 w-full h-full flex flex-col"
          >
            {/* Search Bar / Header */}
      <AnimatePresence mode="wait">
        {isSearching ? (
          <motion.div 
            key="search"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="h-[80px] border-b border-[rgba(255,255,255,0.05)] flex items-center px-4 gap-3 bg-skrim-surface-5/80 backdrop-blur-md sticky top-0 z-20"
          >
            <div className="flex-1 relative">
               <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-skrim-muted" />
               <input 
                 autoFocus
                 type="text"
                 placeholder="Search Veil contacts..."
                 value={searchQuery}
                 onChange={e => setSearchQuery(e.target.value)}
                 className="w-full bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] rounded-lg py-2 pl-10 pr-4 text-white text-sm font-mono placeholder:text-skrim-muted focus:outline-none focus:border-neon-purple-2"
               />
            </div>
            <button onClick={() => { setIsSearching(false); setSearchQuery(""); }} aria-label="Close search" className="p-2 text-skrim-muted hover:text-white">
               <X size={20} />
            </button>
          </motion.div>
        ) : (
          <motion.div 
            key="header"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="h-[80px] border-b border-[rgba(255,255,255,0.02)] flex flex-col justify-center px-4 bg-skrim-surface-5/80 backdrop-blur-md sticky top-0 z-20"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {localStorage.getItem("veil_stealth_enabled") === "true" && (
                  <button 
                    onClick={() => {
                        window.dispatchEvent(new Event('veil_lock'));
                        window.history.back();
                    }} 
                    aria-label="Lock Veil and leave"
                    className="min-h-11 min-w-11 flex items-center justify-center -ml-2 text-skrim-muted hover:text-white"
                  >
                    <X size={20} />
                  </button>
                )}
                <span className="text-xl">🕶️</span>
                <h2 className="text-lg font-mono font-normal uppercase tracking-[0.3em] text-white">Veil</h2>
              </div>
              <div className="flex items-center gap-2 text-skrim-muted">
                <button onClick={() => setIsSearching(true)} aria-label="Search Veil chats" className="min-h-11 min-w-11 flex items-center justify-center hover:text-white transition-colors">
                  <Search size={18} />
                </button>
                <button onClick={() => setIsSettingsSheetOpen(true)} aria-label="Veil settings" className="min-h-11 min-w-11 flex items-center justify-center hover:text-white transition-colors">
                  <Settings size={18} />
                </button>
              </div>
            </div>
            <div className="text-[10px] text-skrim-muted font-mono tracking-widest mt-1">
              🔒 AES-256 SECURED · {conversations.length} CHAT{conversations.length !== 1 && 'S'}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      
      <div className="flex-1 overflow-y-auto no-scrollbar pb-24">
        {isLoadingChats ? (
          <div className="flex items-center justify-center h-[40vh] text-skrim-muted font-mono text-xs tracking-widest">Loading Veil chats…</div>
        ) : conversations.length === 0 && pendingInvites.length === 0 && sentInvites.length === 0 && !isSearching ? (
          <div className="flex flex-col items-center justify-center h-[60vh] px-8 text-center">
            <span className="text-5xl mb-6 opacity-30 grayscale">🕶️</span>
            <h1 className="text-white font-mono text-sm mb-2">Your private space is ready.</h1>
            <p className="text-skrim-muted font-mono text-xs mb-8">Invite someone to start a Veil chat.</p>
            {!isDecoyMode && <button 
              onClick={() => setIsInviteSheetOpen(true)}
              className="px-6 py-3 bg-[rgba(255,255,255,0.05)] hover:bg-[rgba(255,255,255,0.1)] border border-[rgba(255,255,255,0.1)] rounded-full text-xs uppercase tracking-widest font-bold transition-colors text-white"
            >
              + Start a Veil Chat
            </button>}
          </div>
        ) : (
          <div className="flex flex-col w-full">

            {/* Connect & Veil round 4: one-time "pick a Veil name" card. */}
            {showNamePrompt && !isDecoyMode && !isSearching && (
              <div className="mx-4 my-2 p-3 rounded-xl border border-[rgba(255,255,255,0.08)] bg-[rgba(255,255,255,0.03)]" data-testid="veil-name-prompt">
                <div className="text-white text-[14px]">Pick a Veil name</div>
                <div className="text-skrim-muted text-[12px] mt-0.5">Your Veil chats will show it instead of your real name and photo.</div>
                <div className="flex gap-4 mt-2">
                  <button onClick={() => { doneNamePrompt(); setIdentityOpen(true); }} className="text-neon-purple text-[13px] font-medium">Pick a name</button>
                  <button onClick={doneNamePrompt} className="text-skrim-muted text-[13px]">Not now</button>
                </div>
              </div>
            )}

            {/* Pending Invites (real, incoming) */}
            {pendingInvites.length > 0 && !isSearching && (
              <div className="w-full mb-2">
                <div className="text-[10px] text-skrim-muted uppercase tracking-widest px-4 py-3 bg-[rgba(255,255,255,0.02)] font-mono">
                  Pending Invitations ({pendingInvites.length})
                </div>
                <div className="flex flex-col">
                  <AnimatePresence>
                    {pendingInvites.map(inv => {
                      const uiState = inviteUiState[inv.id] || {};
                      const display = { name: veilDisplayName(inv.counterpart, inv.senderUserId) };
                      return (
                      <motion.div
                        key={inv.id}
                        initial={{ opacity: 1, scale: 1 }}
                        animate={
                          uiState.isAccepting
                            ? {
                                borderColor: 'rgba(123,47,247,0.8)',
                                scale: 1.02,
                                opacity: [1, 1, 0],
                                filter: ['blur(0px)', 'blur(4px)', 'blur(10px)'],
                                y: -10
                              }
                            : { opacity: 1, scale: 1 }
                        }
                        exit={{ opacity: 0, height: 0 }}
                        className="w-full border-b border-[rgba(255,255,255,0.04)] p-4 flex flex-col gap-4 relative overflow-hidden"
                      >
                        <div className="flex items-start gap-4">
                          <div className="w-10 h-10 rounded-full bg-[rgba(255,255,255,0.08)] flex items-center justify-center shrink-0">
                            <span className="text-xl">🕶️</span>
                          </div>
                          <div className="flex-1 mt-1">
                            <div className="text-white font-mono text-[13px] mb-1">
                              {uiState.revealed ? <VeilMatrixRevealText text={display.name} isRevealing={true} /> : "Someone"} sent a Veil invitation
                            </div>
                            <div className="flex gap-2 mt-3">
                              {!uiState.revealed ? (
                                <>
                                  <button onClick={() => handleReveal(inv.id)} className="flex-1 py-2 text-xs uppercase tracking-widest font-bold text-[#b382fc] bg-[rgba(123,47,247,0.1)] hover:bg-[rgba(123,47,247,0.2)] rounded-md transition-colors border border-[rgba(123,47,247,0.3)]">
                                    👁 Reveal
                                  </button>
                                  <button onClick={() => handleDecline(inv)} disabled={uiState.isDeclining} className="flex-1 py-2 text-xs uppercase tracking-widest font-bold text-skrim-muted bg-[rgba(255,255,255,0.05)] hover:bg-[rgba(255,255,255,0.1)] rounded-md transition-colors">
                                    {uiState.isDeclining ? 'Declining…' : uiState.confirmDecline ? 'Tap to confirm' : 'Decline'}
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button onClick={() => handleAccept(inv)} disabled={uiState.isAccepting} className="flex-1 py-2 text-xs uppercase tracking-widest font-bold text-veil-green bg-[rgba(0,255,100,0.1)] hover:bg-[rgba(0,255,100,0.2)] rounded-md transition-colors border border-[rgba(0,255,100,0.3)]">
                                    ✓ Accept
                                  </button>
                                  <button onClick={() => handleDecline(inv)} disabled={uiState.isAccepting || uiState.isDeclining} className="flex-1 py-2 text-xs uppercase tracking-widest font-bold text-[#FF3B3B] bg-[rgba(255,59,59,0.1)] hover:bg-[rgba(255,59,59,0.2)] rounded-md transition-colors border border-[rgba(255,59,59,0.3)]">
                                    {uiState.isDeclining ? 'Declining…' : uiState.confirmDecline ? 'Tap to confirm' : 'Decline'}
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
              </div>
            )}

            {/* Sent Invites (real, outgoing) — previously fetched but never
                actually rendered anywhere in this file; now shown for real. */}
            {sentInvites.length > 0 && !isSearching && (
              <div className="w-full mb-2">
                <div className="text-[10px] text-skrim-muted uppercase tracking-widest px-4 py-3 bg-[rgba(255,255,255,0.02)] font-mono">
                  Sent Invitations ({sentInvites.length})
                </div>
                <div className="flex flex-col">
                  {sentInvites.map(inv => {
                    const display = {
                      name: veilDisplayName(inv.counterpart, inv.recipientUserId),
                      avatar: inv.counterpart?.avatarUrl || resolveVeilCounterpartDisplay(inv.recipientUserId).avatar,
                    };
                    return (
                      <div key={inv.id} className="w-full border-b border-[rgba(255,255,255,0.04)] p-4 flex items-center gap-4">
                        <img src={display.avatar} alt="" className="w-10 h-10 rounded-full object-cover bg-[rgba(255,255,255,0.08)] shrink-0" />
                        <div className="flex-1">
                          <div className="text-white font-mono text-[13px]">{display.name}</div>
                          <div className="text-skrim-muted font-mono text-[10px] mt-0.5">Waiting for them to accept</div>
                        </div>
                        <span className="text-[9px] uppercase tracking-widest font-bold text-amber-400/80 bg-amber-400/10 border border-amber-400/20 px-2 py-1 rounded shrink-0">Pending</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {isSearching && sortedConversations.length === 0 && (
               <div className="text-center py-10">
                 <div className="text-skrim-muted mb-2">🔒</div>
                 <div className="text-skrim-muted font-mono text-xs">No Veil contacts match your search</div>
               </div>
            )}

            {/* Conversation List */}
            <div className="flex flex-col w-full">
              <AnimatePresence>
                {sortedConversations.map(conv => (
                  <VeilConversationRow 
                    key={conv.id} 
                    conversation={{ ...conv, lastMessageTime: (conv.lastActivityAt || conv.connectedAt) ? shortAgo(conv.lastActivityAt || conv.connectedAt) : conv.lastMessageTime }}
                    onPin={handlePin}
                    onMute={handleMute}
                    onDestroy={handleDestroy}
                    onRemove={handleRemove}
                    onLongPress={(c) => setContextMenuState({ isOpen: true, conversation: c })}
                    onClick={() => {
                      setActiveConversationId(conv.id);
                      setConversations(prev => prev.map(c => c.id === conv.id ? { ...c, unread: false } : c));
                    }}
                  />
                ))}
              </AnimatePresence>
            </div>
            
          </div>
        )}
      </div>

      {!isDecoyMode && (
        <button 
          onClick={() => setIsInviteSheetOpen(true)}
          aria-label="Start a Veil chat"
          className="absolute bottom-24 md:bottom-6 right-6 w-14 h-14 rounded-full bg-skrim-surface-5 border border-[rgba(255,255,255,0.1)] flex items-center justify-center text-white text-2xl hover:bg-[rgba(255,255,255,0.05)] active:scale-95 transition-all group z-30"
        >
          <div className="absolute inset-0 rounded-full border border-neon-purple-2/50 shadow-[0_0_15px_rgba(123,47,247,0.3)] opacity-0 group-hover:opacity-100 transition-opacity" />
          <motion.div animate={{ scale: [1, 1.1, 1], opacity: [0.2, 0.5, 0.2] }} transition={{ repeat: Infinity, duration: 3 }} className="absolute inset-0 rounded-full bg-neon-purple-2 blur-md" />
          <span className="relative z-10 text-[20px] font-light">+</span>
        </button>
      )}

      {/* Sheets & Overlays */}
      {!isDecoyMode && <VeilIdentitySheet isOpen={identityOpen} onClose={() => setIdentityOpen(false)} />}
      <VeilInviteSheet
        isOpen={isInviteSheetOpen}
        initialSearch={inviteSearch}
        onClose={() => { setIsInviteSheetOpen(false); setInviteSearch(''); }}
        onInviteSent={refreshSentInvites}
      />

      {/* Context Menu for Long Press */}
      <AnimatePresence>
        {contextMenuState.isOpen && contextMenuState.conversation && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-[60] bg-black/60 backdrop-blur-sm flex items-end justify-center pb-safe-bottom"
            onClick={() => setContextMenuState({ isOpen: false, conversation: null })}
          >
            <motion.div 
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="w-full max-w-sm bg-[rgba(20,20,25,0.9)] border border-[rgba(255,255,255,0.05)] rounded-t-3xl p-4 m-2 mb-0"
              role="dialog"
              aria-modal="true"
              aria-label={`Options for ${contextMenuState.conversation.contact}`}
              onClick={e => e.stopPropagation()}
            >
              <div className="flex justify-between items-center px-4 py-3 border-b border-[rgba(255,255,255,0.05)] mb-2">
                 <span className="font-mono text-sm text-white">{contextMenuState.conversation.contact}</span>
                 <button aria-label="Close" onClick={() => setContextMenuState({ isOpen: false, conversation: null })} className="min-h-11 min-w-11 flex items-center justify-center text-skrim-muted">
                   <X size={18} />
                 </button>
              </div>

              <div className="flex flex-col gap-2">
                <button 
                  onClick={() => handlePin(contextMenuState.conversation.id)}
                  className="flex items-center gap-3 px-4 py-3 text-white hover:bg-[rgba(255,255,255,0.05)] rounded-xl transition-colors w-full text-left"
                >
                  <Pin size={18} className={contextMenuState.conversation.pinned ? "text-neon-purple-2" : "text-skrim-muted"} />
                  <span className="text-sm">{contextMenuState.conversation.pinned ? "Unpin conversation" : "Pin conversation"}</span>
                </button>
                <button 
                  onClick={() => handleMute(contextMenuState.conversation.id)}
                  className="flex items-center gap-3 px-4 py-3 text-white hover:bg-[rgba(255,255,255,0.05)] rounded-xl transition-colors w-full text-left"
                >
                  <BellOff size={18} className={contextMenuState.conversation.muted ? "text-neon-purple-2" : "text-skrim-muted"} />
                  <span className="text-sm">{contextMenuState.conversation.muted ? "Unmute signals" : "Mute signals"}</span>
                </button>
                <button 
                  onClick={() => {
                    const id = contextMenuState.conversation.id;
                    setContextMenuState({ isOpen: false, conversation: null });
                    // Provide a small delay to allow menu to close before animating row
                    setTimeout(() => {
                       if (window.confirm("Destroy all messages in this Veil chat? This cannot be undone.")) {
                         handleDestroy(id);
                       }
                    }, 300);
                  }}
                  className="flex items-center gap-3 px-4 py-3 text-[#FF3B3B] hover:bg-[rgba(255,59,59,0.1)] rounded-xl transition-colors w-full text-left"
                >
                  <Flame size={18} />
                  <span className="text-sm">Destroy messages</span>
                </button>
                <button 
                  onClick={() => {
                    const id = contextMenuState.conversation.id;
                    const contact = contextMenuState.conversation.contact;
                    setContextMenuState({ isOpen: false, conversation: null });
                    setTimeout(() => {
                       if (window.confirm(`Remove ${contact} from Veil? This ends the Veil chat for both of you.`)) {
                         handleRemove(id);
                       }
                    }, 300);
                  }}
                  className="flex items-center gap-3 px-4 py-3 text-skrim-muted hover:bg-[rgba(255,255,255,0.05)] rounded-xl transition-colors w-full text-left"
                >
                  <Trash2 size={18} />
                  <span className="text-sm">Remove from Veil</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Settings Sheet */}
      <AnimatePresence>
        {isSettingsSheetOpen && (
          <VeilSettings onClose={() => setIsSettingsSheetOpen(false)} isDecoyMode={isDecoyMode} />
        )}
      </AnimatePresence>

      {/* Local Toast */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div 
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            onClick={() => {
              if (toastMessage.includes("other Veil chat")) {
                setActiveConversationId(null);
                setToastMessage(null);
              }
            }}
            className={`absolute bottom-24 left-1/2 -translate-x-1/2 bg-[rgba(255,255,255,0.1)] backdrop-blur-xl border border-[rgba(255,255,255,0.1)] px-4 py-2 rounded-full text-white text-xs whitespace-nowrap shadow-2xl z-50 font-mono tracking-wide ${toastMessage.includes("other Veil chat") ? "cursor-pointer" : ""}`}
          >
            {toastMessage}
          </motion.div>
        )}
      </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
