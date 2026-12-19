/**
 * Jyotish Mitra round 19 — shown where a feature needs the lifetime pass.
 */
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { formatRupees, getPass, type PassStatus } from '../../lib/jyotishApi';

export function PassRequiredCard({ what }: { what: string }) {
  const navigate = useNavigate();
  const [pass, setPass] = useState<PassStatus | null>(null);
  useEffect(() => { getPass().then(setPass).catch(() => { /* price unknown; button still works */ }); }, []);
  return (
    <div className="rounded-2xl border border-premium-gold/30 bg-premium-gold/[0.06] p-4 flex flex-col gap-2 text-center items-center">
      <Lock className="w-6 h-6 text-premium-gold" aria-hidden />
      <p className="text-sm font-bold">{what} is part of the lifetime pass</p>
      <p className="text-xs text-white/60">
        {pass ? `${formatRupees(pass.pricePaise)} once. It never renews.` : 'Pay once. It never renews.'}
      </p>
      <button type="button" onClick={() => navigate('/jyotish/pass')} className="min-h-11 px-5 rounded-full bg-gradient-to-r from-amber-400 to-premium-gold text-neutral-900 text-sm font-bold">
        See the pass
      </button>
    </div>
  );
}
