/**
 * Kheti Duniya — a sheet that slides up over the village (a place you went
 * into, a lesson, the diary…). Escape or the close button shuts it.
 */
import { useEffect } from 'react';
import { X } from 'lucide-react';

export function Sheet({ open, title, emoji, onClose, children, wide }: {
  open: boolean; title: string; emoji?: string; onClose: () => void; children: any; wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const on = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', on, true);
    return () => window.removeEventListener('keydown', on, true);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50" onClick={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <div
        className={`w-full ${wide ? 'sm:max-w-2xl' : 'sm:max-w-lg'} max-h-[85vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#11140f] border border-white/10 p-5 pb-8 text-white shadow-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 mb-3">
          {emoji && <span className="text-3xl" aria-hidden>{emoji}</span>}
          <h2 className="flex-1 text-lg font-bold">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center"><X className="w-4 h-4" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** A plain rounded button used inside the sheets. */
export function Btn({ onClick, children, kind = 'plain', disabled, small }: { onClick: () => void; children: any; kind?: 'plain' | 'main' | 'soft'; disabled?: boolean; small?: boolean }) {
  const look = kind === 'main' ? 'bg-lime-500 text-black' : kind === 'soft' ? 'bg-lime-500/15 text-lime-200 border border-lime-400/30' : 'bg-white/10 text-white';
  return (
    <button onClick={onClick} disabled={disabled}
      className={`${small ? 'px-3 py-1.5 text-xs' : 'px-4 py-2.5 text-sm'} rounded-2xl font-semibold ${look} disabled:opacity-40`}>
      {children}
    </button>
  );
}
