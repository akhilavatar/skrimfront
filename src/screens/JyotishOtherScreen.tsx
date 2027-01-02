/**
 * Jyotish Mitra round 14 — numerology, Tarot, Vastu and Pancha Pakshi.
 *
 * Numerology: birth, destiny and name numbers (Chaldean or Pythagorean),
 * how well they agree, lucky numbers, and gentle spelling suggestions.
 * Tarot: a fresh draw for reflection, with the astrologer's meanings.
 * Vastu: pick a part of the home and its direction to see if it is best,
 * fine or better avoided. Pancha Pakshi: your birth bird.
 * Round 27: KP horary (Prashna) from a number 1 to 249, for now and here.
 * Round 29: KP transits, the days a planet enters a star and sub.
 * Round 45: 3D views (cards that shuffle and turn, a glowing Lo Shu grid,
 * a Vastu house you can turn, the five birds, the 249-number KP wheel), each
 * with a plain 2D view for reduced motion, slow phones or by choice.
 */
import React, { useEffect, useMemo, useState } from 'react';
// 2.5D round 14: these tools are drawn flat with depth (no 3D), on every device.
import { KpWheelFlat, LoShuTiles, PakshiBirds, TarotCards, VastuPlot } from '../components/jyotish/OtherTools25D';
import { LOSHU_ORDER, loShuCounts } from '../lib/jyotish3d/loshuMath';
import { kpParts } from '../lib/jyotish3d/kpMath';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import {
  checkHouseFacing, devicePosition, drawTarot, formatDay, getKpHorary, getKpTransits, getNumerology, getPanchaPakshi, getTexts, getVastu, listProfiles,
  RASHI_NAMES,
  type BirthProfile, type ExplainText, type GrahaId, type KpTransitChange, type HouseFacing, type KpHorary, type NumerologyReport, type TarotDraw, type VastuDirection, type VastuGuide,
} from '../lib/jyotishApi';
import { useJyotishUi } from '../hooks/useJyotishUi';

type Tab = 'numerology' | 'tarot' | 'vastu' | 'pakshi' | 'horary';
const TABS: Array<[Tab, string]> = [['numerology', 'Numbers'], ['tarot', 'Tarot'], ['vastu', 'Vastu'], ['pakshi', 'Pancha Pakshi'], ['horary', 'KP Prashna']];
const PLANET: Record<string, string> = { sun: 'Sun', moon: 'Moon', mars: 'Mars', mercury: 'Mercury', jupiter: 'Jupiter', venus: 'Venus', saturn: 'Saturn', rahu: 'Rahu', ketu: 'Ketu' };
const HARMONY: Record<string, string> = { friend: 'in harmony', neutral: 'neutral', enemy: 'clashes' };
const DIR_LABEL: Record<VastuDirection, string> = { N: 'North', NE: 'North-east', E: 'East', SE: 'South-east', S: 'South', SW: 'South-west', W: 'West', NW: 'North-west' };

// Round 45: the 3D code is downloaded only when a view is opened.

/** Round 45: the Lo Shu grid in 2D, for reduced motion and slow phones. */
function useTexts(keys: string[]): Record<string, ExplainText> {
  const [t, setT] = useState<Record<string, ExplainText>>({});
  const sig = keys.join(',');
  useEffect(() => {
    if (!keys.length) return;
    getTexts(keys).then(setT).catch(() => { /* show without */ });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);
  return t;
}

export default function JyotishOtherScreen() {
  const navigate = useNavigate();
  const { t: ui } = useJyotishUi();
  const [tab, setTab] = useState<Tab>('numerology');
  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h,0px)+2rem)]">
      <header className="sticky top-0 z-30 bg-skrim-bg/95 backdrop-blur px-3 pt-4 pb-3 border-b border-white/5 flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => navigate(-1)} aria-label="Go back" className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10"><ChevronLeft className="w-5 h-5" /></button>
          <h1 className="flex-1 text-lg font-bold">{ui('ui.screen.other', 'Numbers, Tarot, Vastu')}</h1>
        </div>
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar" role="tablist">
          {TABS.map(([t, label]) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`shrink-0 min-h-10 px-4 rounded-full text-xs font-bold ${tab === t ? 'bg-neon-purple/30 text-white' : 'bg-white/5 text-white/60'}`}>{label}</button>
          ))}
        </div>
      </header>
      <div className="p-4 flex flex-col gap-4">
        <PalmEntry />
        {tab === 'numerology' && <NumerologyTab />}
        {tab === 'tarot' && <TarotTab />}
        {tab === 'vastu' && <VastuTab />}
        {tab === 'pakshi' && <PakshiTab />}
        {tab === 'horary' && (
          <>
            <HoraryTab />
            <KpTransitFinder />
          </>
        )}
      </div>
    </div>
  );
}

