/**
 * Jyotish Mitra round 22 — names.
 *
 * "Name sign": type any name to see the Nakshatra pada and sign of its
 * first sound (Nama Rashi, a custom separate from the birth Rashi).
 * "Baby names": from the baby's date, time and place of birth (round 44, no
 * saved profile needed) or a saved profile: the birth star's sounds and
 * names with meanings in the family's chosen style, from about 1,450
 * built-in names plus the astrologer's own, with search and favourites.
 */
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Baby, ChevronLeft, Heart, MapPin, Type } from 'lucide-react';
import { PanchangPlacePicker } from '../components/jyotish/PanchangPlacePicker';
import {
  getBabyNames,
  getBabyNamesFromBirth,
  getFavouriteNames,
  getNameNakshatra,
  getNameStyle,
  getProfileBabyNames,
  listProfiles,
  setNameStyle,
  toggleFavouriteName,
  NAKSHATRA_NAMES,
  RASHI_NAMES,
  type BabyName,
  type BabyNamesResult,
  type BirthProfile,
  type Gender,
  type NameGender,
  type NameNakshatra,
  type NameStyle,
  type PanchangPlace,
  type ShownName,
} from '../lib/jyotishApi';
import { useJyotishUi } from '../hooks/useJyotishUi';

type Tab = 'sign' | 'baby';

export default function JyotishNamesScreen() {
  const navigate = useNavigate();
  const { t: ui } = useJyotishUi();
  const [tab, setTab] = useState<Tab>('sign');
  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h,0px)+2rem)]">
      <header className="sticky top-0 z-30 bg-skrim-bg/95 backdrop-blur px-3 pt-4 pb-3 border-b border-white/5 flex items-center gap-2">
        <button type="button" onClick={() => navigate(-1)} aria-label="Go back" className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <h1 className="flex-1 text-lg font-bold">{ui('ui.screen.names', 'Names')}</h1>
      </header>
      <div className="px-4 pt-3 flex gap-2" role="tablist">
        {([['sign', 'Name sign', Type], ['baby', 'Baby names', Baby]] as const).map(([id, label, Icon]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`min-h-11 px-4 rounded-full text-sm font-bold inline-flex items-center gap-1.5 border ${tab === id ? 'bg-neon-purple/25 border-neon-purple/60' : 'bg-white/5 border-white/10'}`}>
            <Icon className="w-4 h-4" aria-hidden /> {label}
          </button>
        ))}
      </div>
      <div className="p-4 flex flex-col gap-4">{tab === 'sign' ? <NameSign /> : <BabyNames />}</div>
    </div>
  );
}

function NameSign() {
  const [name, setName] = useState('');
  const [r, setR] = useState<NameNakshatra[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (name.trim().length < 1) { setR(null); return; }
    const t = setTimeout(() => {
      getNameNakshatra(name.trim()).then((x) => { setR(x); setError(null); }).catch((e) => setError(e.message));
    }, 300);
    return () => clearTimeout(t);
  }, [name]);
  return (
    <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-2">
      <p className="text-sm text-white/70">Type a name in English letters to see the Nakshatra and sign of its first sound. This Nama Rashi is a custom, separate from the birth sign.</p>
      <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="e.g. Ravi" aria-label="Name" className="min-h-11 rounded-xl bg-skrim-surface border border-gray-800 px-4 text-sm text-white" />
      {error && <p className="text-xs text-rose-300">{error}</p>}
      {r && r.length === 0 && <p className="text-xs text-white/55">That first sound isn't in the table. Try spelling it as it sounds.</p>}
      {r?.map((m) => (
        <div key={`${m.nakshatra}-${m.pada}`} className="rounded-xl bg-white/[0.04] p-3">
          <p className="text-lg font-bold">{RASHI_NAMES[m.rashi - 1]}</p>
          <p className="text-sm text-white/75">{m.nakshatraName}, pada {m.pada} · sound “{m.sound}”</p>
          {m.approximate && <p className="text-[11px] text-amber-200/90">The name starts with joined letters, so its first letter was read with “a”. Families sometimes read it differently.</p>}
        </div>
      ))}
    </section>
  );
}

const STYLES: Array<[NameStyle, string]> = [['any', 'All'], ['sanskrit', 'Sanskrit'], ['hindi', 'Hindi'], ['telugu', 'Telugu'], ['tamil', 'Tamil'], ['kannada', 'Kannada'], ['modern', 'Modern']];
const STYLE_LABEL: Record<string, string> = { sanskrit: 'Sanskrit', hindi: 'Hindi', telugu: 'Telugu', tamil: 'Tamil', kannada: 'Kannada', modern: 'Modern' };
const GENDERS: Array<[Gender | null, NameGender, string]> = [['male', 'boy', 'Boy'], ['female', 'girl', 'Girl'], [null, 'any', 'Either']];

