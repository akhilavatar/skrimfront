/**
 * Skrim Rail round 11 — tell other riders what you see at a station: the
 * platform, that the train just arrived or left, and how crowded it is.
 * Reports carry no name for anyone else; a new report of the same kind at
 * the same station replaces your old one.
 */
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { addReport, RailApiError, type CrowdLevel, type MyReport, type ReportKind, type StationReports, type StopRow } from '../../lib/railApi';
import { useT } from '../../lib/rail/i18n';

const CROWD: CrowdLevel[] = ['low', 'medium', 'high', 'full'];

export function RailReportSheet({ open, onClose, trainNumber, runDate, stops, stationCode, mine, onSent }: {
  open: boolean;
  onClose: () => void;
  trainNumber: string;
  runDate?: string;
  stops: StopRow[];
  /** the station to start on: where the train is now, or your station */
  stationCode?: string | null;
  mine: MyReport[];
  onSent: (reports: StationReports[], sent: MyReport) => void;
}) {
  const { t } = useT();
  const [code, setCode] = useState('');
  const [pf, setPf] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setCode(stationCode ?? stops[0]?.code ?? '');
    setErr(null);
    setNote(null);
  }, [open, stationCode, stops]);
  useEffect(() => {
    setPf(mine.find((m) => m.stationCode === code && m.kind === 'platform')?.value ?? '');
  }, [code, mine]);
  if (!open) return null;

  const send = async (kind: ReportKind, value?: string) => {
    setBusy(true);
    setErr(null);
    setNote(null);
    try {
      const reports = await addReport({ trainNumber, runDate, stationCode: code, kind, value: value ?? null });
      onSent(reports, { stationCode: code, kind, value: value ?? null });
      setNote(t('reportThanks'));
    } catch (e) {
      setErr(e instanceof RailApiError ? e.message : t('loadFailed'));
    } finally {
      setBusy(false);
    }
  };
  const myCrowd = mine.find((m) => m.stationCode === code && m.kind === 'crowd')?.value;
  const btn = 'min-h-11 rounded-2xl bg-white/10 hover:bg-white/15 text-white text-sm font-bold disabled:opacity-50';

  return createPortal(
    <div className="fixed inset-0 z-[80] bg-black/70 flex items-end sm:items-center justify-center" role="dialog" aria-modal="true" aria-labelledby="rail-report-title" onClick={onClose}>
      <div className="w-full sm:max-w-md max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-neutral-950 border border-white/10 p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]" onClick={(e) => e.stopPropagation()}>
        <h2 id="rail-report-title" className="text-lg font-black text-white">{t('reportTitle')}</h2>
        <p className="mt-2 text-sm text-white/70">{t('reportLine')}</p>
        <label className="mt-4 flex flex-col gap-1 text-xs text-white/60">
          {t('atStation')}
          <select value={code} onChange={(e) => setCode(e.target.value)} className="min-h-11 rounded-xl bg-white/10 text-white text-sm px-2">
            {stops.map((s) => <option key={s.seq} value={s.code}>{s.name}</option>)}
          </select>
        </label>
        <form className="mt-4 flex gap-2 items-end" onSubmit={(e) => { e.preventDefault(); if (pf.trim()) void send('platform', pf.trim()); }}>
          <label className="flex-1 flex flex-col gap-1 text-xs text-white/60">
            {t('platformQ')}
            <input value={pf} onChange={(e) => setPf(e.target.value.toUpperCase().slice(0, 3))} inputMode="text" autoComplete="off" placeholder="3" className="min-h-11 rounded-xl bg-white/10 text-white text-base px-3" />
          </label>
          <button type="submit" disabled={busy || !pf.trim()} className="min-h-11 px-4 rounded-2xl bg-neon-blue text-black text-sm font-black disabled:opacity-50">{t('platformSend')}</button>
        </form>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" disabled={busy || code === stops[0]?.code} onClick={() => void send('arrived')} className={btn}>{t('arrivedNow')}</button>
          <button type="button" disabled={busy || code === stops[stops.length - 1]?.code} onClick={() => void send('departed')} className={btn}>{t('departedNow')}</button>
        </div>
        <fieldset className="mt-4">
          <legend className="text-xs text-white/60 mb-2">{t('crowdQ')}</legend>
          <div className="grid grid-cols-2 gap-2">
            {CROWD.map((c) => (
              <button key={c} type="button" disabled={busy} aria-pressed={myCrowd === c} onClick={() => void send('crowd', c)} className={`${btn} ${myCrowd === c ? 'ring-2 ring-neon-blue' : ''}`}>{t(`crowd_${c}`)}</button>
            ))}
          </div>
        </fieldset>
        {err && <p role="alert" className="mt-3 text-sm text-amber-200">{err}</p>}
        {note && <p role="status" className="mt-3 text-sm text-emerald-200">{note}</p>}
        <button type="button" onClick={onClose} className="mt-4 w-full min-h-11 rounded-2xl text-white/60 font-bold">{t('close')}</button>
      </div>
    </div>,
    document.body,
  );
}
