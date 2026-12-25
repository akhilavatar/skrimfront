/**
 * Shaadi Plate Stack — pick your plate and outfit, and turn on "veg only".
 * Locked ones say how many plates open them.
 */
import { Lock, X } from 'lucide-react';
import { PLATES, type PlateKind } from '../../lib/plate/dishes';
import { OUTFITS, outfitOpen, plateOpen, saveGear, type Gear, type Quality } from '../../lib/plate/gear';
import { LANGS, setLang, usePlateT, type Lang } from '../../lib/plate/i18n';

export default function GearSheet({ gear, done, onChange, onClose }: { gear: Gear; done: number; onChange: (g: Gear) => void; onClose: () => void }) {
  const { t, lang } = usePlateT();
  const set = (g: Gear) => { saveGear(g); onChange(g); };
  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full max-w-md max-h-[85dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#1c1917] p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center mb-3">
          <h2 className="flex-1 text-white font-black text-lg">{t('gearTitle')}</h2>
          <button onClick={onClose} aria-label={t('back')} className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center"><X className="w-5 h-5 text-white" /></button>
        </div>
        <label className="flex items-center gap-3 rounded-2xl bg-white/5 p-3">
          <span className="w-4 h-4 rounded-sm border-2 border-green-500 flex items-center justify-center"><span className="w-2 h-2 rounded-full bg-green-500" /></span>
          <span className="flex-1">
            <span className="block text-white font-bold text-sm">{t('vegOnly')}</span>
            <span className="block text-white/55 text-xs">{t('vegOnlyLine')}</span>
          </span>
          <input type="checkbox" checked={gear.vegOnly} onChange={(e) => set({ ...gear, vegOnly: e.target.checked })} className="w-5 h-5 accent-green-500" />
        </label>
        <p className="text-white/70 text-xs font-bold mt-4 mb-2">{t('plates')}</p>
        <div className="space-y-2">
          {(Object.keys(PLATES) as PlateKind[]).map((k) => {
            const pl = PLATES[k], open = plateOpen(k, done);
            return (
              <button key={k} disabled={!open} onClick={() => set({ ...gear, plate: k })} className={`w-full text-left rounded-2xl p-3 flex items-center gap-3 ${gear.plate === k ? 'bg-amber-300/20 border border-amber-300/60' : 'bg-white/5 border border-transparent'} ${open ? '' : 'opacity-50'}`}>
                <span className="w-9 h-9 rounded-full border-4" style={{ borderColor: pl.c, background: `${pl.c}55` }} />
                <span className="flex-1"><span className="block text-white font-bold text-sm">{t(`plt_${k}`)}</span><span className="block text-white/55 text-xs">{open ? t(`pltnote_${k}`) : t('opensAfter', { n: pl.opensAt })}</span></span>
                {!open && <Lock className="w-4 h-4 text-white/50" />}
              </button>
            );
          })}
        </div>
        <p className="text-white/50 text-[11px] mt-2">{t('dailySteel')}</p>
        <p className="text-white/70 text-xs font-bold mt-4 mb-2">{t('outfits')}</p>
        <div className="grid grid-cols-2 gap-2">
          {OUTFITS.map((o) => {
            const open = outfitOpen(o, done);
            return (
              <button key={o.id} disabled={!open} onClick={() => set({ ...gear, outfit: o.id })} className={`rounded-2xl p-3 text-left ${gear.outfit === o.id ? 'bg-amber-300/20 border border-amber-300/60' : 'bg-white/5 border border-transparent'} ${open ? '' : 'opacity-50'}`}>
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
            <button key={q} onClick={() => set({ ...gear, quality: q })} className={`py-2 rounded-xl text-[11px] font-bold ${(gear.quality ?? 'auto') === q ? 'bg-amber-300 text-black' : 'bg-white/5 text-white/70'}`}>{t(`q_${q}`)}</button>
          ))}
        </div>
        <p className="text-white/50 text-[11px] mt-1">{t('qualityLine')}</p>
        <p className="text-white/70 text-xs font-bold mt-4 mb-2">{t('language')}</p>
        <div className="grid grid-cols-5 gap-1.5">
          {LANGS.map((l) => (
            <button key={l.code} onClick={() => setLang(l.code as Lang)} className={`py-2 rounded-xl text-[11px] font-bold ${lang === l.code ? 'bg-amber-300 text-black' : 'bg-white/5 text-white/70'}`}>{l.name}</button>
          ))}
        </div>
        {lang !== 'en' && <p className="text-white/50 text-[11px] mt-1">{t('nativeNote')}</p>}
      </div>
    </div>
  );
}
