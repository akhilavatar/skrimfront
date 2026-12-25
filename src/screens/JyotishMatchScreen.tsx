/**
 * Jyotish Mitra round 11 — Kundli matching.
 *
 * Pick two of your saved profiles (each saved with that person's
 * permission). Shows Guna Milan out of 36 with all eight kootas, Nadi and
 * Bhakoot dosha (and when they're cancelled), Manglik for both, the ten
 * Poruthams, and where each person's Moon, Venus, Mars and Jupiter fall in
 * the other's chart. Every row opens the astrologer's explanation.
 */
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, ChevronLeft, Heart, Info, X } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { ExplainSheet, type ExplainTarget } from '../components/jyotish/ExplainSheet';
import { formatDay, getNakshatraTable, listProfiles, matchProfiles, NAKSHATRA_NAMES, RASHI_NAMES, signsOfNakshatra, type BirthProfile, type Manglik, type MatchPerson, type MatchResult, type NakshatraMatch } from '../lib/jyotishApi';
import { useJyotishUi } from '../hooks/useJyotishUi';
import { MatchWheels } from '../components/jyotish/MatchWheels';

const GRAHA_LABEL: Record<string, string> = { moon: 'Moon', venus: 'Venus', mars: 'Mars', jupiter: 'Jupiter' };
const ALL_GRAHAS: Record<string, string> = { sun: 'Sun', moon: 'Moon', mars: 'Mars', mercury: 'Mercury', jupiter: 'Jupiter', venus: 'Venus', saturn: 'Saturn', rahu: 'Rahu', ketu: 'Ketu' };
const ord = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;
const PORUTHAM_LABEL: Record<string, string> = {
  dina: 'Dina', gana: 'Gana', mahendra: 'Mahendra', stree_deergha: 'Stree Deergha', yoni: 'Yoni', rasi: 'Rasi', rasyadhipathi: 'Rasyadhipathi', vasya: 'Vasya', rajju: 'Rajju', vedha: 'Vedha',
};

export default function JyotishMatchScreen() {
  const navigate = useNavigate();
  const { t: ui } = useJyotishUi();
  const [profiles, setProfiles] = useState<BirthProfile[] | null>(null);
  const [groom, setGroom] = useState('');
  const [bride, setBride] = useState('');
  const [result, setResult] = useState<{ groom: MatchPerson; bride: MatchPerson; match: MatchResult } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [explain, setExplain] = useState<ExplainTarget | null>(null);
  const say = (key: string, label: string) => setExplain({ key, label });

  useEffect(() => { listProfiles().then((r) => setProfiles(r.profiles)).catch((e) => setError(e.message)); }, []);

  const run = async () => {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      setResult(await matchProfiles(groom, bride));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h,0px)+2rem)]">
      <header className="sticky top-0 z-30 bg-skrim-bg/95 backdrop-blur px-3 pt-4 pb-3 border-b border-white/5 flex items-center gap-2">
        <button type="button" onClick={() => navigate(-1)} aria-label="Go back" className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <h1 className="flex-1 text-lg font-bold">{ui('ui.screen.match', 'Kundli matching')}</h1>
        <button type="button" onClick={() => say('match.intro', 'How Kundli matching works')} aria-label="How matching works" className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10">
          <Info className="w-5 h-5 text-white/60" />
        </button>
      </header>

      <div className="p-4 flex flex-col gap-4">
        {profiles && profiles.length < 2 && (
          <EmptyState icon={Heart} title="Add both people first" line="Matching uses two saved birth profiles. Add the other person (with their permission) from the Jyotish Mitra home." actionLabel="Go to profiles" onAction={() => navigate('/jyotish')} />
        )}
        {profiles && profiles.length >= 2 && (
          <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-2">
            <label className="flex flex-col gap-1 text-xs text-white/60">
              Groom's chart
              <select value={groom} onChange={(e) => setGroom(e.target.value)} className="min-h-11 rounded-xl bg-white/5 border border-white/10 px-2 text-sm text-white [color-scheme:dark]">
                <option value="">Choose</option>
                {profiles.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs text-white/60">
              Bride's chart
              <select value={bride} onChange={(e) => setBride(e.target.value)} className="min-h-11 rounded-xl bg-white/5 border border-white/10 px-2 text-sm text-white [color-scheme:dark]">
                <option value="">Choose</option>
                {profiles.filter((p) => p.id !== groom).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
            <p className="text-[11px] text-white/45">Traditional rules count one chart as the groom's and one as the bride's; a few parts change with that direction.</p>
            <button type="button" disabled={!groom || !bride || busy} onClick={run} className="min-h-11 rounded-full bg-gradient-to-r from-pink-500 to-neon-purple text-sm font-bold disabled:opacity-40">
              {busy ? 'Matching…' : 'Match'}
            </button>
          </section>
        )}
        {error && <p className="text-sm text-rose-300">{error}</p>}
        {result && <Result r={result} say={say} />}
        {/* 3D round J6: the two charts side by side (3D-capable phones only) */}
        {result && <MatchWheels a={result.groom} b={result.bride} total={result.match.guna.total} ui={ui} />}
        <NakshatraTable />
        <p className="text-[11px] text-white/40 leading-relaxed">Matching is one traditional view. It doesn't decide whether two people will be happy together.</p>
      </div>
      <ExplainSheet target={explain} onClose={() => setExplain(null)} />
    </div>
  );
}

