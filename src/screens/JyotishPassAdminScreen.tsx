/**
 * Jyotish Mitra round 19 — admins: who has the lifetime pass, give it for
 * free, or take it away. Money is never refunded from here: refund in the
 * Razorpay dashboard first, then take the pass away.
 */
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, Lock } from 'lucide-react';
import { adminGrantPass, adminListPasses, adminRevokePass, formatRupees, JyotishApiError, type AdminPassRow } from '../lib/jyotishApi';

const SOURCE: Record<string, string> = { razorpay: 'Razorpay', coins: 'Coins', admin: 'Given by admin' };
const day = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export default function JyotishPassAdminScreen() {
  const navigate = useNavigate();
  const [rows, setRows] = useState<AdminPassRow[]>([]);
  const [counts, setCounts] = useState<{ active: number; total: number } | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'hidden' | 'error'>('loading');
  const [msg, setMsg] = useState<string | null>(null);
  const [userId, setUserId] = useState('');
  const [revoking, setRevoking] = useState<AdminPassRow | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    adminListPasses()
      .then((r) => { setRows(r.passes); setCounts({ active: r.active, total: r.total }); setState('ready'); })
      .catch((e) => { if (e instanceof JyotishApiError && e.status === 404) setState('hidden'); else { setMsg(e.message); setState('error'); } });
  }, [reload]);

  const more = async () => {
    const last = rows[rows.length - 1];
    if (!last) return;
    try {
      const r = await adminListPasses(last.grantedAt);
      setRows((x) => [...x, ...r.passes]);
    } catch (e: any) { setMsg(e.message); }
  };

  const act = async (fn: () => Promise<void>, done: string) => {
    setBusy(true);
    setMsg(null);
    try { await fn(); setMsg(done); setReload((n) => n + 1); } catch (e: any) { setMsg(e.message); } finally { setBusy(false); }
  };

  if (state === 'hidden') {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-skrim-bg text-white p-6 text-center gap-4">
        <Lock className="w-10 h-10 text-white/50" aria-hidden />
        <h1 className="text-lg font-bold">Not available</h1>
        <button type="button" onClick={() => navigate(-1)} className="min-h-11 px-5 rounded-full bg-white/10 text-sm font-bold">Go back</button>
      </div>
    );
  }

  const input = 'min-h-11 rounded-xl bg-white/5 border border-white/10 px-3 text-sm text-white';
  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-24">
      <header className="sticky top-0 z-30 bg-skrim-bg/95 backdrop-blur px-3 pt-4 pb-3 border-b border-white/5 flex items-center gap-2">
        <button type="button" onClick={() => navigate(-1)} aria-label="Go back" className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10"><ChevronLeft className="w-5 h-5" /></button>
        <div className="flex-1">
          <h1 className="text-lg font-bold">Lifetime passes</h1>
          {counts && <p className="text-xs text-white/50">{counts.active} active · {counts.total} ever</p>}
        </div>
      </header>

      <div className="p-4 flex flex-col gap-3">
        <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-2">
          <p className="text-sm font-bold">Give a pass for free</p>
          <div className="flex gap-2">
            <input value={userId} onChange={(e) => setUserId(e.target.value)} placeholder="User id" aria-label="User id" className={`flex-1 ${input}`} />
            <button type="button" disabled={busy || !userId.trim()} onClick={() => act(() => adminGrantPass(userId.trim()), 'Pass given.')} className="min-h-11 px-4 rounded-full bg-white/10 text-sm font-bold disabled:opacity-40">Give</button>
          </div>
        </section>

        <p className="text-[11px] text-white/45">To refund someone, refund the payment in the Razorpay dashboard first, then take the pass away here. Coins aren't returned automatically.</p>
        {msg && <p className="text-sm text-white/80" role="status">{msg}</p>}
        {state === 'loading' && <p className="text-sm text-white/50">Loading…</p>}

        {rows.map((r) => (
          <div key={r.userId} className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <p className="flex-1 text-sm font-bold break-all">{r.userId}</p>
              <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${r.revokedAt ? 'text-white/50 border-white/15' : 'text-emerald-300 border-emerald-400/40'}`}>{r.revokedAt ? 'Taken away' : 'Active'}</span>
            </div>
            <p className="text-xs text-white/60">
              {SOURCE[r.source] ?? r.source} · {day(r.grantedAt)}
              {r.amountPaise ? ` · ${formatRupees(r.amountPaise)}` : ''}{r.coins ? ` · ${r.coins.toLocaleString('en-IN')} coins` : ''}
            </p>
            {r.orderId && <p className="text-[11px] text-white/40 break-all">Order {r.orderId}</p>}
            {r.revokedAt && <p className="text-[11px] text-white/50">Taken away {day(r.revokedAt)}{r.revokeReason ? `: ${r.revokeReason}` : ''}</p>}
            {!r.revokedAt && (revoking?.userId === r.userId ? (
              <div className="flex flex-col gap-2 mt-1">
                <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason, e.g. refunded in Razorpay" aria-label="Reason" className={input} />
                <div className="flex gap-2">
                  <button type="button" disabled={busy || reason.trim().length < 3} onClick={() => act(() => adminRevokePass(r.userId, reason.trim()), 'Pass taken away.').then(() => { setRevoking(null); setReason(''); })} className="min-h-11 px-4 rounded-full bg-rose-500/80 text-sm font-bold disabled:opacity-40">Take away</button>
                  <button type="button" onClick={() => { setRevoking(null); setReason(''); }} className="min-h-11 px-4 rounded-full bg-white/10 text-sm font-bold">Cancel</button>
                </div>
              </div>
            ) : (
              <button type="button" onClick={() => setRevoking(r)} className="self-start min-h-9 px-3 rounded-full bg-white/5 text-xs font-bold text-rose-200">Take away…</button>
            ))}
          </div>
        ))}
        {counts && rows.length < counts.total && (
          <button type="button" onClick={more} className="min-h-11 rounded-full bg-white/5 text-sm font-bold">Show more</button>
        )}
      </div>
    </div>
  );
}
