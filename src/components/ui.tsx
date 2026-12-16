import React, { useState, useEffect } from 'react';
import { Check, UserPlus } from 'lucide-react';
import { DEFAULT_AVATAR } from '../lib/defaultAvatar';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { getFollowStatus, followUser as followUserReal, unfollowUser as unfollowUserReal, UserProfileApiError } from '../lib/userProfileApi';
import { getPendingFollowRequest, markFollowRequestPending, clearPendingFollowRequest } from '../lib/pendingFollowRequests';
import { useSignalStore } from '../store/signalStore';
import { friendlyError } from '../lib/friendlyError';

export function cn(...inputs: ClassValue[]) {

  return twMerge(clsx(inputs));
}

// Reusable Components
export function GlassCard({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("glass-panel rounded-2xl p-4", className)} {...props}>
      {children}
    </div>
  );
}

import { useIsOnline } from '../hooks/useOnlineStatus';

export function NeonButton({ className, children, variant = "purple", ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "purple" | "blue" | "outline" }) {
  const base = "w-full py-3 px-6 rounded-full font-semibold transition-all duration-300 flex items-center justify-center gap-2";
  
  const variants = {
    purple: "bg-gradient-to-r from-neon-purple-2 to-neon-purple text-white shadow-neon-purple hover:opacity-90 active:scale-95 disabled:opacity-45",
    blue: "bg-gradient-to-r from-neon-blue to-[#00A0FF] text-black hover:opacity-90 active:scale-95",
    outline: "border border-[rgba(255,255,255,0.2)] text-white hover:bg-[rgba(255,255,255,0.05)] active:scale-95"
  };

  return (
    <button className={cn(base, variants[variant], className)} {...props}>
      {children}
    </button>
  );
}

export function AvatarWithRing({ src, size = "md", isStory = false, className, showOnlineDot = false, username }: { src: string, size?: "sm"|"md"|"lg"|"xl", isStory?: boolean, className?: string, showOnlineDot?: boolean, username?: string }) {
  const sizes = { sm: "w-8 h-8", md: "w-12 h-12", lg: "w-16 h-16", xl: "w-24 h-24" };
  // IDN-B43: look up who's online only when the dot is actually shown.
  const isOnline = useIsOnline(showOnlineDot ? username : undefined);
  
  let frameClasses = isStory ? "p-[2px] bg-gradient-to-tr from-neon-purple to-neon-blue" : "";
  let frameStyle = {};
  
  // (A phone-only "reward frame" used to be drawn around EVERY avatar on screen, not just yours — removed.)
  
  return (
    <div className={cn("relative flex items-center justify-center rounded-full pointer-events-none shrink-0", sizes[size], className, frameClasses)} style={frameStyle}>
      <img src={src || DEFAULT_AVATAR} alt="avatar" onError={(e) => { if (e.currentTarget.src !== DEFAULT_AVATAR) e.currentTarget.src = DEFAULT_AVATAR; }} className="w-full h-full object-cover rounded-full border-2 border-skrim-bg pointer-events-auto" />
      {showOnlineDot && isOnline && (
        <div className="absolute bottom-0 right-0 w-[10px] h-[10px] bg-veil-green rounded-full border-[2px] border-skrim-bg pointer-events-auto z-10" />
      )}
    </div>
  );
}

/**
 * Canonical follow/unfollow control — real backend (GET
 * /users/:userId/follow-status, POST/DELETE /follows/:userId, see
 * userProfileApi.ts), not the old mockSocialGraph.ts/localStorage
 * simulation. Every call site passes a real signalingUserId (a Cognito
 * `sub`) — a mock/local id with no real backend account will 404
 * ("not_found") on follow, surfaced inline rather than silently
 * succeeding, same honest-failure convention this app uses elsewhere for
 * mock data wired to real endpoints.
 *
 * Status is fetched fresh on mount (no cross-component cache — mirrors
 * worldsApi.ts consumers' own per-component fetch pattern). Following a
 * PRIVATE account returns `status: "pending"` instead of instantly
 * following (Private Account approval-gating) — rendered as a distinct
 * "Requested" state via pendingFollowRequests.ts's local cache, since
 * follow-status has no server-side pending signal to read back on a fresh
 * mount (see that file's doc comment). Unfollow/instant-follow are still
 * optimistic; a follow whose outcome (instant vs. pending) isn't known
 * until the real response arrives is deliberately NOT optimistic, to
 * avoid a false "Following ✓" flash for a private target.
 */