function Result({ r, say }: { r: { groom: MatchPerson; bride: MatchPerson; match: MatchResult }; say: (k: string, l: string) => void }) {
  const m = r.match;
  const pct = m.guna.total / 36;
  return (
    <>
      <button type="button" onClick={() => say(m.scoreKey, 'What this score means')} className="rounded-2xl bg-gradient-to-r from-pink-500/15 to-neon-purple/15 border border-white/10 p-4 text-left">
        <p className="text-xs text-white/60">{r.groom.name} and {r.bride.name}</p>
        <p className="text-4xl font-bold">{m.guna.total}<span className="text-lg text-white/60"> / 36</span></p>
        <div className="mt-2 h-2 rounded-full bg-white/10 overflow-hidden" aria-hidden>
          <div className={`h-full ${pct >= 28 / 36 ? 'bg-emerald-400' : pct >= 0.5 ? 'bg-amber-300' : 'bg-rose-400'}`} style={{ width: `${Math.round(pct * 100)}%` }} />
        </div>
        {(r.groom.timeAccuracy !== 'exact' || r.bride.timeAccuracy !== 'exact') && (
          <p className="mt-2 text-[11px] text-amber-200/80">A birth time isn't exact; if the Moon changed Nakshatra that day, a few points can change.</p>
        )}
      </button>

      <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-1" aria-label="Guna Milan">
        <h2 className="text-sm font-bold">Guna Milan</h2>
        {m.guna.kootas.map((k) => (
          <button key={k.id} type="button" onClick={() => say(`koota.${k.id}`, k.label)} className="min-h-11 rounded-lg px-2 text-left flex items-center gap-2 hover:bg-white/5">
            <span className="w-28 text-sm">{k.label}</span>
            <span className="flex-1 text-[11px] text-white/55 capitalize">{k.groom} · {k.bride}</span>
            <span className={`text-sm font-bold ${k.points === k.max ? 'text-emerald-300' : k.points === 0 ? 'text-rose-300' : 'text-amber-200'}`}>{k.points}/{k.max}</span>
          </button>
        ))}
        {m.guna.nadiDosha && <Dosha onTap={() => say('match.nadi_dosha', 'Nadi dosha')} text="Nadi dosha: both have the same Nadi." />}
        {m.guna.bhakootDosha && <Dosha onTap={() => say('match.bhakoot_dosha', 'Bhakoot dosha')} text="Bhakoot dosha: the Moon signs sit 2/12, 5/9 or 6/8 apart." />}
        {m.guna.cancellations.map((c) => <p key={c} className="text-[11px] text-emerald-200/80">{c}</p>)}
      </section>

      <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-2" aria-label="Manglik">
        <div className="flex items-center gap-2">
          <h2 className="flex-1 text-sm font-bold">Manglik</h2>
          <button type="button" onClick={() => say('match.manglik', 'Manglik dosha')} aria-label="About Manglik" className="min-h-9 min-w-9 rounded-full flex items-center justify-center hover:bg-white/10"><Info className="w-4 h-4 text-white/50" /></button>
        </div>
        <ManglikRow name={r.groom.name} m={m.manglik.groom} say={say} />
        <ManglikRow name={r.bride.name} m={m.manglik.bride} say={say} />
        {m.manglik.bothManglik && <p className="text-[11px] text-emerald-200/80">Both are Manglik, which traditionally cancels the dosha for the couple.</p>}
      </section>

      <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-1" aria-label="Poruthams">
        <h2 className="text-sm font-bold">Ten Poruthams ({m.poruthams.filter((p) => p.ok).length} of 10)</h2>
        {m.poruthams.map((p) => (
          <button key={p.id} type="button" onClick={() => say(`porutham.${p.id}`, PORUTHAM_LABEL[p.id])} className="min-h-10 rounded-lg px-2 text-left flex items-center gap-2 hover:bg-white/5">
            {p.ok ? <Check className="w-4 h-4 text-emerald-300" aria-label="Matches" /> : <X className="w-4 h-4 text-rose-300" aria-label="Doesn't match" />}
            <span className="w-32 text-sm">{PORUTHAM_LABEL[p.id]}</span>
            <span className="flex-1 text-[11px] text-white/50 capitalize">{p.detail}</span>
          </button>
        ))}
      </section>

      <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-1" aria-label="Charts together">
        <div className="flex items-center gap-2">
          <h2 className="flex-1 text-sm font-bold">How the charts touch</h2>
          <button type="button" onClick={() => say('match.synastry', 'How the two charts touch each other')} aria-label="About this" className="min-h-9 min-w-9 rounded-full flex items-center justify-center hover:bg-white/10"><Info className="w-4 h-4 text-white/50" /></button>
        </div>
        {m.synastry.map((s, i) => (
          <p key={i} className="text-xs text-white/70">
            {(s.owner === 'groom' ? r.groom : r.bride).name}'s {GRAHA_LABEL[s.graha]} falls in {(s.owner === 'groom' ? r.bride : r.groom).name}'s {ord(s.house)} house
          </p>
        ))}
      </section>

      {m.dasaPorutham && (
        <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-1" aria-label="Dasa Porutham">
          <div className="flex items-center gap-2">
            <h2 className="flex-1 text-sm font-bold">Dasa Porutham: {m.dasaPorutham.ok ? 'fine' : 'worth a look'}</h2>
            <button type="button" onClick={() => say('match.dasa_porutham', 'Dasa Porutham')} aria-label="About Dasa Porutham" className="min-h-9 min-w-9 rounded-full flex items-center justify-center hover:bg-white/10"><Info className="w-4 h-4 text-white/50" /></button>
          </div>
          <p className="text-xs text-white/75">
            Born in {ALL_GRAHAS[m.dasaPorutham.birthLords.groom]} and {ALL_GRAHAS[m.dasaPorutham.birthLords.bride]} Mahadashas: {m.dasaPorutham.birthLords.relation === 'friends' ? 'friendly lords' : m.dasaPorutham.birthLords.relation === 'enemies' ? 'the lords are enemies' : 'neutral lords'}.
          </p>
          {m.dasaPorutham.sandhi.length === 0 ? (
            <p className="text-xs text-white/60">No Mahadasha changes within six months of each other in the next 30 years.</p>
          ) : (
            m.dasaPorutham.sandhi.map((x) => (
              <p key={x.groomChange} className="text-xs text-amber-200/85">Both change Mahadasha close together: {r.groom.name} on {formatDay(x.groomChange)}, {r.bride.name} on {formatDay(x.brideChange)}.</p>
            ))
          )}
          {m.dasaPorutham.sameLord.length > 0 && (
            <p className="text-[11px] text-white/50">Same Mahadasha for both: {m.dasaPorutham.sameLord.map((x) => `${ALL_GRAHAS[x.lord]} (${formatDay(x.from)} to ${formatDay(x.to)})`).join('; ')}.</p>
          )}
        </section>
      )}

      <ul className="text-[11px] text-white/40 leading-relaxed list-disc pl-4">{m.notes.map((n) => <li key={n}>{n}</li>)}</ul>
    </>
  );
}

