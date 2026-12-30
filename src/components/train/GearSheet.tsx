/**
 * Local Train Rush — pick your outfit and bag, and see which moves you have.
 * Locked ones say how many stations open them.
 */
import { Lock, X } from 'lucide-react';
import { BAGS, bagOpen, MOVES, moveOpen, OUTFITS, outfitOpen, saveGear, type Gear, type Quality } from '../../lib/train/gear';
import { LANGS, setLang, useTrainT, type Lang } from '../../lib/train/i18n';
import { canAnnounce } from '../../lib/train/announce';
import { FeelSwitches } from '../arcade/FeelSwitches';

export default function GearSheet({ gear, done, onChange, onClose }: { gear: Gear; done: number; onChange: (g: Gear) => void; onClose: () => void }) {
  const { t, lang } = useTrainT();
  const set = (g: Gear) => { saveGear(g); onChange(g); };
  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full max-w-md max-h-[85dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#18181b] p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center mb-3">
          <h2 className="flex-1 text-white font-black text-lg">{t('gearTitle')}</h2>
          <button onClick={onClose} aria-label={t('back')} className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center"><X className="w-5 h-5 text-white" /></button>
        </div>
        <p className="text-white/70 text-xs font-bold mb-2">{t('moves')}</p>
        <div className="space-y-2">
          <div className="rounded-2xl bg-white/5 p-3"><p className="text-white text-sm font-bold">{t('move_squeeze')}</p><p className="text-white/55 text-xs">{t('move_squeezeLine')}</p></div>
          {MOVES.map((m) => {
            const open = moveOpen(m, done);
            return (
              <div key={m.id} className={`rounded-2xl bg-white/5 p-3 flex items-center gap-3 ${open ? '' : 'opacity-50'}`}>
                <span className="flex-1"><span className="block text-white text-sm font-bold">{t(`move_${m.key}`)}</span><span className="block text-white/55 text-xs">{open ? t(`move_${m.key}Line`) : t('opensAfter', { n: m.opensAt })}</span></span>
                {!open && <Lock className="w-4 h-4 text-white/50" />}
              </div>
            );
          })}
        </div>
        <p className="text-white/70 text-xs font-bold mt-4 mb-2">{t('bags')}</p>
        <div className="grid grid-cols-2 gap-2">
          {BAGS.map((b) => {
            const open = bagOpen(b, done);
            return (
              <button key={b.id} disabled={!open} onClick={() => set({ ...gear, bag: b.id })} className={`rounded-2xl p-3 text-left ${gear.bag === b.id ? 'bg-emerald-300/20 border border-emerald-300/60' : 'bg-white/5 border border-transparent'} ${open ? '' : 'opacity-50'}`}>
                <span className="block text-white text-xs font-bold">{t(`bag_${b.id}`)}</span>
                <span className="block text-white/55 text-[10px]">{open ? t(`bag_${b.id}Line`) : t('opensAfter', { n: b.opensAt })}</span>
              </button>
            );
          })}
        </div>
        <p className="text-white/50 text-[11px] mt-2">{t('dailyTiffin')}</p>
        <p className="text-white/70 text-xs font-bold mt-4 mb-2">{t('outfits')}</p>
        <div className="grid grid-cols-2 gap-2">
          {OUTFITS.map((o) => {
            const open = outfitOpen(o, done);
            return (
              <button key={o.id} disabled={!open} onClick={() => set({ ...gear, outfit: o.id })} className={`rounded-2xl p-3 text-left ${gear.outfit === o.id ? 'bg-emerald-300/20 border border-emerald-300/60' : 'bg-white/5 border border-transparent'} ${open ? '' : 'opacity-50'}`}>
                <span className="flex gap-1 mb-1"><span className="w-4 h-4 rounded-full" style={{ background: o.top }} /><span className="w-4 h-4 rounded-full" style={{ background: o.bottom }} />{o.extra && <span className="w-4 h-4 rounded-full" style={{ background: o.extra }} />}</span>
                <span className="block text-white text-xs font-bold">{t(`out_${o.id}`)}</span>
                {!open && <span className="block text-white/50 text-[10px]">{t('opensAfter', { n: o.opensAt })}</span>}
              </button>
            );
          })}
        </div>
        <p className="text-white/70 text-xs font-bold mt-4 mb-2">{t('quality')}</p>
        <div className="grid grid-cols-4 gap-1.5">
          {(['auto', 'low', 'medium', 'high'] as Quality[]).map((q) => (
            <button key={q} onClick={() => set({ ...gear, quality: q })} className={`py-2 rounded-xl text-[11px] font-bold ${(gear.quality ?? 'auto') === q ? 'bg-emerald-300 text-black' : 'bg-white/5 text-white/70'}`}>{t(`q_${q}`)}</button>
          ))}
        </div>
        <p className="text-white/50 text-[11px] mt-1">{t('qualityLine')}</p>
        {canAnnounce() && (
          <label className="mt-4 flex items-center gap-3 rounded-2xl bg-white/5 p-3">
            <span className="flex-1"><span className="block text-white font-bold text-sm">{t('announce')}</span><span className="block text-white/55 text-xs">{t('announceLine')}</span></span>
            <input type="checkbox" checked={gear.announce !== false} onChange={(e) => set({ ...gear, announce: e.target.checked })} className="w-5 h-5 accent-emerald-400" />
          </label>
        )}
        <FeelSwitches lang={lang} accent="#6ee7b7" />
        <p className="text-white/70 text-xs font-bold mt-4 mb-2">{t('language')}</p>
        <div className="grid grid-cols-5 gap-1.5">
          {LANGS.map((l) => (
            <button key={l.code} onClick={() => setLang(l.code as Lang)} className={`py-2 rounded-xl text-[11px] font-bold ${lang === l.code ? 'bg-emerald-300 text-black' : 'bg-white/5 text-white/70'}`}>{l.name}</button>
          ))}
        </div>
        {lang !== 'en' && <p className="text-white/50 text-[11px] mt-1">{t('nativeNote')}</p>}
      </div>
    </div>
  );
}
