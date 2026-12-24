/**
 * Dharmakshetra — the story book: the scenes reached so far, the Kaurava
 * roster, and where the story comes from. Scenes a scholar has not checked
 * yet don't show on the live site; on test servers they show, marked Draft.
 */
import { useState } from 'react';
import { X } from 'lucide-react';
import { SCENES, scenesReached, visible, type Scene } from '../../lib/dharma/story';
import { FAMILY, KAURAVAS } from '../../lib/dharma/roster';
import { StoryScene } from './StoryScene';

export function StoryBook({ highest, onClose, t }: { highest: number; onClose: () => void; t: (k: string, v?: Record<string, string | number>) => string }) {
  const [open, setOpen] = useState<Scene | null>(null);
  const [roster, setRoster] = useState(false);
  const reached = new Set(scenesReached(highest).map((s) => s.id));
  const rosterGate = visible('roster');
  const hiddenCount = SCENES.filter((s) => reached.has(s.id) && !visible(s.id).show).length;
  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-end sm:items-center justify-center p-3" onClick={onClose}>
      <div className="w-full max-w-md max-h-[88dvh] overflow-y-auto rounded-3xl bg-[#1c1410] border border-amber-300/30 p-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 mb-3">
          <p className="flex-1 text-white font-black text-lg">📜 {t('storyBook')}</p>
          <button onClick={onClose} aria-label={t('back')} className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center"><X className="w-4 h-4 text-white" /></button>
        </div>
        {!roster ? (
          <>
            <div className="space-y-2">
              {SCENES.map((s) => {
                const g = visible(s.id), here = reached.has(s.id);
                if (!g.show) return null;
                return (
                  <button key={s.id} disabled={!here} onClick={() => setOpen(s)} className="w-full rounded-2xl bg-white/5 border border-white/10 p-3 flex items-center gap-3 text-left disabled:opacity-40">
                    <span className="text-xl" aria-hidden="true">{here ? (s.id === 'gita' ? '🪈' : '🖼️') : '🔒'}</span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-white font-bold text-sm">{s.title}{g.draft && <span className="ml-2 px-1.5 py-0.5 rounded bg-amber-300 text-black text-[10px] font-black">{t('draft')}</span>}</span>
                      <span className="block text-white/50 text-[11px]">{t(`part_${s.part}`)}{s.storyOnly ? ` · ${t('storyOnly')}` : ''}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            {hiddenCount > 0 && <p className="text-white/50 text-xs mt-3">{t('storyChecking')}</p>}
            {rosterGate.show && (
              <button onClick={() => setRoster(true)} className="w-full mt-3 rounded-2xl bg-white/5 border border-white/10 p-3 text-left">
                <span className="block text-white font-bold text-sm">👑 {t('rosterTitle')}{rosterGate.draft && <span className="ml-2 px-1.5 py-0.5 rounded bg-amber-300 text-black text-[10px] font-black">{t('draft')}</span>}</span>
                <span className="block text-white/50 text-[11px]">{t('rosterLine')}</span>
              </button>
            )}
          </>
        ) : (
          <>
            <button onClick={() => setRoster(false)} className="text-amber-200 text-xs font-bold mb-2">‹ {t('storyBook')}</button>
            <p className="text-white/60 text-xs mb-3">{t('rosterNote')}</p>
            <div className="grid grid-cols-2 gap-2">
              {[...KAURAVAS, ...FAMILY].map((c, i) => (
                <div key={c.name} className="rounded-xl bg-[#fef3c7] border-2 border-[#7f1d1d] p-2">
                  <p className="text-[#7f1d1d] text-[10px] font-black">{i < KAURAVAS.length ? `#${i + 1}` : '✦'}</p>
                  <p className="text-[#1c1410] font-black text-sm leading-tight">{c.name}</p>
                  <p className="text-[#57534e] text-[10px] leading-snug mt-0.5">{c.role}</p>
                </div>
              ))}
            </div>
          </>
        )}
        <p className="text-white/40 text-[10px] mt-4">{t('sourceNote')}</p>
      </div>
      {open && <StoryScene scene={open} draft={visible(open.id).draft} onClose={() => setOpen(null)} t={t} />}
    </div>
  );
}
