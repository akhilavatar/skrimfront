/** Small shared pieces for Orbit → Vyapora. Big touch targets, plain words. */
import { useState, useRef } from 'react';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { X, ShieldAlert } from 'lucide-react';
import { report, type Catalog } from '../../lib/vyaporaApi';

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEscapeKey(true, onClose);
  return (
    // Round 15 (VYA-B10/B23): sits above the bottom bar, is a named dialog, and Esc closes it.
    <div className="fixed inset-0 z-[220] bg-black/70 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} className="w-full max-w-md max-h-[92vh] overflow-y-auto no-scrollbar rounded-t-3xl sm:rounded-3xl bg-[#0f0f12] border border-white/10 p-5 pb-8 space-y-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-3 sticky -top-5 -mt-5 -mx-5 px-5 pt-5 pb-2 bg-[#0f0f12] z-10">
          <h2 className="font-black text-lg leading-snug line-clamp-2 break-words">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="w-11 h-11 shrink-0 flex items-center justify-center rounded-full bg-white/5"><X className="w-5 h-5" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm text-white/75 font-bold">
      {label}
      <div className="mt-1 font-normal">{children}</div>
      {hint && <p className="text-xs text-white/60 mt-1 font-normal">{hint}</p>}
    </label>
  );
}

export const inputCls = 'w-full min-h-11 bg-black/40 rounded-xl px-3 py-2.5 text-base sm:text-sm text-white border border-white/10 outline-none focus:border-amber-400/60';

export function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} aria-pressed={active} className={`min-h-11 px-4 rounded-full text-sm font-bold border whitespace-nowrap transition ${active ? 'bg-amber-400 text-black border-amber-400' : 'bg-white/5 border-white/10 text-white/80'}`}>
      {children}
    </button>
  );
}

export function Btn({ onClick, disabled, children, tone = 'primary', type = 'button' }: { onClick?: () => void; disabled?: boolean; children: React.ReactNode; tone?: 'primary' | 'ghost' | 'danger'; type?: 'button' | 'submit' }) {
  const cls = tone === 'primary' ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-black' : tone === 'danger' ? 'bg-red-500/15 text-red-400 border border-red-500/30' : 'bg-white/10 text-white';
  return (
    <button type={type} onClick={onClick} disabled={disabled} className={`w-full py-3 rounded-2xl font-black text-sm active:scale-[0.98] transition disabled:opacity-40 ${cls}`}>
      {children}
    </button>
  );
}

export function Empty({ emoji, title, text, action }: { emoji: string; title: string; text: string; action?: React.ReactNode }) {
  return (
    <div className="text-center py-14 px-6 space-y-2">
      <p className="text-4xl">{emoji}</p>
      <p className="font-black">{title}</p>
      <p className="text-sm text-white/70">{text}</p>
      {action && <div className="pt-3">{action}</div>}
    </div>
  );
}

export function SafetyTips({ tips, compact = false }: { tips: string[]; compact?: boolean }) {
  const [open, setOpen] = useState(!compact);
  return (
    <div className="rounded-2xl border border-amber-400/25 bg-amber-400/5 p-3 text-xs">
      <button onClick={() => setOpen((v) => !v)} aria-expanded={open} className="min-h-11 flex items-center gap-1.5 font-bold text-amber-300 w-full text-left">
        <ShieldAlert className="w-4 h-4" /> Trade safely — Vyapora doesn't handle payments
      </button>
      {open && (
        <ul className="mt-2 space-y-1 text-white/70">
          {tips.map((t) => <li key={t}>• {t}</li>)}
        </ul>
      )}
    </div>
  );
}

const REASON_LABEL: Record<string, string> = {
  fake_listing: 'Fake or misleading',
  wrong_price: 'Wrong price or quantity',
  banned_item: "Item that shouldn't be sold",
  scam: 'Scam / asking for advance money',
  rude: 'Rude or abusive',
  other: 'Something else',
};

