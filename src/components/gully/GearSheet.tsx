/**
 * Gully Cricket Super Over — "My kit": pick a bat, a cap, a sticker and the
 * team-mate who cheers you on. Things not opened yet show which over opens them.
 */
import { useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { BATS as BASE_BATS, BUDDIES, CAPS as BASE_CAPS, GIFT_ITEMS, STICKERS as BASE_STICKERS, opened, overFor, saveKit, type Bat, type Cap, type Kit, type Sticker } from '../../lib/gully/gear';
import { useGullyT } from '../../lib/gully/i18n';
import { SKINS } from '../../lib/gully/people';

type Tab = 'me' | 'bats' | 'caps' | 'team' | 'stickers';
const fmt = (n: number) => n.toLocaleString('en-IN');
// the streak gifts (round 6) sit at the end of each list
const gifts = (kind: string) => GIFT_ITEMS.filter((g) => g.item.kind === kind).map((g) => g.item.item);
const BATS = [...BASE_BATS, ...(gifts('bat') as Bat[])];
const CAPS = [...BASE_CAPS, ...(gifts('cap') as Cap[])];
const STICKERS = [...BASE_STICKERS, ...(gifts('sticker') as Sticker[])];

function Bar({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex items-center gap-2 text-[10px] text-white/60">
      <span className="w-16">{label}</span>
      <span className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden"><span className="block h-full bg-amber-300" style={{ width: `${Math.max(5, Math.min(100, value * 100))}%` }} /></span>
    </div>
  );
}

export function GearSheet({ kit, highest, onChange, onClose }: { kit: Kit; highest: number; onChange: (k: Kit) => void; onClose: () => void }) {
  const { t } = useGullyT();
  const [tab, setTab] = useState<Tab>('bats');
  const got = opened(highest);
  const set = (k: Kit) => { saveKit(k); onChange(k); };
  const lockedLine = (id: string) => {
    const g = GIFT_ITEMS.find((x) => x.item.item.id === id);
    if (g) return t('giftLocked', { n: g.day });
    const n = overFor(id); return n ? t('opensAt', { n: fmt(n) }) : '';
  };
  const row = (key: string, isOpen: boolean, inUse: boolean, onPick: () => void, left: ReactNode, body: ReactNode, id: string) => (
    <div key={key} className={`flex items-center gap-3 p-3 rounded-2xl border ${inUse ? 'border-amber-300 bg-amber-300/10' : 'border-white/10 bg-white/5'} ${isOpen ? '' : 'opacity-45'}`}>
      <span className="text-2xl w-9 text-center" aria-hidden="true">{left}</span>
      <div className="flex-1 min-w-0">{body}</div>
      {isOpen
        ? <button onClick={onPick} disabled={inUse} className={`px-3 py-1.5 rounded-xl text-xs font-black ${inUse ? 'bg-amber-300 text-black' : 'bg-white/10 text-white'}`}>{inUse ? t('picked') : t('pick')}</button>
        : <span className="text-[11px] text-white/60 font-bold">🔒 {lockedLine(id)}</span>}
    </div>
  );
  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full max-w-md max-h-[85dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#1c1917] border border-white/10" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 p-4 pb-2">
          <p className="flex-1 text-white font-black text-lg">🎒 {t('kit')}</p>
          {got.trophies > 0 && <span className="text-amber-300 text-xs font-black">🏆 {t('trophies', { n: got.trophies })}</span>}
          <button onClick={onClose} aria-label={t('back')} className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center"><X className="w-4 h-4 text-white" /></button>
        </div>
        <div className="flex gap-1.5 px-4 pb-2">
          {(['me', 'bats', 'caps', 'team', 'stickers'] as Tab[]).map((x) => (
            <button key={x} onClick={() => setTab(x)} className={`px-3 py-1.5 rounded-full text-xs font-bold ${tab === x ? 'bg-white text-black' : 'bg-white/10 text-white/80'}`}>
              {t(x === 'me' ? 'tabMe' : x === 'bats' ? 'tabBats' : x === 'caps' ? 'tabCaps' : x === 'team' ? 'tabTeam' : 'tabStickers')}
            </button>
          ))}
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(var(--bottom-nav-h,0px)+1.25rem)] space-y-2">
          {tab === 'me' && (
            <div className="space-y-3">
              <p className="text-white/55 text-xs">{t('meNote')}</p>
              <div className="flex gap-2">
                {([false, true] as const).map((w) => (
                  <button key={String(w)} onClick={() => set({ ...kit, me: { woman: w, skin: kit.me?.skin ?? 3 } })} aria-pressed={(kit.me?.woman ?? false) === w}
                    className={`flex-1 py-2.5 rounded-xl text-sm font-bold border ${(kit.me?.woman ?? false) === w ? 'bg-amber-300 text-black border-amber-300' : 'bg-white/5 text-white border-white/10'}`}>{t(w ? 'meWoman' : 'meMan')}</button>
                ))}
              </div>
              <p className="text-white font-black text-sm">{t('meSkin')}</p>
              <div className="flex flex-wrap gap-2">
                {SKINS.map((c, i) => (
                  <button key={c} onClick={() => set({ ...kit, me: { woman: kit.me?.woman ?? false, skin: i } })} aria-label={t('meSkinN', { n: i + 1 })} aria-pressed={(kit.me?.skin ?? 3) === i}
                    className={`w-10 h-10 rounded-full border-2 ${(kit.me?.skin ?? 3) === i ? 'border-amber-300' : 'border-white/20'}`} style={{ background: c }} />
                ))}
              </div>
            </div>
          )}
          {tab === 'bats' && <p className="text-white/55 text-xs">{t('firstBatNote')}</p>}
          {tab === 'bats' && BATS.map((b) => row(b.id, got.bats.some((x) => x.id === b.id), kit.bat === b.id, () => set({ ...kit, bat: b.id }), b.emoji, (
            <>
              <p className="text-white font-bold text-sm">{t(`bat_${b.id}`)}</p>
              <Bar label={t('timingStat')} value={0.4 + b.feel.window * 25} />
              <Bar label={t('powerStat')} value={0.4 + (b.feel.power - 1) * 6} />
            </>
          ), b.id))}
          {tab === 'caps' && CAPS.map((c) => row(c.id, got.caps.some((x) => x.id === c.id), kit.cap === c.id, () => set({ ...kit, cap: c.id }),
            c.colour ? <span className="inline-block w-6 h-6 rounded-full border border-white/30" style={{ background: c.colour }} /> : '🚫',
            <p className="text-white font-bold text-sm">{t(`cap_${c.id}`)}</p>, c.id))}
          {tab === 'team' && <p className="text-white/55 text-xs">{t('teamNote')}</p>}
          {tab === 'team' && BUDDIES.map((b) => row(b.id, got.buddies.some((x) => x.id === b.id), kit.buddy === b.id, () => set({ ...kit, buddy: b.id }),
            <span className="inline-block w-6 h-6 rounded-full" style={{ background: b.shirt }} />, <p className="text-white font-bold text-sm">{b.name}</p>, b.id))}
          {tab === 'stickers' && row('none', true, kit.sticker === null, () => set({ ...kit, sticker: null }), '🚫', <p className="text-white font-bold text-sm">{t('noSticker')}</p>, 'none')}
          {tab === 'stickers' && STICKERS.map((s) => row(s.id, got.stickers.some((x) => x.id === s.id), kit.sticker === s.id, () => set({ ...kit, sticker: s.id }), s.emoji,
            <p className="text-white font-bold text-sm">{t('sticker')}</p>, s.id))}
        </div>
      </div>
    </div>
  );
}
