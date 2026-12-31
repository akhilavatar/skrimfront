/**
 * Skrim Rail live-map round 6 — add a trip to the travel log: pick a train
 * (unless it's already known), the two stations and the day you boarded.
 */
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Search } from 'lucide-react';
import { addTrip, getTrain, RailApiError, searchRail, type StopRow, type TrainSummary, type Trip } from '../../lib/railApi';
import { istDate } from '../../lib/rail/time';
import { useT } from '../../lib/rail/i18n';

export function RailAddTripSheet({ open, onClose, train, stops, onAdded }: {
  open: boolean;
  onClose: () => void;
  /** Given on a train's own page; without it the person searches. */
  train?: TrainSummary;
  stops?: StopRow[];
  onAdded: (trip: Trip, already: boolean) => void;
}) {
  const { t } = useT();
  const [q, setQ] = useState('');
  const [found, setFound] = useState<TrainSummary[]>([]);
  const [picked, setPicked] = useState<{ train: TrainSummary; stops: StopRow[] } | null>(null);
  const [from, setFrom] = useState(0);
  const [to, setTo] = useState(0);
  const [day, setDay] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const use = (x: { train: TrainSummary; stops: StopRow[] }) => { setPicked(x); setFrom(0); setTo(x.stops.length - 1); setFound([]); setQ(''); };
  useEffect(() => {
    if (!open) return;
    setErr(null);
    setDay(istDate(Date.now()));
    setQ('');
    setFound([]);
    if (train && stops) use({ train, stops }); else setPicked(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when it opens
  }, [open]);
  useEffect(() => {
    const term = q.trim();
    if (!open || term.length < 2) { setFound([]); return; }
    let on = true;
    const timer = setTimeout(() => { searchRail(term).then((r) => { if (on) setFound(r.trains.slice(0, 6)); }).catch((e: Error) => { if (on) setErr(e.message); }); }, 300);
    return () => { on = false; clearTimeout(timer); };
  }, [q, open]);
  if (!open) return null;

  const choose = (x: TrainSummary) => { setErr(null); getTrain(x.number).then(use).catch((e: Error) => setErr(e.message || t('loadFailed'))); };
  const save = async () => {
    if (!picked) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await addTrip({ trainNumber: picked.train.number, fromCode: picked.stops[from].code, toCode: picked.stops[to].code, boardedOn: day });
      onAdded(r.trip, r.already);
      onClose();
    } catch (e) {
      setErr(e instanceof RailApiError ? e.message : t('loadFailed'));
    } finally {
      setBusy(false);
    }
  };
  const field = 'min-h-11 w-full rounded-xl bg-white/10 text-white text-sm px-2 [&>option]:bg-neutral-900';
  return createPortal(
    <div className="fixed inset-0 z-[80] bg-black/70 flex items-end sm:items-center justify-center" role="dialog" aria-modal="true" aria-labelledby="rail-addtrip" onClick={onClose} onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}>
      <div className="w-full sm:max-w-md max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-neutral-950 border border-white/10 p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] text-white" onClick={(e) => e.stopPropagation()}>
        <h2 id="rail-addtrip" className="text-lg font-black">{t('tlAdd')}</h2>
        {!picked && (
          <>
            <label className="mt-4 flex items-center gap-2 rounded-2xl bg-white/5 border border-white/10 px-3 min-h-12 focus-within:border-neon-blue/60">
              <Search className="w-5 h-5 text-white/50 shrink-0" aria-hidden />
              <input autoFocus type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('tlWhich')} aria-label={t('tlWhich')} className="flex-1 min-w-0 bg-transparent outline-none text-base placeholder:text-white/40" />
            </label>
            <ul className="mt-2 flex flex-col gap-1.5">
              {found.map((x) => <li key={x.number}><button type="button" onClick={() => choose(x)} className="w-full min-h-12 rounded-2xl bg-white/5 hover:bg-white/10 px-3 py-1.5 text-left"><span className="block text-sm font-bold truncate"><span className="font-mono text-white/60 mr-2">{x.number}</span>{x.name}</span><span className="block text-xs text-white/50 truncate">{t('fromTo', { a: x.fromName ?? x.fromCode, b: x.toName ?? x.toCode })}</span></button></li>)}
            </ul>
          </>
        )}
        {picked && (
          <>
            <p className="mt-2 text-sm text-white/70"><span className="font-mono">{picked.train.number}</span> {picked.train.name} {!train && <button type="button" onClick={() => setPicked(null)} className="ml-1 min-h-9 text-xs text-neon-blue underline">{t('tlOther')}</button>}</p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1 text-xs text-white/60">{t('shFrom')}
                <select value={from} onChange={(e) => { const i = Number(e.target.value); setFrom(i); if (to <= i) setTo(picked.stops.length - 1); }} className={field}>{picked.stops.slice(0, -1).map((s, i) => <option key={s.seq} value={i}>{s.name}</option>)}</select>
              </label>
              <label className="flex flex-col gap-1 text-xs text-white/60">{t('shTo')}
                <select value={to} onChange={(e) => setTo(Number(e.target.value))} className={field}>{picked.stops.map((s, i) => (i > from ? <option key={s.seq} value={i}>{s.name}</option> : null))}</select>
              </label>
            </div>
            <label className="mt-3 flex flex-col gap-1 text-xs text-white/60">{t('tlDay')}
              <input type="date" value={day} max={istDate(Date.now())} min="1950-01-01" onChange={(e) => setDay(e.target.value)} className={`${field} [color-scheme:dark]`} />
            </label>
            <button type="button" disabled={busy || !day} onClick={() => void save()} className="mt-5 w-full min-h-12 rounded-2xl bg-neon-blue text-black font-black disabled:opacity-50">{t('tlSave')}</button>
          </>
        )}
        {err && <p role="alert" className="mt-3 text-sm text-amber-200">{err}</p>}
        <button type="button" onClick={onClose} className="mt-2 w-full min-h-11 text-sm font-bold text-white/70">{t('close')}</button>
      </div>
    </div>,
    document.body,
  );
}
