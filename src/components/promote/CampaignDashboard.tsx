import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronLeft, ChevronDown } from 'lucide-react';
import { listCampaigns, pauseCampaign, resumeCampaign, getCampaignStats, AdCampaignRow, AdCampaignStatus, CampaignStats, PromoteApiError } from '../../lib/promoteApi';
import { last7Days, sparkPoints, undoAction, UNDO_MS } from '../../lib/promote/round11';
import { STATUS_META, campaignLocationLabel, campaignTotalRupees, campaignDayProgress, campaignFormatLabel } from './campaignDisplay';

type FilterTab = 'all' | AdCampaignStatus;

const FILTER_TABS: FilterTab[] = ['all', 'active', 'pending_start', 'pending_payment', 'paused', 'completed'];

interface CampaignDashboardProps {
  onBack: () => void;
  onCreateAd: () => void;
  onEditResubmit: (campaign: AdCampaignRow) => void;
  onFinishPayment: (campaign: AdCampaignRow) => void;
  justLaunchedId: string | null;
}

// Medium round 10 (PRO-B09): readable dates instead of raw yyyy-mm-dd.
function formatAdDate(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

const PAID_STATUSES: AdCampaignStatus[] = ['pending_start', 'active', 'paused', 'completed'];

export function CampaignDashboard({ onBack, onCreateAd, onEditResubmit, onFinishPayment, justLaunchedId }: CampaignDashboardProps) {
  const [campaigns, setCampaigns] = useState<AdCampaignRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterTab>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  // Round 11 (COI-I06): a pause or resume can be undone for 5 seconds.
  const [undoFor, setUndoFor] = useState<AdCampaignRow | null>(null);
  const toastTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = (text: string, ms: number, undo: AdCampaignRow | null = null) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(text);
    setUndoFor(undo);
    toastTimer.current = setTimeout(() => { setToast(null); setUndoFor(null); }, ms);
  };
  const [busyId, setBusyId] = useState<string | null>(null);

  // Medium round 10 (PRO-B09): only ads that were actually paid for count.
  const paidCampaigns = campaigns.filter((c) => PAID_STATUSES.includes(c.status));
  const totalSpentRupees = paidCampaigns.reduce((sum, c) => sum + campaignTotalRupees(c), 0);

  const loadDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listCampaigns();
      setCampaigns(res);
    } catch (err: any) {
      setError(err instanceof PromoteApiError ? err.message : 'Could not load your campaigns.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await listCampaigns();
        if (active) setCampaigns(res);
      } catch (err: any) {
        if (active) setError(err instanceof PromoteApiError ? err.message : 'Could not load your campaigns.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  const filtered = campaigns.filter((c) => filter === 'all' || c.status === filter);

  const togglePause = async (c: AdCampaignRow, isUndo = false) => {
    setBusyId(c.id);
    try {
      const updated = c.status === 'active' ? await pauseCampaign(c.id) : await resumeCampaign(c.id);
      setCampaigns((prev) => prev.map((camp) => (camp.id === c.id ? updated : camp)));
      const words = `Campaign ${updated.status === 'paused' ? 'paused' : 'resumed'}`;
      if (isUndo || !undoAction(updated.status)) showToast(words, 2000);
      else showToast(words, UNDO_MS, updated);
    } catch (err: any) {
      showToast(err instanceof PromoteApiError ? err.message : 'Could not update this campaign.', 2500);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="w-full h-full flex flex-col bg-black text-white">
      <header className="px-4 pt-6 pb-4 sticky top-0 bg-skrim-surface-6/95 backdrop-blur-md z-40 border-b border-white/5">
        <div className="flex items-center justify-between mb-4">
          <button aria-label="Back" onClick={onBack} className="w-11 h-11 flex items-center justify-center rounded-full bg-white/5 text-white/60">
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h1 className="text-sm font-bold tracking-widest uppercase">Campaign Dashboard</h1>
          <button onClick={onCreateAd} className="min-h-[44px] min-w-[44px] px-2 text-xs font-bold text-neon-purple">+ New Ad</button>
        </div>

        <div className="bg-skrim-surface rounded-2xl border border-white/5 p-4 mb-3">
          <p className="text-[11px] text-gray-500 mb-1">Total spent (paid ads)</p>
          <p className="text-2xl font-bold text-white mb-2">₹{totalSpentRupees.toLocaleString()}</p>
          <p className="text-[11px] text-gray-500">{paidCampaigns.length} paid of {campaigns.length} campaign{campaigns.length === 1 ? '' : 's'}</p>
        </div>

        <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 pr-8">
          {FILTER_TABS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3.5 min-h-[36px] rounded-full text-xs font-bold capitalize whitespace-nowrap shrink-0 ${filter === f ? 'bg-neon-purple text-white' : 'bg-skrim-surface text-gray-400'}`}
            >
              {f === 'all' ? 'All' : f === 'pending_payment' ? 'Unpaid' : f === 'pending_start' ? 'Starting soon' : f.replace('_', ' ')}
            </button>
          ))}
        </div>
      </header>

      <div className="flex-1 overflow-y-auto no-scrollbar p-4 pb-24">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="w-8 h-8 rounded-full border-2 border-white/20 border-t-neon-purple animate-spin mb-4" />
            <p className="text-xs text-gray-500 font-mono tracking-wider">LOADING CAMPAIGNS...</p>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <p className="text-red-400 font-bold mb-2">Couldn't load campaigns</p>
            <p className="text-white/60 text-xs mb-4">{error}</p>
            <button onClick={loadDashboard} className="px-4 py-2 bg-neon-purple text-white font-bold rounded-xl text-xs">Retry</button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-center py-20">
            <span className="text-5xl mb-4">📣</span>
            <h3 className="text-lg font-bold text-white mb-1">No campaigns yet</h3>
            <button onClick={onCreateAd} className="mt-5 px-6 py-3 bg-neon-purple text-white font-bold rounded-xl text-sm">+ Create Ad</button>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {filtered.map((c) => (
              <CampaignCard
                key={c.id}
                campaign={c}
                expanded={expandedId === c.id}
                onToggle={() => setExpandedId(expandedId === c.id ? null : c.id)}
                onTogglePause={() => togglePause(c)}
                onRunAgain={() => onEditResubmit(c)}
                onFinishPayment={() => onFinishPayment(c)}
                busy={busyId === c.id}
                justLaunched={justLaunchedId === c.id}
              />
            ))}
          </div>
        )}
      </div>

      {toast && (
        <div className="fixed bottom-24 inset-x-0 flex justify-center z-[300] pointer-events-none" role="status" aria-live="polite">
          <div className="bg-skrim-surface-2 border border-white/10 rounded-full pl-4 pr-2 py-1 text-xs font-bold text-white shadow-xl flex items-center gap-2 pointer-events-auto">
            {toast}
            {undoFor && (
              <button onClick={() => { const c = undoFor; setUndoFor(null); void togglePause(c, true); }} className="min-h-[36px] px-3 rounded-full bg-white/10 text-neon-blue" data-testid="promote-undo">Undo</button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function CampaignCard({
  campaign: c, expanded, onToggle, onTogglePause, onRunAgain, onFinishPayment, busy, justLaunched,
}: {
  campaign: AdCampaignRow; expanded: boolean; onToggle: () => void; onTogglePause: () => void;
  onRunAgain: () => void; onFinishPayment: () => void;
  busy: boolean; justLaunched: boolean;
}) {
  // Medium round 10 (PRO-B08): real impressions and clicks, loaded when
  // the details are opened.
  const [stats, setStats] = useState<CampaignStats | null>(null);
  const [statsError, setStatsError] = useState<string | null>(null);
  const hasRun = c.status === 'active' || c.status === 'paused' || c.status === 'completed';
  useEffect(() => {
    if (!expanded || !hasRun || stats) return;
    let active = true;
    setStatsError(null);
    getCampaignStats(c.id)
      .then((s) => { if (active) setStats(s); })
      .catch((err) => { if (active) setStatsError(err instanceof PromoteApiError ? err.message : "Couldn't load this ad's numbers."); });
    return () => { active = false; };
  }, [expanded, hasRun, c.id, stats]);
  const [pulseCount, setPulseCount] = useState(justLaunched ? 3 : 0);

  useEffect(() => {
    if (pulseCount > 0) {
      const t = setTimeout(() => setPulseCount((p) => p - 1), 500);
      return () => clearTimeout(t);
    }
  }, [pulseCount]);

  const badge = STATUS_META[c.status];
  const { daysTotal, daysElapsed, daysLeft } = campaignDayProgress(c);
  const daysPct = daysTotal > 0 ? Math.min(100, (daysElapsed / daysTotal) * 100) : 0;
  const canToggle = c.status === 'active' || c.status === 'paused';

  return (
    <motion.div
      animate={pulseCount > 0 ? { boxShadow: ['0 0 0 0 rgba(176,38,255,0)', '0 0 0 4px rgba(176,38,255,0.6)', '0 0 0 0 rgba(176,38,255,0)'] } : {}}
      transition={{ duration: 0.5 }}
      className="bg-skrim-surface rounded-2xl border border-white/5 overflow-hidden"
    >
      <div className="p-4 flex gap-3">
        <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-neon-purple/30 to-neon-blue/20 flex items-center justify-center text-2xl shrink-0">📣</div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2 mb-1">
            <p className="text-sm font-semibold text-white truncate">{campaignFormatLabel(c)} Ad</p>
            {canToggle && (
              <button
                onClick={onTogglePause}
                disabled={busy}
                className="text-xs font-bold px-3 min-h-[44px] rounded-full bg-white/5 text-white shrink-0 disabled:opacity-40"
              >
                {busy ? '…' : c.status === 'active' ? '⏸ Pause' : '▶ Resume'}
              </button>
            )}
          </div>
          <p className="text-[10px] text-gray-500 mb-1.5">{campaignLocationLabel(c)}</p>
          <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${badge.className}`}>
            {badge.dot && <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />}
            {badge.label}
          </span>
        </div>
      </div>

      <div className="px-4 pb-3">
        <div className="grid grid-cols-3 gap-2 text-center mb-2">
          <MetricMini label="Total Cost" value={`₹${campaignTotalRupees(c).toLocaleString()}`} />
          <MetricMini label="Duration" value={`${c.durationDays}d`} />
          <MetricMini label="Freq. Cap" value={`${c.frequencyCapPerDay}x/day`} />
        </div>
        {(c.status === 'active' || c.status === 'paused' || c.status === 'completed') && (
          <>
            <div className="h-1.5 bg-white/5 rounded-full overflow-hidden mb-1.5">
              <div className="h-full bg-neon-purple rounded-full" style={{ width: `${daysPct}%` }} />
            </div>
            <p className="text-[10px] text-gray-500">
              {c.status === 'active' && `${daysLeft} day${daysLeft === 1 ? '' : 's'} left`}
              {c.status === 'paused' && 'Paused'}
              {c.status === 'completed' && 'Ended'}
            </p>
          </>
        )}
      </div>

      <button onClick={onToggle} className="w-full py-2 text-[11px] font-bold text-neon-blue border-t border-white/5 flex items-center justify-center gap-1">
        View Details <ChevronDown className={`w-3 h-3 transition-transform ${expanded ? 'rotate-180' : ''}`} />
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden border-t border-white/5">
            <div className="p-4 flex flex-col gap-3 text-[12px]">
              <Row label="Format" value={campaignFormatLabel(c)} />
              <Row label="Goal" value={c.goal.charAt(0).toUpperCase() + c.goal.slice(1)} />
              <Row label="Reach" value={`${campaignLocationLabel(c)} · ${c.ageMin}-${c.ageMax}`} />
              <Row label="Device" value={c.deviceTarget === 'all' ? 'All devices' : c.deviceTarget === 'ios' ? 'iOS' : 'Android'} />
              <Row label="Dates" value={`${formatAdDate(c.startDate)} to ${formatAdDate(c.endDate)}`} />
              {c.destinationValue && <Row label="Destination" value={c.destinationValue} />}
              {hasRun && (
                stats ? (
                  <div className="bg-white/5 rounded-xl px-3 py-2 mt-1">
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <MetricMini label="Seen" value={stats.totalImpressions.toLocaleString()} />
                      <MetricMini label="Clicks" value={stats.totalClicks.toLocaleString()} />
                      <MetricMini label="Click rate" value={`${stats.ctrPercent}%`} />
                    </div>
                    {/* Round 11 (COI-I04): views over the last 7 days. */}
                    <SevenDaySpark perDay={stats.perDay} />
                  </div>
                ) : (
                  <div className="bg-white/5 rounded-xl px-3 py-2 text-[11px] text-gray-500 mt-1">
                    {statsError ? statsError : 'Loading views and clicks…'}
                  </div>
                )
              )}
              {c.status === 'pending_payment' && (
                <button onClick={onFinishPayment} className="min-h-[44px] rounded-xl bg-neon-purple text-white text-xs font-bold">Finish payment</button>
              )}
              {(c.status === 'completed' || c.status === 'cancelled') && (
                <button onClick={onRunAgain} className="min-h-[44px] rounded-xl bg-white/10 text-white text-xs font-bold">Run this ad again</button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function SevenDaySpark({ perDay }: { perDay: CampaignStats['perDay'] }) {
  const days = last7Days(perDay || []);
  const views = days.map((d) => d.impressions);
  const total = views.reduce((a, b) => a + b, 0);
  return (
    <div className="mt-2" data-testid="promote-spark">
      <div className="flex justify-between text-[9px] text-gray-500 uppercase mb-1"><span>Last 7 days</span><span>{total.toLocaleString()} views</span></div>
      <svg viewBox="0 0 140 32" className="w-full h-8" role="img" aria-label={`Views each day for the last 7 days: ${views.join(', ')}`}>
        <polyline points={sparkPoints(views, 140, 30)} fill="none" stroke="currentColor" strokeWidth="2" className="text-neon-purple" transform="translate(0,1)" />
      </svg>
    </div>
  );
}

function MetricMini({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col">
      <span className="text-[13px] font-bold text-white">{value}</span>
      <span className="text-[8px] text-gray-500 uppercase leading-tight">{label}</span>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-gray-500 shrink-0">{label}</span>
      <span className="text-white text-right">{value}</span>
    </div>
  );
}
