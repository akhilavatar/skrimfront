import { isAgeCheckError } from '../lib/moneyAgeCheck';
import { AgeCheckNotice } from '../components/creator/AgeCheckNotice';
import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Lock, ChevronLeft } from 'lucide-react';
import { useWorlds, useWorldMembership } from '../hooks/useWorldMembership';
import * as worldsApi from '../lib/worldsApi';
import { formatRupees } from '../constants/worldCategories';
import { Switch } from '../components/ui/Switch';

/**
 * "Paid Access" — the owner sets a one-time joining price for their World.
 * (The old wizard showed monthly plans, perks and trials that were never
 * saved anywhere, and anyone could open it.)
 */
export default function MonetizationSetupScreen() {
  const navigate = useNavigate();
  const { id = '' } = useParams();
  const { communities = [], refresh } = useWorlds();
  const world = communities.find((w) => w.id === id);
  const { role, loading } = useWorldMembership(id);
  const isOwner = role === 'owner';

  const [paid, setPaid] = useState(false);
  const [rupees, setRupees] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsAge, setNeedsAge] = useState(false);
  const [savedNote, setSavedNote] = useState<string | null>(null);

  useEffect(() => {
    if (!world) return;
    setPaid(!!world.paid);
    setRupees(world.price ? String(world.price / 100) : '99');
  }, [world?.id, world?.paid, world?.price]);

  const save = async () => {
    if (saving) return;
    const amount = Math.round(parseFloat(rupees) * 100);
    if (paid && (!Number.isFinite(amount) || amount < 100)) {
      setError('Set a price of at least ₹1.');
      return;
    }
    setSaving(true);
    setError(null);
    setNeedsAge(false);
    setSavedNote(null);
    try {
      const r = await worldsApi.saveWorldPricing(id, paid, paid ? amount : undefined);
      await refresh();
      setSavedNote(r.paid ? `Saved — new members pay ${formatRupees(r.price)} once to join.` : 'Saved — this World is now free to join.');
    } catch (err: any) {
      setError(err?.message || "Couldn't save. Please try again.");
      setNeedsAge(isAgeCheckError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="h-full flex flex-col bg-[#0A0A14] text-white" data-testid="paid-access-screen">
      <div className="flex items-center gap-3 px-4 h-14 border-b border-white/5">
        <button onClick={() => navigate(-1)} aria-label="Back" className="w-11 h-11 -ml-2 rounded-full flex items-center justify-center hover:bg-white/10">
          <ChevronLeft className="w-6 h-6" />
        </button>
        <h1 className="font-bold">Paid Access{world ? ` · ${world.name}` : ''}</h1>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {loading || !world ? (
          <p className="text-sm text-white/50 text-center py-10">Loading…</p>
        ) : !isOwner ? (
          <div className="bg-skrim-surface-4 rounded-2xl p-6 border border-white/10 text-center">
            <Lock className="w-7 h-7 mx-auto mb-2 text-white/60" />
            <p className="font-bold mb-1">Only the owner can change this</p>
            <p className="text-sm text-white/50">Ask the owner of {world.name} if you think it should be paid or free.</p>
          </div>
        ) : (
          <>
            <div className="bg-skrim-surface-4 rounded-2xl p-4 border border-white/10 flex items-center justify-between">
              <div className="pr-4">
                <p className="font-bold">Charge to join</p>
                <p className="text-[12px] text-white/50">New members pay once to get in. People already inside stay in.</p>
              </div>
              {/* Low round 5 (WLD-D03, WLD-B39): the shared 44px switch, and an
                  old "Saved" line goes away when the setting changes. */}
              <Switch
                checked={paid}
                label="Charge to join"
                onClassName="bg-premium-gold"
                onChange={(v) => { setPaid(v); setSavedNote(null); }}
              />
            </div>

            {paid && (
              <div className="bg-skrim-surface-4 rounded-2xl p-4 border border-white/10">
                <p className="text-[11px] font-bold uppercase tracking-widest text-white/60 mb-2">One-time price</p>
                <div className="relative mb-3">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 font-black text-white/50 text-lg">₹</span>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={1}
                    value={rupees}
                    onChange={(e) => setRupees(e.target.value)}
                    aria-label="Price in rupees"
                    className="w-full bg-skrim-surface-3 border border-white/10 rounded-xl pl-10 pr-4 py-3.5 text-lg font-black text-white outline-none focus:border-yellow-500/50"
                  />
                </div>
                <div className="flex gap-2">
                  {['49', '99', '199', '499'].map((amt) => (
                    <button key={amt} onClick={() => setRupees(amt)} className="flex-1 py-1.5 rounded-lg border border-white/10 bg-white/5 text-[12px] font-bold">
                      ₹{amt}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-white/40 mt-3">Members can pay with UPI/card or Skrim Coins.</p>
              </div>
            )}

            {error && (needsAge ? <AgeCheckNotice message={error} /> : <p className="text-[12px] text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg p-2.5">{error}</p>)}
            {savedNote && <p className="text-[12px] text-green-400" data-testid="paid-access-saved">{savedNote}</p>}

            <button
              onClick={save}
              disabled={saving}
              className="w-full py-3.5 rounded-2xl font-bold text-black bg-gradient-to-r from-premium-gold to-premium-gold-light disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save'}
            </button>

            <button onClick={() => navigate(`/world/${id}/earnings`)} className="w-full py-3 rounded-2xl font-bold text-sm bg-white/5 border border-white/10">
              See earnings
            </button>
          </>
        )}
      </div>
    </div>
  );
}
