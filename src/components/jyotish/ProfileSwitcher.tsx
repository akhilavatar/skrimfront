/**
 * Jyotish Mitra (Jan 2027): switch whose chart a per-person page shows.
 *
 * A small button with the person's name. Tapping it lists your saved people
 * ("Me" first) and picking one opens the same page for them, keeping the
 * rest of the address (for example the open question on Ask). Palm reading
 * doesn't use it: it is for your own hand only.
 */
import React, { useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { Check, ChevronDown, Plus, UserRound, X } from 'lucide-react';
import { useProfiles } from '../../hooks/useSelfProfile';
import { useJyotishUi } from '../../hooks/useJyotishUi';

const RELATION_LABEL: Record<string, string> = { self: 'Me', family: 'Family', child: 'Child', friend: 'Friend', other: 'Other' };

export function ProfileSwitcher() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { t: ui } = useJyotishUi();
  const { profiles, ready } = useProfiles();
  const [open, setOpen] = useState(false);
  if (!ready || profiles.length === 0) return null;
  const current = profiles.find((p) => p.id === id);
  const sorted = [...profiles].sort((a, b) => (a.relation === 'self' ? -1 : b.relation === 'self' ? 1 : 0));

  const pick = (pid: string) => {
    setOpen(false);
    if (pid === id) return;
    const path = location.pathname.replace(`/kundli/${id}`, `/kundli/${pid}`);
    navigate(`${path}${location.search}`);
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog"
        aria-label={`${ui('ui.switch.label', 'Change person')}: ${current?.name ?? ''}`}
        className="shrink-0 inline-flex items-center gap-1.5 min-h-10 max-w-[12rem] px-3 rounded-full bg-white/[0.08] border border-white/15 text-xs font-bold">
        <UserRound className="w-3.5 h-3.5 shrink-0" aria-hidden />
        <span className="truncate">{current?.name ?? ui('ui.switch.pick', 'Pick a person')}</span>
        <ChevronDown className="w-3.5 h-3.5 shrink-0 text-white/60" aria-hidden />
      </button>
      {open && (
        <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-black/60" role="dialog" aria-modal="true" aria-label={ui('ui.switch.title', 'Whose chart?')} onClick={() => setOpen(false)}>
          <div className="w-full max-w-md m-0 sm:m-4 rounded-t-3xl sm:rounded-3xl bg-[#12121c] border border-white/10 p-4 flex flex-col gap-2 max-h-[75vh] overflow-y-auto text-white" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-2">
              <p className="flex-1 text-base font-bold">{ui('ui.switch.title', 'Whose chart?')}</p>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10"><X className="w-4 h-4" /></button>
            </div>
            {sorted.map((p) => (
              <button key={p.id} type="button" onClick={() => pick(p.id)} aria-current={p.id === id}
                className={`min-h-12 rounded-xl border px-3 text-left flex items-center gap-2 ${p.id === id ? 'bg-neon-blue/15 border-neon-blue/40' : 'bg-white/[0.04] border-white/10'}`}>
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-bold truncate">{p.name} <span className="text-[11px] font-normal text-white/50">· {RELATION_LABEL[p.relation]}</span></span>
                  <span className="block text-[11px] text-white/50 truncate">{p.date}{p.placeLabel ? ` · ${p.placeLabel}` : ''}</span>
                </span>
                {p.id === id && <Check className="w-4 h-4 text-neon-blue shrink-0" aria-hidden />}
              </button>
            ))}
            <button type="button" onClick={() => { setOpen(false); navigate('/jyotish'); }} className="min-h-11 rounded-xl border border-dashed border-white/20 text-sm text-white/75 inline-flex items-center justify-center gap-1.5">
              <Plus className="w-4 h-4" aria-hidden /> {ui('ui.switch.add', 'Add family or a friend')}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
