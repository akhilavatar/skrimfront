import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { X, ChevronRight } from 'lucide-react';
import { MONETIZATION_OPTIONS } from '../lib/mock/monetizationMockData';
import { useCreatorEarnings } from '../lib/creatorApi';
import { useCountUp } from '../hooks/useCountUp';
import { useWorlds } from '../hooks/useWorldMembership';
import { apiClient } from '../lib/apiClient';
import * as worldsApi from '../lib/worldsApi';

export default function MonetizationHubScreen() {
  const navigate = useNavigate();
  const { communities: worlds = [], loading, error, refresh } = useWorlds();
  const paidWorlds = worlds.filter((w) => (w as any).paid);
  const paidWorldIdsKey = paidWorlds.map((w) => w.id).join(',');
  const [worldPicker, setWorldPicker] = useState(false);
  const [worldsToast, setWorldsToast] = useState(false);
  const [isProgramsOffline, setIsProgramsOffline] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Phase 17b (Monetization Pass A) — the "Paid Communities" row previously
  // routed to World Earnings for ANY paid world the user could see
  // (including ones they're just a paying member of, not owner/admin of),
  // and showed a hardcoded "₹5,158 earned" figure regardless of reality.
  // Now that GET /worlds/:worldId/earnings is real and owner/admin-gated,
  // both were wrong: tapping through for a world you don't manage now hits
  // a real 403, and the fabricated number has no backing at all. This
  // narrows the picker to worlds this account actually administers
  // (worldsApi.getMembershipStatus's real `level`) and sums their real
  // grossRevenuePaise for the row's "earned" figure — the only
  // MONETIZATION_OPTIONS entry this pass touches; Tips/Premium/
  // Subscriptions/Tickets/Ad Revenue/Creator Fund are unrelated
  // placeholders left exactly as-is per this task's scope.
  const [managedPaidWorlds, setManagedPaidWorlds] = useState<typeof paidWorlds>([]);
  const [paidCommunitiesEarnedPaise, setPaidCommunitiesEarnedPaise] = useState<number | null>(null);
  const [loadingPaidCommunities, setLoadingPaidCommunities] = useState(false);

  useEffect(() => {
    let active = true;
    const loadManagedPaidWorlds = async () => {
      if (paidWorlds.length === 0) {
        if (active) {
          setManagedPaidWorlds([]);
          setPaidCommunitiesEarnedPaise(null);
        }
        return;
      }
      setLoadingPaidCommunities(true);
      try {
        const statuses = await Promise.all(
          paidWorlds.map((w) => worldsApi.getMembershipStatus(w.id).catch(() => null)),
        );
        const managed = paidWorlds.filter((_, i) => statuses[i]?.level === 'admin');
        if (!active) return;
        setManagedPaidWorlds(managed);

        if (managed.length === 0) {
          setPaidCommunitiesEarnedPaise(null);
          return;
        }
        const earningsList = await Promise.all(
          managed.map((w) => worldsApi.getWorldEarnings(w.id).catch(() => null)),
        );
        if (!active) return;
        const total = earningsList.reduce((sum, e) => sum + (e?.grossRevenuePaise ?? 0), 0);
        setPaidCommunitiesEarnedPaise(total);
      } finally {
        if (active) setLoadingPaidCommunities(false);
      }
    };
    loadManagedPaidWorlds();
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paidWorldIdsKey]);

  useEffect(() => {
    let active = true;
    const checkPrograms = async () => {
      try {
        await apiClient.get('/monetization/platform-programs');
        if (active) setIsProgramsOffline(false);
      } catch (err) {
        console.warn("Platform programs API is offline:", err);
        if (active) setIsProgramsOffline(true);
      }
    };
    checkPrograms();
    return () => { active = false; };
  }, []);

  const realEarnings = useCreatorEarnings();
  const counter = useCountUp(realEarnings?.totalThisMonth ?? 0, 900);
  const activeCount = MONETIZATION_OPTIONS.filter((o) => o.active).length;

  const handlePaidCommunities = () => {
    if (managedPaidWorlds.length === 0) {
      setWorldsToast(true);
      setTimeout(() => {
        setWorldsToast(false);
        navigate('/worlds');
      }, 1200);
    } else if (managedPaidWorlds.length === 1) {
      navigate(`/world/${managedPaidWorlds[0].id}/earnings`);
    } else {
      setWorldPicker(true);
    }
  };

  const handleOptionTap = (id: string) => {
    switch (id) {
      case 'tips':
        navigate('/monetization/tips');
        break;
      case 'premium':
        navigate('/monetization/premium');
        break;
      case 'subscriptions':
        navigate('/monetization/subscriptions');
        break;
      case 'tickets':
        navigate('/monetization/tickets');
        break;
      case 'paid_communities':
        handlePaidCommunities();
        break;
      case 'ad_revenue':
        if (isProgramsOffline) {
          setToastMessage("Real-time Ad Revenue validation is currently offline. Ad Revenue share is coming soon!");
          setTimeout(() => setToastMessage(null), 3000);
        }
        break;
      case 'creator_fund':
        if (isProgramsOffline) {
          setToastMessage("Real-time Creator Fund validation is currently offline. Creator Fund is coming soon!");
          setTimeout(() => setToastMessage(null), 3000);
        }
        break;
    }
  };

  return (
    <div className="w-full h-full flex flex-col bg-black text-white overflow-hidden">
      <header className="px-4 pt-6 pb-4 sticky top-0 bg-skrim-surface-6/95 backdrop-blur-md z-40 border-b border-white/5">
        <div className="flex items-center justify-between">
          <button onClick={() => navigate(-1)} className="w-9 h-9 flex items-center justify-center rounded-full bg-white/5 text-white/60">
            <X className="w-5 h-5" />
          </button>
          <h1 className="text-sm font-bold tracking-widest uppercase">Monetization</h1>
          <div className="w-9" />
        </div>
      </header>

      <div className="flex-1 overflow-y-auto no-scrollbar p-4 pb-24 flex flex-col gap-6">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-center px-8">
            <div className="w-8 h-8 rounded-full border-4 border-t-transparent border-premium-gold animate-spin mb-4" />
            <p className="text-white/60 text-sm">Loading monetization parameters...</p>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-20 text-center px-8">
            <p className="text-red-400 font-medium mb-3">{error}</p>
            <button onClick={() => refresh()} className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white font-bold rounded-full text-xs">Try Again</button>
          </div>
        ) : (
          <>
            {/* Your earnings */}
        <div className="bg-gradient-to-br from-skrim-surface-2 to-[#111] rounded-2xl border border-premium-gold/20 p-5">
          <p className="text-[11px] text-gray-500 mb-1">Your earnings this period</p>
          <h2 className="text-3xl font-black bg-gradient-to-r from-premium-gold to-premium-gold-light bg-clip-text text-transparent mb-2">
            ₹{counter.toLocaleString()}
          </h2>
          <div className="flex items-center justify-between">
            {realEarnings?.trendPercent != null ? (
              <span className={`text-[11px] font-bold ${realEarnings.trendPercent >= 0 ? 'text-green-400' : 'text-red-400'}`}>{realEarnings.trendPercent >= 0 ? '▲' : '▼'} {Math.abs(realEarnings.trendPercent)}%</span>
            ) : <span className="text-[11px] text-gray-500">This month</span>}
            <button onClick={() => navigate('/creator')} className="text-[11px] font-bold text-neon-blue flex items-center gap-0.5">
              View full earnings <ChevronRight className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Ways to earn */}
        <div>
          <h3 className="text-xs font-bold uppercase text-gray-400 mb-3">Ways to Earn</h3>
          <div className="flex flex-col gap-3">
            {MONETIZATION_OPTIONS.map((opt, i) => (
              <motion.button
                key={opt.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.08 }}
                onClick={() => handleOptionTap(opt.id)}
                className={`w-full text-left rounded-2xl border p-4 flex items-center gap-3 ${
                  opt.active ? 'bg-skrim-surface border-green-500/20' : 'bg-skrim-surface border-white/5 opacity-85'
                }`}
              >
                <span className={`text-2xl ${opt.active ? '' : 'opacity-50'}`}>{opt.icon}</span>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-white text-sm">{opt.title}</p>
                  <p className="text-[11px] text-gray-500 leading-snug">{opt.description}</p>
                  {opt.id === 'paid_communities' ? (
                    <p className={`text-[11px] font-bold mt-1.5 flex items-center gap-1 ${managedPaidWorlds.length > 0 ? 'text-green-400' : 'text-gray-500'}`}>
                      {loadingPaidCommunities
                        ? '· Checking your Worlds…'
                        : managedPaidWorlds.length > 0
                          ? `✓ Active · ₹${Math.round((paidCommunitiesEarnedPaise ?? 0) / 100).toLocaleString()} earned`
                          : '○ No paid Worlds you manage yet'}
                    </p>
                  ) : (
                    <p className={`text-[11px] font-bold mt-1.5 flex items-center gap-1 ${opt.active ? 'text-green-400' : 'text-gray-500'}`}>
                      {opt.active ? `✓ Active · ₹${opt.earned.toLocaleString()} earned` : '○ Not set up'}
                    </p>
                  )}
                </div>
                <span
                  className={`shrink-0 text-[11px] font-bold px-3 py-1.5 rounded-lg ${
                    opt.id === 'paid_communities'
                      ? 'bg-white/5 text-white border border-white/10'
                      : opt.active
                      ? 'bg-neon-purple text-white'
                      : 'border border-white/15 text-white'
                  }`}
                >
                  {opt.id === 'paid_communities' ? 'Manage in Worlds →' : opt.active ? 'Manage →' : 'Set Up →'}
                </span>
              </motion.button>
            ))}
          </div>
        </div>

        {/* Platform Programs */}
        <div>
          <h3 className="text-xs font-bold uppercase text-gray-400 mb-3">Platform Programs</h3>
          <div className="flex flex-col gap-3">
            <motion.button
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
              onClick={() => handleOptionTap('ad_revenue')}
              className="w-full text-left rounded-2xl border p-4 flex items-center gap-3 bg-skrim-surface border-white/5 opacity-85"
            >
              <span className="text-2xl opacity-50">📢</span>
              <div className="flex-1 min-w-0">
                <p className="font-bold text-white text-sm">Ad Revenue Share</p>
                <p className="text-[11px] text-gray-500 leading-snug">Earn a share of revenue from overlay and banner ads served on your popular reels.</p>
                <p className="text-[11px] font-bold mt-1.5 flex items-center gap-1 text-gray-500">
                  {isProgramsOffline ? "○ Offline - Coming Soon" : "○ Not set up"}
                </p>
              </div>
              <span className="shrink-0 text-[11px] font-bold px-3 py-1.5 rounded-lg border border-white/15 text-white">
                Set Up →
              </span>
            </motion.button>

            <motion.button
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.48 }}
              onClick={() => handleOptionTap('creator_fund')}
              className="w-full text-left rounded-2xl border p-4 flex items-center gap-3 bg-skrim-surface border-white/5 opacity-85"
            >
              <span className="text-2xl opacity-50">💎</span>
              <div className="flex-1 min-w-0">
                <p className="font-bold text-white text-sm">Creator Fund</p>
                <p className="text-[11px] text-gray-500 leading-snug">Get rewarded directly from our platform pool for high engagement and viral posts.</p>
                <p className="text-[11px] font-bold mt-1.5 flex items-center gap-1 text-gray-500">
                  {isProgramsOffline ? "○ Offline - Coming Soon" : "○ Not set up"}
                </p>
              </div>
              <span className="shrink-0 text-[11px] font-bold px-3 py-1.5 rounded-lg border border-white/15 text-white">
                Set Up →
              </span>
            </motion.button>
          </div>
        </div>

        {/* Help card */}
        {activeCount < 3 && (
          <div className="bg-skrim-surface border-l-2 border-neon-purple rounded-xl p-4">
            <p className="text-[13px] text-gray-300 leading-snug mb-3">
              💡 New to monetization? Most creators start with Creator Tips — it takes 30 seconds to turn on.
            </p>
            <button onClick={() => navigate('/monetization/tips')} className="text-[12px] font-bold text-neon-purple">
              Turn on Tips →
            </button>
          </div>
        )}
          </>
        )}
      </div>

      <AnimatePresence>
        {worldPicker && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setWorldPicker(false)} className="fixed inset-0 z-[200] bg-black/70" />
            <motion.div
              initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed bottom-0 inset-x-0 z-[210] bg-skrim-surface-3 rounded-t-3xl border-t border-white/10 p-6 pb-safe-bottom"
            >
              <h3 className="text-lg font-bold text-white mb-4">Which world?</h3>
              <div className="flex flex-col gap-2">
                {managedPaidWorlds.map((w) => (
                  <button
                    key={w.id}
                    onClick={() => navigate(`/world/${w.id}/earnings`)}
                    className="w-full text-left bg-skrim-surface-4 rounded-xl border border-white/5 p-4 flex items-center justify-between"
                  >
                    <span className="font-semibold text-white text-sm">{w.name}</span>
                    <span className="text-[11px] text-gray-500">{(w as any).members?.toLocaleString?.() || ''} members</span>
                  </button>
                ))}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {worldsToast && (
        <div className="fixed bottom-24 inset-x-0 flex justify-center z-[300] pointer-events-none">
          <div className="bg-skrim-surface-2 border border-white/10 rounded-full px-4 py-2 text-xs font-bold text-white shadow-xl text-center max-w-[80%]">
            Create or manage a World to set up paid access
          </div>
        </div>
      )}

      {toastMessage && (
        <div className="fixed bottom-24 inset-x-0 flex justify-center z-[300] pointer-events-none">
          <div className="bg-skrim-surface-2 border border-red-500/30 rounded-2xl px-5 py-3 text-xs font-bold text-white shadow-2xl text-center max-w-[85%] leading-relaxed flex items-center gap-2">
            <span>⚠️</span>
            <span>{toastMessage}</span>
          </div>
        </div>
      )}
    </div>
  );
}