export function ReportSheet({ catalog, target, name, onClose, onDone }: {
  catalog: Catalog;
  /** VYA-B27: exactly one thing is reported; the server works out who it belongs to. */
  target: { listingId?: string; requirementId?: string; reviewId?: string; shopId?: string };
  name: string;
  onClose: () => void;
  /** `already` = this person had reported the same thing before. */
  onDone: (blocked: boolean, already: boolean) => void;
}) {
  const [reason, setReason] = useState(catalog.reportReasons[0]);
  const [details, setDetails] = useState('');
  const [block, setBlock] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      const already = await report({ ...target, reason, details, block });
      onDone(block, already);
    } catch (e: any) {
      setError(e.message);
      setBusy(false);
    }
  };
  return (
    <Sheet title={`Report ${name}`} onClose={onClose}>
      <p className="text-xs text-white/50">Our team checks every report. They won't know it was you.</p>
      <div className="space-y-2">
        {catalog.reportReasons.map((r) => (
          <label key={r} className="flex items-center gap-2 text-sm"><input type="radio" checked={reason === r} onChange={() => setReason(r)} className="accent-amber-400 w-4 h-4" /> {REASON_LABEL[r] || r}</label>
        ))}
      </div>
      <textarea value={details} onChange={(e) => setDetails(e.target.value.slice(0, 1000))} rows={2} placeholder="What happened? (optional)" className={`${inputCls} resize-none`} />
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={block} onChange={(e) => setBlock(e.target.checked)} className="accent-amber-400 w-4 h-4" /> Also block them everywhere</label>
      {error && <p className="text-xs text-red-400">{error}</p>}
      <div className="flex gap-2">
        <Btn tone="ghost" onClick={onClose}>Cancel</Btn>
        <Btn onClick={send} disabled={busy}>{busy ? 'Sending…' : 'Report'}</Btn>
      </div>
    </Sheet>
  );
}


/**
 * VYA-B22: in-app "are you sure?" and "type a name" steps instead of the
 * browser's own pop-ups. `ask` resolves true/false; `askText` resolves the
 * typed text or null.
 */
type AskState = { title: string; text: string; okLabel: string; tone: 'primary' | 'danger'; input?: string; resolve: (v: any) => void };
export function useAsk() {
  const [st, setSt] = useState<AskState | null>(null);
  const [val, setVal] = useState('');
  const stRef = useRef<AskState | null>(null);
  stRef.current = st;
  const finish = (v: any) => { const cur = stRef.current; setSt(null); cur?.resolve(v); };
  const ask = (text: string, okLabel = 'Yes', tone: 'primary' | 'danger' = 'danger', title = 'Are you sure?') =>
    new Promise<boolean>((resolve) => setSt({ title, text, okLabel, tone, resolve }));
  const askText = (title: string, initial: string, okLabel = 'Save') =>
    new Promise<string | null>((resolve) => { setVal(initial); setSt({ title, text: '', okLabel, tone: 'primary', input: initial, resolve }); });
  useEscapeKey(!!st, () => finish(st?.input !== undefined ? null : false));
  const node = st ? (
    <div className="fixed inset-0 z-[240] bg-black/70 flex items-end sm:items-center justify-center" onClick={() => finish(st.input !== undefined ? null : false)}>
      <div role="alertdialog" aria-modal="true" aria-label={st.title} className="w-full max-w-sm rounded-t-3xl sm:rounded-3xl bg-[#0f0f12] border border-white/10 p-5 pb-8 space-y-4" onClick={(e) => e.stopPropagation()}>
        <h2 className="font-black text-lg">{st.title}</h2>
        {st.text && <p className="text-sm text-white/70">{st.text}</p>}
        {st.input !== undefined && (
          <input autoFocus value={val} maxLength={40} onChange={(e) => setVal(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && val.trim()) finish(val.trim()); }} className={inputCls} aria-label={st.title} />
        )}
        <div className="flex gap-2">
          <Btn tone="ghost" onClick={() => finish(st.input !== undefined ? null : false)}>Cancel</Btn>
          <Btn tone={st.tone} disabled={st.input !== undefined && !val.trim()} onClick={() => finish(st.input !== undefined ? val.trim() : true)}>{st.okLabel}</Btn>
        </div>
      </div>
    </div>
  ) : null;
  return { ask, askText, node };
}

export function Stars({ value, size = 'text-xs' }: { value: number | null; size?: string }) {
  if (value == null) return <span className={`${size} text-white/40`}>No ratings yet</span>;
  return <span className={`${size} text-amber-300 font-bold`}>★ {value.toFixed(1)}</span>;
}

/** The user's area, remembered on this device only (for "nearby first"). */
const AREA_KEY = 'vyapora_area';
/** VYA-B05: the PIN code is kept too, so "Nearby first" can use it. */
export function loadArea(): { state: string; district: string; pincode?: string } {
  try {
    const v = JSON.parse(localStorage.getItem(AREA_KEY) || '{}');
    const pin = /^[1-9]\d{5}$/.test(String(v.pincode || '')) ? String(v.pincode) : undefined;
    return { state: String(v.state || ''), district: String(v.district || ''), ...(pin ? { pincode: pin } : {}) };
  } catch {
    return { state: '', district: '' };
  }
}
export function saveArea(a: { state: string; district: string; pincode?: string }) {
  try { localStorage.setItem(AREA_KEY, JSON.stringify(a)); } catch { /* ignore */ }
}
