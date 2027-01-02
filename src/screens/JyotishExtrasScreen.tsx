/**
 * Jyotish Mitra round 21 — lucky things and times, job or business,
 * Rudraksha, Ishta Devata and suitable Nakshatras for marriage, for one
 * profile. Today's lucky Horas use the Panchang place (or the phone's
 * location when the person allows it).
 *
 * Gemstones and Rudraksha are traditional suggestions only, always shown
 * with the caution to ask a qualified astrologer first.
 */
import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Briefcase, ChevronLeft, Clock, Gem, Heart, LocateFixed, Sparkles } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import {
  devicePosition,
  formatPanchangTime,
  getExtras,
  getPanchangPlace,
  getTexts,
  placeNear,
  RASHI_NAMES,
  setPanchangPlace,
  todayIn,
  type ExplainText,
  type ExtrasReport,
  type Favourables,
  type PanchangPlace,
} from '../lib/jyotishApi';
import { useJyotishUi } from '../hooks/useJyotishUi';
import { ProfileSwitcher } from '../components/jyotish/ProfileSwitcher';

const G: Record<string, string> = { sun: 'Sun', moon: 'Moon', mars: 'Mars', mercury: 'Mercury', jupiter: 'Jupiter', venus: 'Venus', saturn: 'Saturn', rahu: 'Rahu', ketu: 'Ketu' };
const WHY: Record<string, string> = { lagna_lord: 'Lord of your Lagna', fifth_lord: 'Lord of your 5th house', ninth_lord: 'Lord of your 9th house (fortune)', moon_sign_lord: 'Lord of your Moon sign', mahadasha_lord: 'Your running Mahadasha' };

