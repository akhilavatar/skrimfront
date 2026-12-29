/**
 * Kheti Duniya — the job bar at your plot (prepare, sow, water, weed,
 * harvest), the seed picker for sowing, and the card for one bed.
 */
import { cropOf, CROPS } from '../../lib/kheti/crops';
import { useState } from 'react';
import type { Bed, Farm, Tool } from '../../lib/kheti/farm';
import type { Tf } from '../../lib/kheti/i18n';

export const TOOLS: { id: Tool; emoji: string }[] = [
  { id: 'till', emoji: '⛏️' }, { id: 'sow', emoji: '🌱' }, { id: 'water', emoji: '🪣' }, { id: 'weed', emoji: '🌿' }, { id: 'harvest', emoji: '🧺' },
];

export const MORE_TOOLS: { id: Tool; emoji: string }[] = [
  { id: 'mulch', emoji: '🍂' }, { id: 'compost', emoji: '🟤' }, { id: 'jeevamrut', emoji: '🫙' }, { id: 'neem', emoji: '🌿' }, { id: 'bund', emoji: '🧱' }, { id: 'drip', emoji: '🚿' },
];

export function FarmBar({ t, tool, onTool, crop, onPickSeed, farm }: {
  t: Tf; tool: Tool | null; onTool: (t: Tool | null) => void; crop: string | null; onPickSeed: () => void; farm?: Farm;
}) {
  const [more, setMore] = useState(false);
  const c = farm?.care;
  const count: Partial<Record<Tool, number>> = c ? { mulch: c.stalks, compost: c.compost, jeevamrut: c.brew.doses, neem: c.neem } : {};
  return (
    <div className="rounded-2xl bg-black/75 border border-white/10 p-2">
      {c && more && (
        <div className="flex gap-1.5 mb-1.5">
          {MORE_TOOLS.map((x) => (
            <button key={x.id} onClick={() => onTool(tool === x.id ? null : x.id)} aria-pressed={tool === x.id}
              className={`relative flex flex-col items-center justify-center w-[3.1rem] h-12 rounded-xl text-[10px] font-semibold ${tool === x.id ? 'bg-lime-500 text-black' : 'bg-white/10 text-white'}`}>
              <span className="text-lg leading-none" aria-hidden>{x.emoji}</span>{t(`tool_${x.id}`)}
              {count[x.id] !== undefined && <span className="absolute -top-1 -right-1 min-w-[1.1rem] h-[1.1rem] px-1 rounded-full bg-amber-400 text-black text-[10px] leading-[1.1rem]">{Math.floor(count[x.id]!)}</span>}
            </button>
          ))}
        </div>
      )}
      <div className="flex gap-1.5">
        {TOOLS.map((x) => (
          <button key={x.id} onClick={() => (x.id === 'sow' && !crop ? onPickSeed() : onTool(tool === x.id ? null : x.id))}
            className={`flex flex-col items-center justify-center w-14 h-14 rounded-xl text-[11px] font-semibold ${tool === x.id ? 'bg-lime-500 text-black' : 'bg-white/10 text-white'}`}
            aria-pressed={tool === x.id}>
            <span className="text-xl leading-none" aria-hidden>{x.id === 'sow' && crop ? cropOf(crop).emoji : x.emoji}</span>
            {t(`tool_${x.id}`)}
          </button>
        ))}
      </div>
      {tool === 'sow' && crop && <button onClick={onPickSeed} className="mt-1.5 w-full text-xs text-lime-300 underline">{cropOf(crop).name} · {t('pickSeed')}</button>}
      {!tool && <p className="mt-1.5 text-[11px] text-white/60 text-center">{t('toolHint')}</p>}
      {c && <button onClick={() => setMore((m) => !m)} className="mt-1 w-full text-[11px] text-lime-300 underline">{more ? t('fewerJobs') : t('moreJobs')}</button>}
    </div>
  );
}

