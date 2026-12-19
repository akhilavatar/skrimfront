/**
 * Jyotish Mitra round 13 — Muhurat finder and Prashna.
 *
 * Muhurat: pick the event, the first day and how many days, and (if you
 * like) up to two people whose Tarabala and Chandrabala must be good. Shows
 * each day's good windows with the Choghadiya and the Lagna at the start,
 * and why other days were left out.
 * Prashna: ask a question now; the chart for this moment gives a classical
 * lean (yes, mixed or no) with its reasons.
 */
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, Info, MapPin } from 'lucide-react';
import { ExplainSheet, type ExplainTarget } from '../components/jyotish/ExplainSheet';
import { KundliChart } from '../components/jyotish/KundliChart';
import { PanchangPlacePicker } from '../components/jyotish/PanchangPlacePicker';
import {
  askPrashna, findMuhurat, formatPanchangTime, getPanchangPlace, getTexts, listProfiles, setPanchangPlace, todayIn, RASHI_NAMES,
  type BirthProfile, type ExplainText, type MuhuratEvent, type MuhuratResult, type PanchangPlace, type PrashnaResult,
} from '../lib/jyotishApi';
import { useJyotishUi } from '../hooks/useJyotishUi';

const EVENTS: Array<[MuhuratEvent, string]> = [
  ['marriage', 'Marriage'], ['griha_pravesh', 'Housewarming (Griha Pravesh)'], ['vehicle', 'Buying a vehicle'], ['business', 'Starting a business'],
  ['namkaran', 'Naming ceremony'], ['travel', 'Travel'], ['property', 'Buying property'], ['general', 'Any good start'],
];
const TOPICS: Array<[string, string]> = [
  ['marriage', 'Marriage or a relationship'], ['job', 'Job or career'], ['health', 'Health or recovery'], ['money', 'Money or a gain'],
  ['lost', 'Something lost'], ['travel', 'A journey'], ['property', 'Home or property'], ['education', 'Studies or an exam'], ['legal', 'A dispute or case'], ['general', 'Will my wish come true?'],
];
const LEAN: Record<PrashnaResult['lean'], { word: string; cls: string }> = {
  yes: { word: 'Leans yes', cls: 'text-emerald-300' },
  mixed: { word: 'Mixed', cls: 'text-amber-200' },
  no: { word: 'Leans no', cls: 'text-rose-300' },
};

function chartStyle(): 'north' | 'south' {
  try { return localStorage.getItem('skrim_jyotish_chart_style') === 'south' ? 'south' : 'north'; } catch { return 'north'; }
}

export default function JyotishMuhuratScreen() {
  const navigate = useNavigate();
  const { t: ui } = useJyotishUi();
  const [tab, setTab] = useState<'muhurat' | 'prashna'>('muhurat');
  const [place, setPlace] = useState<PanchangPlace>(() => getPanchangPlace());
  const [picking, setPicking] = useState(false);
  const [explain, setExplain] = useState<ExplainTarget | null>(null);
  const say = (key: string, label: string) => setExplain({ key, label });

  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h,0px)+2rem)]">
      <header className="sticky top-0 z-30 bg-skrim-bg/95 backdrop-blur px-3 pt-4 pb-3 border-b border-white/5 flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => navigate(-1)} aria-label="Go back" className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="text-lg font-bold">{ui('ui.screen.muhurat', 'Muhurat and Prashna')}</h1>
            <button type="button" onClick={() => setPicking(true)} className="text-xs text-white/60 inline-flex items-center gap-1 min-h-8">
              <MapPin className="w-3.5 h-3.5" aria-hidden /> {place.label} · change
            </button>
          </div>
        </div>
        <div className="flex gap-2" role="tablist">
          {([['muhurat', 'Find a Muhurat'], ['prashna', 'Ask a question']] as const).map(([t, label]) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`flex-1 min-h-10 rounded-full text-xs font-bold ${tab === t ? 'bg-neon-purple/30 text-white' : 'bg-white/5 text-white/60'}`}>{label}</button>
          ))}
        </div>
      </header>
      <div className="p-4 flex flex-col gap-4">
        {tab === 'muhurat' ? <MuhuratTab place={place} say={say} /> : <PrashnaTab place={place} say={say} />}
      </div>
      {picking && <PanchangPlacePicker onPick={(p) => { setPanchangPlace(p); setPlace(p); setPicking(false); }} onClose={() => setPicking(false)} />}
      <ExplainSheet target={explain} onClose={() => setExplain(null)} />
    </div>
  );
}

