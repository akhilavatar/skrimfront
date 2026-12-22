/**
 * Jyotish Mitra — add or edit a birth profile.
 *
 * Round 21: a step-by-step screen in the same style as Skrim's sign-up:
 *   1. who it is (name and relation, with consent for anyone else)
 *   2. date of birth on three scroll wheels (day, month, year)
 *   3. time of birth on wheels (hour, minute, AM/PM), or "roughly" / "I
 *      don't know"
 *   4. place of birth: "Use my location" (the phone or browser asks for
 *      permission first; the position is rounded to about a kilometre and
 *      matched to the nearest Indian place), search by village, town or
 *      PIN code, or, for a birth abroad, latitude, longitude and time zone
 *   5. a summary to check before saving
 * Typing is still possible everywhere: each wheel step has "Type it instead".
 * Anyone other than yourself needs your confirmation that you have their
 * permission (or are their parent or guardian).
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowLeft, ArrowRight, CalendarDays, Check, Clock, LocateFixed, MapPin, Search, User } from 'lucide-react';
import {
  devicePosition,
  placeNear,
  searchPlaces,
  type BirthProfile,
  type Gender,
  type Place,
  type ProfileInput,
  type Relation,
  type TimeAccuracy,
} from '../../lib/jyotishApi';
import { LanguagePicker } from './LanguagePicker';

const RELATIONS: Array<{ id: Relation; label: string }> = [
  { id: 'self', label: 'Me' },
  { id: 'family', label: 'Family' },
  { id: 'child', label: 'My child' },
  { id: 'friend', label: 'Friend' },
  { id: 'other', label: 'Someone else' },
];
// Round 40: optional; it shapes readings such as baby names and the personal horoscope.
const GENDERS: Array<{ id: Gender; label: string }> = [
  { id: 'male', label: 'Male' },
  { id: 'female', label: 'Female' },
  { id: 'other', label: 'Other' },
];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const STEPS = ['who', 'date', 'time', 'place', 'check'] as const;
type Step = (typeof STEPS)[number];

function allTimeZones(): string[] {
  try {
    const list = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.('timeZone');
    if (list && list.length) return list;
  } catch { /* old browser */ }
  return ['Asia/Kolkata', 'UTC'];
}
const deviceZone = () => {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; }
};
const pad = (n: number) => String(n).padStart(2, '0');
const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

const ITEM_H = 44;

/** A scroll wheel: three rows visible, the middle one is the choice. Arrow keys work too. */
function Wheel<T extends string | number>({ items, value, onChange, label, render }: {
  items: T[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  render?: (v: T) => string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const idx = Math.max(0, items.indexOf(value));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idBase = label.toLowerCase().replace(/[^a-z]/g, '-');

  useEffect(() => {
    const el = ref.current;
    if (el && Math.abs(el.scrollTop - idx * ITEM_H) > 2) el.scrollTo({ top: idx * ITEM_H });
  }, [idx]);

  const onScroll = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const el = ref.current;
      if (!el) return;
      const i = Math.min(items.length - 1, Math.max(0, Math.round(el.scrollTop / ITEM_H)));
      if (items[i] !== value) onChange(items[i]);
    }, 90);
  };
  const step = (d: number) => onChange(items[Math.min(items.length - 1, Math.max(0, idx + d))]);

  return (
    <div className="relative flex-1 min-w-0">
      <div className="pointer-events-none absolute inset-x-1 top-1/2 -translate-y-1/2 h-11 rounded-xl bg-neon-purple/15 border border-neon-purple/40" aria-hidden />
      <div
        ref={ref}
        role="listbox"
        aria-label={label}
        aria-activedescendant={`${idBase}-${idx}`}
        tabIndex={0}
        onScroll={onScroll}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); step(1); }
          if (e.key === 'ArrowUp') { e.preventDefault(); step(-1); }
        }}
        className="h-[132px] overflow-y-scroll no-scrollbar snap-y snap-mandatory outline-none focus-visible:ring-2 focus-visible:ring-neon-blue rounded-xl"
        style={{ paddingTop: ITEM_H, paddingBottom: ITEM_H }}
      >
        {items.map((it, i) => (
          <button
            key={String(it)}
            id={`${idBase}-${i}`}
            type="button"
            role="option"
            aria-selected={i === idx}
            tabIndex={-1}
            onClick={() => onChange(it)}
            className={`snap-center w-full flex items-center justify-center transition-all ${i === idx ? 'text-white text-lg font-bold' : 'text-white/35 text-sm'}`}
            style={{ height: ITEM_H }}
          >
            {render ? render(it) : String(it)}
          </button>
        ))}
      </div>
    </div>
  );
}

