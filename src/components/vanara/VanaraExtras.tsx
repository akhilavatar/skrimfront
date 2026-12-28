/**
 * Vanara Veer — the sheets for round 10: Van Kosh (the album of calmed
 * creatures), Veer's outfits (bought with fruit, play money only) and the
 * friends board of a level (you and the people you follow).
 */
import { useState } from 'react';
import { useVanaraT } from '../../lib/vanara/i18n';
import { albumPages, ALBUM_NAMES, buyOutfit, loadKeep, OUTFITS, saveKeep, wearOutfit, type Keep } from '../../lib/vanara/retention';
import { KINGDOMS } from '../../lib/vanara/theme';
import type { VanaraFriendEntry } from '../../lib/gamesApi';
import { FruitIcon } from './FruitIcon';

function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: React.ReactNode }) {
  const { t } = useVanaraT();
  return (
    <div role="dialog" aria-modal="true" aria-label={label} className="fixed inset-0 z-[400] bg-black/75 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full max-w-md max-h-[85dvh] overflow-y-auto bg-[#0F0F17] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5" onClick={(e) => e.stopPropagation()}>
        {children}
        <button onClick={onClose} className="w-full mt-4 py-3 rounded-2xl bg-white/10 text-white font-bold">{t('close')}</button>
      </div>
    </div>
  );
}

/** Van Kosh: every creature of every kingdom; the ones you have calmed show their name and how often. */
export function AlbumSheet({ onClose }: { onClose: () => void }) {
  const { t } = useVanaraT();
  const keep = loadKeep();
  const total = Object.keys(ALBUM_NAMES).length, got = Object.keys(ALBUM_NAMES).filter((k) => (keep.album[k] ?? 0) > 0).length;
  return (
    <Sheet label={t('album')} onClose={onClose}>
      <p className="text-white font-black text-lg">📖 {t('album')}</p>
      <p className="text-white/55 text-xs mb-3">{t('albumLine', { n: got, t: total })}</p>
      {albumPages().map((p) => (
        <div key={p.kingdom} className="mb-3">
          <p className="text-white/70 text-xs font-black mb-1">{KINGDOMS[p.kingdom - 1].emoji} {KINGDOMS[p.kingdom - 1].name}</p>
          <div className="grid grid-cols-4 gap-2">
            {p.kinds.map((k) => {
              const n = keep.album[k] ?? 0;
              const [name, emoji] = ALBUM_NAMES[k] ?? [k, '❓'];
              return (
                <div key={k} className={`rounded-2xl p-2 text-center border ${n ? 'bg-emerald-400/10 border-emerald-300/30' : 'bg-white/[0.03] border-white/5'}`}>
                  <p className="text-2xl" aria-hidden="true">{n ? emoji : '❔'}</p>
                  <p className={`text-[10px] font-bold leading-tight ${n ? 'text-white' : 'text-white/35'}`}>{n ? name : t('notYet')}</p>
                  {n > 0 && <p className="text-[10px] text-emerald-300 font-black">💚 {n}</p>}
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </Sheet>
  );
}

/** Veer's outfits: buy with fruit, wear any you own. */
export function OutfitSheet({ onClose, onChange }: { onClose: () => void; onChange?: () => void }) {
  const { t } = useVanaraT();
  const [keep, setKeep] = useState<Keep>(loadKeep);
  const act = (fn: (k: Keep) => boolean) => { const k = loadKeep(); if (fn(k)) { saveKeep(k); setKeep(k); onChange?.(); } };
  return (
    <Sheet label={t('outfits')} onClose={onClose}>
      <p className="text-white font-black text-lg">👕 {t('outfits')}</p>
      <p className="text-white/55 text-xs mb-3">{t('fruitStore', { n: keep.fruit })} · {t('playMoney')}</p>
      <div className="grid grid-cols-2 gap-2">
        {OUTFITS.map((o) => {
          const owned = keep.outfits.owned.includes(o.id), on = keep.outfits.on === o.id;
          return (
            <div key={o.id} className={`rounded-2xl p-3 border ${on ? 'border-emerald-300 bg-emerald-400/10' : 'border-white/10 bg-white/5'}`}>
              <div className="flex items-center gap-2 mb-2">
                <span className="w-6 h-6 rounded-full border-2 border-black/40" style={{ background: o.band }} aria-hidden="true" />
                {o.scarf && <span className="w-4 h-4 rounded-full" style={{ background: o.scarf }} aria-hidden="true" />}
                <span className="text-white text-sm font-black">{o.name}</span>
              </div>
              {on ? <p className="text-emerald-300 text-xs font-black">{t('wearing')}</p>
                : owned ? <button onClick={() => act((k) => wearOutfit(k, o.id))} className="w-full py-1.5 rounded-xl bg-white/10 text-white text-xs font-black">{t('wear')}</button>
                  : <button onClick={() => act((k) => buyOutfit(k, o.id))} disabled={keep.fruit < o.price} className="w-full py-1.5 rounded-xl bg-amber-400 text-black text-xs font-black disabled:opacity-40">{t('buyFor', { n: o.price })}</button>}
            </div>
          );
        })}
      </div>
    </Sheet>
  );
}

/** You and the people you follow on one level, each person's best. */
export function FriendsBoard({ rows, onClose, kingdom }: { rows: VanaraFriendEntry[] | null; onClose: () => void; kingdom: number }) {
  const { t } = useVanaraT();
  return (
    <Sheet label={t('friendsBoard')} onClose={onClose}>
      <p className="text-white font-black text-lg">👥 {t('friendsBoard')}</p>
      <p className="text-white/55 text-xs mb-3">{t('friendsLine')}</p>
      {rows === null ? <p className="text-white/60 text-sm py-6 text-center">{t('loading')}</p>
        : rows.length <= 1 ? <p className="text-white/60 text-sm py-6 text-center">{t('friendsEmpty')}</p>
          : rows.map((e) => (
            <div key={`${e.rank}-${e.username}`} className={`flex items-center gap-3 py-2 px-2 rounded-xl ${e.isMe ? 'bg-emerald-400/15' : ''}`}>
              <span className="w-7 text-right text-white/60 text-sm font-bold">{e.rank}</span>
              <span className="flex-1 text-white text-sm truncate">{e.isMe ? t('you') : (e.displayName || e.username || 'Player')}</span>
              <span className="text-emerald-300 text-sm font-black">{e.score.toLocaleString('en-IN')}</span>
            </div>
          ))}
      <p className="text-white/40 text-[11px] mt-2"><FruitIcon kingdom={kingdom} size={12} /> {t('friendsHow')}</p>
    </Sheet>
  );
}
