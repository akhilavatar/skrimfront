/**
 * Jyotish Mitra round 22 — names.
 *
 * "Name sign": type any name to see the Nakshatra pada and sign of its
 * first sound (Nama Rashi, a custom separate from the birth Rashi).
 * "Baby names": pick a child's profile (or any first sounds) to see the
 * astrologer's names that start with the right sound. The list starts empty
 * and fills as the astrologer adds names.
 */
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Baby, ChevronLeft, Type } from 'lucide-react';
import {
  getBabyNames,
  getNameNakshatra,
  getProfileBabyNames,
  listProfiles,
  RASHI_NAMES,
  type BabyName,
  type BirthProfile,
  type NameGender,
  type NameNakshatra,
  type NamingReport,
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

function BabyNames() {
  const [profiles, setProfiles] = useState<BirthProfile[]>([]);
  const [who, setWho] = useState('');
  const [gender, setGender] = useState<NameGender>('any');
  const [naming, setNaming] = useState<NamingReport | null>(null);
  const [padaNames, setPadaNames] = useState<BabyName[]>([]);
  const [otherNames, setOtherNames] = useState<BabyName[]>([]);
  const [sound, setSound] = useState('');
  const [manual, setManual] = useState<BabyName[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listProfiles().then((x) => {
      setProfiles(x.profiles);
      const child = x.profiles.find((p) => p.relation === 'child');
      if (child) setWho(child.id);
    }).catch(() => { /* still usable by sound */ });
  }, []);
  useEffect(() => {
    if (!who) { setNaming(null); return; }
    setError(null);
    getProfileBabyNames(who, gender)
      .then((d) => { setNaming(d.naming); setPadaNames(d.padaNames); setOtherNames(d.nakshatraNames.filter((n) => !d.padaNames.some((p) => p.id === n.id))); })
      .catch((e) => setError(e.message));
  }, [who, gender]);
  useEffect(() => {
    if (!sound.trim()) { setManual(null); return; }
    const t = setTimeout(() => getBabyNames([sound.trim()], gender).then(setManual).catch((e) => setError(e.message)), 300);
    return () => clearTimeout(t);
  }, [sound, gender]);

  const List = ({ names }: { names: BabyName[] }) =>
    names.length === 0 ? (
      <p className="text-xs text-white/50">The astrologer is still adding names for this sound.</p>
    ) : (
      <div className="flex flex-col gap-1">
        {names.map((n) => (
          <div key={n.id} className="rounded-xl bg-white/[0.04] px-3 py-2">
            <p className="text-sm font-bold">{n.name} <span className="text-[11px] font-normal text-white/45">{n.gender === 'any' ? '' : n.gender === 'boy' ? '· boy' : '· girl'}{n.origin ? ` · ${n.origin}` : ''}</span></p>
            {n.meaning && <p className="text-xs text-white/65">{n.meaning}</p>}
          </div>
        ))}
      </div>
    );

  return (
    <>
      <div className="flex gap-2" role="group" aria-label="Boy or girl">
        {(['any', 'boy', 'girl'] as NameGender[]).map((g) => (
          <button key={g} type="button" aria-pressed={gender === g} onClick={() => setGender(g)} className={`min-h-11 px-4 rounded-full text-xs font-bold border ${gender === g ? 'bg-neon-purple/25 border-neon-purple/60' : 'bg-white/5 border-white/10'}`}>
            {g === 'any' ? 'Any' : g === 'boy' ? 'Boy' : 'Girl'}
          </button>
        ))}
      </div>
      {profiles.length > 0 && (
        <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-2">
          <select value={who} onChange={(e) => setWho(e.target.value)} aria-label="Whose name" className="min-h-11 rounded-xl bg-white/5 border border-white/10 px-2 text-sm text-white [color-scheme:dark]">
            <option value="">Pick the baby's profile</option>
            {profiles.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          {error && <p className="text-xs text-rose-300">{error}</p>}
          {naming && (
            <>
              <p className="text-sm">Names starting with <b className="text-lg">{naming.syllable}</b> <span className="text-white/55">(the birth pada)</span></p>
              <List names={padaNames} />
              <p className="text-sm mt-2">Other sounds of this Nakshatra: <b>{naming.nakshatraSyllables.filter((s) => s !== naming.syllable).join(', ')}</b></p>
              <List names={otherNames} />
            </>
          )}
        </section>
      )}
      <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-2">
        <p className="text-sm text-white/70">Or type a first sound (like “Chu” or “Ra”).</p>
        <input value={sound} onChange={(e) => setSound(e.target.value)} maxLength={8} aria-label="First sound" className="min-h-11 rounded-xl bg-skrim-surface border border-gray-800 px-4 text-sm text-white" />
        {manual && <List names={manual} />}
      </section>
    </>
  );
}
