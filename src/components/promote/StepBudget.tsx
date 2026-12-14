import React from 'react';
import { AdDraft, USER_CONTENT, SCOPE_LABELS, SCOPE_PRICE_PER_DAY, computeAdCost } from '../../lib/mock/monetizationMockData';
import { AdCost } from '../../lib/promoteApi';
import { DatePicker } from '../ui/SkrimDatePicker';

const DURATION_CHIPS = [1, 3, 7, 14];

interface StepBudgetProps {
  draft: AdDraft;
  onChange: (patch: Partial<AdDraft>) => void;
  /** Real, server-computed cost for the currently selected scope+duration — POST /promote/calculate-cost. Null while loading the very first time. */
  cost: AdCost | null;
  costLoading: boolean;
  costError: string | null;
  onRetryCost: () => void;
}

function addDays(days: number) {
  const start = new Date();
  const end = new Date();
  end.setDate(end.getDate() + days);
  const fmt = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  return { start: fmt(start), end: fmt(end) };
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function isoPlusDays(iso: string, days: number) {
  const d = new Date(iso);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function diffDaysIso(startIso: string, endIso: string) {
  const start = new Date(startIso);
  const end = new Date(endIso);
  const diff = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(1, diff);
}

export function StepBudget({ draft, onChange, cost, costLoading, costError, onRetryCost }: StepBudgetProps) {
  const selectedContent = USER_CONTENT.find((c) => c.id === draft.creativeId);

  const scope = draft.targeting.scope;
  const duration = draft.duration || 1;
  const pricePerDay = SCOPE_PRICE_PER_DAY[scope];

  // Real, authoritative amounts once the server has computed them (rupees, from paise).
  const baseRupees = cost ? Math.round(cost.basCostPaise / 100) : null;
  const gstRupees = cost ? Math.round(cost.gstPaise / 100) : null;
  const totalRupees = cost ? Math.round(cost.totalPaise / 100) : null;

  const dates = duration > 0 ? addDays(duration) : null;

  return (
    <div className="flex flex-col gap-5">
      <h2 className="text-lg font-bold text-white">Set your duration</h2>
      <p className="text-[11px] text-gray-500 -mt-3">
        Flat ₹{pricePerDay}/day for {SCOPE_LABELS[scope]} reach — no bidding, no cost-per-click, no cost-per-view.
      </p>

      {/* Duration */}
      <div>
        <label className="text-[11px] font-bold text-gray-400 uppercase mb-2 block">Run for</label>
        <div className="flex gap-2 flex-wrap">
          {DURATION_CHIPS.map((d) => (
            <button
              key={d}
              onClick={() => onChange({ duration: d })}
              className={`flex flex-col items-center px-4 py-2.5 rounded-xl text-xs font-bold min-w-[64px] ${draft.duration === d ? 'bg-neon-purple text-white' : 'bg-skrim-surface text-gray-400'}`}
            >
              <span>{d} day{d > 1 ? 's' : ''}</span>
              <span className={`text-[10px] font-normal ${draft.duration === d ? 'text-white/80' : 'text-gray-500'}`}>₹{computeAdCost(scope, d).toLocaleString()}</span>
            </button>
          ))}
        </div>
        {dates && (
          <p className="text-[11px] text-gray-500 mt-2">Runs: {dates.start} → {dates.end}</p>
        )}

        {/* Exact start/end dates — an alternative to the quick day chips above */}
        <div className="flex gap-2 mt-3">
          <div className="flex-1">
            <label className="text-[10px] font-bold text-gray-500 uppercase mb-1 block">Start date</label>
            <DatePicker
              label="Start date"
              min={todayIso()}
              value={draft.startDate || todayIso()}
              onChange={(start) => {
                const end = draft.endDate && draft.endDate > start ? draft.endDate : isoPlusDays(start, duration);
                onChange({ startDate: start, endDate: end, duration: diffDaysIso(start, end) });
              }}
              className="w-full bg-skrim-surface border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white outline-none focus:border-neon-purple/50"
            />
          </div>
          <div className="flex-1">
            <label className="text-[10px] font-bold text-gray-500 uppercase mb-1 block">End date</label>
            <DatePicker
              label="End date"
              min={draft.startDate || todayIso()}
              value={draft.endDate || isoPlusDays(draft.startDate || todayIso(), duration)}
              onChange={(end) => {
                const start = draft.startDate || todayIso();
                onChange({ startDate: start, endDate: end, duration: diffDaysIso(start, end) });
              }}
              className="w-full bg-skrim-surface border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white outline-none focus:border-neon-purple/50"
            />
          </div>
        </div>
      </div>

      {/* Cost breakdown — real, server-computed (POST /promote/calculate-cost) */}
      <div className="bg-skrim-surface rounded-2xl border border-white/5 p-4">
        <h3 className="text-xs font-bold uppercase text-gray-400 mb-3">Cost Breakdown</h3>
        {costError ? (
          <div className="flex items-center justify-between gap-2">
            <p className="text-red-400 text-sm">{costError}</p>
            <button onClick={onRetryCost} className="shrink-0 px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white font-bold rounded-lg text-[11px]">Retry</button>
          </div>
        ) : !cost ? (
          <div className="flex items-center gap-2 py-1">
            <div className="w-4 h-4 rounded-full border-2 border-white/20 border-t-neon-purple animate-spin" />
            <span className="text-[11px] text-gray-500">Calculating real cost…</span>
          </div>
        ) : (
          <div className={`transition-opacity ${costLoading ? 'opacity-50' : 'opacity-100'}`}>
            <div className="flex justify-between text-sm mb-2">
              <span className="text-gray-400">{SCOPE_LABELS[scope]} · {duration} day{duration > 1 ? 's' : ''}</span>
              <span className="font-bold text-white">₹{baseRupees!.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-sm mb-2">
              <span className="text-gray-400">GST ({cost.gstPercent}%)</span>
              <span className="font-bold text-white">₹{gstRupees!.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-sm pt-2 border-t border-white/10">
              <span className="text-gray-300 font-bold">Total</span>
              <span className="font-bold text-premium-gold">₹{totalRupees!.toLocaleString()}</span>
            </div>
          </div>
        )}
        <p className="text-[10px] text-gray-500 pt-3 mt-1 border-t border-white/10">
          One-time flat fee for the area and duration you picked. Your ad is shown to people in this reach — not billed per click or per view. Choose UPI, Card, or Skrim Coins on the next screen.
        </p>
      </div>

      {/* Ad summary */}
      <div className="bg-skrim-surface rounded-2xl border border-white/5 p-4">
        <h3 className="text-xs font-bold uppercase text-gray-400 mb-3">Ad Summary</h3>
        <div className="flex flex-col gap-2 text-[12px]">
          <Row label="Format" value={draft.format ? draft.format.charAt(0).toUpperCase() + draft.format.slice(1) : '—'} />
          <Row label="Creative" value={selectedContent?.title || '—'} />
          <Row label="Reach" value={`${SCOPE_LABELS[scope]}${draft.targeting.city ? ` · ${draft.targeting.city}` : ''}${draft.targeting.state ? ` · ${draft.targeting.state}` : ''} · ${draft.targeting.ageMin}-${draft.targeting.ageMax}`} />
          <Row label="Device" value={draft.targeting.device === 'all' ? 'All devices' : draft.targeting.device === 'ios' ? 'iOS' : 'Android'} />
          <Row label="Frequency cap" value={`${draft.targeting.frequencyCap}x / person / day`} />
          <Row label="Goal" value={draft.goal.charAt(0).toUpperCase() + draft.goal.slice(1)} />
          {draft.destinationValue && <Row label="Destination" value={draft.destinationValue} />}
        </div>
      </div>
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