function Dosha({ text, onTap }: { text: string; onTap: () => void }) {
  return <button type="button" onClick={onTap} className="text-left text-xs text-rose-200 rounded-lg bg-rose-500/10 border border-rose-400/20 p-2 min-h-10">{text}</button>;
}

function ManglikRow({ name, m, say }: { name: string; m: Manglik; say: (k: string, l: string) => void }) {
  const from = [m.fromLagna ? 'Lagna' : null, m.fromMoon ? 'Moon' : null, m.fromVenus ? 'Venus' : null].filter(Boolean).join(', ');
  return (
    <div className="flex flex-col gap-0.5">
      <p className="text-sm">
        <b>{name}:</b> {m.level === 'none' ? 'Not Manglik' : `${m.level === 'strong' ? 'Manglik' : 'Mildly Manglik'} (from ${from}${typeof m.percent === 'number' ? `, ${m.percent}%` : ''})`}
      </p>
      {m.cancelledBy.map((c) => (
        <button key={c} type="button" onClick={() => say('match.manglik_bhanga', 'Manglik dosha cancelled')} className="text-left text-[11px] text-emerald-200/80 min-h-8">{c}</button>
      ))}
    </div>
  );
}

/** Round 21: no saved charts needed — one Nakshatra against all the others. */
function NakshatraTable() {
  const [nak, setNak] = useState(0);
  const [rashi, setRashi] = useState(0);
  const [side, setSide] = useState<'groom' | 'bride'>('groom');
  const [rows, setRows] = useState<NakshatraMatch[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const signs = nak ? signsOfNakshatra(nak) : [];
  useEffect(() => {
    setRows(null);
    if (!nak || !rashi) return;
    setError(null);
    getNakshatraTable(nak, rashi, side).then(setRows).catch((e) => setError(e.message));
  }, [nak, rashi, side]);
  return (
    <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-2" aria-label="Match by Nakshatra">
      <h2 className="text-sm font-bold">Match by Nakshatra</h2>
      <p className="text-xs text-white/60">Don't have both birth charts? Pick one person's birth Nakshatra to see how it matches every other Nakshatra.</p>
      <div className="grid grid-cols-2 gap-2">
        <select value={nak} onChange={(e) => { const n = Number(e.target.value); setNak(n); const s2 = n ? signsOfNakshatra(n) : []; setRashi(s2.length === 1 ? s2[0] : 0); }} aria-label="Birth Nakshatra" className="min-h-11 rounded-xl bg-white/5 border border-white/10 px-2 text-sm text-white [color-scheme:dark]">
          <option value={0}>Nakshatra</option>
          {NAKSHATRA_NAMES.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}
        </select>
        <select value={rashi} onChange={(e) => setRashi(Number(e.target.value))} disabled={signs.length < 2} aria-label="Moon sign" className="min-h-11 rounded-xl bg-white/5 border border-white/10 px-2 text-sm text-white [color-scheme:dark] disabled:opacity-60">
          {signs.length !== 1 && <option value={0}>Moon sign</option>}
          {signs.map((r) => <option key={r} value={r}>{RASHI_NAMES[r - 1]}</option>)}
        </select>
      </div>
      <div className="flex gap-2" role="group" aria-label="This person is the">
        {(['groom', 'bride'] as const).map((s) => (
          <button key={s} type="button" aria-pressed={side === s} onClick={() => setSide(s)} className={`min-h-11 px-4 rounded-full text-xs font-bold border ${side === s ? 'bg-neon-purple/25 border-neon-purple/60' : 'bg-white/5 border-white/10'}`}>{s === 'groom' ? 'Groom' : 'Bride'}</button>
        ))}
      </div>
      {error && <p className="text-xs text-rose-300">{error}</p>}
      {rows && (
        <div className="flex flex-col gap-1 max-h-80 overflow-y-auto no-scrollbar">
          {rows.map((r) => (
            <div key={`${r.nakshatra}-${r.rashi}`} className={`flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs ${r.suitable ? 'bg-emerald-500/10' : 'bg-white/[0.03]'}`}>
              <span className="flex-1"><b className="text-sm">{r.name}</b> <span className="text-white/50">· {RASHI_NAMES[r.rashi - 1]}</span></span>
              {r.nadiDosha && <span className="text-rose-300">Nadi</span>}
              {r.bhakootDosha && <span className="text-amber-300">Bhakoot</span>}
              <span className="font-bold w-12 text-right">{r.total}/36</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