/** Palmistry (Jan 2027): a way in to your own palm reading. */
function PalmEntry() {
  const navigate = useNavigate();
  const { t: ui } = useJyotishUi();
  const [selfId, setSelfId] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    listProfiles().then((x) => setSelfId(x.profiles.find((p) => p.relation === 'self')?.id ?? null)).catch(() => setSelfId(null));
  }, []);
  if (selfId === undefined) return null;
  return (
    <button type="button" onClick={() => navigate(selfId ? `/jyotish/kundli/${selfId}/palm` : '/jyotish')}
      className="min-h-14 rounded-2xl bg-gradient-to-br from-pink-500/15 to-neon-purple/10 border border-white/10 p-3 text-left">
      <span className="block text-sm font-bold">{ui('ui.other.palm', 'Palm reading')}</span>
      <span className="block text-[11px] text-white/55">{selfId ? ui('ui.other.palm_line', 'Your hand, measured on your phone. The photo never leaves it.') : ui('ui.other.palm_need_self', 'Add your own birth profile first, then read your palm.')}</span>
    </button>
  );
}

function NumerologyTab() {
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [system, setSystem] = useState<'chaldean' | 'pythagorean'>('chaldean');
  const [r, setR] = useState<NumerologyReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const texts = useTexts(r?.keys ?? []);
  useEffect(() => {
    listProfiles().then((x) => {
      const self = x.profiles.find((p) => p.relation === 'self');
      if (self) { setName(self.name); setDate(self.date); }
    }).catch(() => { /* type it in */ });
  }, []);
  const run = async () => {
    setError(null);
    try { setR(await getNumerology(name, date, system)); } catch (e: any) { setError(e.message); }
  };
  const Words = ({ k }: { k: string }) => (texts[k] ? <p className="text-sm text-white/75">{texts[k].simple}</p> : null);
  return (
    <>
      <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-2">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name (as you spell it)" aria-label="Name" maxLength={80} className="min-h-11 rounded-xl bg-white/5 border border-white/10 px-3 text-sm" />
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Date of birth" className="min-h-11 rounded-xl bg-white/5 border border-white/10 px-3 text-sm [color-scheme:dark]" />
        <div className="flex gap-2">
          {(['chaldean', 'pythagorean'] as const).map((s) => (
            <button key={s} type="button" aria-pressed={system === s} onClick={() => setSystem(s)} className={`flex-1 min-h-9 rounded-full text-xs font-bold capitalize ${system === s ? 'bg-white/15' : 'bg-white/5 text-white/55'}`}>{s}</button>
          ))}
        </div>
        <button type="button" disabled={!name.trim() || !date} onClick={run} className="min-h-11 rounded-full bg-gradient-to-r from-neon-purple to-neon-blue text-sm font-bold disabled:opacity-40">Work out my numbers</button>
        <p className="text-[11px] text-white/40">Only A to Z letters are counted; names in other scripts need their English spelling.</p>
      </section>
      {error && <p className="text-sm text-rose-300">{error}</p>}
      {r && (
        <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-3">
          <div className="grid grid-cols-3 gap-2 text-center">
            <p><span className="block text-3xl font-bold">{r.birth}</span><span className="text-[11px] text-white/55">Birth ({PLANET[r.planets.birth]})</span></p>
            <p><span className="block text-3xl font-bold">{r.destiny}</span><span className="text-[11px] text-white/55">Destiny ({PLANET[r.planets.destiny]})</span></p>
            <p><span className="block text-3xl font-bold">{r.name?.number ?? '—'}</span><span className="text-[11px] text-white/55">Name{r.name ? ` (${r.name.compound})` : ''}</span></p>
          </div>
          <LoShuBlock date={date} birth={r.birth} destiny={r.destiny} />
          {r.nameHarmony && <p className="text-sm">Your name number is {HARMONY[r.nameHarmony.withBirth]} with your birth number and {HARMONY[r.nameHarmony.withDestiny]} with your destiny number.</p>}
          <Words k={`numerology.birth.${r.birth}`} />
          <Words k={`numerology.destiny.${r.destiny}`} />
          {r.name && <Words k={`numerology.name.${r.name.number}`} />}
          <p className="text-sm"><b>Lucky numbers:</b> {r.lucky.numbers.join(', ') || '—'} · <b>Colour:</b> {r.lucky.colour} · <b>Direction:</b> {r.lucky.direction}</p>
          {r.suggestions.length > 0 && (
            <div>
              <p className="text-sm font-bold">Spellings in harmony</p>
              <p className="text-xs text-white/55 mb-1">Only if you'd like a change; many people keep their name as it is.</p>
              <div className="flex flex-wrap gap-1.5">{r.suggestions.map((s) => <span key={s.spelling} className="px-3 py-1 rounded-full bg-white/10 text-sm">{s.spelling} <span className="text-white/50 text-xs">{s.number}</span></span>)}</div>
            </div>
          )}
        </section>
      )}
    </>
  );
}