interface Props {
  initial?: BirthProfile;
  hasSelf: boolean;
  busy: boolean;
  error: string | null;
  onSave: (input: ProfileInput) => void;
  onCancel: () => void;
}

type PlacePick = { label: string; latitude: number; longitude: number; timeZone: string };

export function ProfileForm({ initial, hasSelf, busy, error, onSave, onCancel }: Props) {
  const thisYear = new Date().getFullYear();
  const [step, setStep] = useState<Step>('who');
  const [dir, setDir] = useState(1);

  // who
  const [name, setName] = useState(initial?.name ?? '');
  const [relation, setRelation] = useState<Relation>(initial?.relation ?? (hasSelf ? 'family' : 'self'));
  const [consent, setConsent] = useState(!!initial && initial.relation !== 'self');
  const [gender, setGender] = useState<Gender | null>(initial?.gender ?? null);

  // date
  const init = initial?.date ? initial.date.split('-').map(Number) : [thisYear - 25, 1, 1];
  const [y, setY] = useState(init[0]);
  const [m, setM] = useState(init[1]);
  const [d, setD] = useState(init[2]);
  const [typeDate, setTypeDate] = useState(false);
  const [typedDate, setTypedDate] = useState(initial?.date ?? '');

  // time
  const [accuracy, setAccuracy] = useState<TimeAccuracy>(initial?.timeAccuracy ?? 'exact');
  const t0 = initial?.time ? initial.time.slice(0, 5).split(':').map(Number) : [6, 0];
  const [hour12, setHour12] = useState(((t0[0] + 11) % 12) + 1);
  const [minute, setMinute] = useState(t0[1]);
  const [ampm, setAmpm] = useState<'AM' | 'PM'>(t0[0] >= 12 ? 'PM' : 'AM');
  const [typeTime, setTypeTime] = useState(false);
  const [typedTime, setTypedTime] = useState(initial?.time?.slice(0, 5) ?? '');
  const [windowMin, setWindowMin] = useState(initial?.timeWindowMinutes ?? 60);

  // place
  const [place, setPlace] = useState<PlacePick | null>(
    initial && initial.timeZone ? { label: initial.placeLabel ?? '', latitude: initial.latitude, longitude: initial.longitude, timeZone: initial.timeZone } : null,
  );
  const [abroad, setAbroad] = useState(!!initial && initial.timeZone !== 'Asia/Kolkata');
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);
  const [placeMsg, setPlaceMsg] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [lat, setLat] = useState(initial ? String(initial.latitude) : '');
  const [lon, setLon] = useState(initial ? String(initial.longitude) : '');
  const [zone, setZone] = useState(initial?.timeZone ?? deviceZone());
  const [abroadLabel, setAbroadLabel] = useState(initial?.placeLabel ?? '');
  const zones = useMemo(allTimeZones, []);

  useEffect(() => {
    if (d > daysIn(y, m)) setD(daysIn(y, m));
  }, [y, m, d]);

  useEffect(() => {
    if (abroad || q.trim().length < 2) { setResults([]); return; }
    const t = setTimeout(() => {
      setSearching(true);
      setPlaceMsg(null);
      searchPlaces(q.trim())
        .then((r) => { setResults(r); if (!r.length) setPlaceMsg('No place found. Try the nearest town or the PIN code.'); })
        .catch((e) => setPlaceMsg(e.message))
        .finally(() => setSearching(false));
    }, 350);
    return () => clearTimeout(t);
  }, [q, abroad]);

  const date = typeDate ? typedDate : `${y}-${pad(m)}-${pad(d)}`;
  const time = typeTime ? typedTime : `${pad((hour12 % 12) + (ampm === 'PM' ? 12 : 0))}:${pad(minute)}`;
  const today = new Date().toISOString().slice(0, 10);
  const dateOk = /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= '1800-01-01' && date <= today;
  const timeOk = accuracy === 'unknown' || /^\d{2}:\d{2}$/.test(time);
  const latNum = Number(lat);
  const lonNum = Number(lon);
  const abroadOk = abroad && lat.trim() !== '' && lon.trim() !== '' && Math.abs(latNum) <= 89.9 && Math.abs(lonNum) <= 180 && !!zone;
  const placeOk = abroad ? abroadOk : !!place;
  const whoOk = name.trim().length > 0 && (relation === 'self' || consent);
  const stepOk: Record<Step, boolean> = { who: whoOk, date: dateOk, time: timeOk, place: placeOk, check: whoOk && dateOk && timeOk && placeOk };
  const at = STEPS.indexOf(step);

  const go = (to: number) => {
    setDir(to > at ? 1 : -1);
    setStep(STEPS[Math.min(STEPS.length - 1, Math.max(0, to))]);
  };

  const useMyLocation = async () => {
    setLocating(true);
    setPlaceMsg(null);
    try {
      const pos = await devicePosition();
      const near = await placeNear(pos.latitude, pos.longitude);
      if (near.place) {
        setAbroad(false);
        setPlace({ label: `${near.place.name}, ${near.place.district}, ${near.place.state}`, latitude: pos.latitude, longitude: pos.longitude, timeZone: 'Asia/Kolkata' });
      } else {
        // Outside India: keep the position and this device's time zone.
        setAbroad(true);
        setLat(String(pos.latitude));
        setLon(String(pos.longitude));
        setZone(deviceZone());
        setAbroadLabel((l) => l || 'My location');
      }
    } catch (e) {
      setPlaceMsg((e as Error).message);
    } finally {
      setLocating(false);
    }
  };

  const submit = () => {
    if (!stepOk.check || busy) return;
    const pl = abroad
      ? { latitude: latNum, longitude: lonNum, timeZone: zone, placeLabel: abroadLabel.trim() || null }
      : { latitude: place!.latitude, longitude: place!.longitude, timeZone: place!.timeZone, placeLabel: place!.label };
    onSave({
      name: name.trim(),
      relation,
      gender,
      date,
      time: accuracy === 'unknown' ? null : time,
      timeAccuracy: accuracy,
      timeWindowMinutes: accuracy === 'approximate' ? windowMin : null,
      utcOffsetMinutes: null,
      consentConfirmed: relation === 'self' ? undefined : consent,
      ...pl,
    });
  };

  const input = 'w-full min-h-11 rounded-xl bg-skrim-surface border border-gray-800 px-4 text-sm text-white focus:outline-none focus:border-neon-purple focus:ring-1 focus:ring-neon-purple/50';
  const chip = (on: boolean) => `min-h-11 px-4 rounded-full text-sm font-bold border transition-colors ${on ? 'bg-neon-purple/25 border-neon-purple/60 text-white' : 'bg-white/5 border-white/10 text-white/70'}`;
  const years = useMemo(() => Array.from({ length: thisYear - 1800 + 1 }, (_, i) => thisYear - i), [thisYear]);
  const dayCount = daysIn(y, m);
  const prettyDate = dateOk ? new Date(`${date}T12:00:00Z`).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : '—';
  const prettyTime = accuracy === 'unknown' ? 'Not known' : timeOk ? `${time}${accuracy === 'approximate' ? ` (± ${windowMin < 60 ? `${windowMin} min` : `${windowMin / 60} h`})` : ''}` : '—';
  const prettyPlace = abroad ? (abroadOk ? `${abroadLabel || 'Abroad'} · ${latNum.toFixed(2)}, ${lonNum.toFixed(2)} · ${zone}` : '—') : (place?.label ?? '—');

  const head = (icon: React.ReactNode, title: string, sub: string) => (
    <div className="mb-5">
      <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-neon-purple to-neon-blue p-[2px] mb-3">
        <div className="w-full h-full rounded-[14px] bg-[#12121c] flex items-center justify-center">{icon}</div>
      </div>
      <h2 className="text-2xl font-bold leading-tight">{title}</h2>
      <p className="text-sm text-gray-400 mt-1">{sub}</p>
    </div>
  );

  return (
    <div className="flex flex-col gap-4 rounded-3xl bg-[rgba(20,20,20,0.9)] border border-white/10 p-5 relative overflow-hidden">
      <div className="absolute -top-20 -right-20 w-56 h-56 rounded-full bg-neon-purple/20 blur-3xl pointer-events-none" aria-hidden />

      <div className="flex items-center gap-1.5" aria-label={`Step ${at + 1} of ${STEPS.length}`}>
        {STEPS.map((s, i) => (
          <span key={s} className={`h-1.5 rounded-full transition-all duration-300 ${i === at ? 'w-8 bg-neon-purple shadow-neon-purple' : i < at ? 'w-4 bg-neon-blue/70' : 'w-4 bg-gray-700'}`} />
        ))}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={step}
          initial={{ opacity: 0, x: 40 * dir }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -40 * dir }}
          transition={{ duration: 0.22 }}
          className="relative"
        >
          {step === 'who' && (
            <div className="flex flex-col gap-4">
              {head(<User className="w-6 h-6 text-neon-purple" aria-hidden />, initial ? `Edit ${initial.name}` : 'Whose Kundli is this?', 'A name you will recognise, and who they are to you.')}
              <label className="text-sm font-medium text-gray-300 flex flex-col gap-1">Name
                <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className={input} placeholder="Full name" />
              </label>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Who is this?">
                {RELATIONS.filter((r) => r.id !== 'self' || !hasSelf || initial?.relation === 'self').map((r) => (
                  <button key={r.id} type="button" onClick={() => setRelation(r.id)} className={chip(relation === r.id)} aria-pressed={relation === r.id}>{r.label}</button>
                ))}
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-sm font-medium text-gray-300">Gender <span className="text-white/40 font-normal">(optional)</span></span>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Gender">
                  {GENDERS.map((g) => (
                    <button key={g.id} type="button" role="radio" aria-checked={gender === g.id} onClick={() => setGender(gender === g.id ? null : g.id)} className={chip(gender === g.id)}>{g.label}</button>
                  ))}
                </div>
              </div>
              {relation !== 'self' && (
                <label className="flex items-start gap-3 text-sm text-white/80 rounded-2xl bg-white/[0.04] border border-white/10 p-3">
                  <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 w-5 h-5 accent-neon-purple" />
                  <span>I have this person's permission to save their birth details, or I am their parent or guardian.</span>
                </label>
              )}
            </div>
          )}

          {step === 'date' && (
            <div className="flex flex-col gap-4">
              {head(<CalendarDays className="w-6 h-6 text-neon-blue" aria-hidden />, 'When were you born?', 'Scroll each wheel, or type the date instead.')}
              {!typeDate ? (
                <div className="flex gap-2 rounded-2xl bg-white/[0.03] border border-white/10 p-2">
                  <Wheel label="Day" items={Array.from({ length: dayCount }, (_, i) => i + 1)} value={Math.min(d, dayCount)} onChange={setD} />
                  <Wheel label="Month" items={Array.from({ length: 12 }, (_, i) => i + 1)} value={m} onChange={setM} render={(v) => MONTHS[v - 1].slice(0, 3)} />
                  <Wheel label="Year" items={years} value={y} onChange={setY} />
                </div>
              ) : (
                <input type="date" value={typedDate} onChange={(e) => setTypedDate(e.target.value)} min="1800-01-01" max={today} className={input} aria-label="Date of birth" />
              )}
              <button type="button" onClick={() => { if (!typeDate) setTypedDate(`${y}-${pad(m)}-${pad(d)}`); setTypeDate(!typeDate); }} className="min-h-11 self-start text-sm font-bold text-neon-blue">
                {typeDate ? 'Use the wheels' : 'Type it instead'}
              </button>
              {!dateOk && <p className="text-xs text-rose-300">Pick a date between 1800 and today.</p>}
            </div>
          )}

          {step === 'time' && (
            <div className="flex flex-col gap-4">
              {head(<Clock className="w-6 h-6 text-premium-gold" aria-hidden />, 'What time?', "The exact time sets the Lagna. Not sure? That's fine.")}
              <div className="flex flex-wrap gap-2" role="group" aria-label="How sure are you of the time?">
                <button type="button" onClick={() => setAccuracy('exact')} className={chip(accuracy === 'exact')} aria-pressed={accuracy === 'exact'}>I know it</button>
                <button type="button" onClick={() => setAccuracy('approximate')} className={chip(accuracy === 'approximate')} aria-pressed={accuracy === 'approximate'}>Roughly</button>
                <button type="button" onClick={() => setAccuracy('unknown')} className={chip(accuracy === 'unknown')} aria-pressed={accuracy === 'unknown'}>I don't know</button>
              </div>
              {accuracy !== 'unknown' && !typeTime && (
                <div className="flex gap-2 rounded-2xl bg-white/[0.03] border border-white/10 p-2">
                  <Wheel label="Hour" items={Array.from({ length: 12 }, (_, i) => i + 1)} value={hour12} onChange={setHour12} />
                  <Wheel label="Minute" items={Array.from({ length: 60 }, (_, i) => i)} value={minute} onChange={setMinute} render={(v) => pad(v)} />
                  <Wheel label="AM or PM" items={['AM', 'PM'] as Array<'AM' | 'PM'>} value={ampm} onChange={setAmpm} />
                </div>
              )}
              {accuracy !== 'unknown' && typeTime && (
                <input type="time" value={typedTime} onChange={(e) => setTypedTime(e.target.value)} className={input} aria-label="Time of birth" />
              )}
              {accuracy !== 'unknown' && (
                <button type="button" onClick={() => { if (!typeTime) setTypedTime(time); setTypeTime(!typeTime); }} className="min-h-11 self-start text-sm font-bold text-neon-blue">
                  {typeTime ? 'Use the wheels' : 'Type it instead'}
                </button>
              )}
              {accuracy === 'approximate' && (
                <label className="text-sm text-white/70 flex items-center gap-2">Could be off by up to
                  <select value={windowMin} onChange={(e) => setWindowMin(Number(e.target.value))} className="min-h-11 rounded-xl bg-white/5 border border-white/10 px-2 text-sm text-white">
                    {[15, 30, 60, 120, 180].map((mm) => <option key={mm} value={mm} className="bg-[#12121c]">{mm < 60 ? `${mm} minutes` : `${mm / 60} hour${mm > 60 ? 's' : ''}`}</option>)}
                  </select>
                </label>
              )}
              {accuracy === 'unknown' && <p className="text-sm text-white/60 rounded-2xl bg-white/[0.04] border border-white/10 p-3">The chart will be counted from the Moon sign, and the Lagna won't be shown.</p>}
            </div>
          )}

          {step === 'place' && (
            <div className="flex flex-col gap-3">
              {head(<MapPin className="w-6 h-6 text-neon-pink" aria-hidden />, 'Where were you born?', 'The place sets the sunrise and the Lagna.')}
              <button type="button" onClick={useMyLocation} disabled={locating} className="min-h-12 rounded-2xl bg-gradient-to-r from-neon-purple/30 to-neon-blue/30 border border-neon-blue/40 text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-50">
                <LocateFixed className="w-4 h-4 text-neon-blue" aria-hidden /> {locating ? 'Finding you…' : 'Use my current location'}
              </button>
              <p className="text-[11px] text-white/45 -mt-1">Only if the birth was where you are now. Your phone or browser asks first, and the spot is rounded to about a kilometre.</p>

              {!abroad && place && (
                <div className="flex items-center gap-2 rounded-2xl bg-neon-blue/10 border border-neon-blue/30 px-3 py-2">
                  <MapPin className="w-4 h-4 text-neon-blue shrink-0" aria-hidden />
                  <span className="flex-1 text-sm">{place.label}</span>
                  <button type="button" onClick={() => setPlace(null)} className="min-h-11 text-xs font-bold text-white/70">Change</button>
                </div>
              )}
              {!abroad && !place && (
                <>
                  <div className="relative">
                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-white/40" aria-hidden />
                    <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Village, town or PIN code" className={`${input} pl-9`} aria-label="Search birth place" />
                  </div>
                  {searching && <p className="text-xs text-white/50">Searching…</p>}
                  <div className="flex flex-col gap-1 max-h-52 overflow-y-auto no-scrollbar">
                    {results.map((p) => (
                      <button key={`${p.name}-${p.pincode}`} type="button"
                        onClick={() => { setPlace({ label: `${p.name}, ${p.district}, ${p.state}`, latitude: p.latitude, longitude: p.longitude, timeZone: p.timeZone }); setQ(''); setResults([]); }}
                        className="text-left min-h-11 rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 hover:bg-white/[0.08]">
                        <span className="block text-sm">{p.name}</span>
                        <span className="block text-[11px] text-white/50">{p.district}, {p.state} · {p.pincode}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
              {abroad && (
                <div className="grid grid-cols-2 gap-2">
                  <label className="col-span-2 text-xs text-white/60 flex flex-col gap-1">City and country (for your reference)
                    <input value={abroadLabel} onChange={(e) => setAbroadLabel(e.target.value)} maxLength={160} className={input} placeholder="e.g. London, UK" />
                  </label>
                  <label className="text-xs text-white/60 flex flex-col gap-1">Latitude (north +)
                    <input inputMode="decimal" value={lat} onChange={(e) => setLat(e.target.value)} className={input} placeholder="51.5074" />
                  </label>
                  <label className="text-xs text-white/60 flex flex-col gap-1">Longitude (east +)
                    <input inputMode="decimal" value={lon} onChange={(e) => setLon(e.target.value)} className={input} placeholder="-0.1278" />
                  </label>
                  <label className="col-span-2 text-xs text-white/60 flex flex-col gap-1">Time zone
                    <select value={zone} onChange={(e) => setZone(e.target.value)} className={input}>
                      {zones.map((z) => <option key={z} value={z} className="bg-[#12121c]">{z}</option>)}
                    </select>
                  </label>
                  <p className="col-span-2 text-[11px] text-white/45">You can find a place's latitude and longitude on any map app by pressing on the place.</p>
                </div>
              )}
              {placeMsg && <p className="text-xs text-rose-300" role="status">{placeMsg}</p>}
              <button type="button" onClick={() => { setAbroad(!abroad); setPlaceMsg(null); }} className="min-h-11 self-start text-sm font-bold text-neon-blue">
                {abroad ? 'Born in India?' : 'Born outside India?'}
              </button>
            </div>
          )}

          {step === 'check' && (
            <div className="flex flex-col gap-3">
              {head(<Check className="w-6 h-6 text-emerald-300" aria-hidden />, 'All correct?', 'Tap a row to change it.')}
              {[
                { s: 'who' as Step, label: 'Name', value: [name.trim() || '—', RELATIONS.find((r) => r.id === relation)?.label, GENDERS.find((g) => g.id === gender)?.label].filter(Boolean).join(' · ') },
                { s: 'date' as Step, label: 'Date of birth', value: prettyDate },
                { s: 'time' as Step, label: 'Time of birth', value: prettyTime },
                { s: 'place' as Step, label: 'Place of birth', value: prettyPlace },
              ].map((row) => (
                <button key={row.s} type="button" onClick={() => go(STEPS.indexOf(row.s))} className="text-left min-h-11 rounded-2xl bg-white/[0.04] border border-white/10 px-4 py-3 hover:bg-white/[0.08]">
                  <span className="block text-[11px] uppercase tracking-wider text-white/45">{row.label}</span>
                  <span className="block text-sm font-bold">{row.value}</span>
                </button>
              ))}
              <LanguagePicker compact />
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {error && <p className="text-sm text-rose-300" role="alert">{error}</p>}

      <div className="flex gap-2 pt-1">
        {at === 0 ? (
          <button type="button" onClick={onCancel} className="min-h-12 px-5 rounded-full bg-white/10 text-sm font-bold">Cancel</button>
        ) : (
          <button type="button" onClick={() => go(at - 1)} className="min-h-12 px-4 rounded-full bg-white/10 text-sm font-bold inline-flex items-center gap-1"><ArrowLeft className="w-4 h-4" aria-hidden /> Back</button>
        )}
        {step !== 'check' ? (
          <button type="button" onClick={() => go(at + 1)} disabled={!stepOk[step]} className="flex-1 min-h-12 rounded-full bg-gradient-to-r from-neon-purple to-neon-blue text-sm font-bold inline-flex items-center justify-center gap-1 disabled:opacity-40">
            Next <ArrowRight className="w-4 h-4" aria-hidden />
          </button>
        ) : (
          <button type="button" onClick={submit} disabled={!stepOk.check || busy} className="flex-1 min-h-12 rounded-full bg-gradient-to-r from-neon-purple to-neon-blue text-sm font-bold disabled:opacity-40">
            {busy ? 'Saving…' : 'Save'}
          </button>
        )}
      </div>
    </div>
  );
}
