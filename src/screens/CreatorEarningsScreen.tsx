import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { ChevronLeft } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useWorlds } from '../hooks/useWorldMembership';
import * as worldsApi from '../lib/worldsApi';
import { WorldsApiError } from '../lib/worldsApi';

/**
 * Phase 17b (Monetization Pass A) wiring pass. Previously this screen
 * called `apiClient.get('/world/:worldId/earnings')` (the unconfirmed
 * `config.apiBaseUrl` third backend) purely to flip an "unavailable"
 * banner — the result was never actually read, and every number on the
 * screen came from a hardcoded EARNINGS_DATA mock regardless of what that
 * call returned. Now wired to the real, signaling-backed
 * `GET /worlds/:worldId/earnings` (worldsApi.ts, same
 * getSignalingHttpUrl()+bearer-token pattern as worldWikiApi.ts).
 *
 * The real endpoint only returns `totalPaidMembers`, `grossRevenuePaise`,
 * and `members[]` ({userId, paidSince}) — there is no trial period,
 * subscription lifecycle, or payout processing anywhere in this schema.
 * Per this task's explicit instruction, every UI element with no real
 * backing was REMOVED rather than fabricated:
 *   - the monthly revenue line chart (no historical/monthly breakdown exists)
 *   - "New This Month" / "Cancelled This Month" stats (no lifecycle tracking)
 *   - trial members / per-member trial-vs-active badges (no trial concept —
 *     every member returned here already has a real verified payment)
 *   - the entire Payout section + "Set Payout Method" sheet (no payout
 *     processing exists; leaving that UI in place would be exactly the
 *     same kind of silent no-op this pass's item 4 was tasked with fixing
 *     for "Disable Paid Access")
 * Kept, backed by real fields:
 *   - Total Revenue (grossRevenuePaise, converted to rupees) — relabeled
 *     from "This Month"/"Your earnings" to an honest all-time gross total,
 *     since there's no per-period breakdown and no platform-fee split
 *     returned to justify the old "creator earning after platform fee"
 *     framing.
 *   - Paid Members count (totalPaidMembers)
 *   - Entry price (one-time) — sourced from the world's own real `price` field
 *     (worldsApi.ts's CommunityListItem — actually price_paise despite the
 *     name, see worldsService.ts's listCommunities), not the earnings
 *     endpoint, but a real value either way.
 *   - Members List — real userId + paidSince per member. No display name
 *     exists for a bare userId anywhere in this app (same honest gap
 *     CLAUDE.md's group-chat message-attribution fix already documents for
 *     signaling in general — there is no userId -> profile name endpoint),
 *     so each row shows a deterministic placeholder from the userId plus
 *     the real paid-since date, not an invented name.
 */
