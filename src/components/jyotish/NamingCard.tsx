/**
 * Jyotish Mitra round 5 — newborn report: the sound a name traditionally
 * starts with, from the Moon's Nakshatra pada.
 */
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Baby, HelpCircle } from 'lucide-react';
import { getNaming, NAKSHATRA_NAMES, RASHI_NAMES, type NamingReport, type TimeAccuracy } from '../../lib/jyotishApi';

export function NamingCard({ profileId, onExplain }: { profileId: string; onExplain: (key: string, label: string) => void }) {
  const [data, setData] = useState<{ naming: NamingReport; timeAccuracy: TimeAccuracy } | null>(null);
  const [error, setError] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    let live = true;
    getNaming(profileId).then((d) => live && setData(d)).catch(() => live && setError(true));
    return () => { live = false; };
  }, [profileId]);

  if (error) return <p className="text-xs text-rose-300">Couldn't load the naming syllables.</p>;
  if (!data) return null;
  const n = data.naming;
  return (
    <div className="rounded-2xl bg-gradient-to-br from-pink-500/10 to-premium-gold/10 border border-white/10 p-3 flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <Baby className="w-5 h-5 text-pink-300" aria-hidden />
        <p className="flex-1 text-sm font-bold">Naming syllables</p>
        <button type="button" onClick={() => onExplain('naming.intro', 'How naming syllables work')} aria-label="How naming syllables work" className="min-h-11 min-w-11 flex items-center justify-center text-neon-blue"><HelpCircle className="w-4 h-4" /></button>
      </div>
      <p className="text-2xl font-black">{n.syllable}</p>
      <p className="text-xs text-white/60">{NAKSHATRA_NAMES[n.nakshatra - 1]}, pada {n.pada} · Moon in {RASHI_NAMES[n.rashi - 1]}</p>
      <p className="text-[11px] text-white/50">All four for this Nakshatra: {n.nakshatraSyllables.join(', ')}</p>
      <button type="button" onClick={() => navigate('/jyotish/names')} className="min-h-11 self-start text-xs font-bold text-neon-blue">See baby names for these sounds</button>
      {data.timeAccuracy !== 'exact' && <p className="text-[11px] text-amber-200">The birth time isn't exact, so the pada (and the syllable) may be different. Please confirm with the astrologer.</p>}
    </div>
  );
}
