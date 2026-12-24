/**
 * Dharmakshetra — "My Pandava": a card picture of the brother you fight as
 * most, with your stars, punya and furthest level, to share or post to Vibes.
 */
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { setPendingVibeFile } from '../../lib/vibeHandoff';
import { pandavaCard, saveFile, shareFile } from '../../lib/dharma/share';

const KEY = 'dharma_played_v1';
/** Counts battles per brother on this phone, to pick "your" Pandava. */
export function countBattle(brother: string) { try { const m = JSON.parse(localStorage.getItem(KEY) || '{}'); m[brother] = (m[brother] ?? 0) + 1; localStorage.setItem(KEY, JSON.stringify(m)); } catch { /* ignore */ } }
export function favouriteBrother(): string { try { const m: Record<string, number> = JSON.parse(localStorage.getItem(KEY) || '{}'); return Object.entries(m).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'bhima'; } catch { return 'bhima'; } }

export function PandavaCard({ stars, punya, highest, bannerId, onClose, onOpenVibes, t }: {
  stars: number; punya: number; highest: number; bannerId?: string; onClose: () => void; onOpenVibes: () => void;
  t: (k: string, v?: Record<string, string | number>) => string;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const b = favouriteBrother();
  const make = async () => {
    try {
      const part = Math.max(1, Math.ceil(Math.max(1, highest) / 1000));
      const blob = await pandavaCard({ brother: b, brotherName: t(`brother_${b}`), title: t('myPandava'), stars, punya, highest, part: t(`part_${part}`), bannerId, lines: { stars: t('cardStars'), punya: t('cardPunya'), level: t('cardLevel') } });
      const f = new File([blob], 'my-pandava.png', { type: 'image/png' });
      setFile(f); setUrl(URL.createObjectURL(blob));
    } catch { setNote(t('cardFailed')); }
  };
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={t('myPandava')} className="fixed inset-0 z-[400] bg-black/75 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full max-w-sm bg-[#1c1410] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 pb-8" onClick={(e) => e.stopPropagation()}>
        <p className="text-white font-black text-lg">🪷 {t('myPandava')}</p>
        <p className="text-white/60 text-xs mt-1">{t('myPandavaLine', { name: t(`brother_${b}`) })}</p>
        {url ? <img src={url} alt={t('myPandava')} className="w-full rounded-2xl mt-3" /> : <button onClick={() => void make()} className="w-full mt-4 py-3 rounded-2xl bg-amber-300 text-black text-sm font-black">{t('makeCard')}</button>}
        {file && (
          <div className="grid grid-cols-3 gap-2 mt-3">
            <button onClick={() => void shareFile(file, t('myPandavaShare', { name: t(`brother_${b}`) })).then((ok) => { if (!ok) { saveFile(file); setNote(t('savedInstead')); } })} className="py-2.5 rounded-xl bg-amber-300 text-black text-xs font-black">{t('share')}</button>
            <button onClick={() => { setPendingVibeFile(file, t('myPandavaShare', { name: t(`brother_${b}`) })); onOpenVibes(); }} className="py-2.5 rounded-xl bg-white/10 text-white text-xs font-bold">{t('postVibes')}</button>
            <button onClick={() => saveFile(file)} className="py-2.5 rounded-xl bg-white/10 text-white text-xs font-bold">{t('save')}</button>
          </div>
        )}
        {note && <p role="status" className="text-amber-200 text-xs mt-3">{note}</p>}
        <button onClick={onClose} className="w-full mt-3 py-2.5 rounded-2xl text-white/70 text-sm font-bold">{t('close')}</button>
      </div>
    </div>,
    document.body,
  );
}
