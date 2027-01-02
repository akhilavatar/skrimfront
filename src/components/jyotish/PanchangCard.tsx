/**
 * Jyotish Mitra — today's Panchang in one card, for the Jyotish home and the
 * Calendar tab. Hides itself if the Panchang can't be loaded.
 *
 * Jan 2027: shows today's date and the time right on the card (the clock
 * moves each minute). When no place has been chosen yet and this browser
 * already allows location, the card uses it by itself; otherwise it offers
 * one tap to use your location. New Delhi stays the fallback. The position is
 * rounded to about a kilometre and kept only on this device.
 */
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, LocateFixed, Sparkles } from 'lucide-react';
import {
  devicePosition, formatPanchangTime, getPanchang, getPanchangPlace, hasSavedPanchangPlace, setPanchangPlace, todayIn,
  type DailyPanchang, type PanchangPlace,
} from '../../lib/jyotishApi';
import { useJyotishUi } from '../../hooks/useJyotishUi';

const localZone = () => {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata'; } catch { return 'Asia/Kolkata'; }
};

/** "Sat, 2 Jan 2027 · 7:14 am" in the place's time zone. */
function nowLine(timeZone: string, now: Date): string {
  try {
    const date = new Intl.DateTimeFormat('en-IN', { timeZone, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(now);
    const time = new Intl.DateTimeFormat('en-IN', { timeZone, hour: 'numeric', minute: '2-digit' }).format(now);
    return `${date} · ${time}`;
  } catch {
    return now.toLocaleString();
  }
}

async function locationAllowed(): Promise<boolean> {
  try {
    const perms = (navigator as Navigator & { permissions?: Permissions }).permissions;
    if (!perms?.query) return false;
    return (await perms.query({ name: 'geolocation' as PermissionName })).state === 'granted';
  } catch {
    return false;
  }
}

export function PanchangCard({ className = '' }: { className?: string }) {
  const navigate = useNavigate();
  const { t: ui } = useJyotishUi();
  const [place, setPlace] = useState<PanchangPlace>(getPanchangPlace());
  const [p, setP] = useState<DailyPanchang | null>(null);
  const [now, setNow] = useState(new Date());
  const [offerLocation, setOfferLocation] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locMsg, setLocMsg] = useState('');

  // The clock on the card.
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(t);
  }, []);

  const applyLocation = async (quiet: boolean) => {
    setLocating(true);
    setLocMsg('');
    try {
      const pos = await devicePosition();
      const next: PanchangPlace = { label: 'My location', latitude: pos.latitude, longitude: pos.longitude, timeZone: localZone() };
      setPanchangPlace(next);
      setPlace(next);
      setOfferLocation(false);
    } catch (e) {
      if (!quiet) setLocMsg(e instanceof Error ? e.message : "We couldn't find your location.");
    } finally {
      setLocating(false);
    }
  };

  // First visit with no chosen place: use location if already allowed, else offer it.
  useEffect(() => {
    if (hasSavedPanchangPlace()) return;
    void locationAllowed().then((ok) => (ok ? applyLocation(true) : setOfferLocation(true)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let live = true;
    getPanchang(todayIn(place.timeZone), place)
      .then((r) => live && setP(r.panchang))
      .catch(() => { /* stay hidden */ });
    return () => { live = false; };
  }, [place]);

  if (!p) return null;
  const tz = p.place.timeZone;
  const tithi = p.tithi[0];
  const rk = p.timings?.rahuKalam;
  return (
    <div className={`rounded-2xl bg-gradient-to-r from-amber-500/15 to-purple-500/15 border border-amber-400/25 p-3 flex flex-col gap-2 ${className}`}>
      <button type="button" onClick={() => navigate('/jyotish/panchang')} className="text-left flex items-center gap-3">
        <Sparkles className="w-5 h-5 text-premium-gold shrink-0" aria-hidden />
        <span className="flex-1 min-w-0">
          <span className="block text-xs font-bold text-amber-100/90">{nowLine(tz, now)}</span>
          <span className="block text-sm font-bold text-white truncate">
            {tithi.paksha === 'shukla' ? 'Shukla' : 'Krishna'} {tithi.name} · {p.nakshatra[0].name}
          </span>
          <span className="block text-[11px] text-white/55 truncate">
            {ui('ui.panchang.today_at', "Today's Panchang")}, {place.label}{rk ? ` · Rahu Kalam ${formatPanchangTime(rk.start, tz)} to ${formatPanchangTime(rk.end, tz)}` : ''}
          </span>
        </span>
        <ChevronRight className="w-4 h-4 text-white/40 shrink-0" aria-hidden />
      </button>
      {offerLocation && (
        <button type="button" disabled={locating} onClick={() => void applyLocation(false)}
          className="self-start min-h-9 px-3 rounded-full bg-white/10 border border-white/15 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50">
          <LocateFixed className="w-3.5 h-3.5" aria-hidden />
          {locating ? ui('ui.panchang.locating', 'Finding you…') : ui('ui.panchang.use_location', 'Use my location instead of New Delhi')}
        </button>
      )}
      {locMsg && <p className="text-[11px] text-amber-100/80">{locMsg}</p>}
    </div>
  );
}