function TarotTab() {
  const [spread, setSpread] = useState('three');
  const [draw, setDraw] = useState<TarotDraw | null>(null);
  const [drawId, setDrawId] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const texts = useTexts(draw ? ['tarot.intro', ...draw.cards.map((c) => c.key)] : ['tarot.intro']);
  const run = async () => {
    setError(null);
    try { setDraw(await drawTarot(spread)); setDrawId((n) => n + 1); } catch (e: any) { setError(e.message); }
  };
  const scene = useMemo(() => ({ drawId, cards: draw?.cards.map((c) => ({ position: c.position, name: c.name, reversed: c.reversed })) ?? [] }), [drawId, draw]);
  return (
    <>
      <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-2">
        <p className="text-sm text-white/75">{texts['tarot.intro']?.simple ?? 'Think of your question, then draw. Tarot is for reflection, not prediction.'}</p>
        <select value={spread} onChange={(e) => setSpread(e.target.value)} aria-label="Spread" className="min-h-11 rounded-xl bg-white/5 border border-white/10 px-2 text-sm text-white [color-scheme:dark]">
          <option value="one">One card</option>
          <option value="three">Past, present, future</option>
          <option value="choice">Choosing between two</option>
          <option value="five">Five cards</option>
        </select>
        <button type="button" onClick={run} className="min-h-11 rounded-full bg-gradient-to-r from-neon-purple to-neon-blue text-sm font-bold">Draw</button>
      </section>
      {error && <p className="text-sm text-rose-300">{error}</p>}
      {draw && <TarotCards drawId={scene.drawId} cards={scene.cards} />}
      {draw?.cards.map((c) => (
        <section key={c.position} className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-1">
          <p className="text-[11px] text-white/50">{c.position}</p>
          <p className="text-base font-bold">{c.name}{c.reversed ? ' (reversed)' : ''}</p>
          <p className="text-sm text-white/75">{texts[c.key]?.simple ?? 'The meaning for this card is still being written.'}</p>
        </section>
      ))}
    </>
  );
}

