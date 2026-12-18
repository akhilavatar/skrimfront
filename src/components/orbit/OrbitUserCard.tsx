import React, { useState, useRef, useEffect } from 'react';
import { ShieldCheck, MapPin, MoreVertical, Flag, UserX } from 'lucide-react';
import { MOOD_META, ICEBREAKER_META, IcebreakerType } from '../../lib/mock/mockOrbit';
import type { OrbitUser, RequestStatus, RespondToIcebreakerResult } from '../../hooks/useOrbit';
import { ReportUserSheet } from '../ReportUserSheet';
import { FollowButton } from '../ui';
import { getRevealedUserIdForPublicId } from '../../lib/orbitReveal';
import { OrbitAvatar } from './OrbitAvatar';

interface Props {
  user: OrbitUser;
  status: RequestStatus;
  incomingType?: IcebreakerType;
  onOpenIcebreaker: (user: OrbitUser) => void;
  onOpenProfile: (user: OrbitUser) => void;
  /**
   * Reveals this accepted match's real identity (POST
   * /orbit/requests/:id/reveal) and hands off to the real 1:1 chat —
   * throws on failure so this card can show the error inline, same
   * convention as `onBlock` below. Only ever invoked from an explicit tap
   * (avatar or the "Message" button) while `status === 'accepted'` — never
   * automatically.
   */
  onStartChat: (user: OrbitUser) => Promise<void>;
  onBlock: (user: OrbitUser) => Promise<void>;
  onAccept?: () => Promise<RespondToIcebreakerResult>;
  onDecline?: () => Promise<RespondToIcebreakerResult>;
  /** Improvements round 3 (ORB-I01): requests are answered in one place, the Requests sheet. */
  onOpenRequests?: () => void;
  /** Round 9 (ORB-I02): one tap sends the default wave after a 5-second Undo window. */
  onWave?: (user: OrbitUser) => Promise<{ ok: boolean; message?: string }>;
}

const WAVE_UNDO_SECONDS = 5;

/**
 * Round 9 (ORB-I02): Wave sends the default "Say hi" line after a short
 * Undo window. Press and hold opens the other lines instead.
 */
