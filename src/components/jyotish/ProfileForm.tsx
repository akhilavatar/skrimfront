/**
 * Jyotish Mitra round 3 — add or edit a birth profile.
 * Birth place: search India by village/town name or PIN code, or (for a
 * birth abroad) type the latitude, longitude and pick the time zone.
 * Anyone other than yourself needs your confirmation that you have their
 * permission (or are their parent or guardian).
 */
import React, { useEffect, useMemo, useState } from 'react';
import { MapPin, Search } from 'lucide-react';
import { searchPlaces, type BirthProfile, type Place, type ProfileInput, type Relation, type TimeAccuracy } from '../../lib/jyotishApi';

const RELATIONS: Array<{ id: Relation; label: string }> = [
  { id: 'self', label: 'Me' },
  { id: 'family', label: 'Family' },
  { id: 'child', label: 'My child' },
  { id: 'friend', label: 'Friend' },
  { id: 'other', label: 'Someone else' },
];

function allTimeZones(): string[] {
  try {
    const list = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.('timeZone');
    if (list && list.length) return list;
  } catch { /* old browser */ }
  return ['Asia/Kolkata', 'UTC'];
}

interface Props {
  initial?: BirthProfile;
  hasSelf: boolean;
  busy: boolean;
  error: string | null;
  onSave: (input: ProfileInput) => void;
  onCancel: () => void;
}

