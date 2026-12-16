import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Copy, Check, Send, Users, Link, CheckCircle2 } from 'lucide-react';
import { getFollowing, getFollowers } from '../lib/userProfileApi';
import { resolveMyUserId } from '../lib/mock/skrimAlgorithm';
import { sendChatMessageHeadless } from '../lib/e2e/chatSend';

/** A real person you can invite (someone you follow or who follows you). */
type InvitePerson = { id: string; name: string; username: string; avatar: string; avatar2?: string; isGroup?: boolean };

/** The game's real page (the invite link used to point at addresses that don't exist). */
const GAME_PATHS: Record<string, string> = { snakes_ladders: 'snakesladders?friends=1', ludo: 'ludo?friends=1', tic_tac_toe: 'tictactoe' };

interface GameInviteModalProps {
  isOpen: boolean;
  onClose: () => void;
  gameId: string;
  gameLabel: string;
  gameEmoji: string;
  /** a specific link to share (e.g. a private party room or a level challenge) instead of the game page */
  link?: string;
  /** the chat message to send with the link (default: "Come play … with me!") */
  message?: string;
}

export function GameInviteModal({ isOpen, onClose, gameId, gameLabel, gameEmoji, link, message }: GameInviteModalProps) {
  const [copied, setCopied] = useState(false);
  const [invitedChats, setInvitedChats] = useState<Record<string, boolean>>({});
  // Invites on their way out (the button used to say "Sent" before anything was sent).
  const [sendingChats, setSendingChats] = useState<Record<string, boolean>>({});
  const [showSignal, setShowSignal] = useState<string | null>(null);
  const [inviteLink, setInviteLink] = useState('');
  const [loadingChats, setLoadingChats] = useState(false);
  const [asyncChats, setAsyncChats] = useState<any[]>([]);

  useEffect(() => {
    setInviteLink(link ? (link.startsWith('http') ? link : `${window.location.origin}${link}`) : `${window.location.origin}/games/${GAME_PATHS[gameId] || gameId}`);
  }, [gameId, link]);

  useEffect(() => {
    if (isOpen) {
      let active = true;
      setLoadingChats(true);
      const load = async () => {
        // Your real people (this used to be a list of sample chats).
        const me = resolveMyUserId();
        const [a, b] = await Promise.all([getFollowing(me, { limit: 200 }).catch(() => []), getFollowers(me, { limit: 200 }).catch(() => [])]);
        const seen = new Set<string>();
        const people: InvitePerson[] = [];
        for (const p of [...a, ...b]) {
          if (!p?.userId || p.userId === me || seen.has(p.userId)) continue;
          seen.add(p.userId);
          people.push({ id: p.userId, name: p.displayName || p.username || 'SkrimChat user', username: p.username || '', avatar: p.avatarUrl || '' });
        }
        if (active) {
          setAsyncChats(people);
          setLoadingChats(false);
        }
      };
      load();
      return () => { active = false; };
    } else {
      setAsyncChats([]);
    }
  }, [isOpen]);

  const handleCopyLink = () => {
    navigator.clipboard.writeText(inviteLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Sends a real, end-to-end encrypted chat message with the game link.
  // (It used to only write the invite into THIS device's copy of the chat —
  // the friend never got it — and then faked "accepted your invite" after
  // 3 seconds.)
  const handleInviteChat = async (chat: InvitePerson) => {
    if (invitedChats[chat.id] || sendingChats[chat.id]) return;
    setSendingChats(prev => ({ ...prev, [chat.id]: true }));
    const text = `${message || `🎮 Come play ${gameLabel} ${gameEmoji} with me!`} ${inviteLink}`;
    const ok = await sendChatMessageHeadless(resolveMyUserId(), chat.id, 'live-chat-message', text, { id: `gameinvite_${gameId}_${Date.now()}` }).catch(() => false);
    setSendingChats(prev => ({ ...prev, [chat.id]: false }));
    if (!ok) {
      setShowSignal(`⚠️ Couldn't send the invite to ${chat.name}. Try again.`);
    } else {
      setInvitedChats(prev => ({ ...prev, [chat.id]: true }));
      setShowSignal(`Invite sent to ${chat.name} ✓`);
    }
    setTimeout(() => setShowSignal(null), 3500);
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Invite sent / failed message */}
      <AnimatePresence>
        {showSignal && (
          <motion.div
            initial={{ opacity: 0, y: -50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.9 }}
            className="fixed top-6 left-1/2 -translate-x-1/2 z-[10000] w-full max-w-sm px-4"
          >
            <div className="bg-[#12121e] border-2 border-emerald-500/50 text-white rounded-2xl p-4 shadow-[0_10px_30px_rgba(16,185,129,0.3)] flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-emerald-500/20 flex items-center justify-center shrink-0 text-xl animate-bounce">
                🎮
              </div>
              <div className="flex-1">
                <p className="text-xs text-emerald-400 font-black uppercase tracking-wider">Game invite</p>
                <p className="text-sm font-bold text-white">{showSignal}</p>
                <p className="text-xs text-white/70">They'll find it in their chat with you.</p>
              </div>
              <button aria-label="Close" 
                onClick={() => setShowSignal(null)}
                className="w-11 h-11 shrink-0 flex items-center justify-center rounded-full text-white/70 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="fixed inset-0 z-[999] flex flex-col justify-end md:justify-center md:items-center">
        {/* Backdrop */}
        <motion.div 
          initial={{ opacity: 0 }} 
          animate={{ opacity: 1 }} 
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-black/80 backdrop-blur-md z-0" 
          onClick={onClose} 
        />

        {/* Modal Sheet */}
        <motion.div
          initial={{ y: '100%' }} 
          animate={{ y: 0 }} 
          exit={{ y: '100%' }}
          className="relative z-10 bg-[#0F0F1A] border-t md:border border-white/10 rounded-t-3xl md:rounded-3xl flex flex-col max-h-[80vh] md:max-h-[550px] w-full md:max-w-md shadow-[0_-20px_50px_rgba(0,240,255,0.1)] overflow-hidden"
        >
          {/* Header */}
          <div className="p-5 pb-3 border-b border-white/5 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-neon-blue/10 to-neon-purple/10 border border-white/10 flex items-center justify-center text-lg">
                {gameEmoji}
              </div>
              <div>
                <h3 className="text-white font-black text-sm tracking-wide">Invite Friends</h3>
                <p className="text-white/70 text-xs uppercase font-bold tracking-wider">Play {gameLabel} together</p>
              </div>
            </div>
            <button aria-label="Close" 
              onClick={onClose}
              className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center text-white/50 hover:bg-white/10 hover:text-white transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-6">
            {/* Refer a Friend via Link */}
            <div>
              <h4 className="text-xs font-bold text-white/50 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                <Link className="w-3.5 h-3.5 text-neon-blue" /> Refer via Invitation Link
              </h4>
              <div className="flex gap-2 bg-black/40 border border-white/10 rounded-xl p-2.5 items-center">
                <input 
                  type="text" 
                  readOnly 
                  value={inviteLink}
                  className="flex-1 bg-transparent text-white/70 text-xs font-mono select-all focus:outline-none overflow-x-auto"
                />
                <button
                  onClick={handleCopyLink}
                  aria-label="Copy invite link"
                  className={`px-3 min-h-11 rounded-lg font-bold text-xs flex items-center gap-1.5 transition-all ${
                    copied 
                      ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' 
                      : 'bg-white/5 text-white hover:bg-white/10 border border-white/10'
                  }`}
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" /> Copy
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Invite Friends through Connect Chat */}
            <div>
              <h4 className="text-xs font-bold text-white/50 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-neon-purple" /> Invite through Connect Chat
              </h4>
              
              <div className="space-y-2.5 max-h-[220px] overflow-y-auto no-scrollbar pr-1 min-h-[120px] flex flex-col justify-center">
                {loadingChats ? (
                  <div className="flex flex-col items-center justify-center py-6 text-center">
                    <div className="w-5 h-5 rounded-full border-2 border-white/20 border-t-neon-purple animate-spin mb-2" />
                    <p className="text-[10px] text-white/40 font-mono tracking-wider">Loading your people…</p>
                  </div>
                ) : asyncChats.length === 0 ? (
                  <p className="text-[11px] text-white/40 text-center py-6">Follow people (or get followers) to invite them here — or share the link above.</p>
                ) : (
                  asyncChats.map((chat) => (
                    <div 
                      key={chat.id}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-white/[0.02] border border-white/5 hover:border-white/10 transition"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="relative w-9 h-9 shrink-0">
                          {chat.avatar ? (
                            <img src={chat.avatar} alt="" className="w-full h-full rounded-full bg-white/10 object-cover" />
                          ) : (
                            <div className="w-full h-full rounded-full bg-gradient-to-br from-neon-purple to-neon-blue flex items-center justify-center text-white text-xs font-bold">
                              {(chat.name || '?').slice(0, 1).toUpperCase()}
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-white font-bold text-xs truncate">{chat.name}</p>
                          {chat.username && <p className="text-white/40 text-[9px] font-semibold truncate">@{chat.username}</p>}
                        </div>
                      </div>

                      <button
                        onClick={() => handleInviteChat(chat)}
                        disabled={invitedChats[chat.id] || sendingChats[chat.id]}
                        aria-label={`Invite ${chat.name ?? 'this chat'}`}
                        className={`px-3 min-h-11 rounded-lg font-bold text-xs flex items-center gap-1.5 transition-all ${
                          invitedChats[chat.id]
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 cursor-default'
                            : 'bg-gradient-to-r from-neon-blue/10 to-neon-purple/10 border border-white/10 text-white hover:border-white/20 active:scale-95'
                        }`}
                      >
                        {invitedChats[chat.id] ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Sent ✓
                          </>
                        ) : sendingChats[chat.id] ? (
                          <>Sending…</>
                        ) : (
                          <>
                            <Send className="w-3.5 h-3.5" /> Invite
                          </>
                        )}
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          <div className="p-4 bg-black/20 border-t border-white/5 text-center">
            <span className="text-[10px] text-white/50 font-semibold">
              Your invite goes to their chat with you, with the game link.
            </span>
          </div>
        </motion.div>
      </div>
    </>
  );
}
