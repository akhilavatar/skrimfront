/**
 * Jyotish Mitra round 19 — the lifetime pass (₹9 by default).
 * One pass only: paid once with UPI, card or Skrim coins, never renews.
 * The server sets the price and which features need the pass.
 */
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, ChevronLeft, Crown, Settings2 } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { SharedPaymentModal } from '../components/SharedPaymentModal';
import {
  adminListPasses, buyPassWithCoins, forgetPass, formatRupees, getPass, PASS_FEATURE_LABEL, type PassFeature, type PassStatus,
} from '../lib/jyotishApi';

const FREE_ALWAYS = ['Kundli and all charts', "Today's Panchang and the festival calendar", 'Rashifal for all twelve signs', 'Dashas, transits, doshas and remedies', 'Muhurat, numbers, Tarot and Vastu', 'The Learn section'];

export default function JyotishPassScreen() {
  const navigate = useNavigate();
  const [pass, setPass] = useState<PassStatus | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [paying, setPaying] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let live = true;
    setState('loading');
    getPass(true)
      .then((p) => { if (live) { setPass(p); setState('ready'); } })
      .catch((e) => { if (live) { setError(e.message); setState('error'); } });
    return () => { live = false; };
  }, [reload]);

  // Admins see a link to the passes list; everyone else gets "not found" and sees nothing.
  useEffect(() => { adminListPasses().then(() => setIsAdmin(true)).catch(() => setIsAdmin(false)); }, []);

  const price = pass ? formatRupees(pass.pricePaise) : '';
  const features = (pass?.features ?? []).filter((f): f is PassFeature => f in PASS_FEATURE_LABEL);

  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h,0px)+2rem)]">
      <header className="sticky top-0 z-30 bg-skrim-bg/95 backdrop-blur px-3 pt-4 pb-3 border-b border-white/5 flex items-center gap-2">
        <button type="button" onClick={() => navigate(-1)} aria-label="Go back" className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <h1 className="flex-1 text-lg font-bold">Lifetime pass</h1>
        {isAdmin && (
          <button type="button" onClick={() => navigate('/jyotish/admin/passes')} className="min-h-11 px-3 rounded-full glass-panel text-xs font-bold inline-flex items-center gap-1.5">
            <Settings2 className="w-4 h-4" aria-hidden /> Manage
          </button>
        )}
      </header>

      <div className="p-4 flex flex-col gap-4">
        {state === 'loading' && <p className="text-sm text-white/50">Loading…</p>}
        {state === 'error' && <EmptyState title="Couldn't load the pass" line={error || 'Check your internet and try again.'} actionLabel="Try again" onAction={() => setReload((n) => n + 1)} />}

        {state === 'ready' && pass && (
          <>
            <section className="rounded-3xl border border-premium-gold/40 bg-gradient-to-b from-premium-gold/15 to-transparent p-5 flex flex-col items-center text-center gap-2">
              <Crown className="w-8 h-8 text-premium-gold" aria-hidden />
              <p className="text-sm text-white/70">Jyotish Mitra lifetime pass</p>
              <p className="text-4xl font-bold">{price}</p>
              <p className="text-xs text-white/60">Pay once. It never renews, and nothing is charged again.</p>
              {pass.active ? (
                <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-bold text-emerald-300">
                  <Check className="w-4 h-4" aria-hidden /> You have the pass{pass.grantedAt ? ` since ${new Date(pass.grantedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}
                </p>
              ) : features.length === 0 ? (
                <p className="mt-2 text-sm text-emerald-300">Everything in Jyotish Mitra is free right now.</p>
              ) : (
                <button type="button" onClick={() => setPaying(true)} className="mt-2 min-h-12 w-full max-w-xs rounded-full bg-gradient-to-r from-amber-400 to-premium-gold text-neutral-900 text-base font-bold">
                  Get it for {price}
                </button>
              )}
            </section>

            {features.length > 0 && (
              <section className="flex flex-col gap-1.5">
                <h2 className="text-sm font-bold">What the pass opens</h2>
                {features.map((f) => (
                  <p key={f} className="text-sm text-white/80 flex items-start gap-2"><Check className="w-4 h-4 mt-0.5 text-premium-gold shrink-0" aria-hidden /> {PASS_FEATURE_LABEL[f]}</p>
                ))}
              </section>
            )}

            <section className="flex flex-col gap-1.5">
              <h2 className="text-sm font-bold">Free for everyone</h2>
              {FREE_ALWAYS.map((f) => (
                <p key={f} className="text-sm text-white/60 flex items-start gap-2"><Check className="w-4 h-4 mt-0.5 text-white/40 shrink-0" aria-hidden /> {f}</p>
              ))}
            </section>

            <p className="text-[11px] text-white/45 leading-relaxed">
              Pay with UPI, a card or {pass.priceCoins.toLocaleString('en-IN')} Skrim coins. The price includes GST.{' '}
              {pass.refundDays > 0 ? `You can ask for a refund within ${pass.refundDays} days of buying.` : "The pass can't be refunded."}{' '}
              Readings are guidance, not guarantees.
            </p>
          </>
        )}
      </div>

      {pass && (
        <SharedPaymentModal
          isOpen={paying}
          onClose={() => setPaying(false)}
          preview={{ emoji: '👑', title: 'Jyotish Mitra lifetime pass', subtitle: 'Pay once. It never renews.', detailLines: features.map((f) => PASS_FEATURE_LABEL[f]) }}
          costLines={[{ label: 'Lifetime pass', value: price }, { label: 'Or with coins', value: `${pass.priceCoins.toLocaleString('en-IN')} coins` }]}
          grandTotal={price}
          amount={pass.pricePaise / 100}
          purchaseType="jyotish_pass"
          payWithCoins={buyPassWithCoins}
          onPaymentVerified={async () => { forgetPass(); setReload((n) => n + 1); }}
          success={{ icon: '👑', headline: 'You have the lifetime pass', detail: 'Everything in Jyotish Mitra is open for you now.', primaryActionLabel: 'Back to Jyotish Mitra', onPrimaryAction: () => { setPaying(false); navigate('/jyotish'); } }}
        />
      )}
    </div>
  );
}
