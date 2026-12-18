/**
 * One place-picker used everywhere the app asks "where?".
 * - Fills itself in automatically from the phone's location (asks once).
 * - Typing a 6-digit PIN code fills district + state (and suggests villages).
 * - State is a pick-list and district suggests the official names, so the
 *   same place is always spelled the same way.
 */
import { useEffect, useRef, useState } from 'react';
import { MapPin, Loader2, LocateFixed } from 'lucide-react';
import { detectArea, getStates, lookupPincode, stateLabel, stateMatches, type Area, type StateInfo } from '../../lib/geoApi';

export interface PlaceValue { village?: string; district: string; state: string; pincode?: string }

const baseInput = 'w-full bg-black/40 rounded-xl px-3 py-2.5 text-sm text-white border border-white/10 outline-none focus:border-amber-400/60';

export function LocationFields({
  value,
  onChange,
  showVillage = true,
  showPincode = true,
  autoDetect = true,
  pincodeHint,
  inputClassName = baseInput,
  compact = false,
}: {
  value: PlaceValue;
  onChange: (v: PlaceValue) => void;
  showVillage?: boolean;
  showPincode?: boolean;
  /** Detect automatically when the place is still empty. */
  autoDetect?: boolean;
  pincodeHint?: string;
  inputClassName?: string;
  compact?: boolean;
}) {
  const [states, setStates] = useState<StateInfo[]>([]);
  const [stateQuery, setStateQuery] = useState('');
  const [status, setStatus] = useState<'idle' | 'detecting' | 'done' | 'failed'>('idle');
  const [message, setMessage] = useState<string | null>(null);
  const [villages, setVillages] = useState<string[]>([]);
  const valueRef = useRef(value);
  valueRef.current = value;
  const listId = useRef(`loc-${Math.random().toString(36).slice(2)}`).current;

  useEffect(() => { getStates().then(setStates).catch(() => {}); }, []);

  const apply = (a: Partial<Area>, only: 'empty' | 'all') => {
    const cur = valueRef.current;
    const pick = (k: keyof PlaceValue, v?: string) => (only === 'all' ? v || cur[k] || '' : cur[k] || v || '');
    onChange({ ...cur, village: pick('village', a.village), district: pick('district', a.district) as string, state: pick('state', a.state) as string, pincode: pick('pincode', a.pincode) });
  };

  const detect = async (force: boolean) => {
    setStatus('detecting');
    setMessage(null);
    const r = await detectArea({ force });
    if (r.ok === true) {
      apply(r.area, force ? 'all' : 'empty');
      setStatus('done');
      if (r.area.pincode) lookupPincode(r.area.pincode).then((p) => p && setVillages(p.villages)).catch(() => {});
    } else if (r.ok === false) {
      setStatus('failed');
      setMessage(r.message);
    }
  };

  useEffect(() => {
    if (autoDetect && !value.district && !value.state) void detect(false);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const onPin = async (pin: string) => {
    const clean = pin.replace(/\D/g, '').slice(0, 6);
    onChange({ ...valueRef.current, pincode: clean });
    if (clean.length === 6) {
      let p: Awaited<ReturnType<typeof lookupPincode>>;
      try { p = await lookupPincode(clean); } catch {
        setMessage("Couldn't check this PIN code right now. Please try again, or pick your state and district.");
        return;
      }
      if (p) {
        onChange({ ...valueRef.current, pincode: clean, district: p.district, state: p.state, village: valueRef.current.village || '' });
        setVillages(p.villages);
        setMessage(null);
      } else {
        setMessage("We couldn't find this PIN code. Check the number or pick your state and district.");
      }
    }
  };

  const districts = states.find((s) => s.name === value.state)?.districts || [];
  const label = (t: string) => <span className="block text-xs text-white/60 font-bold mb-1">{t}</span>;

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 text-[11px]">
        {status === 'detecting' ? (
          <span className="flex items-center gap-1 text-white/60"><Loader2 className="w-3.5 h-3.5 animate-spin" /> Finding your location…</span>
        ) : (
          <button type="button" onClick={() => detect(true)} className="flex items-center gap-1 font-bold text-amber-300">
            <LocateFixed className="w-3.5 h-3.5" /> {status === 'done' ? 'Detected — tap to refresh' : 'Use my location'}
          </button>
        )}
      </div>
      {message && <p className="text-[11px] text-yellow-300 flex items-start gap-1"><MapPin className="w-3 h-3 mt-0.5 shrink-0" />{message}</p>}
      <div className={`grid gap-2 ${compact ? 'grid-cols-2' : 'grid-cols-2'}`}>
        {showPincode && (
          <label className="block">
            {label('PIN code')}
            <input value={value.pincode || ''} onChange={(e) => void onPin(e.target.value)} inputMode="numeric" placeholder="e.g. 524305" className={inputClassName} />
            {pincodeHint && <span className="block text-[10px] text-white/40 mt-0.5">{pincodeHint}</span>}
          </label>
        )}
        {showVillage && (
          <label className="block">
            {label('Village / town')}
            <input value={value.village || ''} onChange={(e) => onChange({ ...value, village: e.target.value })} list={`${listId}-v`} className={inputClassName} />
            <datalist id={`${listId}-v`}>{villages.map((v) => <option key={v} value={v} />)}</datalist>
          </label>
        )}
        <label className="block">
          {label('State')}
          {/* Round 11 (ADM-I08): search states in English or the local language. */}
          {states.length > 0 && (
            <input
              value={stateQuery}
              onChange={(e) => {
                const q = e.target.value;
                setStateQuery(q);
                const hits = states.filter((s) => stateMatches(s, q));
                if (q.trim() && hits.length === 1 && hits[0].name !== value.state) onChange({ ...value, state: hits[0].name, district: '' });
              }}
              placeholder="Search state (English or local)"
              aria-label="Search state in English or the local language"
              className={`${inputClassName} mb-1`}
            />
          )}
          <select value={value.state} onChange={(e) => onChange({ ...value, state: e.target.value, district: '' })} className={inputClassName}>
            <option value="">Select state</option>
            {value.state && !states.some((s) => s.name === value.state && stateMatches(s, stateQuery)) && <option value={value.state}>{states.find((s) => s.name === value.state) ? stateLabel(states.find((s) => s.name === value.state)!) : value.state}</option>}
            {states.filter((s) => stateMatches(s, stateQuery)).map((s) => <option key={s.name} value={s.name}>{stateLabel(s)}</option>)}
          </select>
        </label>
        <label className="block">
          {label('District')}
          <input value={value.district} onChange={(e) => onChange({ ...value, district: e.target.value })} list={`${listId}-d`} placeholder={value.state ? 'Type or pick' : 'Pick state first'} className={inputClassName} />
          <datalist id={`${listId}-d`}>{districts.map((d) => <option key={d} value={d} />)}</datalist>
        </label>
      </div>
    </div>
  );
}
