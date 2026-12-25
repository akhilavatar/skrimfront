/**
 * Skrim Rail round 10 — "Share my journey": a link to your train run with
 * your boarding station and destination marked. Friends open it in SkrimChat
 * and see where the TRAIN is and when it should reach your station; the link
 * never carries your own phone's location. Send it in a chat, copy it, share
 * it from the phone, add the trip to your calendar, or turn the link off.
 *
 * 3D round R6: on phones that can run 3D, "Share a 3D picture" draws the
 * route with your two stations and the train (never your own place) and
 * shares it from the phone (or saves it), with the link in the message.
 */
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { PulseSendSheet } from '../PulseSheets';
import { downloadIcs } from '../../lib/jyotishIcs';
import { createShare, RailApiError, revokeShare, shareUrl, type RailShare, type StopRow } from '../../lib/railApi';
import { journeyIcs, journeyIcsItem } from '../../lib/rail/journeyIcs';
import { useT } from '../../lib/rail/i18n';
import { can3D } from '../../lib/threeD';
import type { RailRoute } from '../../lib/railApi';

export function RailJourneyShareSheet({ open, onClose, trainNumber, trainName, runDate, stops, fromCode, toCode, route = null, trainKm = null }: {
  open: boolean;
  onClose: () => void;
  trainNumber: string;
  trainName: string;
  runDate?: string;
  stops: StopRow[];
  /** prefilled from the journey you're sharing your place on, or your follow */
  fromCode?: string | null;
  toCode?: string | null;
  /** 3D round R6: for the 3D picture */
  route?: RailRoute | null;
  trainKm?: number | null;
}) {
  const { t } = useT();
  const [able3d] = useState(can3D);
  const [picBusy, setPicBusy] = useState(false);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [share, setShare] = useState<RailShare | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [chat, setChat] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFrom(fromCode ?? stops[0]?.code ?? '');
    setTo(toCode ?? stops[stops.length - 1]?.code ?? '');
    setShare(null);
    setErr(null);
    setNote(null);
  }, [open, fromCode, toCode, stops]);
  if (!open) return null;

  const fromIdx = stops.findIndex((s) => s.code === from);
  const toIdx = stops.findIndex((s) => s.code === to);
  const valid = fromIdx >= 0 && toIdx > fromIdx;
  const fromStop = stops[fromIdx];
  const toStop = stops[toIdx];
  const link = share ? shareUrl(share.token) : '';
  const message = share && fromStop && toStop ? `${t('shareMsg', { n: `${trainNumber} ${trainName}`, a: fromStop.name, b: toStop.name })}\n${link}` : link;

  const make = async () => {
    if (!valid) return;
    setBusy(true);
    setErr(null);
    try {
      setShare(await createShare({ trainNumber, runDate, fromCode: from, toCode: to }));
    } catch (e) {
      setErr(e instanceof RailApiError ? e.message : t('loadFailed'));
    } finally {
      setBusy(false);
    }
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setNote(t('copied')); } catch { setNote(link); }
  };
  const phoneShare = async () => {
    try {
      if (navigator.share) { await navigator.share({ title: 'Skrim Rail', text: message, url: link }); return; }
    } catch { return; /* they closed the share sheet */ }
    await copy();
  };
  const calendar = () => {
    if (!share || !fromStop || !toStop) return;
    const item = journeyIcsItem({ trainNumber, trainName, runDate: share.runDate, from: fromStop, to: toStop, link });
    if (!item) { setNote(t('noCalendar')); return; }
    downloadIcs(`skrim-rail-${trainNumber}-${share.runDate}.ics`, journeyIcs(item));
  };
  const picture = async () => {
    if (!fromStop || !toStop) return;
    setPicBusy(true);
    setNote(t('picMaking'));
    try {
      const { journeyPicture, sharePicture } = await import('../../lib/rail3d/sharePicture');
      const pts = route && route.points.length >= 2 ? (route.points as Array<[number, number]>) : null;
      const blob = await journeyPicture({
        key: 'pic',
        stops,
        routePoints: pts,
        stopKm: route && route.stopKm?.length === stops.length ? route.stopKm : null,
        trainKm,
        nextCode: null,
        nextTime: null,
        marks: [{ code: fromStop.code, text: t('picBoard') }, { code: toStop.code, text: t('picOff') }],
      }, `${trainNumber} ${trainName}`, t('fromTo', { a: fromStop.name, b: toStop.name }));
      const how = await sharePicture(blob, `skrim-rail-${trainNumber}.png`, message);
      setNote(how === 'saved' ? t('picSaved') : '');
    } catch (e) {
      // Closing the phone's share sheet is not an error.
      if (!(e instanceof DOMException && e.name === 'AbortError')) setNote(t('picFailed'));
      else setNote('');
    } finally {
      setPicBusy(false);
    }
  };
  const turnOff = async () => {
    if (!share) return;
    setBusy(true);
    try {
      await revokeShare(share.token);
      setShare(null);
      setNote(t('linkOff'));
    } catch (e) {
      setErr(e instanceof RailApiError ? e.message : t('loadFailed'));
    } finally {
      setBusy(false);
    }
  };

  const btn = 'min-h-11 rounded-2xl bg-white/10 hover:bg-white/15 text-white text-sm font-bold';
  return createPortal(
    <div className="fixed inset-0 z-[80] bg-black/70 flex items-end sm:items-center justify-center" role="dialog" aria-modal="true" aria-labelledby="rail-jshare-title" onClick={onClose}>
      <div className="w-full sm:max-w-md max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-neutral-950 border border-white/10 p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]" onClick={(e) => e.stopPropagation()}>
        <h2 id="rail-jshare-title" className="text-lg font-black text-white">{t('shareJourney')}</h2>
        <p className="mt-2 text-sm text-white/70">{t('shareJourneyLine')}</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1 text-xs text-white/60">
            {t('boardAt')}
            <select value={from} disabled={!!share} onChange={(e) => setFrom(e.target.value)} className="min-h-11 rounded-xl bg-white/10 text-white text-sm px-2">
              {stops.slice(0, -1).map((s) => <option key={s.seq} value={s.code}>{s.name}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-white/60">
            {t('getOffAt')}
            <select value={to} disabled={!!share} onChange={(e) => setTo(e.target.value)} className="min-h-11 rounded-xl bg-white/10 text-white text-sm px-2">
              {stops.slice(1).map((s) => <option key={s.seq} value={s.code}>{s.name}</option>)}
            </select>
          </label>
        </div>
        {!valid && <p role="alert" className="mt-2 text-xs text-amber-200">{t('pickOrder')}</p>}
        {!share ? (
          <button type="button" disabled={busy || !valid} onClick={() => void make()} className="mt-5 w-full min-h-12 rounded-2xl bg-neon-blue text-black font-black disabled:opacity-50">{t('makeLink')}</button>
        ) : (
          <div className="mt-5 flex flex-col gap-2">
            <button type="button" onClick={() => setChat(true)} className="w-full min-h-12 rounded-2xl bg-neon-blue text-black font-black">💬 {t('sendChat')}</button>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => void copy()} className={btn}>{t('copyLink')}</button>
              <button type="button" onClick={() => void phoneShare()} className={btn}>{t('shareElsewhere')}</button>
            </div>
            <button type="button" onClick={calendar} className={btn}>📅 {t('addCalendar')}</button>
            {able3d && (
              <button type="button" disabled={picBusy} onClick={() => void picture()} className={btn}>📷 {t('picShare')}</button>
            )}
            {able3d && <p className="text-[11px] text-white/50">{t('picNote')}</p>}
            <button type="button" disabled={busy} onClick={() => void turnOff()} className="min-h-11 rounded-2xl bg-white/5 text-white/80 text-sm font-bold">{t('turnOffLink')}</button>
          </div>
        )}
        <p className="mt-4 text-[11px] text-white/50">{t('shareJourneyNote')}</p>
        {err && <p role="alert" className="mt-3 text-sm text-amber-200">{err}</p>}
        {note && <p role="status" className="mt-3 text-sm text-emerald-200 break-all">{note}</p>}
        <button type="button" onClick={onClose} className="mt-2 w-full min-h-11 rounded-2xl text-white/60 font-bold">{t('close')}</button>
      </div>
      {share && (
        <PulseSendSheet
          isOpen={chat}
          onClose={() => setChat(false)}
          post={{ id: `rail_${share.token}`, caption: message }}
          linkShare={{ url: link, message, title: 'Skrim Rail 🚆' }}
          onShareComplete={(_x: unknown, m?: string) => { setChat(false); setNote(m || t('sent')); }}
        />
      )}
    </div>,
    document.body,
  );
}
