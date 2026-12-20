/**
 * Jyotish Mitra round 22 — the astrologer's baby names list.
 * Editors add names (they wait for approval); approvers add them approved,
 * approve, hide or remove them. Anyone else sees "Not found".
 */
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, ChevronLeft, EyeOff, Trash2 } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import {
  addEditorBabyName,
  approveEditorBabyName,
  getEditorBabyNames,
  PADA_SOUNDS,
  removeEditorBabyName,
  type BabyName,
  type NameGender,
} from '../lib/jyotishApi';

export default function JyotishBabyNamesEditorScreen() {
  const navigate = useNavigate();
  const [names, setNames] = useState<BabyName[] | null>(null);
  const [canApprove, setCanApprove] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [syllable, setSyllable] = useState('Chu');
  const [gender, setGender] = useState<NameGender>('any');
  const [meaning, setMeaning] = useState('');
  const [origin, setOrigin] = useState('');
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState('');
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);

  useEffect(() => {
    getEditorBabyNames().then((d) => { setNames(d.names); setCanApprove(d.canApprove); }).catch((e) => setError(e.message));
  }, []);

  const shown = useMemo(() => (names ?? []).filter((n) => !filter || n.syllable.toLowerCase() === filter.toLowerCase()), [names, filter]);

  const add = async () => {
    if (!name.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const n = await addEditorBabyName({ name: name.trim(), syllable, gender, meaning: meaning.trim(), origin: origin.trim(), approved: canApprove });
      setNames((l) => [n, ...(l ?? [])]);
      setName('');
      setMeaning('');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const toggle = async (n: BabyName) => {
    try {
      const u = await approveEditorBabyName(n.id, !n.approved);
      setNames((l) => (l ?? []).map((x) => (x.id === u.id ? u : x)));
    } catch (e) { setError((e as Error).message); }
  };
  const remove = async (id: string) => {
    try {
      await removeEditorBabyName(id);
      setNames((l) => (l ?? []).filter((x) => x.id !== id));
      setConfirmRemove(null);
    } catch (e) { setError((e as Error).message); }
  };

  const input = 'min-h-11 rounded-xl bg-white/5 border border-white/10 px-3 text-sm text-white';
  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h,0px)+2rem)]">
      <header className="sticky top-0 z-30 bg-skrim-bg/95 backdrop-blur px-3 pt-4 pb-3 border-b border-white/5 flex items-center gap-2">
        <button type="button" onClick={() => navigate(-1)} aria-label="Go back" className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <h1 className="flex-1 text-lg font-bold">Baby names list</h1>
      </header>
      <div className="p-4 flex flex-col gap-4">
        {error && names === null && <EmptyState title="Not available" line={error} actionLabel="Go back" onAction={() => navigate(-1)} />}
        {names !== null && (
          <>
            <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 grid grid-cols-2 gap-2" aria-label="Add a name">
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Name" aria-label="Name" className={`${input} col-span-2`} />
              <select value={syllable} onChange={(e) => setSyllable(e.target.value)} aria-label="First sound" className={`${input} [color-scheme:dark]`}>
                {PADA_SOUNDS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <select value={gender} onChange={(e) => setGender(e.target.value as NameGender)} aria-label="Boy or girl" className={`${input} [color-scheme:dark]`}>
                <option value="any">Any</option><option value="boy">Boy</option><option value="girl">Girl</option>
              </select>
              <input value={meaning} onChange={(e) => setMeaning(e.target.value)} maxLength={300} placeholder="Meaning" aria-label="Meaning" className={`${input} col-span-2`} />
              <input value={origin} onChange={(e) => setOrigin(e.target.value)} maxLength={60} placeholder="Language or origin (optional)" aria-label="Origin" className={`${input} col-span-2`} />
              <button type="button" onClick={add} disabled={!name.trim() || busy} className="col-span-2 min-h-11 rounded-full bg-gradient-to-r from-neon-purple to-neon-blue text-sm font-bold disabled:opacity-40">
                {busy ? 'Adding…' : canApprove ? 'Add' : 'Add (waits for approval)'}
              </button>
              {error && <p className="col-span-2 text-xs text-rose-300">{error}</p>}
            </section>

            <div className="flex items-center gap-2">
              <span className="text-xs text-white/55 flex-1">{names.length} names · {names.filter((n) => n.approved).length} shown to users</span>
              <select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Show sound" className={`${input} [color-scheme:dark]`}>
                <option value="">All sounds</option>
                {PADA_SOUNDS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            {shown.length === 0 && <p className="text-sm text-white/50">No names yet.</p>}
            <div className="flex flex-col gap-1">
              {shown.map((n) => (
                <div key={n.id} className={`rounded-xl px-3 py-2 flex items-center gap-2 ${n.approved ? 'bg-white/[0.04]' : 'bg-amber-500/[0.06]'}`}>
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-bold">{n.name} <span className="text-[11px] font-normal text-white/45">· {n.syllable} · {n.gender}{n.approved ? '' : ' · waiting'}</span></span>
                    {n.meaning && <span className="block text-xs text-white/60 truncate">{n.meaning}</span>}
                  </span>
                  {canApprove && (
                    <>
                      <button type="button" onClick={() => toggle(n)} aria-label={n.approved ? `Hide ${n.name}` : `Approve ${n.name}`} className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10">
                        {n.approved ? <EyeOff className="w-4 h-4 text-white/60" /> : <Check className="w-4 h-4 text-emerald-300" />}
                      </button>
                      {confirmRemove === n.id ? (
                        <button type="button" onClick={() => remove(n.id)} className="min-h-11 px-3 rounded-full bg-rose-500/20 text-xs font-bold text-rose-200">Remove?</button>
                      ) : (
                        <button type="button" onClick={() => setConfirmRemove(n.id)} aria-label={`Remove ${n.name}`} className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10">
                          <Trash2 className="w-4 h-4 text-white/50" />
                        </button>
                      )}
                    </>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
