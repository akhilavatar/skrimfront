/**
 * Skrim Rail — trains between two stations. The choice lives in the address
 * (?from=&to=&date=) so going back from a train keeps the list.
 */
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowDownUp, MapPin, TrainFront, X } from 'lucide-react';
import { RailDemoBadge } from '../components/rail/RailDemoBadge';
import { RailHeader } from '../components/rail/RailHeader';
import { RailOldNote } from '../components/rail/RailOldData';
import { getBetween, searchRail, type BetweenTrain, type StationRow } from '../lib/railApi';
import { durationParts, nightsBetween, todayAndNext, typesIn } from '../lib/rail/between';
import { useT } from '../lib/rail/i18n';
import { clockOf } from '../lib/rail/time';

function StationPick({ label, code, name, onPick }: { label: string; code: string | null; name: string | null; onPick: (s: StationRow | null) => void }) {
  const [q, setQ] = useState('');
  const [found, setFound] = useState<StationRow[]>([]);
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setFound([]); return; }
    let on = true;
    const timer = setTimeout(() => { searchRail(term).then((r) => { if (on) setFound(r.stations.slice(0, 6)); }).catch(() => undefined); }, 300);
    return () => { on = false; clearTimeout(timer); };
  }, [q]);
  return (
    <div>
      <p className="text-xs text-white/50 mb-1">{label}</p>
      {code ? (
        <button type="button" onClick={() => onPick(null)} aria-label={`${label}: ${name ?? code}`} className="w-full min-h-12 rounded-2xl bg-white/5 border border-white/10 px-3 flex items-center gap-2 text-left">
          <MapPin className="w-4 h-4 text-premium-gold shrink-0" aria-hidden />
          <span className="flex-1 truncate font-bold text-sm">{name ?? code}</span>
          <span className="font-mono text-xs text-white/50">{code}</span>
          <X className="w-4 h-4 text-white/50" aria-hidden />
        </button>
      ) : (
        <>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label={label} placeholder={label} className="w-full min-h-12 rounded-2xl bg-white/5 border border-white/10 px-3 outline-none text-base focus:border-neon-blue/60" />
          {found.length > 0 && (
            <ul className="mt-1 rounded-2xl bg-white/5 border border-white/10 divide-y divide-white/5">
              {found.map((s) => (
                <li key={s.code}>
                  <button type="button" onClick={() => { setQ(''); setFound([]); onPick(s); }} className="w-full min-h-11 px-3 flex items-center gap-2 text-left text-sm hover:bg-white/5">
                    <span className="flex-1 truncate">{s.name}</span><span className="font-mono text-xs text-white/50">{s.code}</span>{s.demo && <RailDemoBadge />}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

export default function RailBetweenScreen() {
  const navigate = useNavigate();
  const { t } = useT();
  const [params, setParams] = useSearchParams();
  const { today, tomorrow } = todayAndNext();
  const from = params.get('from');
  const to = params.get('to');
  const date = params.get('date') || today;
  const [names, setNames] = useState<Record<string, string>>({});
  const [trains, setTrains] = useState<BetweenTrain[] | null>(null);
  const [type, setType] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const set = (next: Record<string, string | null>) => {
    const p = new URLSearchParams(params);
    Object.entries(next).forEach(([k, v]) => (v ? p.set(k, v) : p.delete(k)));
    setParams(p, { replace: true });
  };
  const pick = (key: 'from' | 'to') => (s: StationRow | null) => {
    if (s) setNames((n) => ({ ...n, [s.code]: s.name }));
    set({ [key]: s?.code ?? null });
  };

  useEffect(() => {
    setTrains(null);
    setType(null);
    setErr(null);
    if (!from || !to) return;
    let on = true;
    getBetween(from, to, date)
      .then((r) => { if (!on) return; setNames((n) => ({ ...n, [r.from.code]: r.from.name, [r.to.code]: r.to.name })); setTrains(r.trains); })
      .catch((e: Error) => { if (on) setErr(e.message || t('loadFailed')); });
    return () => { on = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- t is a new function each render
  }, [from, to, date]);

  const types = typesIn(trains ?? []);
  const shown = (trains ?? []).filter((x) => !type || x.type === type);
  const chip = (on: boolean) => `min-h-11 rounded-full px-4 text-sm font-bold border shrink-0 ${on ? 'bg-neon-blue text-black border-neon-blue' : 'bg-white/5 border-white/10'}`;

  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h,0px)+2rem)]">
      <RailHeader title={t('btTitle')} />
      <main className="px-4 pt-4 flex flex-col gap-3">
        <StationPick label={t('btFrom')} code={from} name={from ? names[from] ?? null : null} onPick={pick('from')} />
        <button type="button" onClick={() => set({ from: to, to: from })} aria-label={t('btSwap')} className="self-center min-h-11 min-w-11 rounded-full bg-white/5 border border-white/10 flex items-center justify-center"><ArrowDownUp className="w-4 h-4" aria-hidden /></button>
        <StationPick label={t('btTo')} code={to} name={to ? names[to] ?? null : null} onPick={pick('to')} />
        <div className="flex gap-2 items-center overflow-x-auto no-scrollbar">
          <button type="button" aria-pressed={date === today} onClick={() => set({ date: today })} className={chip(date === today)}>{t('btToday')}</button>
          <button type="button" aria-pressed={date === tomorrow} onClick={() => set({ date: tomorrow })} className={chip(date === tomorrow)}>{t('btTomorrow')}</button>
          <input type="date" value={date} onChange={(e) => set({ date: e.target.value })} aria-label={t('btDate')} className="min-h-11 rounded-full bg-white/5 border border-white/10 px-3 text-sm [color-scheme:dark]" />
        </div>
        {shown.find((x) => x.oldSince) && <RailOldNote oldSince={shown.find((x) => x.oldSince)!.oldSince!} />}
        {err && <p role="alert" className="text-sm text-amber-200">{err}</p>}
        {from && to && !trains && !err && <div className="h-28 rounded-3xl bg-white/5 animate-pulse" role="status" />}
        {trains && trains.length === 0 && <p className="text-sm text-white/60">{t('btNone')}</p>}
        {trains && trains.length > 0 && <p className="text-xs text-white/50">{t('btCount', { n: shown.length })}</p>}
        {types.length > 1 && (
          <div className="flex gap-2 overflow-x-auto no-scrollbar">
            <button type="button" aria-pressed={!type} onClick={() => setType(null)} className={chip(!type)}>{t('btAllTypes')}</button>
            {types.map((x) => <button key={x} type="button" aria-pressed={type === x} onClick={() => setType(x)} className={chip(type === x)}>{x}</button>)}
          </div>
        )}
        <ul className="flex flex-col gap-2">
          {shown.map((x) => {
            const d = durationParts(x.arr - x.dep);
            const nights = nightsBetween(x.dep, x.arr);
            return (
              <li key={x.number}>
                <button type="button" onClick={() => navigate(`/rail/train/${encodeURIComponent(x.number)}`)} aria-label={t('openTrain', { n: `${x.number} ${x.name}` })} className="w-full rounded-2xl bg-white/5 hover:bg-white/10 px-3 py-2.5 text-left">
                  <span className="flex items-center gap-2"><TrainFront className="w-4 h-4 text-neon-blue shrink-0" aria-hidden /><span className="font-mono text-xs text-white/70">{x.number}</span><span className="text-sm font-bold truncate flex-1">{x.name}</span>{x.demo && <RailDemoBadge />}</span>
                  <span className="mt-1.5 flex items-center justify-between gap-2">
                    <span className="text-lg font-black tabular-nums">{clockOf(x.dep).hhmm}</span>
                    <span className="text-[11px] text-white/50 text-center">{t('btDur', { h: d.h, m: d.m })}{x.km !== null ? ` · ${t('km', { n: x.km })}` : ''}</span>
                    <span className="text-lg font-black tabular-nums">{clockOf(x.arr).hhmm}{nights > 0 && <sup className="ml-1 text-[10px] text-premium-gold">{t('btPlusDays', { n: nights })}</sup>}</span>
                  </span>
                  {!x.runDaysChecked && <span className="block text-[11px] text-amber-200/80">{t('runDaysUnchecked')}</span>}
                </button>
              </li>
            );
          })}
        </ul>
        <p className="text-[11px] text-white/40 pt-2">{t('notAffiliated')}</p>
      </main>
    </div>
  );
}
