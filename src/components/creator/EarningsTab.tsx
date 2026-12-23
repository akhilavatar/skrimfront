import { isAgeCheckError } from '../../lib/moneyAgeCheck';
import { AgeCheckNotice } from './AgeCheckNotice';
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronRight, Download, X } from 'lucide-react';
import { getPayoutMethod, savePayoutMethod } from '../../lib/identityExtrasApi';
import { useCountUp } from '../../hooks/useCountUp';
import { DonutChart } from './DonutChart';
import { getEarnings, type AnalyticsRange, type CreatorEarnings } from '../../lib/creatorAnalyticsApi';

function toApiRange(rangeLabel: string): AnalyticsRange {
  return rangeLabel === '30d' || rangeLabel === '90d' || rangeLabel === 'custom' ? '30d' : '7d';
}

function rupees(paise: number): number {
  return Math.round(paise / 100);
}

interface EarningsTabProps {
  onExploreMonetization: () => void;
  hasEarnings: boolean;
  rangeLabel: string;
}

export function EarningsTab({ onExploreMonetization, hasEarnings, rangeLabel }: EarningsTabProps) {
  // Your real payout UPI id (saved on the server).
  const [payoutUpi, setPayoutUpi] = useState<string | null>(null);
  useEffect(() => { getPayoutMethod().then(m => setPayoutUpi(m?.upiId ?? null)).catch(() => {}); }, []);
  const [payoutSheetOpen, setPayoutSheetOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [earnings, setEarnings] = useState<CreatorEarnings | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await getEarnings(toApiRange(rangeLabel));
        if (active) setEarnings(data);
      } catch (err) {
        console.warn('Creator earnings fetch failed:', err);
        if (active) setError("Couldn't load your earnings right now.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [rangeLabel]);

  const totalThisPeriod = earnings ? rupees(earnings.totalPaise) : 0;
  const counter = useCountUp(loading ? 0 : totalThisPeriod, 1000);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center text-center py-24 px-6">
        <div className="w-8 h-8 rounded-full border-2 border-white/20 border-t-premium-gold animate-spin mb-4" />
        <p className="text-sm text-gray-400 font-mono tracking-wider">Loading your earnings…</p>
      </div>
    );
  }

  if (error || !earnings) {
    return (
      <div className="p-6 text-center">
        <div className="bg-skrim-surface-2/40 border border-premium-gold/15 rounded-2xl p-8 max-w-sm mx-auto">
          <span className="text-4xl mb-3 block">💎</span>
          <h3 className="text-lg font-bold text-white mb-2">Creator Earnings</h3>
          <p className="text-xs text-gray-400 leading-relaxed">{error || "Couldn't load your earnings right now."}</p>
        </div>
      </div>
    );
  }

  if (!hasEarnings) {
    return (
      <div className="p-4">
        <div className="flex flex-col items-center justify-center text-center py-16 px-6">
          <span className="text-5xl mb-4">💰</span>
          <h3 className="text-lg font-bold text-white mb-1">No earnings yet</h3>
          <p className="text-sm text-gray-400 mb-6">Start monetizing your content to earn</p>
          <button onClick={onExploreMonetization} className="px-6 py-3 bg-gradient-to-r from-premium-gold to-premium-gold-light text-black font-bold rounded-xl text-sm">
            Explore Monetization →
          </button>
        </div>
      </div>
    );
  }

  const worldsRupees = rupees(earnings.worldsEarningsPaise);
  const coinTipsRupees = rupees(earnings.coinTipsPaise);
  const adRevenueRupees = rupees(earnings.adRevenuePaise);
  const rangeText = earnings.range === '7d' ? 'Last 7 days' : 'Last 30 days';

  // Creator round 3 (owner's pick): ways to earn that aren't built yet are
  // hidden until they work, instead of showing a ₹0 "coming soon" row.
  // A source with real money in it always shows.
  const breakdown = [
    { source: 'Worlds', emoji: '💎', color: '#D4AF37', amount: worldsRupees, note: null as string | null },
    { source: 'Coin Tips', emoji: '⭐', color: '#B026FF', amount: coinTipsRupees, note: earnings.notes.coinTips },
    { source: 'Ad Revenue', emoji: '📢', color: '#00A0FF', amount: adRevenueRupees, note: earnings.notes.adRevenue },
  ].filter((b) => !b.note || b.amount > 0);
  const totalForPct = Math.max(earnings.totalPaise, 1);
  const donutSegments = [
    { label: 'Worlds', value: (earnings.worldsEarningsPaise / totalForPct) * 100, color: '#D4AF37' },
    { label: 'Coin Tips', value: (earnings.coinTipsPaise / totalForPct) * 100, color: '#B026FF' },
    { label: 'Ad Revenue', value: (earnings.adRevenuePaise / totalForPct) * 100, color: '#00A0FF' },
  ].filter((d) => breakdown.some((b) => b.source === d.label));

  // A real statement of what's shown here, as a CSV file you can open in Excel/Sheets.
  const downloadStatement = () => {
    const rows = [
      ['SkrimChat earnings statement'],
      ['Period', rangeText],
      ['Generated', new Date().toLocaleString('en-IN')],
      [],
      ['Source', 'Amount (INR)'],
      ...breakdown.map(b => [b.source, String(b.amount)]),
      ['Total', String(breakdown.reduce((n, b) => n + b.amount, 0))],
    ];
    const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `skrimchat-earnings-${earnings.range}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="p-4 flex flex-col gap-6">
      {/* Total earnings — real (Worlds + Coin Tips + Ad Revenue, the last two honestly zero, see below) */}
      <div className="bg-gradient-to-br from-skrim-surface-2 to-[#111] rounded-2xl border border-premium-gold/20 p-6 text-center relative overflow-hidden">
        <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none text-8xl">💎</div>
        <h2 className="text-4xl font-black bg-gradient-to-r from-premium-gold to-premium-gold-light bg-clip-text text-transparent mb-1">
          ₹{counter.toLocaleString()}
        </h2>
        <p className="text-xs text-gray-400 mb-3">{rangeText}</p>
      </div>

      {/* Donut breakdown */}
      <div className="bg-skrim-surface rounded-2xl border border-white/5 p-4">
        <h3 className="text-xs font-bold uppercase text-gray-400 mb-4">Earnings Breakdown</h3>
        <div className="flex items-center gap-5">
          <DonutChart segments={donutSegments} size={120} />
          <div className="flex-1 flex flex-col gap-1.5">
            {breakdown.map((b) => (
              <div key={b.source} className="flex items-center gap-2 text-[12px]">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: b.color }} />
                <span className="text-gray-300 flex-1 truncate">{b.emoji} {b.source}</span>
                <span className="font-bold text-white">₹{b.amount.toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* By source list — real amounts; Coin Tips/Ad Revenue show a real ₹0 with an honest "coming soon" note rather than a fabricated percentage. */}
      <div>
        <h3 className="text-xs font-bold uppercase text-gray-400 mb-3">By Source</h3>
        <div className="flex flex-col gap-2">
          {breakdown.map((b) => (
            <div key={b.source} className="bg-skrim-surface rounded-2xl border border-white/5 p-4 flex items-start gap-3">
              <span className="text-xl">{b.emoji}</span>
              <div className="flex-1 text-left">
                <p className="text-sm font-semibold text-white">{b.source}</p>
                <p className="text-xs text-gray-400">{b.note ? 'Coming soon' : rangeText}</p>
                {b.note && <p className="text-xs text-gray-400 mt-1 leading-snug">{b.note}</p>}
              </div>
              <span className="font-bold text-premium-gold shrink-0">₹{b.amount.toLocaleString()}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Payout method — your real UPI id, saved on the server. */}
      <div className="bg-skrim-surface rounded-2xl border border-premium-gold/20 p-5">
        <div className="space-y-2.5 mb-4">
          {payoutUpi ? (
            <div className="flex justify-between text-sm">
              <span className="text-gray-400">Payouts go to:</span>
              {/* Medium round 10 (CRT-B08): the server sends the id already masked. */}
              <span className="text-white bg-skrim-bg px-2 py-0.5 rounded border border-white/10 text-[12px] font-mono">UPI {payoutUpi}</span>
            </div>
          ) : (
            <p className="text-sm text-gray-400">Add your UPI ID so we know where to send your money. Your earnings are recorded and will be paid out once payouts launch.</p>
          )}
        </div>
        <button onClick={() => setPayoutSheetOpen(true)} className="w-full py-3 bg-white/5 border border-white/10 text-white font-bold rounded-xl text-[13px]">
          {payoutUpi ? 'Change Payout Method →' : 'Add Payout Method →'}
        </button>
      </div>

      {/* Payout history — no payouts have been made yet. */}
      <div>
        <h3 className="text-xs font-bold uppercase text-gray-400 mb-3">Payout History</h3>
        <p className="text-sm text-gray-400">No payouts yet.</p>
      </div>

      {/* Earnings statement — a real CSV of the numbers above. */}
      <button
        onClick={downloadStatement}
        className="w-full py-3.5 bg-skrim-surface border border-white/10 text-white font-bold rounded-xl text-sm flex items-center justify-center gap-2"
      >
        <Download className="w-4 h-4" /> Download Earnings Statement (CSV)
      </button>

      {/* Monetization entry point */}
      <button
        onClick={onExploreMonetization}
        className="w-full bg-gradient-to-r from-neon-purple/20 to-neon-blue/10 border border-neon-purple/30 rounded-2xl p-4 flex items-center gap-3 text-left"
      >
        <span className="text-2xl">💰</span>
        <div className="flex-1">
          <p className="font-bold text-white text-sm">Explore Monetization</p>
          <p className="text-xs text-gray-400">Set up more ways to earn</p>
        </div>
        <ChevronRight className="w-5 h-5 text-white/40" />
      </button>

      <AnimatePresence>
        {payoutSheetOpen && (
          <PayoutSheet
            initialUpi=''
            onClose={() => setPayoutSheetOpen(false)}
            onSaved={(upi) => { setPayoutUpi(upi); setPayoutSheetOpen(false); setToast('Payout method saved'); setTimeout(() => setToast(null), 2500); }}
          />
        )}
      </AnimatePresence>

      {toast && (
        <div className="fixed bottom-24 inset-x-0 flex justify-center z-[300] pointer-events-none">
          <div className="bg-skrim-surface-2 border border-white/10 rounded-full px-4 py-2 text-xs font-bold text-white shadow-xl">{toast}</div>
        </div>
      )}
    </div>
  );
}

function PayoutSheet({ initialUpi, onClose, onSaved }: { initialUpi: string; onClose: () => void; onSaved: (upi: string) => void }) {
  const [upiId, setUpiId] = useState(initialUpi);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [needsAge, setNeedsAge] = useState(false);

  const save = async () => {
    setErr(null);
    setNeedsAge(false);
    setSaving(true);
    try {
      const m = await savePayoutMethod(upiId.trim());
      onSaved(m.upiId);
    } catch (e: any) {
      setErr(e?.message || "Couldn't save. Please try again.");
      setNeedsAge(isAgeCheckError(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 z-[200] bg-black/70" />
      <motion.div
        initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', damping: 25, stiffness: 200 }}
        className="sheet-panel w-full fixed bottom-0 inset-x-0 z-[210] bg-skrim-surface-3 rounded-t-3xl border-t border-white/10 p-6 pb-safe-bottom"
      >
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-lg font-bold text-white">Payout Method</h3>
          <button onClick={onClose} aria-label="Close" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center text-white/40">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2 mb-6">
          <label className="text-[15px] font-bold text-white">📱 UPI ID</label>
          <input
            value={upiId} onChange={(e) => setUpiId(e.target.value)} placeholder="yourname@bank"
            autoCapitalize="none" autoCorrect="off"
            className="w-full bg-skrim-bg border border-white/20 rounded-lg px-3 py-2.5 text-sm text-white outline-none focus:border-premium-gold"
          />
          <p className="text-xs text-gray-400">Payouts are sent by UPI only.</p>
          {err && (needsAge ? <AgeCheckNotice message={err} /> : <p className="text-xs text-red-400">{err}</p>)}
        </div>

        <button onClick={save} disabled={saving || !upiId.trim()} className="w-full py-4 rounded-xl font-bold text-black bg-gradient-to-r from-premium-gold to-premium-gold-light text-sm disabled:opacity-50">
          {saving ? 'Saving…' : 'Save Payout Method'}
        </button>
      </motion.div>
    </>
  );
}