export default function CreatorEarningsScreen() {
  const { id } = useParams();
  const navigate = useNavigate();
  // Medium round 7 (WLD-B40): no made-up fallback World — only the one in
  // the address.
  const worldId = id || '';
  const { communities: worlds = [] } = useWorlds();
  const world = worlds.find(c => c.id === worldId);

  const [counter, setCounter] = useState(0);
  const [earnings, setEarnings] = useState<worldsApi.WorldEarnings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadEarnings = async () => {
    if (!worldId) {
      setError("This World couldn't be found.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await worldsApi.getWorldEarnings(worldId);
      setEarnings(data);
    } catch (err: any) {
      setError(
        err instanceof WorldsApiError && err.code === 'forbidden'
          ? "Only this World's owner and admins can see its earnings."
          : err instanceof WorldsApiError && err.code === 'not_found'
            ? "This World couldn't be found."
            : "Couldn't load the earnings. Check your connection and try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEarnings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [worldId]);

  useEffect(() => {
    if (!earnings) return;
    // Count up animation to the real gross-revenue total (paise -> rupees).
    setCounter(0);
    const duration = 1200;
    const frames = 60;
    const target = Math.round(earnings.grossRevenuePaise / 100);
    const increment = target / frames || 0;
    let current = 0;

    const timer = setInterval(() => {
      current += increment;
      if (current >= target) {
        setCounter(target);
        clearInterval(timer);
      } else {
        setCounter(Math.floor(current));
      }
    }, duration / frames);

    return () => clearInterval(timer);
  }, [earnings]);

  const priceRupees = typeof world?.price === 'number' ? Math.round(world.price / 100) : null;

  if (loading) {
    return (
      <div className="w-full h-full flex flex-col bg-skrim-surface-6 text-white overflow-hidden justify-center items-center">
        <div className="w-8 h-8 rounded-full border-2 border-white/20 border-t-premium-gold animate-spin mb-4" />
        <p className="text-sm text-gray-500 font-mono tracking-wider">RETRIEVING WORLD LEDGER...</p>
      </div>
    );
  }

  if (error || !earnings) {
    return (
      <div className="flex flex-col h-full bg-skrim-surface-6 text-white">
        <div className="flex justify-between items-center px-4 py-4 border-b border-white/5 relative z-10 bg-skrim-surface-6/80 backdrop-blur-md">
          <button aria-label="Back"
            onClick={() => navigate(-1)}
            className="min-w-11 min-h-11 flex items-center justify-center rounded-full hover:bg-white/10 transition-colors"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <div className="text-center">
            <h1 className="text-[15px] font-bold tracking-widest uppercase text-white/90">World Earnings</h1>
            <p className="text-[10px] text-premium-gold font-bold">💎 Paid World</p>
          </div>
          <div className="w-10" />
        </div>
        <div className="flex-1 flex flex-col items-center justify-center text-center p-6 bg-skrim-surface-6">
          <div className="bg-skrim-surface-3 border border-red-500/20 rounded-2xl p-8 max-w-sm mx-auto">
            <span className="text-4xl mb-3 block">⚠️</span>
            <h3 className="text-lg font-bold text-white mb-2">Couldn't Load Earnings</h3>
            <p className="text-xs text-gray-400 leading-relaxed mb-4">
              {error || "This world's earnings could not be loaded."}
            </p>
            <button
              onClick={() => loadEarnings()}
              className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white font-bold rounded-full text-xs"
            >
              Try Again
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-skrim-surface-6 text-white">
      {/* Header */}
      <div className="flex justify-between items-center px-4 py-4 border-b border-white/5 relative z-10 bg-skrim-surface-6/80 backdrop-blur-md">
        <button aria-label="Back"
          onClick={() => navigate(-1)}
          className="min-w-11 min-h-11 flex items-center justify-center rounded-full hover:bg-white/10 transition-colors"
        >
          <ChevronLeft className="w-6 h-6" />
        </button>
        <div className="text-center">
            <h1 className="text-[15px] font-bold tracking-widest uppercase text-white/90">World Earnings</h1>
            <p className="text-[10px] text-premium-gold font-bold">{world?.name || earnings.worldId} · 💎 Paid World</p>
        </div>
        <div className="w-10" />
      </div>

      <div className="flex-1 overflow-y-auto pb-safe-bottom">
        <div className="p-4 space-y-6">

          {/* Main Earnings Card */}
          <div>
            <h4 className="text-[11px] font-bold text-white/40 uppercase tracking-widest mb-2 px-1">Total Revenue</h4>
            <div className="bg-skrim-surface-3 rounded-2xl border border-white/5 p-6 relative overflow-hidden flex flex-col items-center justify-center text-center">
               <div className="absolute inset-0 bg-gradient-to-b from-premium-gold/10 to-transparent opacity-50 pointer-events-none" />
               <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
                 <span className="text-8xl" aria-hidden="true">💎</span>
               </div>

               <motion.div
                 initial={{ scale: 0.9, opacity: 0 }}
                 animate={{ scale: 1, opacity: 1 }}
                 transition={{ type: "spring" }}
                 className="relative z-10"
               >
                 <h2 className="text-5xl font-black bg-gradient-to-r from-premium-gold to-premium-gold-light bg-clip-text text-transparent mb-1 drop-shadow-lg">
                   ₹{counter.toLocaleString()}
                 </h2>
                 <p className="text-sm font-medium text-white/50">Paid in rupees, all-time (one-time entry fees)</p>
               </motion.div>
            </div>
          </div>

          {/* Quick Stats Grid */}
          <div>
            <h4 className="text-[11px] font-bold text-white/40 uppercase tracking-widest mb-2 px-1">Quick Stats</h4>
            <div className="grid grid-cols-2 gap-3">
               {[
                 { label: 'Paid Members', value: earnings.totalPaidMembers },
                 { label: 'Entry price (one-time)', value: priceRupees !== null ? `₹${priceRupees}` : '—' },
                 ...(earnings.coinEntries ? [{ label: 'Joined with SkrimCoins (not in revenue)', value: earnings.coinEntries }] : []),
               ].map((stat, i) => (
                 <div key={i} className="bg-skrim-surface-4 rounded-xl border-t-2 border-t-premium-gold/50 border-x border-b border-white/5 p-4 flex flex-col items-center justify-center text-center">
                    <span className="text-2xl font-bold text-white mb-1">{stat.value}</span>
                    <span className="text-[11px] font-medium text-white/50 leading-tight">{stat.label}</span>
                 </div>
               ))}
            </div>
          </div>

          {/* Members List */}
          <div>
            <h4 className="text-[11px] font-bold text-white/40 uppercase tracking-widest mb-2 px-1">Paid Members</h4>
            <div className="bg-skrim-surface-4 rounded-2xl border border-white/5 overflow-hidden">
              {earnings.members.length === 0 ? (
                <p className="text-[13px] text-white/40 text-center py-6">No paid members yet.</p>
              ) : (
                earnings.members.map((m) => {
                  const placeholderName = `Member #${m.userId.slice(-6)}`;
                  const paidSinceLabel = m.paidSince
                    ? new Date(m.paidSince).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
                    : '—';
                  return (
                    <div key={m.userId} className="flex items-center gap-3 p-4 border-b border-white/5 last:border-b-0">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-skrim-surface-7 to-[#000] border border-premium-gold/30 flex items-center justify-center text-white font-bold shrink-0 text-[11px]">
                        {m.userId.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="flex-1">
                        <p className="font-bold text-white text-sm">{placeholderName}</p>
                        <p className="text-[11px] text-white/40">Paid since: {paidSinceLabel}</p>
                      </div>
                      <p className="text-[10px] text-green-500 font-bold uppercase">Paid</p>
                    </div>
                  );
                })
              )}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
