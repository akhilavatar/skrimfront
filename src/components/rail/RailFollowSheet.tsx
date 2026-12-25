/**
 * Skrim Rail round 9 — follow a train run: pick your station and when to be
 * told (running late by N minutes, N stops from your station). The alerts
 * arrive as SkrimChat notifications (and pushes, where they're turned on).
 */
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { addWatch, deleteWatch, RailApiError, updateWatch, type StopRow, type Watch } from '../../lib/railApi';
import { useT } from '../../lib/rail/i18n';

const LATE_CHOICES = [0, 10, 15, 30, 60];
const NEAR_CHOICES = [0, 1, 2, 3, 5];

export function RailFollowSheet({ open, onClose, trainNumber, runDate, stops, watch, onChange }: {
  open: boolean;
  onClose: () => void;
  trainNumber: string;
  runDate?: string;
  stops: StopRow[];
  watch: Watch | null;
  onChange: (w: Watch | null) => void;
}) {
  const { t } = useT();
  const [dest, setDest] = useState('');
  const [late, setLate] = useState(15);
  const [near, setNear] = useState(2);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setDest(watch?.destCode ?? stops[stops.length - 1]?.code ?? '');
    setLate(watch?.lateAlertMin ?? 15);
    setNear(watch?.nearStops ?? 2);
    setErr(null);
  }, [open, watch, stops]);
  if (!open) return null;

  const save = async () => {
    setBusy(true);
    setErr(null);
    try {
      const w = watch && watch.destCode === dest
        ? await updateWatch(watch.id, { lateAlertMin: late, nearStops: near })
        : await addWatch({ trainNumber, runDate: watch?.runDate ?? runDate, destCode: dest || undefined, lateAlertMin: late, nearStops: near });
      onChange(w);
      onClose();
    } catch (e) {
      setErr(e instanceof RailApiError ? e.message : t('loadFailed'));
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!watch) return;
    setBusy(true);
    try {
      await deleteWatch(watch.id);
      onChange(null);
      onClose();
    } catch (e) {
      setErr(e instanceof RailApiError ? e.message : t('loadFailed'));
    } finally {
      setBusy(false);
    }
  };

  const chip = (active: boolean) => `min-h-10 px-3 rounded-full text-sm font-bold ${active ? 'bg-neon-blue text-black' : 'bg-white/10 text-white'}`;
  return createPortal(
    <div className="fixed inset-0 z-[80] bg-black/70 flex items-end sm:items-center justify-center" role="dialog" aria-modal="true" aria-labelledby="rail-follow-title" onClick={onClose}>
      <div className="w-full sm:max-w-md max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-neutral-950 border border-white/10 p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]" onClick={(e) => e.stopPropagation()}>
        <h2 id="rail-follow-title" className="text-lg font-black text-white">{t('followTitle', { n: trainNumber })}</h2>
        <p className="mt-2 text-sm text-white/70">{t('followLine')}</p>
        <label className="mt-4 flex flex-col gap-1 text-xs text-white/60">
          {t('myStation')}
          <select value={dest} onChange={(e) => setDest(e.target.value)} className="min-h-11 rounded-xl bg-white/10 text-white text-sm px-2">
            {stops.slice(1).map((s) => <option key={s.seq} value={s.code}>{s.name}</option>)}
          </select>
        </label>
        <fieldset className="mt-4">
          <legend className="text-xs text-white/60 mb-2">{t('lateWhen')}</legend>
          <div className="flex flex-wrap gap-2">
            {LATE_CHOICES.map((m) => <button key={m} type="button" aria-pressed={late === m} onClick={() => setLate(m)} className={chip(late === m)}>{m === 0 ? t('off') : t('minN', { n: m })}</button>)}
          </div>
        </fieldset>
        <fieldset className="mt-4">
          <legend className="text-xs text-white/60 mb-2">{t('nearWhen')}</legend>
          <div className="flex flex-wrap gap-2">
            {NEAR_CHOICES.map((n) => <button key={n} type="button" aria-pressed={near === n} onClick={() => setNear(n)} className={chip(near === n)}>{n === 0 ? t('off') : n === 1 ? t('oneStop') : t('stopsN', { n })}</button>)}
          </div>
        </fieldset>
        <p className="mt-4 text-[11px] text-white/50">{t('pushHint')}</p>
        {err && <p role="alert" className="mt-3 text-sm text-amber-200">{err}</p>}
        <button type="button" disabled={busy} onClick={() => void save()} className="mt-5 w-full min-h-12 rounded-2xl bg-neon-blue text-black font-black disabled:opacity-50">{t('save')}</button>
        {watch && <button type="button" disabled={busy} onClick={() => void remove()} className="mt-2 w-full min-h-11 rounded-2xl bg-white/5 text-white/80 font-bold">{t('unfollow')}</button>}
        <button type="button" onClick={onClose} className="mt-2 w-full min-h-11 rounded-2xl text-white/60 font-bold">{t('close')}</button>
      </div>
    </div>,
    document.body,
  );
}
