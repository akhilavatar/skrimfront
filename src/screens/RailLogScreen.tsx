/**
 * Skrim Rail live-map round 6 — my travel log: trips, distance, a sketch of
 * where they went, and a yearly card to share to Pulse, Spark, a chat or
 * outside. Only the owner sees the log; a card is shared only when they do.
 */
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Share2, Ticket, Trash2, TrainFront } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { RailAddTripSheet } from '../components/rail/RailAddTripSheet';
import { RailDemoBadge } from '../components/rail/RailDemoBadge';
import { RailHeader } from '../components/rail/RailHeader';
import { deleteTrip, listTrips, type Trip } from '../lib/railApi';
import { setPendingPostFile, type PostTarget } from '../lib/postHandoff';
import { bend, sketch, totalsOf, yearOf, yearsOf } from '../lib/rail/travelLog';
import { travelCard } from '../lib/rail/travelCard';
import { sharePicture } from '../lib/rail3d/sharePicture';
import { shortDate } from '../lib/rail/format';
import { useT } from '../lib/rail/i18n';

export default function RailLogScreen() {
  const navigate = useNavigate();
  const { t, lang } = useT();
  const [trips, setTrips] = useState<Trip[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [year, setYear] = useState<number | 'all'>('all');
  const [adding, setAdding] = useState(false);
  const [asking, setAsking] = useState<string | null>(null);
  const [card, setCard] = useState<{ file: File; url: string } | null>(null);
  const [names, setNames] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setErr(null);
    listTrips().then((x) => { if (alive) setTrips(x); }).catch((e: Error) => { if (alive) setErr(e.message || t('loadFailed')); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- t is a new function each render
  }, [reload]);
  useEffect(() => () => { if (card) URL.revokeObjectURL(card.url); }, [card]);

  const years = useMemo(() => yearsOf(trips ?? []), [trips]);
  const shown = useMemo(() => (trips ?? []).filter((x) => year === 'all' || yearOf(x) === year), [trips, year]);
  const sum = useMemo(() => totalsOf(shown), [shown]);
  const lines = useMemo(() => sketch(shown, 340, 220, 26), [shown]);

  const makeCard = async (withNames: boolean) => {
    setNote(null);
    try {
      const l = sum.longest;
      const blob = await travelCard(shown, {
        title: year === 'all' ? t('tlCardAll') : t('tlCardYear', { y: year }),
        km: t('kmUnit'), trips: t('tlTrips'), stations: t('tlStations'), hours: t('tlHours'),
        longest: withNames && l ? t('tlLongest', { a: l.fromName, b: l.toName, n: Math.round(l.km ?? 0) }) : null,
        demo: shown.some((x) => x.demo) ? t('demo').toUpperCase() : null,
      });
      const file = new File([blob], `skrim-rail-${year}.png`, { type: 'image/png' });
      setCard({ file, url: URL.createObjectURL(file) });
    } catch { setNote(t('cardFailed')); }
  };
  const says = t('tlSays', { n: sum.trips, k: sum.km });
  const postTo = (where: PostTarget) => { if (!card) return; setPendingPostFile(where, card.file, says); navigate(`/pulse?create=${where}`); };
  const outside = async () => {
    if (!card) return;
    try { if ((await sharePicture(card.file, card.file.name, says)) === 'saved') setNote(t('savedInstead')); } catch { /* they closed the share sheet */ }
  };
  const remove = async (id: string) => {
    setAsking(null);
    try { await deleteTrip(id); setTrips((x) => (x ?? []).filter((y) => y.id !== id)); setCard(null); } catch (e) { setNote((e as Error).message || t('loadFailed')); }
  };
  const chip = (on: boolean) => `shrink-0 min-h-10 rounded-full px-4 text-xs font-bold ${on ? 'bg-white text-black' : 'bg-white/10 text-white/80'}`;
  const btn = 'min-h-11 rounded-2xl bg-white/10 hover:bg-white/15 text-sm font-bold px-3';

  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h,0px)+2rem)]">
      <RailHeader title={t('tlTitle')} sub={t('tlPrivate')} right={<button type="button" onClick={() => setAdding(true)} aria-label={t('tlAdd')} className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10"><Plus className="w-5 h-5 text-neon-blue" /></button>} />
      <main className="px-4 pt-4 flex flex-col gap-4">
        {err && <EmptyState icon={Ticket} title={err} actionLabel={t('retry')} onAction={() => setReload((n) => n + 1)} />}
        {!err && trips === null && <div className="h-40 rounded-3xl bg-white/5 animate-pulse" role="status" aria-label={t('tlTitle')} />}
        {!err && trips && trips.length === 0 && <EmptyState icon={Ticket} title={t('tlEmpty')} line={t('tlEmptyLine')} actionLabel={t('tlAdd')} onAction={() => setAdding(true)} />}
        {!err && trips && trips.length > 0 && (
          <>
            {years.length > 1 && <div className="flex gap-2 overflow-x-auto no-scrollbar" role="group" aria-label={t('tlYear')}>
              <button type="button" aria-pressed={year === 'all'} onClick={() => { setYear('all'); setCard(null); }} className={chip(year === 'all')}>{t('tlAll')}</button>
              {years.map((y) => <button key={y} type="button" aria-pressed={year === y} onClick={() => { setYear(y); setCard(null); }} className={chip(year === y)}>{y}</button>)}
            </div>}
            <section aria-label={t('tlTotals')} className="rounded-3xl border border-white/10 bg-gradient-to-br from-neon-purple/20 via-white/[0.03] to-neon-blue/15 p-4">
              <p className="text-4xl font-black tabular-nums">{sum.km.toLocaleString('en-IN')} <span className="text-base text-white/60">{t('kmUnit')}</span></p>
              <dl className="mt-2 flex gap-6 text-sm">
                {([['tlTrips', sum.trips], ['tlStations', sum.stations], ['tlHours', Math.round(sum.minutes / 60)]] as Array<[string, number]>).map(([k, n]) => <div key={k}><dd className="font-black tabular-nums">{n}</dd><dt className="text-[11px] text-white/60">{t(k)}</dt></div>)}
              </dl>
              {lines.length > 0 && (
                <svg viewBox="0 0 340 220" className="mt-3 w-full max-h-64" role="img" aria-label={t('tlSketch')}>
                  {lines.map((l, i) => { const m = bend(l.from, l.to); const d = `M${l.from[0]} ${l.from[1]}Q${m[0]} ${m[1]} ${l.to[0]} ${l.to[1]}`; return <g key={i} fill="none" strokeLinecap="round"><path d={d} stroke="#B026FF" strokeOpacity=".35" strokeWidth="6" /><path d={d} stroke="#00F0FF" strokeWidth="2" /></g>; })}
                  {lines.flatMap((l, i) => [l.from, l.to].map((p, k) => <circle key={`${i}-${k}`} cx={p[0]} cy={p[1]} r="3.5" fill="#fff" />))}
                </svg>
              )}
              {!card && <button type="button" disabled={shown.length === 0} onClick={() => void makeCard(names)} className="mt-3 w-full min-h-12 rounded-2xl bg-neon-blue text-black font-black flex items-center justify-center gap-2"><Share2 className="w-4 h-4" aria-hidden />{t('tlMakeCard')}</button>}
            </section>
            {card && (
              <section aria-label={t('tlCard')} className="rounded-3xl border border-white/10 bg-white/[0.03] p-3 flex flex-col gap-3">
                <img src={card.url} alt={says} className="w-full max-w-xs mx-auto rounded-2xl" />
                <label className="flex items-center gap-2 text-xs text-white/70 min-h-9"><input type="checkbox" checked={names} onChange={(e) => { setNames(e.target.checked); void makeCard(e.target.checked); }} className="w-4 h-4 accent-[#00F0FF]" />{t('tlShowNames')}</label>
                <div className="grid grid-cols-3 gap-2">
                  <button type="button" onClick={() => postTo('post')} className={btn}>Pulse</button>
                  <button type="button" onClick={() => postTo('spark')} className={btn}>Spark</button>
                  <button type="button" onClick={() => void outside()} className={btn}>{t('shareElsewhere')}</button>
                </div>
              </section>
            )}
            {note && <p role="status" className="text-sm text-amber-200">{note}</p>}
            <ul className="flex flex-col gap-2">
              {shown.map((x) => (
                <li key={x.id} className="rounded-2xl bg-white/5 px-3 py-2.5">
                  <div className="flex items-center gap-3">
                    <button type="button" onClick={() => navigate(`/rail/train/${encodeURIComponent(x.trainNumber)}`)} className="flex-1 min-w-0 flex items-center gap-3 text-left">
                      <TrainFront className="w-5 h-5 text-neon-blue shrink-0" aria-hidden />
                      <span className="min-w-0">
                        <span className="block text-sm font-bold truncate">{t('fromTo', { a: x.fromName, b: x.toName })}</span>
                        <span className="block text-xs text-white/60 truncate">{shortDate(x.boardedOn, lang)} {x.boardedOn.slice(0, 4)} · {x.trainNumber}{x.km !== null ? ` · ${t('km', { n: Math.round(x.km) })}` : ''}</span>
                      </span>
                    </button>
                    {x.demo && <RailDemoBadge />}
                    <button type="button" onClick={() => setAsking(asking === x.id ? null : x.id)} aria-label={t('tlRemove')} className="min-h-11 min-w-11 -mr-2 rounded-full flex items-center justify-center hover:bg-white/10"><Trash2 className="w-4 h-4 text-white/50" /></button>
                  </div>
                  {asking === x.id && <div className="mt-2 flex gap-2"><button type="button" onClick={() => void remove(x.id)} className="flex-1 min-h-11 rounded-xl bg-red-500/80 text-sm font-bold">{t('tlRemoveYes')}</button><button type="button" onClick={() => setAsking(null)} className="flex-1 min-h-11 rounded-xl bg-white/10 text-sm font-bold">{t('tlKeep')}</button></div>}
                </li>
              ))}
            </ul>
          </>
        )}
      </main>
      <RailAddTripSheet open={adding} onClose={() => setAdding(false)} onAdded={(x, already) => { if (already) setNote(t('tlAlready')); else { setNote(null); setCard(null); } setReload((n) => n + 1); }} />
    </div>
  );
}
