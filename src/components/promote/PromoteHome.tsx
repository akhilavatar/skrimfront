import React, { useState, useEffect } from 'react';
import { Megaphone, ChevronRight } from 'lucide-react';
import { listCampaigns, pauseCampaign, resumeCampaign, AdCampaignRow, PromoteApiError } from '../../lib/promoteApi';
import { undoAction, UNDO_MS } from '../../lib/promote/round11';
import { STATUS_META, campaignLocationLabel, campaignTotalRupees } from './campaignDisplay';

interface PromoteHomeProps {
  onCreateAd: () => void;
  onViewCampaignDashboard: () => void;
  onFinishPayment?: (c: AdCampaignRow) => void;
}

export function PromoteHome({ onCreateAd, onViewCampaignDashboard, onFinishPayment }: PromoteHomeProps) {
  const [campaigns, setCampaigns] = useState<AdCampaignRow[]>([]);
  // Round 11 (COI-I06): one-tap pause / resume, with 5 seconds to undo.
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; undo: AdCampaignRow | null } | null>(null);
  const toastTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const toggle = async (c: AdCampaignRow, isUndo = false) => {
    setBusyId(c.id);
    try {
      const updated = c.status === 'active' ? await pauseCampaign(c.id) : await resumeCampaign(c.id);
      setCampaigns((prev) => prev.map((x) => (x.id === c.id ? updated : x)));
      if (toastTimer.current) clearTimeout(toastTimer.current);
      setToast({ text: updated.status === 'paused' ? 'Ad paused' : 'Ad running again', undo: !isUndo && undoAction(updated.status) ? updated : null });
      toastTimer.current = setTimeout(() => setToast(null), isUndo ? 2000 : UNDO_MS);
    } catch (err: any) {
      setToast({ text: err instanceof PromoteApiError ? err.message : "Couldn't change this ad.", undo: null });
      toastTimer.current = setTimeout(() => setToast(null), 2500);
    } finally {
      setBusyId(null);
    }
  };
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const fetchCampaigns = async () => {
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
    };
    fetchCampaigns();
    return () => { active = false; };
  }, []);

  const activeCampaigns = campaigns.filter((c) => c.status === 'active' || c.status === 'pending_start' || c.status === 'paused');
  // Medium round 10 (PRO-B05): ads whose payment didn't finish get their
  // own list with a way to pay, instead of disappearing.
  const unpaidCampaigns = campaigns.filter((c) => c.status === 'pending_payment');

  if (loading) {
    return (
      <div className="p-8 flex flex-col items-center justify-center">
        <div className="w-6 h-6 rounded-full border-2 border-white/20 border-t-neon-blue animate-spin mb-3" />
        <p className="text-xs text-gray-500 font-mono">LOADING AD MANAGER...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-8 text-center">
        <p className="text-red-400 text-sm mb-3">{error}</p>
        <button onClick={() => window.location.reload()} className="px-3 py-1.5 bg-neon-purple text-white rounded-lg text-xs">Retry</button>
      </div>
    );
  }

  return (
    <div className="p-4 flex flex-col gap-6">
      {/* Hero */}
      <div className="bg-gradient-to-br from-neon-purple/20 to-transparent rounded-2xl border border-neon-purple/30 p-5">
        <span className="text-3xl mb-3 block">📣</span>
        <h2 className="text-lg font-bold text-white mb-1">Reach thousands of new people</h2>
        <p className="text-[13px] text-gray-400 mb-4">Promote your best content to a targeted audience and grow faster.</p>
        <button onClick={onCreateAd} className="px-5 py-2.5 bg-neon-purple text-white font-bold rounded-xl text-sm shadow-neon-purple">
          + Create Ad
        </button>
      </div>

      {/* Active campaigns — real, from GET /ad-campaigns. No ad-serving/
          analytics system exists in this backend, so there's no real
          impressions/spend to show here — only real status, targeting,
          and cost. */}
      {unpaidCampaigns.length > 0 && (
        <div>
          <h3 className="text-xs font-bold uppercase text-amber-300 mb-3">Payment not finished ({unpaidCampaigns.length})</h3>
          <div className="flex flex-col gap-2">
            {unpaidCampaigns.map((c) => (
              <div key={c.id} className="bg-skrim-surface rounded-2xl border border-amber-400/20 p-3 flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-white truncate capitalize">{c.format} Ad</p>
                  <p className="text-[11px] text-gray-400">₹{campaignTotalRupees(c).toLocaleString()} · {c.durationDays}d · not running until paid</p>
                </div>
                {onFinishPayment && (
                  <button onClick={() => onFinishPayment(c)} className="min-h-[44px] px-3 rounded-xl bg-neon-purple text-white text-xs font-bold shrink-0">Finish payment</button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {(activeCampaigns.length > 0 || campaigns.length > 0) && (
        <div>
          {activeCampaigns.length > 0 && (
          <h3 className="text-xs font-bold uppercase text-gray-400 mb-3">Your Campaigns ({activeCampaigns.length})</h3>
          )}
          <div className="flex flex-col gap-2 mb-3">
            {activeCampaigns.map((c) => {
              const meta = STATUS_META[c.status];
              return (
                <div key={c.id} className="bg-skrim-surface rounded-2xl border border-white/5 p-3 flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-neon-purple/30 to-neon-blue/20 flex items-center justify-center text-xl shrink-0">📣</div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-white truncate capitalize">{c.format} Ad</p>
                    <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                      <span className={`text-[10px] font-bold flex items-center gap-1 ${meta.className.split(' ')[0]}`}>
                        {meta.dot && <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />}
                        {meta.label}
                      </span>
                      <span className="text-[10px] text-gray-500">{campaignLocationLabel(c)}</span>
                      <span className="text-[10px] text-gray-500">₹{campaignTotalRupees(c).toLocaleString()} · {c.durationDays}d</span>
                    </div>
                  </div>
                  {(c.status === 'active' || c.status === 'paused') && (
                    <button onClick={() => void toggle(c)} disabled={busyId === c.id} aria-label={c.status === 'active' ? 'Pause this ad' : 'Resume this ad'}
                      className="min-h-[44px] px-3 rounded-full bg-white/5 text-white text-xs font-bold shrink-0 disabled:opacity-40">
                      {busyId === c.id ? '…' : c.status === 'active' ? '⏸ Pause' : '▶ Resume'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          <button onClick={onViewCampaignDashboard} className="w-full py-3 bg-skrim-surface border border-white/10 text-white font-bold rounded-xl text-sm flex items-center justify-center gap-1">
            View Campaign Dashboard <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-24 inset-x-0 flex justify-center z-[300] pointer-events-none" role="status" aria-live="polite">
          <div className="bg-skrim-surface-2 border border-white/10 rounded-full pl-4 pr-2 py-1 text-xs font-bold text-white shadow-xl flex items-center gap-2 pointer-events-auto">
            {toast.text}
            {toast.undo && <button onClick={() => { const c = toast.undo!; setToast(null); void toggle(c, true); }} className="min-h-[36px] px-3 rounded-full bg-white/10 text-neon-blue">Undo</button>}
          </div>
        </div>
      )}

      {/* Why promote */}
      <div>
        <h3 className="text-xs font-bold uppercase text-gray-400 mb-3">Why Promote</h3>
        <div className="flex flex-col gap-2">
          {[
            'Get discovered by people who don\u2019t follow you yet',
            'Target by location, age, and device',
            'Track impressions, clicks, and spend in real time',
          ].map((text, i) => (
            <div key={i} className="bg-skrim-surface border-l-2 border-neon-purple rounded-xl p-3 flex gap-2 items-start">
              <span className="shrink-0">💡</span>
              <p className="text-[13px] text-gray-300 leading-snug">{text}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
