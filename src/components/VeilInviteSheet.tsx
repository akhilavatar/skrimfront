import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Search, X, User, Check, Link2 } from 'lucide-react';
import { getCachedContacts, setCachedContacts, veilInviteLink } from '../lib/veil/round11';
import { sendVeilInvite, onVeilInviteEvent } from '../lib/veilInvitesApi';
import { getFollowers, getFollowing } from '../lib/userProfileApi';
import { listConversations } from '../lib/conversationsApi';
import { useAuthStore } from '../store/authStore';
import { DEFAULT_AVATAR } from '../lib/defaultAvatar';

interface VeilInviteSheetProps {
  isOpen: boolean;
  onClose: () => void;
  /** Fired after any invite attempt that reached the server successfully
   *  (a fresh pending invite, an already-pending one, or an
   *  already-connected pair) — lets the parent refresh its own "sent
   *  invites" list. Does NOT mean a chat thread should open; per this
   *  feature's real pending-invite protocol, that only happens once the
   *  recipient explicitly accepts. */
  onInviteSent?: () => void;
  /** Connect & Veil round 1: start the search with this name (from "Start a Veil chat"). */
  initialSearch?: string;
}

type InviteUiStatus = 'idle' | 'sending' | 'sent' | 'already_connected' | 'error';

interface ContactItem {
  id: string;
  name: string;
  username: string;
  avatar: string;
  isConnect: boolean;
  isFollower: boolean;
  isFollowing: boolean;
}

