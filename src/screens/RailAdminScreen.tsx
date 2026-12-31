/**
 * Skrim Rail round 12 — data quality and stop-time corrections, for Skrim
 * Rail admins (RAIL_ADMIN_USER_IDS on the server). Counts only: no accounts,
 * no places. A correction changes one stop's arrival and departure for
 * everyone, on top of the imported timetable, until it is removed.
 * English only: this screen is for the team, not riders.
 */
import React, { useEffect, useState } from 'react';
import { RailHeader } from '../components/rail/RailHeader';
import { clearTimeIssue, getTimeIssues, type TimeIssue, getCorrections, getRailQuality, getTrain, RailApiError, removeCorrection, setCorrection, type RailQuality, type StopCorrection, type StopRow } from '../lib/railApi';
import { parseStopTime, stopClock } from '../lib/rail/format';

const showTime = (v: number | null) => {
  const c = stopClock(v);
  return c ? (c.day > 1 ? `${c.hhmm}+${c.day - 1}` : c.hhmm) : '';
};

export default function RailAdminScreen() {
  const [q, setQ] = useState<RailQuality | null>(null);
  const [denied, setDenied] = useState(false);
  const [num, setNum] = useState('');
  const [stops, setStops] = useState<StopRow[] | null>(null);
  const [corr, setCorr] = useState<StopCorrection[]>([]);
  const [edit, setEdit] = useState<{ seq: number; arr: string; dep: string; note: string } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [issues, setIssues] = useState<TimeIssue[]>([]);
  useEffect(() => { getTimeIssues().then(setIssues).catch(() => undefined); }, []);

  useEffect(() => {
    getRailQuality().then(setQ).catch((e: unknown) => { if (e instanceof RailApiError && e.status === 403) setDenied(true); });
  }, []);

  const load = async () => {
    setMsg(null);
    setEdit(null);
    try {
      const n = num.trim().toUpperCase();
      const [t, c] = await Promise.all([getTrain(n), getCorrections(n)]);
      setStops(t.stops);
      setCorr(c);
    } catch (e) {
      setStops(null);
      setMsg(e instanceof Error ? e.message : 'Could not load');
    }
  };
  const save = async () => {
    if (!edit) return;
    const arr = parseStopTime(edit.arr);
    const dep = parseStopTime(edit.dep);
    if (arr === undefined || dep === undefined) { setMsg('Write times like 07:10, or 00:15+1 for the next day.'); return; }
    try {
      setCorr(await setCorrection(num.trim().toUpperCase(), edit.seq, { arr, dep, note: edit.note.trim() || null }));
      setEdit(null);
      setMsg('Saved. Riders see it within 5 minutes.');
      await load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Could not save');
    }
  };
  const drop = async (seq: number) => {
    try {
      setCorr(await removeCorrection(num.trim().toUpperCase(), seq));
      await load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Could not remove');
    }
  };

  if (denied) {
    return (
      <div className="w-full h-full flex flex-col bg-skrim-bg text-white">
        <RailHeader title="Data quality" />
        <p className="px-4 py-10 text-center text-sm text-white/70">Only Skrim Rail admins can open this.</p>
      </div>
    );
  }
  const stat = (label: string, v: number | string) => (
    <div className="rounded-2xl bg-white/5 border border-white/10 p-3"><p className="text-[11px] text-white/60">{label}</p><p className="text-lg font-black tabular-nums">{v}</p></div>
  );
  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h,0px)+2rem)]">
      <RailHeader title="Data quality" sub="Skrim Rail admins" />
      <main className="px-4 pt-3 flex flex-col gap-4">
        {!q && <p className="text-sm text-white/60" role="status">…</p>}
        {q && (
          <>
            <section className="grid grid-cols-2 gap-2">
              {stat('Stations', q.stations)}
              {stat('Stations without a map place', q.stationsNoPlace)}
              {stat('Trains', q.trains)}
              {stat('Run days not checked', q.trainsRunDaysUnchecked)}
              {stat('Trains without a route line', q.trainsNoRoute)}
              {stat('Route lines: tracks / mixed / straight', `${q.routes.tracks} / ${q.routes.mixed} / ${q.routes.straight}`)}
              {stat('Stop corrections', q.corrections)}
              {stat('Journeys (24 h)', q.last24h.journeys)}
              {stat('Places taken / turned away (24 h)', `${q.last24h.accepted} / ${q.last24h.rejected}`)}
              {stat('Reports / share links (24 h)', `${q.last24h.reports} / ${q.last24h.shares}`)}
            </section>
            {q.last24h.rejectReasons.length > 0 && (
              <section><h2 className="text-xs uppercase tracking-wider text-white/50 mb-1">Why places were turned away (24 h)</h2>
                <ul className="text-sm">{q.last24h.rejectReasons.map((r) => <li key={r.reason} className="flex justify-between"><span>{r.reason}</span><span className="tabular-nums">{r.n}</span></li>)}</ul>
              </section>
            )}
            {q.busiestTrains.length > 0 && (
              <section><h2 className="text-xs uppercase tracking-wider text-white/50 mb-1">Most shared trains (24 h)</h2>
                <ul className="text-sm">{q.busiestTrains.map((b) => <li key={b.number} className="flex justify-between"><span className="font-mono">{b.number}</span><span className="tabular-nums">{b.journeys}</span></li>)}</ul>
              </section>
            )}
            <section><h2 className="text-xs uppercase tracking-wider text-white/50 mb-1">Sources</h2>
              <ul className="text-xs text-white/70">{q.sources.map((s) => <li key={s.id}>{s.id} · {s.version} · {s.importedAt.slice(0, 10)}</li>)}</ul>
            </section>
          </>
        )}

        {issues.length > 0 && (
          <section>
            <h2 className="text-xs uppercase tracking-wider text-white/50 mb-1">Riders say these times are wrong</h2>
            <ul className="flex flex-col divide-y divide-white/5 text-sm">
              {issues.map((i) => (
                <li key={i.id} className="py-2 flex items-center gap-2">
                  <button type="button" onClick={() => setNum(i.trainNumber)} className="font-mono underline min-h-9">{i.trainNumber}</button>
                  <span className="font-mono text-xs">{i.stationCode}</span>
                  <span className="flex-1 min-w-0 text-xs text-white/60 truncate">{i.note}</span>
                  <button type="button" onClick={() => { clearTimeIssue(i.id).then(setIssues).catch((e: Error) => setMsg(e.message)); }} className="min-h-9 px-3 rounded-full bg-white/10 text-xs font-bold">Done</button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="rounded-3xl bg-white/[0.03] border border-white/10 p-3">
          <h2 className="text-sm font-black">Correct stop times</h2>
          <p className="text-xs text-white/60 mt-1">Times are India time on the run date; add +1 for the next day (00:15+1).</p>
          <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); void load(); }}>
            <input value={num} onChange={(e) => setNum(e.target.value)} placeholder="Train number" className="flex-1 min-h-11 rounded-xl bg-white/10 px-3 text-sm" />
            <button type="submit" className="min-h-11 px-4 rounded-2xl bg-neon-blue text-black text-sm font-black">Open</button>
          </form>
          {msg && <p role="status" className="mt-2 text-xs text-amber-200">{msg}</p>}
          {stops && (
            <ol className="mt-3 flex flex-col divide-y divide-white/5">
              {stops.map((s) => {
                const c = corr.find((x) => x.seq === s.seq);
                const editing = edit?.seq === s.seq;
                return (
                  <li key={s.seq} className="py-2 text-sm">
                    <div className="flex items-center gap-2">
                      <span className="w-6 text-white/40 tabular-nums">{s.seq}</span>
                      <span className="flex-1 truncate">{s.name} <span className="font-mono text-xs text-white/50">{s.code}</span></span>
                      <span className="tabular-nums text-xs">{showTime(s.arr) || '—'} / {showTime(s.dep) || '—'}</span>
                      {!editing && <button type="button" onClick={() => setEdit({ seq: s.seq, arr: showTime(s.arr), dep: showTime(s.dep), note: c?.note ?? '' })} className="min-h-9 px-3 rounded-full bg-white/10 text-xs font-bold">Edit</button>}
                    </div>
                    {c && <p className="ml-8 text-[11px] text-amber-200">Corrected (timetable had {showTime(c.importedArr) || '—'} / {showTime(c.importedDep) || '—'}){c.note ? `: ${c.note}` : ''} <button type="button" onClick={() => void drop(s.seq)} className="underline ml-1">Remove</button></p>}
                    {editing && edit && (
                      <div className="ml-8 mt-2 grid grid-cols-2 gap-2">
                        <input aria-label="Arrival" value={edit.arr} onChange={(e) => setEdit({ ...edit, arr: e.target.value })} placeholder="Arrival" className="min-h-10 rounded-xl bg-white/10 px-2 text-sm" />
                        <input aria-label="Departure" value={edit.dep} onChange={(e) => setEdit({ ...edit, dep: e.target.value })} placeholder="Departure" className="min-h-10 rounded-xl bg-white/10 px-2 text-sm" />
                        <input aria-label="Why" value={edit.note} onChange={(e) => setEdit({ ...edit, note: e.target.value })} placeholder="Why (where you saw the right time)" className="col-span-2 min-h-10 rounded-xl bg-white/10 px-2 text-sm" />
                        <button type="button" onClick={() => setEdit(null)} className="min-h-10 rounded-xl bg-white/5 text-xs font-bold">Cancel</button>
                        <button type="button" onClick={() => void save()} className="min-h-10 rounded-xl bg-neon-blue text-black text-xs font-black">Save</button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </main>
    </div>
  );
}
