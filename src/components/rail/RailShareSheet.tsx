/**
 * Skrim Rail round 6 — the consent sheet before "I'm on this train".
 *
 * Says in plain words what is shared, who sees it, how long it's kept and how
 * to stop, then lets the rider pick where they got on and where they get off
 * (the whole route by default). Nothing is shared until they press Start.
 * The server checks the consent version (RAIL_CONSENT_VERSION).
 * Round 13: in the phone apps the journey is marked android/ios and the
 * battery line explains background sharing and its notification.
 */
import { appPlatform, isNativeApp } from '../../lib/native';
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Eye, Clock, Smartphone, StopCircle, BatteryCharging } from 'lucide-react';
import { getRailStatusCached, startJourney, RailApiError, type Journey, type StopRow } from '../../lib/railApi';
import { railSharing } from '../../lib/rail/sharing';
import { useT } from '../../lib/rail/i18n';

export function RailShareSheet({ open, onClose, trainNumber, stops, runDate, onStarted }: {
  open: boolean;
  onClose: () => void;
  trainNumber: string;
  stops: StopRow[];
  runDate?: string;
  onStarted: (j: Journey) => void;
}) {
  const { t } = useT();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [hours, setHours] = useState(24);
  const [consentVersion, setConsentVersion] = useState<number | null>(null);

  useEffect(() => {
    if (!open) return;
    setFrom(stops[0]?.code ?? '');
    setTo(stops[stops.length - 1]?.code ?? '');
    setErr(null);
    getRailStatusCached().then((s) => { if (s) { setHours(s.pointRetentionHours); setConsentVersion(s.consentVersion); } }).catch(() => undefined);
  }, [open, stops]);

  if (!open) return null;
  const fromIdx = stops.findIndex((s) => s.code === from);
  const toChoices = stops.slice(fromIdx + 1);

  const start = async () => {
    if (consentVersion === null) return;
    setBusy(true);
    setErr(null);
    try {
      const j = await startJourney({ trainNumber, runDate, fromCode: from || undefined, toCode: to || undefined, source: appPlatform(), consentVersion });
      const dest = stops.find((s) => s.code === to);
      railSharing.start(j, { dest: dest && dest.lat !== null && dest.lon !== null ? [dest.lon, dest.lat] : null, notice: { title: t('bgTitle'), message: t('bgMessage', { n: trainNumber }) } });
      onStarted(j);
      onClose();
    } catch (e) {
      setErr(e instanceof RailApiError ? e.message : t('loadFailed'));
    } finally {
      setBusy(false);
    }
  };

  const row = (Icon: typeof Eye, text: string) => (
    <li className="flex gap-3 text-sm text-white/80 leading-snug"><Icon className="w-5 h-5 text-neon-blue shrink-0" aria-hidden /><span>{text}</span></li>
  );

  return createPortal(
    <div className="fixed inset-0 z-[80] bg-black/70 flex items-end sm:items-center justify-center" role="dialog" aria-modal="true" aria-labelledby="rail-share-title" onClick={onClose}>
      <div className="w-full sm:max-w-md max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-neutral-950 border border-white/10 p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]" onClick={(e) => e.stopPropagation()}>
        <h2 id="rail-share-title" className="text-lg font-black text-white">{t('shTitle')}</h2>
        <ul className="mt-4 flex flex-col gap-3">
          {row(Smartphone, t('shWhat'))}
          {row(Eye, t('shWho'))}
          {row(Clock, t('shKeep', { h: hours }))}
          {row(StopCircle, t('shStop'))}
          {row(BatteryCharging, isNativeApp() ? t('shBackground') : t('shBattery'))}
        </ul>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-xs text-white/60">
            {t('shFrom')}
            <select value={from} onChange={(e) => { setFrom(e.target.value); const i = stops.findIndex((s) => s.code === e.target.value); if (stops.findIndex((s) => s.code === to) <= i) setTo(stops[stops.length - 1]?.code ?? ''); }} className="min-h-11 rounded-xl bg-white/10 text-white text-sm px-2">
              {stops.slice(0, -1).map((s) => <option key={`f${s.seq}`} value={s.code}>{s.name}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-white/60">
            {t('shTo')}
            <select value={to} onChange={(e) => setTo(e.target.value)} className="min-h-11 rounded-xl bg-white/10 text-white text-sm px-2">
              {toChoices.map((s) => <option key={`t${s.seq}`} value={s.code}>{s.name}</option>)}
            </select>
          </label>
        </div>
        {err && <p role="alert" className="mt-3 text-sm text-amber-200">{err}</p>}
        <button type="button" disabled={busy || consentVersion === null} onClick={() => void start()} className="mt-5 w-full min-h-12 rounded-2xl bg-neon-blue text-black font-black disabled:opacity-50">
          {busy ? t('starting') : t('shStart')}
        </button>
        <button type="button" onClick={onClose} className="mt-2 w-full min-h-11 rounded-2xl text-white/70 font-bold">{t('shNotNow')}</button>
      </div>
    </div>,
    document.body,
  );
}