export function SeedPicker({ t, farm, onPick, okCrop }: { t: Tf; farm: Farm; onPick: (crop: string) => void; okCrop?: (crop: string) => boolean }) {
  const have = Object.entries(farm.seeds).filter(([, n]) => n > 0).sort((a, b) => Number(okCrop ? okCrop(b[0]) : 0) - Number(okCrop ? okCrop(a[0]) : 0));
  if (!have.length) return <p className="text-sm text-white/70">{t('noSeeds')}</p>;
  return (
    <div className="grid grid-cols-2 gap-2">
      {have.map(([id, n]) => {
        const c = CROPS[id];
        const good = okCrop ? okCrop(id) : true;
        return (
          <button key={id} onClick={() => onPick(id)} className={`flex items-center gap-2 p-2.5 rounded-xl text-left ${good ? 'bg-lime-500/15 border border-lime-400/30' : 'bg-white/5 border border-white/10'}`}>
            <span className="text-2xl" aria-hidden>{c.emoji}</span>
            <span className="flex-1 min-w-0">
              <span className="block text-sm font-semibold truncate">{c.name}</span>
              <span className="block text-[11px] text-white/60">{t('packets', { n })}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

const Meter = ({ label, value, colour }: { label: string; value: number; colour: string }) => (
  <div>
    <div className="flex justify-between text-[11px] text-white/60"><span>{label}</span><span>{Math.round(value * 100)}%</span></div>
    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden"><div className={`h-full ${colour}`} style={{ width: `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%` }} /></div>
  </div>
);

export function BedCard({ t, bed, n, extra }: { t: Tf; bed: Bed; n: number; extra?: any }) {
  const p = bed.plant;
  const c = p ? cropOf(p.crop) : null;
  return (
    <div className="rounded-2xl bg-black/75 border border-white/10 p-3 w-64 space-y-2">
      <div className="flex items-center gap-2">
        <span className="text-xl" aria-hidden>{c ? c.emoji : '🟫'}</span>
        <span className="font-semibold text-sm flex-1">{t('bed', { n })} · {c ? c.name : bed.tilled ? t('bed_tilled') : t('bed_empty')}</span>
      </div>
      {p && <p className="text-xs text-lime-300">{p.growth >= 1 ? t('ripe') : t('growth', { pct: Math.round(p.growth * 100) })}</p>}
      {p?.thirsty && <p className="text-xs text-amber-300">{t('thirsty')}</p>}
      <Meter label={t('soilWater')} value={bed.water / 100} colour="bg-sky-400" />
      <Meter label={t('weeds')} value={bed.weeds} colour="bg-lime-600" />
      {p && <Meter label={t('health')} value={p.health} colour="bg-emerald-400" />}
      <Meter label={t('soilLife')} value={bed.life / 100} colour="bg-amber-500" />
      {(bed.pests ?? 0) > 0.25 && p && <p className="text-xs text-amber-300">🐛 {t('pestsHere')}</p>}
      {(bed.mulch || bed.bund || bed.drip) && <p className="text-xs text-white/70">{bed.mulch ? '🍂 ' : ''}{bed.bund ? '🧱 ' : ''}{bed.drip ? '🚿' : ''}</p>}
      {extra}
    </div>
  );
}

export function StoreList({ t, farm }: { t: Tf; farm: Farm }) {
  const store = Object.entries(farm.store).filter(([, kg]) => kg > 0);
  const seeds = Object.entries(farm.seeds).filter(([, n]) => n > 0);
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-semibold mb-2">🧺 {t('store')}</h3>
        {store.length ? <ul className="grid grid-cols-2 gap-2">{store.map(([id, kg]) => <li key={id} className="text-sm bg-white/5 rounded-xl px-3 py-2">{CROPS[id].emoji} {CROPS[id].name} · {t('kg', { n: kg })}</li>)}</ul>
          : <p className="text-sm text-white/60">{t('storeEmpty')}</p>}
      </div>
      <div>
        <h3 className="text-sm font-semibold mb-2">🌱 {t('seeds')}</h3>
        {seeds.length ? <ul className="grid grid-cols-2 gap-2">{seeds.map(([id, n]) => <li key={id} className="text-sm bg-white/5 rounded-xl px-3 py-2">{CROPS[id].emoji} {CROPS[id].name} · {t('packets', { n })}</li>)}</ul>
          : <p className="text-sm text-white/60">{t('noSeeds')}</p>}
      </div>
    </div>
  );
}