function WaveButton({ onWave, onMore }: { onWave: () => Promise<{ ok: boolean; message?: string }>; onMore: () => void }) {
  const [countdown, setCountdown] = useState<number | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const holdTimer = useRef<number | null>(null);
  const held = useRef(false);
  const waveRef = useRef(onWave);
  waveRef.current = onWave;

  useEffect(() => {
    if (countdown === null) return;
    if (countdown <= 0) {
      setCountdown(null);
      setSending(true);
      waveRef.current()
        .then((r) => { if (!r.ok) setError(r.message || "Couldn't send your wave. Try again."); })
        .catch(() => setError("Couldn't send your wave. Try again."))
        .finally(() => setSending(false));
      return;
    }
    const t = window.setTimeout(() => setCountdown((c) => (c === null ? null : c - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [countdown]);

  const startHold = () => {
    held.current = false;
    holdTimer.current = window.setTimeout(() => { held.current = true; onMore(); }, 500);
  };
  const endHold = () => {
    if (holdTimer.current) window.clearTimeout(holdTimer.current);
    holdTimer.current = null;
  };

  if (countdown !== null) {
    return (
      <button
        onClick={() => setCountdown(null)}
        className="min-h-11 text-[11px] font-bold text-white px-3 py-1.5 rounded-full bg-white/10 border border-white/20 active:scale-95 transition"
        aria-label="Undo wave"
      >
        Waving… Undo ({countdown})
      </button>
    );
  }
  return (
    <div className="flex flex-col items-end">
      <button
        onPointerDown={startHold}
        onPointerUp={endHold}
        onPointerLeave={endHold}
        onContextMenu={(e) => e.preventDefault()}
        onClick={() => {
          if (held.current) { held.current = false; return; }
          setError(null);
          setCountdown(WAVE_UNDO_SECONDS);
        }}
        disabled={sending}
        className="min-h-11 text-[11px] font-bold text-black px-3 py-1.5 rounded-full bg-gradient-to-r from-neon-purple to-neon-blue shadow-neon-purple active:scale-95 transition disabled:opacity-50 select-none"
        title="Tap to wave. Press and hold for other lines."
      >
        {sending ? 'Sending…' : 'Wave 👋'}
      </button>
      <span className="text-[9px] text-white/35 mt-0.5">Hold for more</span>
      {error && <span className="text-[10px] text-red-400 mt-0.5">{error}</span>}
    </div>
  );
}

export function OrbitUserCard({ user, status, incomingType, onOpenIcebreaker, onOpenProfile, onStartChat, onBlock, onAccept, onDecline, onOpenRequests, onWave }: Props) {
  const mood = MOOD_META[user.mood];
  const revealed = status === 'accepted';
  // Only set once this device has actually completed a real reveal for
  // this match in a past session (see orbitReveal.ts) — reveal is
  // user-action-gated, never automatic, so this is null (no FollowButton
  // shown) until the user has explicitly tapped avatar/Message at least
  // once for this same match.
  const revealedUserId = revealed ? getRevealedUserIdForPublicId(user.publicId) : null;

  const [menuOpen, setMenuOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [isBlocking, setIsBlocking] = useState(false);
  const [blockError, setBlockError] = useState<string | null>(null);
  const [isResponding, setIsResponding] = useState(false);
  const [respondError, setRespondError] = useState<string | null>(null);
  const [isStartingChat, setIsStartingChat] = useState(false);
  const [startChatError, setStartChatError] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
        setConfirmBlock(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [menuOpen]);

  const handleBlock = async () => {
    setIsBlocking(true);
    setBlockError(null);
    try {
      await onBlock(user);
      setMenuOpen(false);
      setConfirmBlock(false);
    } catch (err: any) {
      setBlockError(err.message || 'Failed to block user.');
    } finally {
      setIsBlocking(false);
    }
  };

  const handleAccept = async () => {
    if (!onAccept) return;
    setIsResponding(true);
    setRespondError(null);
    try {
      const result = await onAccept();
      if (result.ok === false) setRespondError(result.message);
    } finally {
      setIsResponding(false);
    }
  };

  const handleDecline = async () => {
    if (!onDecline) return;
    setIsResponding(true);
    setRespondError(null);
    try {
      const result = await onDecline();
      if (result.ok === false) setRespondError(result.message);
    } finally {
      setIsResponding(false);
    }
  };

  const handleStartChat = async () => {
    setIsStartingChat(true);
    setStartChatError(null);
    try {
      await onStartChat(user);
    } catch (err: any) {
      setStartChatError(err.message || 'Failed to start chat.');
    } finally {
      setIsStartingChat(false);
    }
  };

  return (
    <div className="tap-targets-44 glass-panel rounded-2xl p-3 flex flex-col gap-2 relative">
      <div className="flex items-center gap-3">
        <button
          onClick={() => (status === 'accepted' ? handleStartChat() : onOpenProfile(user))}
          disabled={status === 'accepted' && isStartingChat}
          className="min-h-11 relative shrink-0 disabled:opacity-60"
          aria-label={`View ${user.nickname} profile`}
        >
          <OrbitAvatar
            src={user.avatar}
            name={user.nickname}
            size={56}
            className={`border-2 ${revealed ? 'border-neon-purple' : 'border-white/10'}`}
          />
          <span
            className="absolute -bottom-0.5 -right-0.5 text-[13px] leading-none"
            title={mood.label}
          >
            {mood.emoji}
          </span>
        </button>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1">
            <p className="font-bold text-sm text-white truncate">{user.nickname}</p>
            {user.isVerified && (
              <ShieldCheck
                className="w-3.5 h-3.5 text-neon-blue shrink-0"
                aria-label="Verified"
              />
            )}
          </div>
          <div className="flex items-center gap-1 text-[11px] text-white/50">
            <MapPin className="w-3 h-3" />
            <span>{user.proximity === 'same_area' ? 'Same area' : 'Nearby'}</span>
            <span className="text-white/55">•</span>
            <span style={{ color: mood.color }}>{mood.label}</span>
          </div>
          {user.bio && (
            <p className="text-[11px] text-white/60 mt-1 line-clamp-2 break-words" data-testid="orbit-card-bio">{user.bio}</p>
          )}
          <div className="flex flex-wrap gap-1 mt-1">
            {user.interests.map((interest) => (
              <span
                key={interest}
                className={`text-[10px] px-1.5 py-0.5 rounded-full border ${
                  user.sharedInterests.includes(interest)
                    ? 'border-neon-purple/50 text-neon-purple bg-neon-purple/10'
                    : 'border-white/10 text-white/50'
                }`}
              >
                {interest}
              </span>
            ))}
          </div>
        </div>

        <div className="flex flex-col items-center shrink-0">
          <span className="text-[10px] text-white/40 uppercase tracking-wide">Match</span>
          <span className="text-sm font-black text-neon-blue text-glow-purple">{user.compatibilityScore}%</span>
        </div>

        <div className="relative shrink-0" ref={menuRef}>
          <button
            onClick={() => setMenuOpen((v) => !v)}
            className="min-h-11 p-1.5 rounded-full text-white/40 hover:text-white/70 min-w-11 inline-flex items-center justify-center"
            aria-label={`More options for ${user.nickname}`}
          >
            <MoreVertical className="w-4 h-4" />
          </button>
          {menuOpen && (
            <div className="absolute right-0 top-8 z-20 w-44 glass-panel rounded-xl border border-white/10 py-1 shadow-xl">
              {!confirmBlock ? (
                <>
                  <button
                    onClick={() => {
                      setReportOpen(true);
                      setMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs text-white/70 hover:bg-white/5 text-left"
                  >
                    <Flag className="w-3.5 h-3.5 text-amber-300" /> Report
                  </button>
                  <button
                    onClick={() => setConfirmBlock(true)}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs text-white/70 hover:bg-white/5 text-left"
                  >
                    <UserX className="w-3.5 h-3.5 text-red-400" /> Block
                  </button>
                </>
              ) : (
                <div className="px-3 py-2">
                  <p className="text-[11px] text-white/70 mb-2">
                    Block {user.nickname}? Neither of you will see each other in Orbit again.
                  </p>
                  {blockError && <p className="text-[10px] text-red-400 mb-2">{blockError}</p>}
                  <div className="flex gap-2">
                    <button
                      onClick={handleBlock}
                      disabled={isBlocking}
                      className="min-h-11 flex-1 py-1.5 rounded-lg bg-red-500 text-white text-[11px] font-bold disabled:opacity-50"
                    >
                      {isBlocking ? '...' : 'Block'}
                    </button>
                    <button
                      onClick={() => setConfirmBlock(false)}
                      className="min-h-11 flex-1 py-1.5 rounded-lg bg-white/10 text-white/60 text-[11px] font-bold"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 mt-1">
        <div className="flex-1" />
        {status === 'accepted' ? (
          <div className="flex items-center gap-2">
            {revealedUserId && <FollowButton userId={revealedUserId} />}
            <button
              onClick={handleStartChat}
              disabled={isStartingChat}
              className="min-h-11 text-[11px] font-bold text-black px-3 py-1.5 rounded-full bg-gradient-to-r from-neon-purple to-neon-blue shadow-neon-purple active:scale-95 transition disabled:opacity-50"
            >
              {isStartingChat ? 'Connecting…' : 'Message'}
            </button>
          </div>
        ) : status === 'received' && onOpenRequests ? (
          <button
            type="button"
            onClick={onOpenRequests}
            className="min-h-11 text-[11px] font-bold text-white px-3 py-1.5 rounded-full bg-white/10 border border-white/15 active:scale-95 transition"
          >
            Sent you {incomingType ? ICEBREAKER_META[incomingType].emoji : '👋'} · See request
          </button>
        ) : status === 'received' ? (
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-white/50">
              Sent you {incomingType ? ICEBREAKER_META[incomingType].emoji : '👋'}
            </span>
            <button
              onClick={handleDecline}
              disabled={isResponding}
              className="min-h-11 text-[11px] font-bold text-white/60 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 disabled:opacity-50"
            >
              {isResponding ? '...' : 'Decline'}
            </button>
            <button
              onClick={handleAccept}
              disabled={isResponding}
              className="min-h-11 text-[11px] font-bold text-black px-3 py-1.5 rounded-full bg-gradient-to-r from-neon-purple to-neon-blue disabled:opacity-50"
            >
              {isResponding ? '...' : 'Accept'}
            </button>
          </div>
        ) : status === 'sent' ? (
          <span className="text-[11px] font-bold text-white/50 px-3 py-1.5 rounded-full bg-white/5 border border-white/10">
            Request Sent…
          </span>
        ) : status === 'declined' ? (
          <span className="text-[11px] font-bold text-white/55 px-3 py-1.5 rounded-full bg-white/5 border border-white/5">
            Not Accepted
          </span>
        ) : status === 'nobody_first_blocked' ? (
          <span
            className="text-[11px] font-bold text-white/40 px-3 py-1.5 rounded-full bg-white/5 border border-white/10"
            title="This user only accepts icebreakers from people they've messaged first"
          >
            They must message you first
          </span>
        ) : onWave ? (
          <WaveButton onWave={() => onWave(user)} onMore={() => onOpenIcebreaker(user)} />
        ) : (
          <button
            onClick={() => onOpenIcebreaker(user)}
            className="min-h-11 text-[11px] font-bold text-black px-3 py-1.5 rounded-full bg-gradient-to-r from-neon-purple to-neon-blue shadow-neon-purple active:scale-95 transition"
          >
            Say Hi 👋
          </button>
        )}
      </div>
      {respondError && <p className="text-[11px] text-red-400 text-right">{respondError}</p>}
      {startChatError && <p className="text-[11px] text-red-400 text-right">{startChatError}</p>}

      <ReportUserSheet
        isOpen={reportOpen}
        onClose={() => setReportOpen(false)}
        reportedUserId={user.publicId}
        displayName={user.nickname}
        onAlsoBlock={() => onBlock(user)}
      />
    </div>
  );
}