export default function JyotishExtrasScreen() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { t: ui } = useJyotishUi();
  const [place, setPlace] = useState<PanchangPlace>(getPanchangPlace());
  const [data, setData] = useState<ExtrasReport | null>(null);
  const [texts, setTexts] = useState<Record<string, ExplainText>>({});
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [side, setSide] = useState<'asGroom' | 'asBride'>('asGroom');
  const [locMsg, setLocMsg] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    setState('loading');
    getExtras(id, { date: todayIn(place.timeZone), place })
      .then(async (d) => {
        const keys = [...d.lucky.keys, ...(d.favourables?.keys ?? []), d.career.key, 'rudraksha.intro', ...d.rudraksha.map((r) => r.key), 'ishta.intro', ...(d.ishtaDevata?.deities.map((x) => x.key) ?? []), 'marriage_nakshatra.intro'];
        const t = await getTexts(keys).catch(() => ({}));
        if (!live) return;
        setData(d);
        setTexts(t);
        setState('ready');
      })
      .catch((e) => { if (live) { setError(e.message); setState('error'); } });
    return () => { live = false; };
  }, [id, place, reload]);

  const useMyLocation = async () => {
    setLocMsg('Finding you…');
    try {
      const pos = await devicePosition();
      const near = await placeNear(pos.latitude, pos.longitude).catch(() => ({ place: null }));
      let timeZone = 'Asia/Kolkata';
      try { timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || timeZone; } catch { /* keep */ }
      const p: PanchangPlace = { label: near.place?.name ?? 'My location', latitude: pos.latitude, longitude: pos.longitude, timeZone };
      setPanchangPlace(p);
      setPlace(p);
      setLocMsg(null);
    } catch (e) {
      setLocMsg((e as Error).message);
    }
  };

  const say = (k: string, fallback: string) => texts[k]?.simple ?? fallback;
  const card = 'rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-2';

  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h,0px)+2rem)]">
      <header className="sticky top-0 z-30 bg-skrim-bg/95 backdrop-blur px-3 pt-4 pb-3 border-b border-white/5 flex items-center gap-2">
        <button type="button" onClick={() => navigate(-1)} aria-label="Go back" className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <h1 className="flex-1 text-lg font-bold">{ui('ui.screen.extras', 'Lucky things and more')}</h1>
        <ProfileSwitcher />
      </header>
      <div className="p-4 flex flex-col gap-4">
        {state === 'loading' && <p className="text-sm text-white/50">Working it out…</p>}
        {state === 'error' && <EmptyState title="Couldn't work this out" line={error || 'Check your internet and try again.'} actionLabel="Try again" onAction={() => setReload((n) => n + 1)} />}
        {state === 'ready' && data && (
          <>
            {data.timeAccuracy !== 'exact' && <p className="text-xs text-amber-200/80">The birth time isn't exact, so the lucky planets (from the Lagna) may differ.</p>}

            <section className={card} aria-label="Lucky things">
              <h2 className="text-sm font-bold flex items-center gap-2"><Sparkles className="w-4 h-4 text-premium-gold" aria-hidden /> Lucky planets</h2>
              <p className="text-xs text-white/60">{say('lucky.intro', 'From the lords of your Lagna, 5th and 9th houses.')}</p>
              {data.lucky.planets.map((p) => (
                <div key={p.planet} className="rounded-xl bg-white/[0.04] p-2.5 text-sm">
                  <p className="font-bold">{G[p.planet]} <span className="text-xs font-normal text-white/55">· {WHY[p.why]}</span></p>
                  <p className="text-xs text-white/70">{[p.day, p.colour, `Number ${p.number}`, p.direction, p.gemstone].filter(Boolean).join(' · ')}</p>
                </div>
              ))}
              <p className="text-[11px] text-amber-200/90">{say('lucky.gem_caution', 'Please talk to a qualified astrologer before wearing any gemstone.')}</p>
            </section>

            {data.favourables && <FavourCard f={data.favourables} say={say} />}

            <section className={card} aria-label="Lucky times today">
              <div className="flex items-center gap-2">
                <h2 className="flex-1 text-sm font-bold flex items-center gap-2"><Clock className="w-4 h-4 text-neon-blue" aria-hidden /> Lucky times today</h2>
                <button type="button" onClick={useMyLocation} className="min-h-11 px-2 text-xs font-bold text-neon-blue inline-flex items-center gap-1"><LocateFixed className="w-3.5 h-3.5" aria-hidden /> {place.label}</button>
              </div>
              {locMsg && <p className="text-xs text-white/55">{locMsg}</p>}
              {(data.luckyTimes ?? []).length === 0 && <p className="text-xs text-white/55">No lucky Hora today at this place.</p>}
              <div className="grid grid-cols-2 gap-1.5">
                {(data.luckyTimes ?? []).map((t) => (
                  <div key={t.start} className={`rounded-xl px-2.5 py-2 text-xs ${t.clashes ? 'bg-white/[0.03] text-white/45' : 'bg-emerald-500/10 text-white/85'}`}>
                    <span className="font-bold">{formatPanchangTime(t.start, place.timeZone)} – {formatPanchangTime(t.end, place.timeZone)}</span>
                    <span className="block">{G[t.lord]} Hora{t.clashes ? ' · in Rahu Kalam or similar' : ''}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className={card} aria-label="Job or business">
              <h2 className="text-sm font-bold flex items-center gap-2"><Briefcase className="w-4 h-4 text-premium-gold" aria-hidden /> Job or business?</h2>
              <p className="text-base font-bold">{data.career.lean === 'job' ? 'Leans to a job' : data.career.lean === 'business' ? 'Leans to business' : 'Both can work'}</p>
              {texts[data.career.key] && <p className="text-sm text-white/75">{texts[data.career.key].simple}</p>}
              <ul className="text-xs text-white/65 list-disc pl-4">
                {data.career.reasons.map((r) => <li key={r.text}><b className="text-white/80">{r.side === 'job' ? 'Job' : 'Business'}:</b> {r.text}</li>)}
              </ul>
            </section>

            <section className={card} aria-label="Rudraksha">
              <h2 className="text-sm font-bold flex items-center gap-2"><Gem className="w-4 h-4 text-amber-300" aria-hidden /> Rudraksha</h2>
              <p className="text-xs text-white/60">{say('rudraksha.intro', 'A traditional choice for prayer and peace of mind, not a cure. Ask a qualified astrologer first.')}</p>
              {data.rudraksha.map((r) => (
                <p key={r.planet} className="text-sm"><b>{r.mukhi} mukhi</b> <span className="text-white/60">· {G[r.planet]}, {WHY[r.why].toLowerCase()}</span></p>
              ))}
            </section>

            {data.ishtaDevata ? (
              <section className={card} aria-label="Ishta Devata">
                <h2 className="text-sm font-bold">Ishta Devata</h2>
                <p className="text-xs text-white/60">{say('ishta.intro', 'From the 12th sign from your Atmakaraka in the Navamsa (Jaimini).')}</p>
                <p className="text-base font-bold">{data.ishtaDevata.deities.map((x) => x.deity).join(' or ')}</p>
                <p className="text-xs text-white/55">
                  Atmakaraka {G[data.ishtaDevata.atmakaraka]}; Navamsa sign {RASHI_NAMES[data.ishtaDevata.sign - 1]}, {data.ishtaDevata.usedLord ? 'by its lord' : 'by the planets in it'}: {data.ishtaDevata.planets.map((p) => G[p]).join(', ')}.
                </p>
              </section>
            ) : (
              <p className="text-xs text-white/50">Ishta Devata needs an exact birth time.</p>
            )}

            <section className={card} aria-label="Suitable Nakshatras for marriage">
              <h2 className="text-sm font-bold flex items-center gap-2"><Heart className="w-4 h-4 text-neon-pink" aria-hidden /> Nakshatras for marriage</h2>
              <p className="text-xs text-white/60">{say('marriage_nakshatra.intro', 'Ashtakoota points against every Nakshatra. 18 or more with no Nadi or Bhakoot dosha is marked suitable.')}</p>
              <div className="flex gap-2" role="group" aria-label="This person is the">
                {(['asGroom', 'asBride'] as const).map((s) => (
                  <button key={s} type="button" onClick={() => setSide(s)} aria-pressed={side === s} className={`min-h-11 px-4 rounded-full text-xs font-bold border ${side === s ? 'bg-neon-purple/25 border-neon-purple/60' : 'bg-white/5 border-white/10'}`}>
                    {s === 'asGroom' ? 'As the groom' : 'As the bride'}
                  </button>
                ))}
              </div>
              <div className="flex flex-col gap-1 max-h-80 overflow-y-auto no-scrollbar">
                {data.marriageNakshatras[side].map((r) => (
                  <div key={`${r.nakshatra}-${r.rashi}`} className={`flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs ${r.suitable ? 'bg-emerald-500/10' : 'bg-white/[0.03]'}`}>
                    <span className="flex-1"><b className="text-sm">{r.name}</b> <span className="text-white/50">· {RASHI_NAMES[r.rashi - 1]}</span></span>
                    {r.nadiDosha && <span className="text-rose-300">Nadi</span>}
                    {r.bhakootDosha && <span className="text-amber-300">Bhakoot</span>}
                    <span className="font-bold w-12 text-right">{r.total}/36</span>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}

/** Round 33: favourable and unfavourable things side by side. */
function FavourCard({ f, say }: { f: Favourables; say: (k: string, fallback: string) => string }) {
  const row = (label: string, items: Array<string | number>) =>
    items.length ? (
      <p className="text-xs text-white/75"><b className="text-white/85">{label}:</b> {items.join(', ')}</p>
    ) : null;
  const houses = (h: number[]) => h.map((n) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`).join(', ');
  return (
    <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-3" aria-label="Favourable and unfavourable">
      <div className="flex flex-col gap-1.5">
        <h2 className="text-sm font-bold text-emerald-200">Favourable for you</h2>
        <p className="text-xs text-white/60">{say('favour.intro', 'From the planets that rule your Lagna, 5th and 9th houses.')}</p>
        {row('Planets', f.favourable.planets.map((p) => `${PLANET_NAME[p.planet]} (rules ${houses(p.houses)})`))}
        {row('Gods to pray to', f.favourable.gods)}
        {row('Days', f.favourable.days)}
        {row('Colours', f.favourable.colours)}
        {row('Numbers', f.favourable.numbers)}
        {row('Directions', f.favourable.directions)}
        {row('Metals', f.favourable.metals)}
        {row('Gemstones', f.favourable.gemstones)}
        <p className="text-[11px] text-white/55">{say('favour.god', 'Praying on the planet\'s day to the god of a favourable planet is the simplest traditional way to strengthen it.')}</p>
        <p className="text-[11px] text-white/55">{say('favour.metal', 'Metals are a traditional practice, not a cure.')}</p>
        <p className="text-[11px] text-amber-200/90">{say('lucky.gem_caution', 'Please talk to a qualified astrologer before wearing any gemstone.')}</p>
      </div>
      <div className="flex flex-col gap-1.5 border-t border-white/10 pt-3">
        <h2 className="text-sm font-bold text-rose-200">Less favourable for you</h2>
        <p className="text-xs text-white/60">{say('favour.unfavourable', 'From the planets that rule your 6th, 8th and 12th houses. Avoid them for big starts; they are not bad luck.')}</p>
        {f.unfavourable.planets.length === 0 && <p className="text-xs text-white/55">No planet here: your 6th, 8th and 12th lords also rule good houses.</p>}
        {row('Planets', f.unfavourable.planets.map((p) => `${PLANET_NAME[p.planet]} (rules ${houses(p.houses)})`))}
        {row('Days', f.unfavourable.days)}
        {row('Colours', f.unfavourable.colours)}
        {row('Numbers', f.unfavourable.numbers)}
        {row('Directions', f.unfavourable.directions)}
        {row('Metals', f.unfavourable.metals)}
      </div>
      {f.fromMoon && <p className="text-[11px] text-white/45">Counted from your Moon sign, since the birth time isn't known.</p>}
    </section>
  );
}

const PLANET_NAME: Record<string, string> = {
  sun: 'Sun', moon: 'Moon', mars: 'Mars', mercury: 'Mercury', jupiter: 'Jupiter', venus: 'Venus', saturn: 'Saturn', rahu: 'Rahu', ketu: 'Ketu',
};