function MuhuratTab({ place, say }: { place: PanchangPlace; say: (k: string, l: string) => void }) {
  const [event, setEvent] = useState<MuhuratEvent>('general');
  const [from, setFrom] = useState(() => todayIn(place.timeZone));
  const [days, setDays] = useState(30);
  const [profiles, setProfiles] = useState<BirthProfile[]>([]);
  const [who, setWho] = useState<string[]>([]);
  const [result, setResult] = useState<MuhuratResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showSkipped, setShowSkipped] = useState(false);

  useEffect(() => { listProfiles().then((r) => setProfiles(r.profiles)).catch(() => { /* optional */ }); }, []);

  const toggle = (id: string) => setWho((w) => (w.includes(id) ? w.filter((x) => x !== id) : w.length < 2 ? [...w, id] : w));
  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      setResult(await findMuhurat(event, from, days, place, who));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const tz = place.timeZone;

  return (
    <>
      <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <select value={event} onChange={(e) => setEvent(e.target.value as MuhuratEvent)} aria-label="Event" className="flex-1 min-h-11 rounded-xl bg-white/5 border border-white/10 px-2 text-sm text-white [color-scheme:dark]">
            {EVENTS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
          <button type="button" onClick={() => say(`muhurat.${event}`, EVENTS.find(([id]) => id === event)![1])} aria-label="About this event" className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10"><Info className="w-4 h-4 text-white/50" /></button>
        </div>
        <div className="flex gap-2">
          <label className="flex-1 flex flex-col gap-1 text-xs text-white/60">
            From
            <input type="date" value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} className="min-h-11 rounded-xl bg-white/5 border border-white/10 px-2 text-sm text-white [color-scheme:dark]" />
          </label>
          <label className="w-32 flex flex-col gap-1 text-xs text-white/60">
            Days
            <select value={days} onChange={(e) => setDays(Number(e.target.value))} className="min-h-11 rounded-xl bg-white/5 border border-white/10 px-2 text-sm text-white [color-scheme:dark]">
              {[7, 15, 30, 60].map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </label>
        </div>
        {profiles.length > 0 && (
          <div className="flex flex-col gap-1">
            <p className="text-xs text-white/60">Check it suits (up to two):</p>
            <div className="flex flex-wrap gap-1.5">
              {profiles.map((p) => (
                <button key={p.id} type="button" aria-pressed={who.includes(p.id)} onClick={() => toggle(p.id)} className={`min-h-9 px-3 rounded-full text-xs font-bold ${who.includes(p.id) ? 'bg-premium-gold/25' : 'bg-white/5 text-white/60'}`}>{p.name}</button>
              ))}
            </div>
          </div>
        )}
        <button type="button" disabled={busy} onClick={run} className="min-h-11 rounded-full bg-gradient-to-r from-neon-purple to-neon-blue text-sm font-bold disabled:opacity-40">
          {busy ? 'Searching… this takes a few seconds' : 'Find good times'}
        </button>
      </section>
      {error && <p className="text-sm text-rose-300">{error}</p>}
      {result && (
        <>
          {result.days.length === 0 && <p className="text-sm text-white/60">No time in these days meets every rule. Try more days.</p>}
          {result.days.map((d) => (
            <section key={d.date} className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-1.5">
              <p className="text-sm font-bold">{new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${d.date}T12:00:00Z`))}</p>
              <p className="text-[11px] text-white/55">{d.tithi} · {d.nakshatra}</p>
              {d.windows.map((w) => (
                <div key={w.start} className="rounded-xl bg-emerald-500/10 border border-emerald-400/20 px-2.5 py-2 flex items-center gap-2">
                  <span className="flex-1 text-sm font-semibold">{formatPanchangTime(w.start, tz, d.date)} to {formatPanchangTime(w.end, tz, d.date)}</span>
                  <span className="text-[11px] text-white/60">{w.choghadiya}{w.lagna ? ` · ${RASHI_NAMES[w.lagna - 1]} Lagna${w.fixedLagna ? ' (fixed)' : ''}` : ''}</span>
                </div>
              ))}
            </section>
          ))}
          {result.skipped.length > 0 && (
            <button type="button" onClick={() => setShowSkipped((s) => !s)} className="text-left text-xs text-white/55 min-h-9">
              {showSkipped ? 'Hide' : 'Show'} the {result.skipped.length} days left out and why
            </button>
          )}
          {showSkipped && result.skipped.map((s) => <p key={s.date} className="text-[11px] text-white/50">{s.date}: {s.why}</p>)}
          <ul className="text-[11px] text-white/40 leading-relaxed list-disc pl-4">{result.notes.map((n) => <li key={n}>{n}</li>)}</ul>
        </>
      )}
    </>
  );
}

function PrashnaTab({ place, say }: { place: PanchangPlace; say: (k: string, l: string) => void }) {
  const [topic, setTopic] = useState('general');
  const [result, setResult] = useState<PrashnaResult | null>(null);
  const [texts, setTexts] = useState<Record<string, ExplainText>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ask = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await askPrashna(topic, place);
      setResult(r);
      setTexts(await getTexts([`prashna.${r.lean}`, `prashna.topic.${topic}`]).catch(() => ({})));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <p className="flex-1 text-sm">Hold your question in mind, pick its subject, and ask.</p>
          <button type="button" onClick={() => say('prashna.intro', 'How a Prashna is read')} aria-label="How a Prashna is read" className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10"><Info className="w-4 h-4 text-white/50" /></button>
        </div>
        <select value={topic} onChange={(e) => setTopic(e.target.value)} aria-label="Subject" className="min-h-11 rounded-xl bg-white/5 border border-white/10 px-2 text-sm text-white [color-scheme:dark]">
          {TOPICS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
        <button type="button" disabled={busy} onClick={ask} className="min-h-11 rounded-full bg-gradient-to-r from-neon-purple to-neon-blue text-sm font-bold disabled:opacity-40">{busy ? 'Casting the chart…' : 'Ask now'}</button>
        <p className="text-[11px] text-white/40">The chart is cast for this moment at {place.label}. Your question isn't sent or saved, only its subject.</p>
      </section>
      {error && <p className="text-sm text-rose-300">{error}</p>}
      {result && (
        <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-2">
          <p className={`text-2xl font-bold ${LEAN[result.lean].cls}`}>{LEAN[result.lean].word}</p>
          {texts[`prashna.${result.lean}`] && <p className="text-sm text-white/75">{texts[`prashna.${result.lean}`].simple}</p>}
          <ul className="flex flex-col gap-1">
            {result.reasons.map((r) => <li key={r.text} className={`text-xs ${r.good ? 'text-emerald-200' : 'text-rose-200'}`}>{r.good ? '+ ' : '− '}{r.text}</li>)}
          </ul>
          <KundliChart chart={result.chart} style={chartStyle()} onHouse={(h) => say(`house.${h}`, `House ${h}`)} />
          <p className="text-[11px] text-white/40">A Prashna is one traditional view of a question. Please don't make health, legal or money decisions on it alone.</p>
        </section>
      )}
    </>
  );
}