export function ProfileForm({ initial, hasSelf, busy, error, onSave, onCancel }: Props) {
  const [name, setName] = useState(initial?.name ?? '');
  const [relation, setRelation] = useState<Relation>(initial?.relation ?? (hasSelf ? 'family' : 'self'));
  const [date, setDate] = useState(initial?.date ?? '');
  const [accuracy, setAccuracy] = useState<TimeAccuracy>(initial?.timeAccuracy ?? 'exact');
  const [time, setTime] = useState(initial?.time?.slice(0, 5) ?? '');
  const [windowMin, setWindowMin] = useState(initial?.timeWindowMinutes ?? 60);
  const [place, setPlace] = useState<{ label: string; latitude: number; longitude: number; timeZone: string } | null>(
    initial && initial.timeZone ? { label: initial.placeLabel ?? '', latitude: initial.latitude, longitude: initial.longitude, timeZone: initial.timeZone } : null,
  );
  const [abroad, setAbroad] = useState(!!initial && initial.timeZone !== 'Asia/Kolkata');
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [lat, setLat] = useState(initial ? String(initial.latitude) : '');
  const [lon, setLon] = useState(initial ? String(initial.longitude) : '');
  const [zone, setZone] = useState(initial?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'UTC');
  const [abroadLabel, setAbroadLabel] = useState(initial?.placeLabel ?? '');
  const [consent, setConsent] = useState(!!initial && initial.relation !== 'self');
  const zones = useMemo(allTimeZones, []);

  useEffect(() => {
    if (abroad || q.trim().length < 2) { setResults([]); return; }
    const t = setTimeout(() => {
      setSearching(true);
      setSearchError(null);
      searchPlaces(q.trim())
        .then(setResults)
        .catch((e) => setSearchError(e.message))
        .finally(() => setSearching(false));
    }, 350);
    return () => clearTimeout(t);
  }, [q, abroad]);

  const latNum = Number(lat);
  const lonNum = Number(lon);
  const abroadOk = abroad && lat.trim() !== '' && lon.trim() !== '' && Math.abs(latNum) <= 89.9 && Math.abs(lonNum) <= 180 && !!zone;
  const placeOk = abroad ? abroadOk : !!place;
  const timeOk = accuracy === 'unknown' || /^\d{2}:\d{2}$/.test(time);
  const consentOk = relation === 'self' || consent;
  const canSave = !busy && name.trim().length > 0 && /^\d{4}-\d{2}-\d{2}$/.test(date) && timeOk && placeOk && consentOk;

  const submit = () => {
    if (!canSave) return;
    const pl = abroad
      ? { latitude: latNum, longitude: lonNum, timeZone: zone, placeLabel: abroadLabel.trim() || null }
      : { latitude: place!.latitude, longitude: place!.longitude, timeZone: place!.timeZone, placeLabel: place!.label };
    onSave({
      name: name.trim(),
      relation,
      date,
      time: accuracy === 'unknown' ? null : time,
      timeAccuracy: accuracy,
      timeWindowMinutes: accuracy === 'approximate' ? windowMin : null,
      utcOffsetMinutes: null,
      consentConfirmed: relation === 'self' ? undefined : consent,
      ...pl,
    });
  };

  const input = 'w-full min-h-11 rounded-xl bg-white/5 border border-white/10 px-3 text-sm text-white';
  const chip = (on: boolean) => `min-h-11 px-4 rounded-full text-xs font-bold border ${on ? 'bg-neon-purple/25 border-neon-purple/60' : 'bg-white/5 border-white/10'}`;

  return (
    <div className="flex flex-col gap-4">
      <label className="text-xs text-white/60 flex flex-col gap-1">Name
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className={input} placeholder="Full name" />
      </label>

      <div className="flex flex-col gap-1">
        <span className="text-xs text-white/60">Who is this?</span>
        <div className="flex flex-wrap gap-2">
          {RELATIONS.filter((r) => r.id !== 'self' || !hasSelf || initial?.relation === 'self').map((r) => (
            <button key={r.id} type="button" onClick={() => setRelation(r.id)} className={chip(relation === r.id)} aria-pressed={relation === r.id}>{r.label}</button>
          ))}
        </div>
      </div>

      <label className="text-xs text-white/60 flex flex-col gap-1">Date of birth
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} min="1800-01-01" max={new Date().toISOString().slice(0, 10)} className={input} />
      </label>

      <div className="flex flex-col gap-1">
        <span className="text-xs text-white/60">Time of birth</span>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setAccuracy('exact')} className={chip(accuracy === 'exact')} aria-pressed={accuracy === 'exact'}>I know it</button>
          <button type="button" onClick={() => setAccuracy('approximate')} className={chip(accuracy === 'approximate')} aria-pressed={accuracy === 'approximate'}>Roughly</button>
          <button type="button" onClick={() => setAccuracy('unknown')} className={chip(accuracy === 'unknown')} aria-pressed={accuracy === 'unknown'}>I don't know</button>
        </div>
        {accuracy !== 'unknown' && <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={`${input} mt-2`} aria-label="Time of birth" />}
        {accuracy === 'approximate' && (
          <label className="text-xs text-white/60 mt-2 flex items-center gap-2">Could be off by up to
            <select value={windowMin} onChange={(e) => setWindowMin(Number(e.target.value))} className="min-h-11 rounded-xl bg-white/5 border border-white/10 px-2 text-sm text-white">
              {[15, 30, 60, 120, 180].map((m) => <option key={m} value={m} className="bg-[#12121c]">{m < 60 ? `${m} minutes` : `${m / 60} hour${m > 60 ? 's' : ''}`}</option>)}
            </select>
          </label>
        )}
        {accuracy === 'unknown' && <p className="text-xs text-white/50 mt-1">That's fine. The chart will be counted from the Moon sign, and the Lagna won't be shown.</p>}
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs text-white/60 flex-1">Place of birth</span>
          <button type="button" onClick={() => setAbroad(!abroad)} className="min-h-11 text-xs font-bold text-neon-blue">{abroad ? 'Born in India?' : 'Born outside India?'}</button>
        </div>
        {!abroad && (
          <>
            {place && (
              <div className="flex items-center gap-2 rounded-xl bg-neon-blue/10 border border-neon-blue/30 px-3 py-2">
                <MapPin className="w-4 h-4 text-neon-blue shrink-0" aria-hidden />
                <span className="flex-1 text-sm">{place.label}</span>
                <button type="button" onClick={() => setPlace(null)} className="min-h-11 text-xs font-bold text-white/70">Change</button>
              </div>
            )}
            {!place && (
              <>
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-white/40" aria-hidden />
                  <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Village, town or PIN code" className={`${input} pl-9`} aria-label="Search birth place" />
                </div>
                {searching && <p className="text-xs text-white/50">Searching…</p>}
                {searchError && <p className="text-xs text-rose-300">{searchError}</p>}
                {!searching && q.trim().length >= 2 && results.length === 0 && !searchError && <p className="text-xs text-white/50">No place found. Try the nearest town or the PIN code.</p>}
                <div className="flex flex-col gap-1 max-h-56 overflow-y-auto">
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
      </div>

      {relation !== 'self' && (
        <label className="flex items-start gap-3 text-sm text-white/80">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 w-5 h-5 accent-neon-purple" />
          <span>I have this person's permission to save their birth details, or I am their parent or guardian.</span>
        </label>
      )}

      {error && <p className="text-sm text-rose-300" role="alert">{error}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={submit} disabled={!canSave} className="flex-1 min-h-11 rounded-full bg-gradient-to-r from-neon-purple to-neon-blue text-sm font-bold disabled:opacity-40">
          {busy ? 'Saving…' : 'Save'}
        </button>
        <button type="button" onClick={onCancel} className="min-h-11 px-5 rounded-full bg-white/10 text-sm font-bold">Cancel</button>
      </div>
    </div>
  );
}
