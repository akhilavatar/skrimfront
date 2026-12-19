/**
 * Jyotish Mitra round 7 — the year's festivals, vrats and sky events.
 *
 * Festivals and vrats (Ekadashi, Pradosh, Sankashti, Shivaratri, Purnima,
 * Amavasya), Sankrantis, Pitru Paksha, eclipses (and whether they can be seen
 * here), planets changing sign, turning retrograde or direct, and combust
 * periods. A Tithi birthday finder for any profile. Everything can be saved
 * to the phone's calendar as an .ics file.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarPlus, ChevronLeft, ChevronRight, Info, MapPin } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { ExplainSheet, type ExplainTarget } from '../components/jyotish/ExplainSheet';
import { PanchangPlacePicker } from '../components/jyotish/PanchangPlacePicker';
import { buildIcs, downloadIcs, type IcsItem } from '../lib/jyotishIcs';
import {
  formatPanchangTime, getPanchangPlace, getTithiBirthday, getYearCalendar, listProfiles, setPanchangPlace, todayIn, RASHI_NAMES,
  type BirthProfile, type GrahaId, type PanchangPlace, type TithiBirthday, type YearCalendar,
} from '../lib/jyotishApi';
import { useJyotishUi } from '../hooks/useJyotishUi';

type Filter = 'festival' | 'vrat' | 'sankranti' | 'eclipse' | 'planets' | 'pitru';
const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: 'festival', label: 'Festivals' },
  { id: 'vrat', label: 'Vrats' },
  { id: 'sankranti', label: 'Sankranti' },
  { id: 'eclipse', label: 'Eclipses' },
  { id: 'planets', label: 'Planets' },
  { id: 'pitru', label: 'Pitru Paksha' },
];
const GRAHA_LABEL: Record<GrahaId, string> = {
  sun: 'Sun', moon: 'Moon', mars: 'Mars', mercury: 'Mercury', jupiter: 'Jupiter', venus: 'Venus', saturn: 'Saturn', rahu: 'Rahu', ketu: 'Ketu',
};

interface Item {
  date: string;
  title: string;
  sub?: string;
  filter: Filter;
  explain: ExplainTarget;
  ics: IcsItem;
}

function itemsOf(c: YearCalendar): Item[] {
  const tz = c.place.timeZone;
  const out: Item[] = [];
  for (const e of c.events) {
    const filter: Filter = e.kind === 'sankranti' ? 'sankranti' : e.kind;
    out.push({ date: e.date, title: e.name, sub: e.month, filter, explain: { key: e.key, label: e.name }, ics: { uid: `${e.id}-${e.date}`, title: e.name, date: e.date, description: `${e.month} (Amanta)` } });
  }
  for (const p of c.pitruPaksha) {
    out.push({ date: p.date, title: `Shraddha: ${p.tithi}`, sub: 'Pitru Paksha', filter: 'pitru', explain: { key: 'calendar.pitru_paksha', label: 'Pitru Paksha' }, ics: { uid: `shraddha-${p.date}`, title: `Shraddha: ${p.tithi}`, date: p.date } });
  }
  for (const e of c.eclipses) {
    const name = `${e.type.charAt(0).toUpperCase()}${e.type.slice(1)} ${e.kind} eclipse`;
    const date = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(e.peak));
    const when = e.start && e.end ? `${formatPanchangTime(e.start, tz, date)} to ${formatPanchangTime(e.end, tz, date)}` : `peak ${formatPanchangTime(e.peak, tz, date)}`;
    out.push({
      date,
      title: name,
      sub: `${e.visibleHere ? 'Seen here' : 'Not seen here'} · ${when}`,
      filter: 'eclipse',
      explain: { key: 'calendar.eclipse', label: 'Eclipses (Grahan)' },
      ics: { uid: `eclipse-${e.peak}`, title: `${name}${e.visibleHere ? '' : ' (not seen here)'}`, start: e.start ?? e.peak, end: e.end ?? e.peak },
    });
  }
  for (const t of c.transits) {
    const title = `${GRAHA_LABEL[t.graha]} enters ${RASHI_NAMES[t.to - 1]}`;
    out.push({ date: t.date, title, sub: `from ${RASHI_NAMES[t.from - 1]} · ${formatPanchangTime(t.at, tz)}`, filter: 'planets', explain: { key: 'calendar.transit', label: 'A planet changing sign' }, ics: { uid: `transit-${t.graha}-${t.at}`, title, date: t.date } });
  }
  for (const s of c.stations) {
    const title = `${GRAHA_LABEL[s.graha]} turns ${s.turns}`;
    out.push({ date: s.date, title, sub: formatPanchangTime(s.at, tz), filter: 'planets', explain: { key: 'calendar.retrograde', label: 'Retrograde (Vakri) and direct' }, ics: { uid: `station-${s.graha}-${s.at}`, title, date: s.date } });
  }
  for (const a of c.asta) {
    const date = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(a.start));
    const title = `${GRAHA_LABEL[a.graha]} combust (Asta)`;
    const until = a.end ? `until ${new Intl.DateTimeFormat('en-IN', { timeZone: tz, day: 'numeric', month: 'short' }).format(new Date(a.end))}` : 'into next year';
    out.push({ date, title, sub: until, filter: 'planets', explain: { key: 'calendar.asta', label: 'Combust (Asta) planets' }, ics: { uid: `asta-${a.graha}-${a.start}`, title: `${title} ${until}`, date } });
  }
  return out.sort((x, y) => x.date.localeCompare(y.date) || x.title.localeCompare(y.title));
}

export default function JyotishCalendarScreen() {
  const navigate = useNavigate();
  const { t: ui } = useJyotishUi();
  const [place, setPlace] = useState<PanchangPlace>(() => getPanchangPlace());
  const [year, setYear] = useState(() => Number(todayIn(getPanchangPlace().timeZone).slice(0, 4)));
  const [data, setData] = useState<YearCalendar | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [on, setOn] = useState<Set<Filter>>(() => new Set<Filter>(['festival', 'vrat', 'sankranti', 'eclipse']));
  const [picking, setPicking] = useState(false);
  const [explain, setExplain] = useState<ExplainTarget | null>(null);
  const [reload, setReload] = useState(0);
  const [profiles, setProfiles] = useState<BirthProfile[]>([]);
  const [tbFor, setTbFor] = useState('');
  const [tb, setTb] = useState<TithiBirthday | null>(null);
  const [tbMsg, setTbMsg] = useState<string | null>(null);

  useEffect(() => { listProfiles().then((r) => setProfiles(r.profiles)).catch(() => { /* finder stays hidden */ }); }, []);

  useEffect(() => {
    let live = true;
    setState('loading');
    getYearCalendar(year, place)
      .then((c) => { if (live) { setData(c); setState('ready'); } })
      .catch((e) => { if (live) { setError(e.message); setState('error'); } });
    return () => { live = false; };
  }, [year, place, reload]);

  useEffect(() => {
    setTb(null);
    setTbMsg(null);
    if (!tbFor) return;
    let live = true;
    getTithiBirthday(tbFor, year, place)
      .then((r) => { if (!live) return; setTb(r.tithiBirthday); if (r.timeAccuracy !== 'exact') setTbMsg('The birth time is not exact, so the birth Tithi may be off by one.'); })
      .catch((e) => live && setTbMsg(e.message));
    return () => { live = false; };
  }, [tbFor, year, place]);

  const items = useMemo(() => (data ? itemsOf(data) : []), [data]);
  const shown = items.filter((i) => on.has(i.filter));
  const byMonth = useMemo(() => {
    const m = new Map<string, Item[]>();
    for (const it of shown) {
      const k = it.date.slice(0, 7);
      if (!m.has(k)) m.set(k, []);
      m.get(k)!.push(it);
    }
    return [...m.entries()];
  }, [shown]);
  const today = todayIn(place.timeZone);

  const toggle = (f: Filter) => setOn((s) => {
    const n = new Set(s);
    if (n.has(f)) n.delete(f);
    else n.add(f);
    return n;
  });

  const exportIcs = () => {
    const extra: IcsItem[] = tb ? tb.dates.map((d) => ({ uid: `tithi-birthday-${tbFor}-${d}`, title: `Tithi birthday (${profiles.find((p) => p.id === tbFor)?.name ?? ''})`.replace(' ()', ''), date: d })) : [];
    downloadIcs(`jyotish-mitra-${year}.ics`, buildIcs(`Jyotish Mitra ${year}`, [...shown.map((i) => i.ics), ...extra]));
  };

  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h,0px)+2rem)]">
      <header className="sticky top-0 z-30 bg-skrim-bg/95 backdrop-blur px-3 pt-4 pb-3 border-b border-white/5 flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => navigate(-1)} aria-label="Go back" className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="text-lg font-bold">{ui('ui.screen.calendar', 'Festivals and vrats')}</h1>
            <button type="button" onClick={() => setPicking(true)} className="text-xs text-white/60 inline-flex items-center gap-1 min-h-8">
              <MapPin className="w-3.5 h-3.5" aria-hidden /> {place.label} · change
            </button>
          </div>
          <button type="button" disabled={!data} onClick={exportIcs} className="min-h-11 px-3 rounded-full glass-panel text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-40">
            <CalendarPlus className="w-4 h-4" aria-hidden /> Save to calendar
          </button>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setYear((y) => Math.max(1900, y - 1))} aria-label="Previous year" className="min-h-11 min-w-11 rounded-full glass-panel flex items-center justify-center"><ChevronLeft className="w-4 h-4" /></button>
          <p className="flex-1 text-center text-base font-bold">{year}</p>
          <button type="button" onClick={() => setYear((y) => Math.min(2100, y + 1))} aria-label="Next year" className="min-h-11 min-w-11 rounded-full glass-panel flex items-center justify-center"><ChevronRight className="w-4 h-4" /></button>
        </div>
        <div className="flex gap-2 overflow-x-auto no-scrollbar">
          {FILTERS.map((f) => (
            <button key={f.id} type="button" aria-pressed={on.has(f.id)} onClick={() => toggle(f.id)} className={`shrink-0 min-h-9 px-3 rounded-full text-xs font-bold ${on.has(f.id) ? 'bg-neon-purple/30 text-white' : 'bg-white/5 text-white/55'}`}>
              {f.label}
            </button>
          ))}
        </div>
      </header>

      <div className="p-4 flex flex-col gap-4">
        {state === 'loading' && <p className="text-sm text-white/50">Working out {year}… this takes a few seconds.</p>}
        {state === 'error' && <EmptyState title="Couldn't load the calendar" line={error || 'Check your internet and try again.'} actionLabel="Try again" onAction={() => setReload((n) => n + 1)} />}

        {profiles.length > 0 && (
          <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-2" aria-label="Tithi birthday">
            <div className="flex items-center gap-2">
              <h2 className="flex-1 text-sm font-bold">Tithi birthday in {year}</h2>
              <button type="button" onClick={() => setExplain({ key: 'calendar.tithi_birthday', label: 'Tithi birthday' })} aria-label="About Tithi birthday" className="min-h-9 min-w-9 rounded-full flex items-center justify-center hover:bg-white/10"><Info className="w-4 h-4 text-white/50" /></button>
            </div>
            <select value={tbFor} onChange={(e) => setTbFor(e.target.value)} aria-label="Whose Tithi birthday" className="min-h-10 rounded-xl bg-white/5 border border-white/10 px-2 text-sm text-white [color-scheme:dark]">
              <option value="">Choose a person</option>
              {profiles.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            {tb && (
              <p className="text-sm">
                {tb.paksha === 'shukla' ? 'Shukla' : 'Krishna'} {tb.birthTithiName} in {tb.month}:{' '}
                <span className="font-bold">{tb.dates.length ? tb.dates.map((d) => new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`))).join(' and ') : `not in ${year}`}</span>
              </p>
            )}
            {tbMsg && <p className="text-xs text-amber-200/80">{tbMsg}</p>}
          </section>
        )}

        {state === 'ready' && byMonth.length === 0 && <p className="text-sm text-white/50">Nothing to show. Turn on a filter above.</p>}
        {state === 'ready' && byMonth.map(([ym, list]) => (
          <section key={ym} aria-label={ym} className="flex flex-col gap-1.5">
            <h2 className="text-sm font-bold text-white/80">
              {new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${ym}-15T12:00:00Z`))}
            </h2>
            {list.map((it, i) => (
              <button
                key={`${it.ics.uid}-${i}`}
                type="button"
                onClick={() => setExplain(it.explain)}
                className={`min-h-11 rounded-2xl border p-3 text-left flex items-center gap-3 ${it.date === today ? 'border-neon-blue/50 bg-neon-blue/10' : 'border-white/10 bg-white/[0.03]'} ${it.date < today ? 'opacity-60' : ''}`}
              >
                <span className="w-10 shrink-0 text-center">
                  <span className="block text-lg font-bold leading-none">{Number(it.date.slice(8))}</span>
                  <span className="block text-[10px] text-white/50">{new Intl.DateTimeFormat('en-IN', { weekday: 'short', timeZone: 'UTC' }).format(new Date(`${it.date}T12:00:00Z`))}</span>
                </span>
                <span className="flex-1 min-w-0">
                  <span className={`block text-sm font-bold ${it.filter === 'festival' ? 'text-premium-gold' : ''}`}>{it.title}</span>
                  {it.sub && <span className="block text-[11px] text-white/55">{it.sub}</span>}
                </span>
              </button>
            ))}
          </section>
        ))}

        {data && (
          <ul className="text-[11px] text-white/40 leading-relaxed list-disc pl-4">
            {data.notes.map((n) => <li key={n}>{n}</li>)}
          </ul>
        )}
      </div>

      {picking && <PanchangPlacePicker onPick={(p) => { setPanchangPlace(p); setPlace(p); setPicking(false); }} onClose={() => setPicking(false)} />}
      <ExplainSheet target={explain} onClose={() => setExplain(null)} />
    </div>
  );
}
