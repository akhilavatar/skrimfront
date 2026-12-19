/**
 * Jyotish Mitra round 6 — choose the place a Panchang is worked out for.
 * Search an Indian city or PIN code, or use the phone's location (the
 * location stays on this device and is rounded before it is sent).
 */
import React, { useEffect, useState } from 'react';
import { LocateFixed, MapPin, Search, X } from 'lucide-react';
import { searchPlaces, type PanchangPlace, type Place } from '../../lib/jyotishApi';

export function PanchangPlacePicker({ onPick, onClose }: { onPick: (p: PanchangPlace) => void; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (q.trim().length < 2) { setResults([]); return; }
    let live = true;
    const t = setTimeout(() => {
      searchPlaces(q.trim())
        .then((r) => { if (live) { setResults(r); setMsg(r.length ? null : 'No place found. Try the district or PIN code.'); } })
        .catch((e) => live && setMsg(e.message));
    }, 300);
    return () => { live = false; clearTimeout(t); };
  }, [q]);

  const useMyLocation = () => {
    if (!navigator.geolocation) { setMsg("This device can't share its location."); return; }
    setMsg('Finding you…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        let timeZone = 'Asia/Kolkata';
        try { timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || timeZone; } catch { /* keep default */ }
        onPick({ label: 'My location', latitude: Math.round(pos.coords.latitude * 100) / 100, longitude: Math.round(pos.coords.longitude * 100) / 100, timeZone });
      },
      () => setMsg("Location is off. Search for your city instead."),
      { maximumAge: 3_600_000, timeout: 10_000 },
    );
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-black/60" role="dialog" aria-modal="true" aria-label="Choose a place" onClick={onClose}>
      <div className="w-full max-w-md m-0 sm:m-4 rounded-t-3xl sm:rounded-3xl bg-[#12121c] border border-white/10 p-4 flex flex-col gap-3 max-h-[80vh]" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2">
          <p className="flex-1 text-base font-bold">Panchang for which place?</p>
          <button type="button" onClick={onClose} aria-label="Close" className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10"><X className="w-4 h-4" /></button>
        </div>
        <button type="button" onClick={useMyLocation} className="min-h-11 rounded-2xl glass-panel text-sm font-bold inline-flex items-center justify-center gap-2">
          <LocateFixed className="w-4 h-4 text-neon-blue" aria-hidden /> Use my location
        </button>
        <label className="flex items-center gap-2 rounded-2xl bg-white/5 border border-white/10 px-3">
          <Search className="w-4 h-4 text-white/40" aria-hidden />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="City, town or PIN code" aria-label="Search a place" className="flex-1 min-h-11 bg-transparent outline-none text-sm" autoFocus />
        </label>
        {msg && <p className="text-xs text-white/55">{msg}</p>}
        <div className="overflow-y-auto no-scrollbar flex flex-col gap-1">
          {results.map((p) => (
            <button
              key={`${p.name}-${p.pincode}-${p.latitude}`}
              type="button"
              onClick={() => onPick({ label: p.name, latitude: p.latitude, longitude: p.longitude, timeZone: p.timeZone })}
              className="min-h-11 text-left rounded-xl px-3 py-2 hover:bg-white/5 flex items-center gap-2"
            >
              <MapPin className="w-4 h-4 text-white/40 shrink-0" aria-hidden />
              <span className="min-w-0">
                <span className="block text-sm truncate">{p.name}</span>
                <span className="block text-[11px] text-white/45 truncate">{[p.district, p.state, p.pincode].filter(Boolean).join(' · ')}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
