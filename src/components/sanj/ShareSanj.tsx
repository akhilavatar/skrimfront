/**
 * Sanjeevani — sharing a mission: send a "beat my score" link to a chat, make
 * a rescue story card, make a replay clip of the mission's end, and send a
 * supply gift for a friend's camp. Pictures and clips stay on the phone until
 * the player shares them. None of this pays coins.
 */
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { PulseSendSheet } from '../PulseSheets';
import { setPendingVibeFile } from '../../lib/vibeHandoff';
import { giftsLeft, makeGift, rescueCard, saveFile, shareFile } from '../../lib/sanj/share';
import { canMakeClips, makeMissionClip } from '../../lib/sanj/clip';
import type { Input, LevelDef } from '../../lib/sanj/engine';

export function ShareSanj({ onClose, onOpenVibes, id, mission, place, rescued, stars, score, link, linkText, replay, t }: {
  onClose: () => void; onOpenVibes: () => void;
  id: string; mission: string; place: string; rescued: number; stars: number; score: number;
  link: string; linkText: string;
  /** the mission to replay for the clip (not for the daily outbreak, which is replayed on the server) */
  replay?: { level: LevelDef; inputs: Input[]; label: string } | null;
  t: (k: string, v?: Record<string, string | number>) => string;
}) {
  const [card, setCard] = useState<File | null>(null);
  const [clip, setClip] = useState<File | null>(null);
  const [making, setMaking] = useState<number | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [chat, setChat] = useState<null | { url: string; text: string; id: string }>(null);
  const [gifts, setGifts] = useState(giftsLeft);

  const makeCard = async () => {
    try { setCard(new File([await rescueCard({ title: t('title'), mission, place, rescued, stars, score, line: t('beatMe'), lines: { people: t('cardPeople'), score: t('cardScore') } })], `sanjeevani-${id}.png`, { type: 'image/png' })); }
    catch { setNote(t('cardFailed')); }
  };
  const makeClip = async () => {
    if (!replay) return;
    setMaking(0);
    try {
      const b = await makeMissionClip({ ...replay, title: mission, onProgress: (f) => setMaking(Math.round(f * 100)) });
      setClip(new File([b], `sanjeevani-${id}.${b.type.includes('mp4') ? 'mp4' : 'webm'}`, { type: b.type }));
    } catch { setNote(t('clipFailed')); }
    setMaking(null);
  };
  const gift = () => {
    const url = makeGift();
    setGifts(giftsLeft());
    if (!url) { setNote(t('giftNoneLeft')); return; }
    setChat({ url, text: t('giftText'), id: `sanj_gift_${Date.now()}` });
  };
  const share = async (f: File) => { if (!(await shareFile(f, `${linkText} ${link}`))) { saveFile(f); setNote(t('savedInstead')); } };
  const actions = (f: File) => (
    <div className="grid grid-cols-3 gap-2 mt-3">
      <button onClick={() => void share(f)} className="py-2.5 rounded-xl bg-lime-300 text-black text-xs font-black">{t('share')}</button>
      <button onClick={() => { setPendingVibeFile(f, linkText); onOpenVibes(); }} className="py-2.5 rounded-xl bg-white/10 text-white text-xs font-bold">{t('postVibes')}</button>
      <button onClick={() => saveFile(f)} className="py-2.5 rounded-xl bg-white/10 text-white text-xs font-bold">{t('save')}</button>
    </div>
  );
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={t('share')} className="fixed inset-0 z-[400] bg-black/75 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full max-w-sm max-h-[88dvh] overflow-y-auto bg-[#111a14] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 pb-8" onClick={(e) => e.stopPropagation()}>
        <p className="text-white font-black text-lg">{t('shareTitle')}</p>
        <p className="text-white/60 text-xs mt-1">{t('shareLine')}</p>
        <button onClick={() => setChat({ url: link, text: linkText, id: `sanj_${id}` })} className="w-full mt-4 py-3 rounded-2xl bg-lime-300 text-black text-sm font-black">💬 {t('sendChat')}</button>
        <div className="mt-3 rounded-2xl bg-white/5 border border-white/10 p-3">
          <p className="text-white font-bold text-sm">🖼️ {t('rescueCard')}</p>
          {card ? actions(card) : <button onClick={() => void makeCard()} className="w-full mt-3 py-2.5 rounded-xl bg-white/10 text-white text-sm font-bold">{t('makeCard')}</button>}
        </div>
        {replay && canMakeClips() && (
          <div className="mt-3 rounded-2xl bg-white/5 border border-white/10 p-3">
            <p className="text-white font-bold text-sm">🎬 {t('replayClip')}</p>
            {clip ? actions(clip)
              : making !== null ? <p className="text-white/70 text-xs mt-3">{t('making', { n: making })}</p>
              : <button onClick={() => void makeClip()} className="w-full mt-3 py-2.5 rounded-xl bg-white/10 text-white text-sm font-bold">{t('makeClip')}</button>}
          </div>
        )}
        <div className="mt-3 rounded-2xl bg-white/5 border border-white/10 p-3">
          <p className="text-white font-bold text-sm">📦 {t('giftTitle')}</p>
          <p className="text-white/55 text-[11px] mt-0.5">{t('giftLine', { n: gifts })}</p>
          <button disabled={gifts <= 0} onClick={gift} className="w-full mt-3 py-2.5 rounded-xl bg-white/10 text-white text-sm font-bold disabled:opacity-40">{t('giftSend')}</button>
        </div>
        {note && <p role="status" className="text-lime-200 text-xs mt-3">{note}</p>}
        <button onClick={onClose} className="w-full mt-3 py-2.5 rounded-2xl text-white/70 text-sm font-bold">{t('close')}</button>
      </div>
      <PulseSendSheet
        isOpen={!!chat}
        onClose={() => setChat(null)}
        post={{ id: chat?.id ?? `sanj_${id}`, caption: chat?.text ?? linkText }}
        linkShare={{ url: chat?.url ?? link, message: `${chat?.text ?? linkText}\n${chat?.url ?? link}`, title: 'Sanjeevani 🌿' }}
        onShareComplete={(_x: unknown, message?: string) => { setChat(null); setNote(message || t('sent')); }}
      />
    </div>,
    document.body,
  );
}