/**
 * Round 44: baby names straight from the date, time and place of birth (no
 * saved profile needed), or from a saved profile. The family picks the
 * name style; names show their meaning and can be kept as favourites.
 */
function BabyNames() {
  const [profiles, setProfiles] = useState<BirthProfile[]>([]);
  const [source, setSource] = useState<'birth' | 'profile'>('birth');
  const [who, setWho] = useState('');
  const [gender, setGender] = useState<Gender | null>(null);
  const [style, setStyle] = useState<NameStyle>(getNameStyle());
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [place, setPlace] = useState<PanchangPlace | null>(null);
  const [picking, setPicking] = useState(false);
  const [result, setResult] = useState<BabyNamesResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');
  const [only, setOnly] = useState<'pada' | 'nakshatra' | 'fav'>('pada');
  const [favs, setFavs] = useState<string[]>(getFavouriteNames());
  const [sound, setSound] = useState('');
  const [manual, setManual] = useState<BabyName[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const nameGender: NameGender = GENDERS.find((g) => g[0] === gender)?.[1] ?? 'any';

  useEffect(() => {
    listProfiles().then((x) => {
      setProfiles(x.profiles);
      const child = x.profiles.find((p) => p.relation === 'child');
      if (child) setWho(child.id);
    }).catch(() => { /* birth details still work */ });
  }, []);

  const run = () => {
    setError(null);
    if (source === 'profile') {
      if (!who) return;
      setBusy(true);
      getProfileBabyNames(who, nameGender, style).then(setResult).catch((e) => setError(e.message)).finally(() => setBusy(false));
      return;
    }
    if (!date || !time || !place) { setError('Add the date, time and place of birth.'); return; }
    setBusy(true);
    getBabyNamesFromBirth({ date, time, latitude: place.latitude, longitude: place.longitude, timeZone: place.timeZone, gender, style })
      .then(setResult)
      .catch((e) => setError(e.message))
      .finally(() => setBusy(false));
  };
  // Changing the style, gender or profile updates names already shown.
  useEffect(() => {
    if (result || (source === 'profile' && who)) run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [style, gender, who, source]);

  useEffect(() => {
    if (!sound.trim()) { setManual(null); return; }
    const t = setTimeout(() => getBabyNames([sound.trim()], nameGender).then(setManual).catch((e) => setError(e.message)), 300);
    return () => clearTimeout(t);
  }, [sound, nameGender]);

  const pickStyle = (s: NameStyle) => { setStyle(s); setNameStyle(s); };
  const naming = result?.naming ?? null;
  const pool = !result ? [] : only === 'pada' ? result.padaNames : result.nakshatraNames;
  const favPool = result ? [...result.nakshatraNames, ...result.padaNames].filter((n, i, a) => a.findIndex((x) => x.name === n.name) === i) : [];
  const q = search.trim().toLowerCase();
  const shown = (only === 'fav' ? favPool.filter((n) => favs.includes(n.name)) : pool).filter((n) => !q || n.name.toLowerCase().includes(q) || n.meaning.toLowerCase().includes(q));

  const NameRow = ({ n }: { n: ShownName }) => (
    <div className="rounded-xl bg-white/[0.04] px-3 py-2 flex items-start gap-2">
      <div className="flex-1 min-w-0">
        <p className="text-sm font-bold">
          {n.name}{' '}
          <span className="text-[11px] font-normal text-white/55">
            {n.gender === 'any' ? 'either' : n.gender} · {n.syllable}
            {(n.styles ?? []).length ? ` · ${(n.styles ?? []).map((x) => STYLE_LABEL[x] ?? x).join(', ')}` : n.origin ? ` · ${n.origin}` : ''}
            {!n.builtIn ? ' · from our astrologer' : ''}
          </span>
        </p>
        {n.meaning && <p className="text-xs text-white/75">{n.meaning}</p>}
      </div>
      <button type="button" onClick={() => setFavs(toggleFavouriteName(n.name))} aria-pressed={favs.includes(n.name)} aria-label={favs.includes(n.name) ? `Remove ${n.name} from favourites` : `Add ${n.name} to favourites`} className="min-h-10 min-w-10 rounded-full flex items-center justify-center hover:bg-white/10">
        <Heart className={`w-4 h-4 ${favs.includes(n.name) ? 'fill-rose-400 text-rose-400' : 'text-white/50'}`} />
      </button>
    </div>
  );

  const chip = (on: boolean) => `min-h-10 px-3 rounded-full text-xs font-bold border ${on ? 'bg-neon-purple/25 border-neon-purple/60' : 'bg-white/5 border-white/10'}`;
  const input = 'min-h-11 rounded-xl bg-skrim-surface border border-gray-800 px-3 text-sm text-white [color-scheme:dark]';

  return (
    <>
      {profiles.length > 0 && (
        <div className="flex gap-2" role="radiogroup" aria-label="Use">
          <button type="button" role="radio" aria-checked={source === 'birth'} onClick={() => { setSource('birth'); setResult(null); }} className={chip(source === 'birth')}>Birth details</button>
          <button type="button" role="radio" aria-checked={source === 'profile'} onClick={() => { setSource('profile'); setResult(null); }} className={chip(source === 'profile')}>A saved profile</button>
        </div>
      )}

      <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-3">
        {source === 'birth' ? (
          <>
            <p className="text-sm font-bold">The baby's birth</p>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs text-white/70 flex flex-col gap-1">Date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={input} /></label>
              <label className="text-xs text-white/70 flex flex-col gap-1">Time<input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={input} /></label>
            </div>
            <button type="button" onClick={() => setPicking(true)} className={`${input} text-left inline-flex items-center gap-2`}>
              <MapPin className="w-4 h-4 text-neon-blue" aria-hidden /> {place ? place.label : 'Place of birth'}
            </button>
            <p className="text-[11px] text-white/55">Used once to find the birth star. Nothing about the baby is saved.</p>
          </>
        ) : (
          <select value={who} onChange={(e) => setWho(e.target.value)} aria-label="Whose name" className={input}>
            <option value="">Pick the baby's profile</option>
            {profiles.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        )}
        <div className="flex flex-col gap-1">
          <span className="text-xs text-white/70">Boy or girl</span>
          <div className="flex gap-2" role="radiogroup" aria-label="Boy or girl">
            {GENDERS.map(([g, , label]) => <button key={label} type="button" role="radio" aria-checked={gender === g} onClick={() => setGender(g)} className={chip(gender === g)}>{label}</button>)}
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-xs text-white/70">Name style</span>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Name style">
            {STYLES.map(([id, label]) => <button key={id} type="button" role="radio" aria-checked={style === id} onClick={() => pickStyle(id)} className={chip(style === id)}>{label}</button>)}
          </div>
        </div>
        {source === 'birth' && (
          <button type="button" onClick={run} disabled={busy} className="min-h-12 rounded-full bg-gradient-to-r from-neon-purple to-neon-blue text-sm font-bold disabled:opacity-40">
            {busy ? 'Finding names…' : 'Show names'}
          </button>
        )}
        {error && <p className="text-xs text-rose-300" role="alert">{error}</p>}
      </section>

      {naming && result && (
        <section className="rounded-2xl glass-panel p-3 flex flex-col gap-3" aria-label="Suggested names">
          <div>
            <p className="text-sm">Birth star <b>{NAKSHATRA_NAMES[naming.nakshatra - 1]}</b>, pada {naming.pada} · Moon sign {RASHI_NAMES[naming.rashi - 1]}</p>
            <p className="text-sm mt-1">Names traditionally start with <b className="text-lg text-premium-gold">{naming.syllable}</b></p>
            <p className="text-[11px] text-white/60">The four sounds of this star: {naming.nakshatraSyllables.map((s, i) => (i + 1 === naming.pada ? `${s} (this pada)` : s)).join(' · ')}</p>
          </div>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Which names">
            <button type="button" role="radio" aria-checked={only === 'pada'} onClick={() => setOnly('pada')} className={chip(only === 'pada')}>{naming.syllable} ({result.padaNames.length})</button>
            <button type="button" role="radio" aria-checked={only === 'nakshatra'} onClick={() => setOnly('nakshatra')} className={chip(only === 'nakshatra')}>Whole star ({result.nakshatraNames.length})</button>
            <button type="button" role="radio" aria-checked={only === 'fav'} onClick={() => setOnly('fav')} className={chip(only === 'fav')}>Favourites</button>
          </div>
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search a name or a meaning" aria-label="Search names" className={input} />
          {shown.length === 0 ? (
            <p className="text-xs text-white/60">{only === 'fav' ? 'Tap the heart on a name to keep it here.' : 'No names here yet for this style. Try "All" or the whole star.'}</p>
          ) : (
            <div className="flex flex-col gap-1">{shown.slice(0, 200).map((n) => <NameRow key={n.id} n={n} />)}</div>
          )}
          <p className="text-[11px] text-white/50">Names are written in English letters. Families follow different customs; the astrologer can confirm the sound.</p>
        </section>
      )}

      <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-2">
        <p className="text-sm text-white/75">Or type a first sound (like “Chu” or “Ra”) to see our astrologer's own list.</p>
        <input value={sound} onChange={(e) => setSound(e.target.value)} maxLength={8} aria-label="First sound" className={input} />
        {manual && (manual.length === 0 ? <p className="text-xs text-white/55">No names from our astrologer for this sound yet.</p> : <div className="flex flex-col gap-1">{manual.map((n) => <NameRow key={n.id} n={n} />)}</div>)}
      </section>
      {picking && <PanchangPlacePicker onPick={(p) => { setPlace(p); setPicking(false); }} onClose={() => setPicking(false)} />}
    </>
  );
}
