/**
 * Skrim Rail round 12 — "Your Skrim Rail data": what is kept about you
 * (counts and dates, never the places themselves), and one button to delete
 * all of it, after a plain confirmation. Deleting also stops this phone
 * sharing its place.
 */
import React, { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { deleteMyRailData, getMyRailData, RailApiError, type RailDataSummary } from '../../lib/railApi';
import { railSharing } from '../../lib/rail/sharing';
import { dropAllQueues } from '../../lib/rail/offlineStore';
import { useT } from '../../lib/rail/i18n';
import { shortDate } from '../../lib/rail/format';

export function RailMyData() {
  const { t, lang } = useT();
  const [data, setData] = useState<RailDataSummary | null>(null);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let alive = true;
    getMyRailData().then((d) => { if (alive) setData(d); }).catch(() => undefined);
    return () => { alive = false; };
  }, [reload]);

  const remove = async () => {
    setBusy(true);
    setErr(null);
    try {
      await railSharing.stop('user', false).catch(() => undefined); // the server ends the journey as part of the delete
      await deleteMyRailData();
      await dropAllQueues().catch(() => undefined); // round 15: unsent places kept on this phone
      setDone(true);
      setAsking(false);
      setReload((n) => n + 1);
    } catch (e) {
      setErr(e instanceof RailApiError ? e.message : t('loadFailed'));
    } finally {
      setBusy(false);
    }
  };

  if (!data) return null;
  const rows: Array<[string, number]> = [
    ['md_journeys', data.journeys],
    ['md_places', data.places],
    ['md_reports', data.reports],
    ['md_shares', data.shares],
    ['md_follows', data.follows],
    ['tlTrips', data.trips ?? 0],
    ['khTitle', data.games ?? 0],
    ['md_timeIssues', data.timeIssues ?? 0],
  ];
  const empty = rows.every(([, n]) => n === 0);
  return (
    <section aria-labelledby="rail-mydata" className="rounded-2xl bg-white/5 border border-white/10 p-3">
      <h2 id="rail-mydata" className="text-sm font-black">{t('myData')}</h2>
      <p className="text-xs text-white/60 mt-1">{t('myDataLine', { h: data.pointRetentionHours, d: data.reportRetentionDays })}</p>
      <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
        {rows.map(([k, n]) => (
          <React.Fragment key={k}>
            <dt className="text-white/70">{t(k)}</dt>
            <dd className="text-right font-bold tabular-nums">{n}</dd>
          </React.Fragment>
        ))}
      </dl>
      {data.consentVersion !== null && data.consentAt && <p className="text-[11px] text-white/50 mt-2">{t('md_consent', { v: data.consentVersion, d: shortDate(data.consentAt.slice(0, 10), lang) })}</p>}
      {data.openJourney && <p className="text-[11px] text-amber-200 mt-2">{t('md_open', { n: data.openJourney.trainNumber })}</p>}
      {done && <p role="status" className="text-xs text-emerald-200 mt-2">{t('deletedAll')}</p>}
      {err && <p role="alert" className="text-xs text-amber-200 mt-2">{err}</p>}
      {!empty && !asking && (
        <button type="button" onClick={() => setAsking(true)} className="mt-3 w-full min-h-11 rounded-2xl bg-red-500/15 border border-red-400/30 text-red-200 text-sm font-bold inline-flex items-center justify-center gap-2">
          <Trash2 className="w-4 h-4" aria-hidden /> {t('deleteMine')}
        </button>
      )}
      {asking && (
        <div role="alertdialog" aria-labelledby="rail-del-q" className="mt-3 rounded-2xl bg-red-500/10 border border-red-400/30 p-3">
          <p id="rail-del-q" className="text-sm text-red-100">{t('deleteMineQ')}</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" disabled={busy} onClick={() => setAsking(false)} className="min-h-11 rounded-2xl bg-white/10 text-sm font-bold">{t('cancel')}</button>
            <button type="button" disabled={busy} onClick={() => void remove()} className="min-h-11 rounded-2xl bg-red-500 text-white text-sm font-black disabled:opacity-50">{t('deleteYes')}</button>
          </div>
        </div>
      )}
    </section>
  );
}
