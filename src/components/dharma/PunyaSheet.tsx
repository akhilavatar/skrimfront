/**
 * Dharmakshetra — the punya sheet: punya to spend (one for every star),
 * each brother's three upgrades, and the astras the story has given.
 */
import { useState } from 'react';
import { X } from 'lucide-react';
import { ASTRAS, buyStep, canStep, canTake, carry, punyaLeft, STEP_AT, stepCost, stepOf, storeSaved, take, TRACKS, type Saved } from '../../lib/dharma/astras';
import type { AstraId, BrotherId } from '../../lib/dharma/engine';

const BROTHERS: BrotherId[] = ['yudhishthira', 'bhima', 'arjuna', 'nakula', 'sahadeva'];
const fmt = (n: number) => n.toLocaleString('en-IN');

export function PunyaSheet({ saved, setSaved, stars, cleared, onClose, t }: {
  saved: Saved; setSaved: (s: Saved) => void; stars: number; cleared: number; onClose: () => void;
  t: (k: string, v?: Record<string, string | number>) => string;
}) {
  const [b, setB] = useState<BrotherId>('bhima');
  const left = punyaLeft(stars, saved);
  const save = (s: Saved) => { storeSaved(s); setSaved(s); };
  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-end sm:items-center justify-center p-3" onClick={onClose}>
      <div className="w-full max-w-md max-h-[88dvh] overflow-y-auto rounded-3xl bg-[#1c1410] border border-amber-300/30 p-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 mb-1">
          <p className="flex-1 text-white font-black text-lg">🪷 {t('punyaTitle')}</p>
          <button onClick={onClose} aria-label={t('back')} className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center"><X className="w-4 h-4 text-white" /></button>
        </div>
        <p className="text-amber-200 font-black text-2xl">{fmt(left)}</p>
        <p className="text-white/55 text-xs mb-3">{t('punyaLine')}</p>
        <div className="flex gap-1.5 mb-3 overflow-x-auto">
          {BROTHERS.map((x) => (
            <button key={x} onClick={() => setB(x)} className={`px-3 py-1.5 rounded-full text-xs font-bold shrink-0 ${b === x ? 'bg-amber-300 text-black' : 'bg-white/10 text-white/80'}`}>{t(`brother_${x}`)}</button>
          ))}
        </div>
        <p className="text-white/70 text-xs font-black uppercase tracking-wide mb-1.5">{t('upgrades')}</p>
        <div className="space-y-2 mb-4">
          {TRACKS.map((tr) => {
            const k = stepOf(saved, b, tr), why = canStep(saved, b, tr, stars, cleared);
            return (
              <div key={tr} className="rounded-2xl bg-white/5 border border-white/10 p-3 flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-white font-bold text-sm">{t(`track_${tr}`)} <span className="text-amber-300">{'●'.repeat(k)}{'○'.repeat(5 - k)}</span></p>
                  <p className="text-white/55 text-[11px]">{t(`track_${tr}_line`)}</p>
                  {why === 'level' && <p className="text-white/45 text-[11px]">{t('opensAt', { n: fmt(STEP_AT[k + 1]) })}</p>}
                </div>
                {why === 'max' ? <span className="text-amber-200 text-xs font-black">{t('maxed')}</span> : (
                  <button disabled={!!why} onClick={() => save(buyStep(saved, b, tr))} className="px-3 py-2 rounded-xl bg-amber-300 text-black text-xs font-black disabled:opacity-35">🪷 {stepCost(k + 1)}</button>
                )}
              </div>
            );
          })}
        </div>
        <p className="text-white/70 text-xs font-black uppercase tracking-wide mb-1.5">{t('astras')}</p>
        <div className="space-y-2">
          {ASTRAS.filter((a) => a.brother === b).map((a) => {
            const why = canTake(saved, a, stars, cleared);
            const carried = saved.carry[b] === a.id;
            return (
              <div key={a.id} className={`rounded-2xl border p-3 flex items-center gap-3 ${carried ? 'bg-amber-300/10 border-amber-300/50' : 'bg-white/5 border-white/10'}`}>
                <span className="text-2xl" aria-hidden="true">{why === 'story' ? '🔒' : a.emoji}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-white font-bold text-sm">{t(`astra_${a.id}`)}</p>
                  <p className="text-white/55 text-[11px]">{why === 'story' ? t('astraStory') : t(`astra_${a.id}_line`)}</p>
                </div>
                {why === null && <button onClick={() => save(take(saved, a))} className="px-3 py-2 rounded-xl bg-amber-300 text-black text-xs font-black">🪷 {a.cost}</button>}
                {why === 'punya' && <span className="text-white/45 text-xs">🪷 {a.cost}</span>}
                {why === 'owned' && (
                  <button onClick={() => save(carry(saved, b, carried ? null : (a.id as AstraId)))} className={`px-3 py-2 rounded-xl text-xs font-black ${carried ? 'bg-white/10 text-white' : 'bg-sky-300 text-black'}`}>{carried ? t('carrying') : t('carry')}</button>
                )}
              </div>
            );
          })}
          {!ASTRAS.some((a) => a.brother === b) && <p className="text-white/45 text-xs">{t('noAstras')}</p>}
        </div>
        <p className="text-white/40 text-[10px] mt-4">{t('sourceNote')}</p>
      </div>
    </div>
  );
}