export function FollowButton({ userId, variant = 'default', className, onFollowChange, name }: { userId: string, variant?: 'default'|'profile', className?: string, onFollowChange?: (isFollowing: boolean) => void, name?: string }) {
  const [following, setFollowing] = useState(false);
  const [requested, setRequested] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    setLoading(true);
    setError(null);
    getFollowStatus(userId)
      .then((status) => {
        if (!active) return;
        setFollowing(status.isFollowing);
        if (status.isFollowing) {
          // Approved elsewhere (or was never pending) — nothing outstanding left to track locally.
          clearPendingFollowRequest(userId);
          setRequested(false);
        } else {
          setRequested(!!getPendingFollowRequest(userId));
        }
      })
      .catch((err) => {
        if (active) setError(friendlyError(err, "Couldn't check follow status."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [userId]);

  const handleToggle = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (busy || loading || !userId) return;

    if (requested && !following) {
      // respondToFollowRequest (approve/deny) is target-only — the
      // requester has no real endpoint to cancel their own pending
      // request today. Surfaced honestly rather than faking a local
      // cancel that would desync from the still-pending server row (see
      // pendingFollowRequests.ts's doc comment) — flagged as a follow-up.
      setError("Can't cancel yet — waiting for them to respond.");
      return;
    }

    setBusy(true);
    setError(null);

    if (following) {
      // Unfollow has no pending concept — safe to flip optimistically.
      setFollowing(false);
      try {
        await unfollowUserReal(userId);
        clearPendingFollowRequest(userId);
        onFollowChange?.(false);
      } catch (err) {
        setFollowing(true); // rollback
        setError(friendlyError(err, 'Something went wrong.'));
      } finally {
        setBusy(false);
      }
      return;
    }

    // Not following, not requested — whether this instantly follows or
    // creates a pending request depends on the target's real privacy
    // setting, which this button doesn't know in advance, so no
    // optimistic UI flip happens until the real result comes back.
    try {
      const result = await followUserReal(userId);
      if (result.status === 'pending') {
        setRequested(true);
        if (result.requestId) markFollowRequestPending(userId, result.requestId);
      } else {
        setFollowing(true);
        setRequested(false);
        clearPendingFollowRequest(userId);
        onFollowChange?.(true);
      }
      useSignalStore.getState().requestPushPermission();
    } catch (err) {
      // A 403 here (real block enforcement, either direction) is deliberately
      // shown with a neutral, non-revealing message rather than the server's
      // own text — confirming "you're blocked" back to the person attempting
      // to follow is itself a harassment/safety concern (matches mainstream
      // apps' convention of never surfacing block status explicitly).
      if (err instanceof UserProfileApiError && err.code === 'forbidden') {
        setError('Unable to follow this account.');
      } else {
        setError(friendlyError(err, 'Something went wrong.'));
      }
    } finally {
      setBusy(false);
    }
  };

  if (variant === 'profile') {
     return (
       <div className="flex flex-col items-end gap-1">
         <button
            onClick={handleToggle}
            disabled={busy || loading}
            aria-pressed={following}
            className={cn(`inline-flex items-center justify-center gap-1.5 whitespace-nowrap px-4 h-11 rounded-xl font-bold text-sm transition-all active:scale-95 disabled:opacity-60 ${
              following
                ? 'bg-transparent border-2 border-neon-purple text-neon-purple-text shadow-[0_0_8px_rgba(176,38,255,0.3)]'
                : requested
                ? 'bg-transparent border-2 border-white/15 text-white/70'
                : 'bg-neon-purple text-white shadow-neon-purple hover:bg-opacity-90'
            }`, className)}
         >
           {following ? <><Check className="w-4 h-4" aria-hidden="true" /> Following</> : requested ? 'Requested' : <><UserPlus className="w-4 h-4" aria-hidden="true" /> Follow</>}
         </button>
         {error && <span className="text-[10px] text-red-400 max-w-[160px] text-right">{error}</span>}
       </div>
     );
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        onClick={handleToggle}
        disabled={busy || loading}
        aria-pressed={following}
        aria-label={name ? (following ? `Following ${name}. Tap to unfollow` : requested ? `Follow request sent to ${name}` : `Follow ${name}`) : undefined}
        className={cn(`inline-flex items-center justify-center gap-1 whitespace-nowrap min-h-11 min-w-11 px-3 py-1.5 text-xs font-semibold rounded-full transition-colors active:scale-95 disabled:opacity-60 ${
          following
            ? 'bg-white/10 text-white hover:bg-white/20'
            : requested
            ? 'bg-white/5 text-white/40 border border-white/10'
            : 'bg-neon-purple/20 text-neon-purple hover:bg-neon-purple/30'
        }`, className)}
      >
        {following ? <><Check className="w-3.5 h-3.5" aria-hidden="true" /> Following</> : requested ? 'Requested' : 'Follow'}
      </button>
      {error && <span className="text-[10px] text-red-400 max-w-[140px] text-right">{error}</span>}
    </div>
  );
}

