/**
 * UPI Scam Buster — round 9: the album of tricks and the things shield points get.
 * - Album: a card for every trick you have caught (gold after 10 in a row with
 *   no mistake); tricks not caught yet show as "?" with their world.
 * - Things: phone cases and desk items for the room picture, paid with shield
 *   points (play points from catches, not SkrimChat coins, never real money).
 */
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useScamT } from '../../lib/scam/i18n';
import { allTricks, getThing, GOLD_AFTER, loadAlbum, loadThings, pointsLeft, rankFor, THINGS, totalCaught, wearThing } from '../../lib/scam/album';
import { WORLDS } from '../../lib/scam/theme';
import type { Kind } from '../../lib/scam/content';

const KIND_ICON: Record<Kind, string> = { sms: '💬', chat: '📨', collect: '💸', qr: '🔳', call: '📞', kyc: '🪪', job: '💼', prize: '🎁', courier: '📦', family: '👪' };
const PROP_ICON: Record<string, string> = { plant: '🪴', cup: '☕', lamp: '💡', diya: '🪔', jars: '🫙' };

export function AlbumSheet({ onClose }: { onClose: () => void }) {
  const { t } = useScamT();
  const [tab, setTab] = useState<'album' | 'things'>('album');
  const [album] = useState(loadAlbum);
  const [things, setThings] = useState(loadThings);
  const [points, setPoints] = useState(pointsLeft);
  const [note, setNote] = useState<string | null>(null);
  const tricks = allTricks();
  const caught = totalCaught(album);
  const rank = rankFor(caught);
  const have = tricks.filter((x) => album[x.p.id]?.caught).length;
  const gold = tricks.filter((x) => album[x.p.id]?.gold).length;

  const buy = (id: string) => {
    if (getThing(id)) { setThings(loadThings()); setPoints(pointsLeft()); setNote(null); }
    else setNote(t('notEnough'));
  };
  const wear = (kind: 'case' | 'desk', id: string | null) => { wearThing(kind, id); setThings(loadThings()); };

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={t('album')} className="fixed inset-0 z-[300] bg-black/70 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full max-w-md max-h-[90dvh] flex flex-col bg-[#0f1a24] border border-white/10 rounded-t-3xl sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="p-5 pb-3 shrink-0">
          <p className="text-white font-black text-lg">🛡 {t(rank.key)}</p>
          <p className="text-white/60 text-xs">{rank.toNext !== null ? t('rankNext', { n: rank.toNext }) : t('rankTop')} · {t('caughtTotal', { n: caught })}</p>
          <div className="flex gap-2 mt-3" role="tablist">
            {(['album', 'things'] as const).map((k) => (
              <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
                className={`flex-1 py-2 rounded-xl text-sm font-bold border ${tab === k ? 'bg-sky-300 text-black border-sky-300' : 'bg-white/5 text-white border-white/10'}`}>{t(k)}</button>
            ))}
          </div>
        </div>
        <div className="min-h-0 overflow-y-auto overscroll-contain px-5 pb-4">
          {tab === 'album' ? (
            <>
              <p className="text-white/60 text-xs mb-2">{t('albumLine', { n: have, m: tricks.length, g: gold, k: GOLD_AFTER })}</p>
              <div className="grid grid-cols-3 gap-2">
                {tricks.map(({ world, p }) => {
                  const c = album[p.id];
                  const w = WORLDS[world - 1];
                  return (
                    <div key={p.id} className={`rounded-xl p-2 min-h-[92px] flex flex-col border-2 ${c?.gold ? 'border-amber-300' : c?.caught ? 'border-white/30' : 'border-white/5'}`}
                      style={{ background: c?.caught ? `linear-gradient(160deg, ${w.wall[0]}, ${w.wall[1]})` : 'rgba(255,255,255,0.03)' }}>
                      <span className="text-2xl" aria-hidden="true">{c?.caught ? KIND_ICON[p.kind] : '❔'}</span>
                      <span className="text-white text-[11px] font-bold leading-tight mt-1">{c?.caught ? p.title : t(`world_${world}`)}</span>
                      {c?.caught ? <span className="text-amber-200 text-[10px] mt-auto">{c.gold ? `🏆 ${t('gold')}` : `${c.run}/${GOLD_AFTER}`}</span> : null}
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              <p className="text-white/60 text-xs mb-2">{t('pointsLine', { n: points })}</p>
              {(['case', 'desk'] as const).map((kind) => (
                <div key={kind} className="mb-3">
                  <p className="text-white font-black text-sm mb-1.5">{t(kind === 'case' ? 'cases' : 'deskItems')}</p>
                  <div className="grid grid-cols-3 gap-2">
                    <button onClick={() => wear(kind, null)} aria-pressed={(kind === 'case' ? things.caseId : things.deskId) === null}
                      className={`rounded-xl p-2 h-20 text-white text-[11px] font-bold border-2 ${(kind === 'case' ? things.caseId : things.deskId) === null ? 'border-white' : 'border-white/10'} bg-white/5`}>{t('none')}</button>
                    {THINGS.filter((x) => x.kind === kind).map((th) => {
                      const own = things.own.includes(th.id), on = (kind === 'case' ? things.caseId : things.deskId) === th.id;
                      return (
                        <button key={th.id} onClick={() => (own ? wear(kind, th.id) : buy(th.id))} aria-pressed={on}
                          className={`rounded-xl p-2 h-20 flex flex-col items-center justify-center border-2 ${on ? 'border-white' : 'border-white/10'} bg-white/5`}>
                          {th.color ? <span className="w-6 h-10 rounded-md border border-white/30" style={{ background: th.color }} aria-hidden="true" /> : <span className="text-2xl" aria-hidden="true">{PROP_ICON[th.prop ?? ''] ?? '✨'}</span>}
                          <span className="text-white text-[10px] font-bold mt-1">{t(th.id)}</span>
                          <span className="text-amber-200 text-[10px]">{own ? (on ? t('inUse') : t('use')) : `🛡 ${th.cost}`}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
              {note && <p role="status" className="text-amber-200 text-xs">{note}</p>}
              <p className="text-white/45 text-[11px] mt-2">{t('pointsNote')}</p>
            </>
          )}
        </div>
        <div className="p-4 pt-2 shrink-0">
          <button onClick={onClose} className="w-full py-2.5 rounded-2xl bg-white/10 text-white text-sm font-bold">{t('close')}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
