/**
 * UPI Scam Buster — the "what to do" cards: one for each kind of scam, and
 * one for when it has already happened (the helpline). Marked "draft" until
 * a cyber-safety reader has checked them.
 */
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { LEARN, LEARN_CHECKED, type LearnCard } from '../../lib/scam/learn';
import { useScamT } from '../../lib/scam/i18n';

export function LearnSheet({ start, onClose, cardText }: {
  start?: string; onClose: () => void;
  /** the card in the player's language (falls back to English) */
  cardText?: (c: LearnCard) => { title: string; lines: string[] };
}) {
  const { t } = useScamT();
  const [open, setOpen] = useState<string | null>(start ?? 'golden');
  const text = (c: LearnCard) => cardText?.(c) ?? { title: c.title, lines: c.lines };
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={t('learn')} className="fixed inset-0 z-[300] bg-black/70 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full max-w-md max-h-[88dvh] overflow-y-auto bg-[#0f1a24] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 pb-8" onClick={(e) => e.stopPropagation()}>
        <p className="text-white font-black text-lg">{t('learn')} 📘</p>
        <p className="text-white/60 text-xs mb-3">{t('learnLine')}</p>
        {!LEARN_CHECKED && <p className="text-amber-200 text-[11px] font-bold mb-3 rounded-xl bg-amber-300/10 border border-amber-300/30 px-3 py-2">{t('learnDraft')}</p>}
        {LEARN.map((c) => {
          const tx = text(c), isOpen = open === c.id;
          return (
            <div key={c.id} className={`rounded-2xl border mb-2 ${c.id === 'happened' ? 'border-red-400/40 bg-red-500/10' : 'border-white/10 bg-white/5'}`}>
              <button onClick={() => setOpen(isOpen ? null : c.id)} aria-expanded={isOpen} className="w-full flex items-center gap-3 p-3 text-left">
                <span className="text-2xl" aria-hidden="true">{c.emoji}</span>
                <span className="flex-1 text-white font-black text-sm">{tx.title}</span>
                <span className="text-white/50 text-xs">{isOpen ? '▲' : '▼'}</span>
              </button>
              {isOpen && (
                <ul className="px-4 pb-3 space-y-1.5">
                  {tx.lines.map((l, i) => <li key={i} className="text-white/85 text-sm leading-snug">• {l}</li>)}
                </ul>
              )}
            </div>
          );
        })}
        <button onClick={onClose} className="w-full mt-3 py-2.5 rounded-2xl bg-white/10 text-white text-sm font-bold">{t('close')}</button>
      </div>
    </div>,
    document.body,
  );
}