export function VeilInviteSheet({ isOpen, onClose, onInviteSent, initialSearch }: VeilInviteSheetProps) {
  const [searchQuery, setSearchQuery] = useState('');
  useEffect(() => { if (isOpen && initialSearch) setSearchQuery(initialSearch); }, [isOpen, initialSearch]);
  const [activeTab, setActiveTab] = useState<'all' | 'connects' | 'followers' | 'following'>('all');

  // Real people you know on SkrimChat: your 1:1 chats ("connects"), your
  // followers and the people you follow. Each has a real user id, so an
  // invite goes straight to them.
  const [contacts, setContacts] = useState<ContactItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [inviteStates, setInviteStates] = useState<Record<string, { status: InviteUiStatus; message?: string }>>({});

  // Low round 9 (VEL-B19): once someone accepts while this sheet is open, the
  // chat is ready in the inbox, so the sheet closes instead of still offering INVITE.
  useEffect(() => {
    if (!isOpen) return;
    return onVeilInviteEvent((event) => { if (event.type === 'veil-invite-accepted') onClose(); });
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    setInviteStates({});
    const me = (useAuthStore.getState().user as any)?.id as string | undefined;
    if (!me) { setContacts([]); return; }
    // Improvements round 11 (VEL-I06): reopening the sheet within a few
    // minutes uses the list we already have instead of 3 more server calls.
    const cached = getCachedContacts<ContactItem>(me);
    if (cached) { setContacts(cached); setLoadError(null); setIsLoading(false); return; }
    let cancelled = false;
    setIsLoading(true);
    setLoadError(null);
    (async () => {
      let failures = 0;
      const [followers, following, chats] = await Promise.all([
        getFollowers(me, { limit: 200 }).catch(() => { failures++; return []; }),
        getFollowing(me, { limit: 200 }).catch(() => { failures++; return []; }),
        listConversations().catch(() => { failures++; return []; }),
      ]);
      if (cancelled) return;
      const byId = new Map<string, ContactItem>();
      const upsert = (u: { userId: string; displayName: string | null; username: string | null; avatarUrl: string | null }, flag: 'isConnect' | 'isFollower' | 'isFollowing') => {
        if (!u?.userId || u.userId === me) return;
        const existing = byId.get(u.userId);
        if (existing) { existing[flag] = true; return; }
        byId.set(u.userId, {
          id: u.userId,
          name: u.displayName || u.username || 'SkrimChat user',
          username: u.username ? `@${u.username}` : '',
          avatar: u.avatarUrl || DEFAULT_AVATAR,
          isConnect: flag === 'isConnect',
          isFollower: flag === 'isFollower',
          isFollowing: flag === 'isFollowing',
        });
      };
      for (const c of chats) {
        if (c.isGroup) continue;
        for (const part of c.participants) upsert(part, 'isConnect');
      }
      for (const u of followers) upsert(u, 'isFollower');
      for (const u of following) upsert(u, 'isFollowing');
      const list = Array.from(byId.values()).sort((x, y) => x.name.localeCompare(y.name));
      setContacts(list);
      if (failures === 0) setCachedContacts(me, list);
      if (failures === 3) setLoadError("Couldn't load your contacts. Check your connection and try again.");
      setIsLoading(false);
    })();
    return () => { cancelled = true; };
  }, [isOpen]);

  /**
   * Real invite send — POST /veil-invites with the person's real user id.
   * Never opens a chat thread itself — a pending invite is not a connection
   * until the recipient accepts (see VeilUnlockedInbox.tsx).
   */
  const handleInvite = async (contact: ContactItem) => {
    setInviteStates(prev => ({ ...prev, [contact.id]: { status: 'sending' } }));
    try {
      const result = await sendVeilInvite(contact.id);

      if (result.ok === false) {
        setInviteStates(prev => ({ ...prev, [contact.id]: { status: 'error', message: result.message } }));
        return;
      }
      if (result.outcome === 'already_connected') {
        setInviteStates(prev => ({ ...prev, [contact.id]: { status: 'already_connected', message: "You're already connected on Veil" } }));
      } else {
        setInviteStates(prev => ({
          ...prev,
          [contact.id]: {
            status: 'sent',
            message: result.isNew ? 'Invite sent — waiting for them to accept' : 'Invite already pending',
          },
        }));
      }
      onInviteSent?.();
    } catch (err: any) {
      setInviteStates(prev => ({ ...prev, [contact.id]: { status: 'error', message: err?.message || `Couldn't send invite.` } }));
    }
  };

  // Improvements round 11 (VEL-I02): after an invite is sent, the sender can
  // share a link. Opened by the invited person, Veil shows the sender's name
  // on the invite straight away (no Reveal step).
  const [linkCopied, setLinkCopied] = useState(false);
  const anySent = Object.values(inviteStates).some(s => s.status === 'sent');
  const copyInviteLink = async () => {
    const me = (useAuthStore.getState().user as any)?.id as string | undefined;
    if (!me || typeof window === 'undefined') return;
    const link = veilInviteLink(window.location.origin, me);
    try {
      if (navigator.share) { await navigator.share({ title: 'Veil invite', text: 'I sent you a Veil invite on SkrimChat', url: link }); }
      else { await navigator.clipboard.writeText(link); }
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 2500);
    } catch { /* closed the share sheet */ }
  };

  // Filter contacts by active tab and search query
  const filteredContacts = useMemo(() => {
    let result = contacts;

    if (activeTab === 'connects') {
      result = contacts.filter(c => c.isConnect);
    } else if (activeTab === 'followers') {
      result = contacts.filter(c => c.isFollower);
    } else if (activeTab === 'following') {
      result = contacts.filter(c => c.isFollowing);
    }

    if (searchQuery.trim() !== '') {
      const query = searchQuery.toLowerCase();
      result = result.filter(c => 
        c.name.toLowerCase().includes(query) || 
        c.username.toLowerCase().includes(query)
      );
    }

    return result;
  }, [contacts, activeTab, searchQuery]);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-40 bg-black/60 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', bounce: 0.15, duration: 0.5 }}
            className="sheet-panel w-full absolute bottom-0 left-0 right-0 z-50 bg-[#0c0c16] border-t border-[rgba(255,255,255,0.08)] rounded-t-3xl p-6 flex flex-col max-h-[85%]"
            role="dialog"
            aria-modal="true"
            aria-label="Start a Veil chat"
          >
            {/* Header */}
            <div className="flex items-center justify-between mb-4 flex-shrink-0">
              <h3 className="text-sm font-bold uppercase tracking-widest text-white">Start a Veil Chat</h3>
              <button onClick={onClose} aria-label="Close" className="min-h-11 min-w-11 flex items-center justify-center text-skrim-muted hover:text-white transition-colors bg-[rgba(255,255,255,0.05)] rounded-full">
                <X size={16} />
              </button>
            </div>

            <p className="text-skrim-muted font-mono text-[11px] mb-4 leading-relaxed flex-shrink-0">
              Only people you know on SkrimChat can be invited to Veil. Select from your connections, followers, or followed users.
            </p>

            {anySent && (
              <button
                onClick={copyInviteLink}
                className="mb-4 min-h-11 w-full flex items-center justify-center gap-2 rounded-xl border border-neon-purple-2/40 bg-[rgba(123,47,247,0.1)] text-white text-xs font-bold uppercase tracking-widest flex-shrink-0"
              >
                <Link2 size={14} /> {linkCopied ? 'Link ready to paste' : 'Share invite link'}
              </button>
            )}

            {/* Search Input */}
            <div className="mb-4 relative flex-shrink-0">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-skrim-muted" size={16} />
              <input 
                type="text"
                placeholder="Search by name or @username..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-[rgba(255,255,255,0.03)] border border-[rgba(255,255,255,0.08)] text-white rounded-xl py-2.5 pl-10 pr-4 text-sm font-mono placeholder-skrim-muted/50 focus:outline-none focus:border-neon-purple-2 transition-colors"
              />
            </div>

            {/* Segmented Filter Tabs */}
            <div className="flex bg-[rgba(255,255,255,0.02)] border border-[rgba(255,255,255,0.06)] rounded-xl p-1 mb-4 flex-shrink-0">
              {(['all', 'connects', 'followers', 'following'] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`flex-1 py-1.5 min-h-11 rounded-lg text-xs uppercase tracking-wider font-extrabold transition-all cursor-pointer ${
                    activeTab === tab
                      ? 'bg-neon-purple-2 text-white shadow-md shadow-neon-purple-2/20'
                      : 'text-gray-400 hover:text-white hover:bg-white/5'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            {/* Contacts Scroll Area */}
            <div className="overflow-y-auto max-h-[300px] pr-1 flex-grow no-scrollbar">
              <div className="flex flex-col gap-1.5">
                {filteredContacts.map(contact => {
                  const inviteState = inviteStates[contact.id];
                  return (
                  <div
                    key={contact.id}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-[rgba(255,255,255,0.01)] hover:bg-[rgba(255,255,255,0.03)] border border-[rgba(255,255,255,0.02)] hover:border-[rgba(255,255,255,0.06)] transition-all"
                  >
                    <div className="flex items-center gap-3">
                      {contact.avatar ? (
                        <img
                          src={contact.avatar || undefined}
                          alt={contact.name}
                          referrerPolicy="no-referrer"
                          className="w-9 h-9 rounded-full object-cover border border-white/10"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-full bg-[rgba(255,255,255,0.05)] flex items-center justify-center text-skrim-muted">
                          <User size={16} />
                        </div>
                      )}
                      <div className="flex flex-col">
                        <span className="text-xs text-white font-bold">{contact.name}</span>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-[10px] font-mono text-skrim-muted">{contact.username}</span>

                          {/* Badges */}
                          {contact.isConnect && (
                            <span className="text-[8px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-1.5 py-0.2 rounded font-black tracking-widest uppercase">Connect</span>
                          )}
                          {contact.isFollowing && (
                            <span className="text-[8px] bg-blue-500/10 text-blue-400 border border-blue-500/20 px-1.5 py-0.2 rounded font-black tracking-widest uppercase">Following</span>
                          )}
                          {contact.isFollower && (
                            <span className="text-[8px] bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 px-1.5 py-0.2 rounded font-black tracking-widest uppercase">Follower</span>
                          )}
                        </div>
                        {(inviteState?.status === 'sent' || inviteState?.status === 'already_connected') && (
                          <span className="text-[9px] font-mono text-veil-green mt-1 max-w-[180px]">{inviteState.message}</span>
                        )}
                        {inviteState?.status === 'error' && (
                          <span className="text-[9px] font-mono text-[#FF3B3B] mt-1 max-w-[180px]">{inviteState.message}</span>
                        )}
                      </div>
                    </div>
                    {inviteState?.status === 'sent' || inviteState?.status === 'already_connected' ? (
                      <span className="px-3.5 py-1.5 bg-[rgba(0,255,100,0.1)] border border-[rgba(0,255,100,0.3)] text-veil-green rounded-lg text-[10px] uppercase tracking-wider font-extrabold flex items-center gap-1">
                        <Check size={12} /> Sent
                      </span>
                    ) : (
                      <button
                        onClick={() => handleInvite(contact)}
                        disabled={inviteState?.status === 'sending'}
                        aria-label={`Invite ${contact.name || contact.username || 'this person'} to Veil`}
                        className="px-3.5 py-1.5 min-h-11 bg-neon-purple-2 hover:bg-[#8d4bf9] text-white rounded-lg text-xs uppercase tracking-wider font-extrabold hover:scale-[1.03] active:scale-[0.97] transition-all cursor-pointer shadow-lg shadow-neon-purple-2/15 disabled:opacity-50 disabled:cursor-wait disabled:hover:scale-100"
                      >
                        {inviteState?.status === 'sending' ? 'Sending…' : inviteState?.status === 'error' ? 'Retry' : 'Invite'}
                      </button>
                    )}
                  </div>
                  );
                })}
                {isLoading && (
                  <div className="text-center py-8 text-skrim-muted font-mono text-xs">Loading your contacts…</div>
                )}
                {!isLoading && loadError && (
                  <div className="text-center py-8 text-[#FF3B3B] font-mono text-xs">{loadError}</div>
                )}
                {!isLoading && !loadError && filteredContacts.length === 0 && (
                  <div className="text-center py-8 text-skrim-muted font-mono text-xs">
                    {contacts.length === 0
                      ? 'No one to invite yet. Follow people or chat with them first.'
                      : `No matching accounts found in ${activeTab}.`}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
