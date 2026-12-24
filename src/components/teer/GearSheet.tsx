/**
 * Swayamvar Teer — the gear sheet: pick any bow, arrow, thumb ring, clothes
 * and extra you have won. Locked items show the level that wins them.
 */
import { useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ARROWS, BOWS, CLOTHES, gearName, levelFor, RINGS, wonBy, type GearKind, type Kit } from '../../lib/teer/gear';
import { useTeerT } from '../../lib/teer/i18n';

const fmt = (n: number) => n.toLocaleString('en-IN');

export function GearSheet({ highest, kit, onChange, onClose }: { highest: number; kit: Kit; onChange: (k: Kit) => void; onClose: () => void }) {
  const { t } = useTeerT();
  const [tab, setTab] = useState<GearKind>('bow');
  const won = wonBy(highest);
  const tile = (id: string, name: string, swatch: string, line: string, open: boolean, lockedAt: number) => {
    const chosen = ((kit as any)[tab] ?? '') === id;
    return (
      <button key={id} disabled={!open} onClick={() => onChange({ ...kit, [tab]: id } as Kit)} aria-pressed={chosen}
        className={`rounded-2xl p-3 text-left border ${chosen ? 'border-amber-300 bg-amber-300/10' : 'border-white/10 bg-white/5'} ${open ? '' : 'opacity-40'}`}>
        <span className="block w-7 h-7 rounded-full mb-1.5" style={{ background: swatch }} aria-hidden="true" />
        <span className="block text-white text-xs font-black leading-tight">{name}</span>
        <span className="block text-white/55 text-[10px] mt-0.5">{open ? line : `🔒 ${t('wonAt', { n: fmt(lockedAt) })}`}</span>
      </button>
    );
  };
  let tiles: ReactNode[] = [];
  if (tab === 'bow') tiles = BOWS.map((b, i) => tile(b.id, gearName(t, { kind: 'bow', item: b }), b.colour, `${t('bowDraw', { s: b.draw })} · ${t('bowSteady', { s: b.steady })}`, i < won.bow.length, levelFor('bow', i)));
  if (tab === 'arrow') tiles = ARROWS.map((a, i) => tile(a.id, gearName(t, { kind: 'arrow', item: a }), `linear-gradient(90deg, ${a.shaft} 60%, ${a.fletch} 60%)`, '', i < won.arrow.length, levelFor('arrow', i)));
  if (tab === 'ring') tiles = RINGS.map((r, i) => tile(r.id, gearName(t, { kind: 'ring', item: r }), r.colour, t('ringBreath', { s: r.breath }), i < won.ring.length, levelFor('ring', i)));
  if (tab === 'clothes') tiles = CLOTHES.map((c, i) => tile(c.id, gearName(t, { kind: 'clothes', item: c }), `linear-gradient(180deg, ${c.turban} 35%, ${c.top} 35%)`, '', i < won.clothes.length, levelFor('clothes', i)));
  if (tab === 'wrap') tiles = [tile('', t('none'), 'transparent', '', true, 0), ...won.wrap.slice(-60).reverse().map((w) => tile(w.id, gearName(t, { kind: 'wrap', item: w }), w.colour, '', true, 0))];

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={t('gearTitle')} className="fixed inset-0 z-[400] bg-black/75 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full max-w-md max-h-[88dvh] overflow-y-auto bg-[#1a140c] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 pb-8" onClick={(e) => e.stopPropagation()}>
        <p className="text-white font-black text-lg">{t('gearTitle')}</p>
        <p className="text-white/55 text-xs mt-0.5">{t('gearLine')}</p>
        <div className="flex gap-2 overflow-x-auto my-3" role="tablist">
          {(['bow', 'arrow', 'ring', 'clothes', 'wrap'] as GearKind[]).map((k) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold ${tab === k ? 'bg-amber-300 text-black' : 'bg-white/10 text-white'}`}>{t(`tab_${k}`)}</button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">{tiles}</div>
        {tab === 'wrap' && won.wrap.length === 0 && <p className="text-white/55 text-xs mt-3">{t('noExtras')}</p>}
        <button onClick={onClose} className="w-full mt-4 py-2.5 rounded-2xl bg-white/10 text-white text-sm font-bold">{t('close')}</button>
      </div>
    </div>,
    document.body,
  );
}