function VastuTab() {
  const [guide, setGuide] = useState<VastuGuide | null>(null);
  const [room, setRoom] = useState('entrance');
  const [dir, setDir] = useState<VastuDirection>('N');
  const texts = useTexts(['vastu.intro', `vastu.${room}`, `vastu.direction.${dir}`]);
  useEffect(() => { getVastu().then(setGuide).catch(() => { /* offline */ }); }, []);
  if (!guide) return <p className="text-sm text-white/50">Loading…</p>;
  const v = guide.rooms[room];
  const rating = v.best.includes(dir) ? 'best' : v.avoid.includes(dir) ? 'avoid' : 'fine';
  const cls = rating === 'best' ? 'text-emerald-300' : rating === 'avoid' ? 'text-rose-300' : 'text-amber-200';
  return (
    <>
      <CheckMyHomeCard />
      <p className="text-sm text-white/70">{texts['vastu.intro']?.simple ?? 'A simple guide to the classical directions. For building changes, please ask a qualified consultant.'}</p>
      <VastuPlot best={v.best} avoid={v.avoid} selected={dir} onPick={setDir} label={`Vastu plot: ${v.label}; best ${v.best.join(', ')}; avoid ${v.avoid.join(', ')}`} />
      <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-2">
        <select value={room} onChange={(e) => setRoom(e.target.value)} aria-label="Part of the home" className="min-h-11 rounded-xl bg-white/5 border border-white/10 px-2 text-sm text-white [color-scheme:dark]">
          {Object.entries(guide.rooms).map(([id, r]) => <option key={id} value={id}>{r.label}</option>)}
        </select>
        <div className="grid grid-cols-3 gap-1.5" aria-label="Direction">
          {(['NW', 'N', 'NE', 'W', '', 'E', 'SW', 'S', 'SE'] as Array<VastuDirection | ''>).map((d, i) =>
            d ? (
              <button key={d} type="button" aria-pressed={dir === d} onClick={() => setDir(d)} className={`min-h-11 rounded-xl text-xs font-bold ${dir === d ? 'bg-neon-purple/30' : v.best.includes(d) ? 'bg-emerald-500/10' : v.avoid.includes(d) ? 'bg-rose-500/10' : 'bg-white/5'}`}>{d}</button>
            ) : <span key={i} className="min-h-11 rounded-xl flex items-center justify-center text-[10px] text-white/40">Centre</span>,
          )}
        </div>
        <p className={`text-base font-bold ${cls}`}>{v.label} in the {DIR_LABEL[dir]}: {rating === 'best' ? 'best' : rating === 'avoid' ? 'better avoided' : 'fine'}</p>
        {texts[`vastu.${room}`] && <p className="text-sm text-white/75">{texts[`vastu.${room}`].simple}</p>}
        {texts[`vastu.direction.${dir}`] && <p className="text-xs text-white/55">{texts[`vastu.direction.${dir}`].simple}</p>}
        <p className="text-[11px] text-white/45">Best: {v.best.map((d) => DIR_LABEL[d]).join(', ')}. Avoid: {v.avoid.map((d) => DIR_LABEL[d]).join(', ')}.</p>
      </section>
      <FacingCheck />
    </>
  );
}

/** Home Vastu check (Jan 2027): the whole home on a compass grid, on its own screen. */
function CheckMyHomeCard() {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => navigate('/jyotish/vastu-home')} className="rounded-2xl bg-neon-purple/15 border border-neon-purple/30 p-3 text-left flex flex-col gap-1">
      <span className="text-sm font-bold">Check my home</span>
      <span className="text-xs text-white/65">Put your rooms on a compass grid, or trace over your plan, and get a Vastu score with simple tips.</span>
    </button>
  );
}

