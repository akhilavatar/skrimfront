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
import { isPassRequired, listProfiles, matchProfiles, type BirthProfile, type Manglik, type MatchPerson, type MatchResult } from '../lib/jyotishApi';
import { useJyotishUi } from '../hooks/useJyotishUi';
import { PassRequiredCard } from '../components/jyotish/PassRequiredCard';

const GRAHA_LABEL: Record<string, string> = { moon: 'Moon', venus: 'Venus', mars: 'Mars', jupiter: 'Jupiter' };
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
  const [locked, setLocked] = useState(false);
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
      if (isPassRequired(e)) setLocked(true); else setError(e.message);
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
        {locked && <PassRequiredCard what="Kundli matching" />}
        {error && <p className="text-sm text-rose-300">{error}</p>}
        {result && <Result r={result} say={say} />}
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
        <b>{name}:</b> {m.level === 'none' ? 'Not Manglik' : `${m.level === 'strong' ? 'Manglik' : 'Mildly Manglik'} (from ${from})`}
      </p>
      {m.cancelledBy.map((c) => (
        <button key={c} type="button" onClick={() => say('match.manglik_bhanga', 'Manglik dosha cancelled')} className="text-left text-[11px] text-emerald-200/80 min-h-8">{c}</button>
      ))}
    </div>
  );
}