/** Round 21: which way does the house face, and does it suit this person's Moon sign? */
function FacingCheck() {
  const [profiles, setProfiles] = useState<BirthProfile[]>([]);
  const [who, setWho] = useState('');
  const [dir, setDir] = useState<VastuDirection | null>(null);
  const [r, setR] = useState<HouseFacing | null>(null);
  const [error, setError] = useState<string | null>(null);
  const texts = useTexts(r ? r.keys : ['facing.intro']);
  useEffect(() => {
    listProfiles().then((x) => { setProfiles(x.profiles); const s = x.profiles.find((p) => p.relation === 'self') ?? x.profiles[0]; if (s) setWho(s.id); }).catch(() => { /* optional */ });
  }, []);
  useEffect(() => {
    if (!dir) return;
    setError(null);
    checkHouseFacing(dir, who || undefined).then(setR).catch((e) => setError(e.message));
  }, [dir, who]);
  const cls = r?.rating === 'best' ? 'text-emerald-300' : r?.rating === 'avoid' ? 'text-rose-300' : 'text-amber-200';
  return (
    <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-2" aria-label="Which way does the house face?">
      <h2 className="text-sm font-bold">Which way does the house face?</h2>
      <p className="text-xs text-white/60">{texts['facing.intro']?.simple ?? 'Stand at the main door, looking out. The direction you face is the facing.'}</p>
      {profiles.length > 1 && (
        <select value={who} onChange={(e) => setWho(e.target.value)} aria-label="For whom" className="min-h-11 rounded-xl bg-white/5 border border-white/10 px-2 text-sm text-white [color-scheme:dark]">
          {profiles.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      )}
      <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Facing">
        {(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as VastuDirection[]).map((d) => (
          <button key={d} type="button" aria-pressed={dir === d} onClick={() => setDir(d)} className={`min-h-11 rounded-xl text-xs font-bold ${dir === d ? 'bg-neon-purple/30' : 'bg-white/5'}`}>{d}</button>
        ))}
      </div>
      {error && <p className="text-xs text-rose-300">{error}</p>}
      {r && (
        <>
          <p className={`text-base font-bold ${cls}`}>{DIR_LABEL[r.direction]} facing: {r.rating === 'best' ? 'very good' : r.rating === 'avoid' ? 'usually avoided' : 'fine'}</p>
          {r.suitsYou !== null && r.yourDirection && (
            <p className="text-sm text-white/75">{r.suitsYou ? 'It also suits the Moon sign.' : `For the Moon sign, ${DIR_LABEL[r.yourDirection]} facing suits best.`}</p>
          )}
          {texts[`facing.${r.direction}`] && <p className="text-xs text-white/55">{texts[`facing.${r.direction}`].simple}</p>}
          <p className="text-[11px] text-white/45">A guide only. For building changes, please ask a qualified consultant.</p>
        </>
      )}
    </section>
  );
}

function PakshiTab() {
  const [profiles, setProfiles] = useState<BirthProfile[]>([]);
  const [who, setWho] = useState('');
  const [r, setR] = useState<{ bird: string; paksha: string; key: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const texts = useTexts(r ? ['pakshi.intro', r.key] : ['pakshi.intro']);
  useEffect(() => {
    listProfiles().then((x) => { setProfiles(x.profiles); const s = x.profiles.find((p) => p.relation === 'self') ?? x.profiles[0]; if (s) setWho(s.id); }).catch((e) => setError(e.message));
  }, []);
  useEffect(() => {
    if (!who) return;
    setR(null);
    getPanchaPakshi(who).then((x) => setR(x.pakshi)).catch((e) => setError(e.message));
  }, [who]);
  return (
    <>
      <p className="text-sm text-white/70">{texts['pakshi.intro']?.simple ?? 'Pancha Pakshi, from Tamil tradition, links each person to one of five birds.'}</p>
      {profiles.length === 0 && <p className="text-sm text-white/55">Add your birth details on the Jyotish Mitra home first.</p>}
      {profiles.length > 1 && (
        <select value={who} onChange={(e) => setWho(e.target.value)} aria-label="Whose bird" className="min-h-11 rounded-xl bg-white/5 border border-white/10 px-2 text-sm text-white [color-scheme:dark]">
          {profiles.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      )}
      {error && <p className="text-sm text-rose-300">{error}</p>}
      {r && (
        <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-1">
          <p className="text-[11px] text-white/50">Birth bird ({r.paksha === 'shukla' ? 'waxing Moon' : 'waning Moon'})</p>
          <p className="text-2xl font-bold capitalize">{r.bird}</p>
          <PakshiBirds bird={r.bird} />
          {texts[r.key] && <p className="text-sm text-white/75">{texts[r.key].simple}</p>}
          <p className="text-[11px] text-white/40">The bird's daily activity times will be added once the astrologer gives the table they follow.</p>
        </section>
      )}
    </>
  );
}

/** Round 27: KP horary. Think of the question, pick a number 1 to 249, and the chart is cast for now and here. */
function HoraryTab() {
  const [num, setNum] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [h, setH] = useState<KpHorary | null>(null);
  const texts = useTexts(['kp.horary', 'kp.ruling_planets']);
  const n = Number(num);
  const valid = Number.isInteger(n) && n >= 1 && n <= 249;
  const cast = async () => {
    if (!valid) return;
    setBusy(true);
    setError(null);
    try {
      const pos = await devicePosition();
      setH((await getKpHorary(n, pos.latitude, pos.longitude)).horary);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-2" aria-label="KP Prashna">
      <h2 className="text-sm font-bold">Ask a question (KP Prashna)</h2>
      <p className="text-xs text-white/60">{texts['kp.horary']?.simple ?? 'Think of one clear question, then say the first number from 1 to 249 that comes to mind. The chart is cast for this moment, where you are.'}</p>
      <div className="flex gap-2">
        <input inputMode="numeric" value={num} onChange={(e) => setNum(e.target.value.replace(/[^0-9]/g, '').slice(0, 3))} placeholder="1 to 249" aria-label="Your number" className="flex-1 min-h-11 rounded-xl bg-white/5 border border-white/10 px-3 text-sm text-white" />
        <button type="button" onClick={cast} disabled={!valid || busy} className="min-h-11 px-4 rounded-xl bg-neon-purple/30 text-sm font-bold disabled:opacity-40">{busy ? 'Casting…' : 'Cast'}</button>
      </div>
      <p className="text-[11px] text-white/45">This uses your location after you allow it. It is rounded and not saved.</p>
      <KpWheel number={valid ? n : null} />
      {error && <p className="text-xs text-rose-300">{error}</p>}
      {h && (
        <>
          <p className="text-sm"><b>Lagna:</b> {RASHI_NAMES[Math.floor(h.cusps[0].longitude / 30)]} — sign lord {PLANET[h.cusps[0].signLord]}, star lord {PLANET[h.cusps[0].starLord]}, sub-lord {PLANET[h.cusps[0].subLord]}</p>
          <p className="text-xs text-white/75"><b>Ruling planets now:</b> {h.rulingPlanets.list.map((r) => `${r.role}: ${PLANET[r.planet]}`).join(' · ')}</p>
          <div className="overflow-x-auto">
            <table><thead><tr><th className="text-left text-[11px] text-white/55 px-1.5">Cusp</th><th className="text-left text-[11px] text-white/55 px-1.5">Sign</th><th className="text-left text-[11px] text-white/55 px-1.5">Star</th><th className="text-left text-[11px] text-white/55 px-1.5">Sub</th><th className="text-left text-[11px] text-white/55 px-1.5">Significators</th></tr></thead><tbody>
              {h.cusps.map((c) => (
                <tr key={c.house}>
                  <td className="text-[12px] px-1.5">{c.house}</td>
                  <td className="text-[12px] px-1.5">{PLANET[c.signLord]}</td>
                  <td className="text-[12px] px-1.5">{PLANET[c.starLord]}</td>
                  <td className="text-[12px] px-1.5">{PLANET[c.subLord]}</td>
                  <td className="text-[11px] px-1.5 text-white/60">{h.significators[c.house - 1].levels.map((l) => (l.length ? l.map((g) => PLANET[g]).join(', ') : '—')).join(' · ')}</td>
                </tr>
              ))}
            </tbody></table>
          </div>
          <p className="text-[11px] text-white/45">A KP astrologer reads the question from the cusp of the matter and its sub-lord. Use it as a guide.</p>
        </>
      )}
    </section>
  );
}

const PLANET_IDS: GrahaId[] = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu'];
const KP_DAYS: Record<GrahaId, number> = { moon: 30, sun: 365, mercury: 120, venus: 180, mars: 365, jupiter: 1095, saturn: 1095, rahu: 1095, ketu: 1095 };

/** Round 29: when does a planet enter the star (and sub) of another? */
function KpTransitFinder() {
  const [planet, setPlanet] = useState<GrahaId>('jupiter');
  const [star, setStar] = useState<GrahaId | ''>('');
  const [sub, setSub] = useState<GrahaId | ''>('');
  const [rows, setRows] = useState<KpTransitChange[] | null>(null);
  const [already, setAlready] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const texts = useTexts(['kp.transit']);
  const find = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await getKpTransits(planet, KP_DAYS[planet], star || undefined, (star && sub) || undefined);
      setRows((star ? r.entries : r.changes) ?? []);
      setAlready(!!r.already);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };
  const when = (iso: string) => `${formatDay(iso)} ${new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  const sel = 'min-h-11 rounded-xl bg-white/5 border border-white/10 px-2 text-sm text-white [color-scheme:dark]';
  return (
    <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-2" aria-label="KP transits">
      <h2 className="text-sm font-bold">When does a planet enter a star? (KP)</h2>
      <p className="text-xs text-white/60">{texts['kp.transit']?.simple ?? 'KP times events by the day a moving planet enters the star and sub of the right planets. Pick the planet, and the star and sub lords if you want only those days.'}</p>
      <div className="grid grid-cols-3 gap-1.5">
        <select value={planet} onChange={(e) => setPlanet(e.target.value as GrahaId)} aria-label="Moving planet" className={sel}>
          {PLANET_IDS.map((p) => <option key={p} value={p}>{PLANET[p]}</option>)}
        </select>
        <select value={star} onChange={(e) => setStar(e.target.value as GrahaId | '')} aria-label="Star lord" className={sel}>
          <option value="">Any star</option>
          {PLANET_IDS.map((p) => <option key={p} value={p}>Star: {PLANET[p]}</option>)}
        </select>
        <select value={sub} onChange={(e) => setSub(e.target.value as GrahaId | '')} disabled={!star} aria-label="Sub lord" className={`${sel} disabled:opacity-40`}>
          <option value="">Any sub</option>
          {PLANET_IDS.map((p) => <option key={p} value={p}>Sub: {PLANET[p]}</option>)}
        </select>
      </div>
      <button type="button" onClick={find} disabled={busy} className="self-start min-h-11 px-4 rounded-xl bg-neon-purple/30 text-sm font-bold disabled:opacity-40">{busy ? 'Looking…' : `Look ahead ${KP_DAYS[planet]} days`}</button>
      {error && <p className="text-xs text-rose-300">{error}</p>}
      {already && <p className="text-xs text-emerald-200/80">{PLANET[planet]} is there right now.</p>}
      {rows && rows.length === 0 && <p className="text-xs text-white/55">No entry in this window.</p>}
      {rows && rows.length > 0 && (
        <ul className="flex flex-col gap-1 max-h-72 overflow-y-auto">
          {rows.slice(0, 120).map((c) => (
            <li key={c.at} className="text-xs text-white/80">
              <b>{when(c.at)}</b>: star {PLANET[c.starLord]}, sub {PLANET[c.subLord]} (sign lord {PLANET[c.signLord]})
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Round 45: the Lo Shu grid from the date of birth (2.5D round 14: raised and sunken tiles). */
function LoShuBlock({ date, birth, destiny }: { date: string; birth: number; destiny: number }) {
  const counts = useMemo(() => loShuCounts(date), [date]);
  const missing = LOSHU_ORDER.filter((n) => !counts[n]).sort((a, b) => a - b);
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-sm font-bold">Your Lo Shu grid</p>
      <LoShuTiles counts={counts} birth={birth} destiny={destiny} />
      <p className="text-xs text-white/70">Numbers in your date of birth light up, as many times as they appear. {missing.length ? `Missing: ${missing.join(', ')}.` : 'No number is missing.'} The gold rings mark your birth and destiny numbers.</p>
    </div>
  );
}

/** Round 45: where the chosen number sits on the 249-part KP wheel. */
function KpWheel({ number }: { number: number | null }) {
  const parts = useMemo(() => kpParts(), []);
  const p = number ? parts[number - 1] : null;
  const deg = (x: number) => `${Math.floor(x % 30)}°${String(Math.round(((x % 30) % 1) * 60)).padStart(2, '0')}'`;
  const line = p ? `Number ${p.number}: ${RASHI_NAMES[p.sign - 1]} ${deg(p.start)} to ${deg(p.end)}, star lord ${PLANET[p.starLord]}, sub-lord ${PLANET[p.subLord]}` : 'Type a number to see where it sits on the wheel.';
  return (
    <div className="flex flex-col gap-1">
      <KpWheelFlat parts={parts} number={number} label={line} rashiNames={RASHI_NAMES} />
      <p className="text-xs text-white/75">{line}</p>
    </div>
  );
}
