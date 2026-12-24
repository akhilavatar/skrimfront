/**
 * Mitti — sharing a season: a time-lapse clip made on the phone, a farm
 * card picture, a message in a chat, seed gifts for friends from the family
 * seed bank (taken out of the bank once the message is sent), and the pot challenge (grow a real plant, post it on Vibes).
 * Clips and pictures stay on the phone until the player shares or saves them.
 */
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { PulseSendSheet } from '../PulseSheets';
import { setPendingVibeFile } from '../../lib/vibeHandoff';
import { canMakeClips, farmCard, GIFT_MAX, giftLink, makeClip, mittiLink, newGiftId, saveFile, shareFile, type SeasonLog } from '../../lib/mitti/share';
import { loadBank, withdrawSeeds } from '../../lib/mitti/seedbank';
import { CROPS } from '../../lib/mitti/crops';
import { cropName } from '../../lib/mitti/names';
import { useMittiT } from '../../lib/mitti/i18n';
import type { SeasonDef } from '../../lib/mitti/sim';

export function ShareMitti({ open, onClose, onOpenVibes, season, seasonNo, special, log, title, farm, stars, harvest, soilA, soilB, earned }: {
  open: boolean; onClose: () => void; onOpenVibes: () => void;
  season: SeasonDef; seasonNo: number; special?: 'daily' | 'weekly' | 'free'; log: SeasonLog;
  title: string; farm: string; stars: number; harvest: Record<string, number>; soilA: number; soilB: number; earned: number;
}) {
  const { t } = useMittiT();
  const [clip, setClip] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [card, setCard] = useState<File | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [chat, setChat] = useState<{ url: string; text: string; gift?: { crop: string; n: number } } | null>(null);
  const [bank, setBank] = useState(loadBank);
  const [giftCrop, setGiftCrop] = useState<string>('');
  const urlRef = useRef<string | null>(null);
  const fileBase = `mitti-${special ?? seasonNo}`;
  const link = mittiLink(seasonNo, special);
  const shareText = t('shareSeason', { x: title, soil: soilB });

  useEffect(() => () => { if (urlRef.current) URL.revokeObjectURL(urlRef.current); }, []);
  useEffect(() => { if (open) setBank(loadBank()); }, [open]);
  if (!open) return null;

  const make = async () => {
    setNote(null); setProgress(0);
    try {
      const blob = await makeClip({ season, log, title, onProgress: setProgress });
      const f = new File([blob], `${fileBase}.${blob.type.includes('mp4') ? 'mp4' : 'webm'}`, { type: blob.type });
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = URL.createObjectURL(f);
      setClip(f);
    } catch { setNote(t('clipFailed')); } finally { setProgress(null); }
  };
  const makeCard = async () => {
    try { setCard(new File([await farmCard({ title, farm, stars, harvest, soilA, soilB, earned })], `${fileBase}.png`, { type: 'image/png' })); }
    catch { setNote(t('cardFailed')); }
  };
  const share = async (f: File, text = shareText) => { if (!(await shareFile(f, `${text} ${link}`))) { saveFile(f); setNote(t('savedInstead')); } };
  const toVibes = (f: File, caption = shareText) => { setPendingVibeFile(f, caption); onOpenVibes(); };
  const row = (f: File) => (
    <div className="grid grid-cols-3 gap-2 mt-3">
      <button onClick={() => void share(f)} className="py-2.5 rounded-xl bg-lime-400 text-black text-xs font-black">{t('share')}</button>
      <button onClick={() => toVibes(f)} className="py-2.5 rounded-xl bg-white/10 text-white text-xs font-bold">{t('postVibes')}</button>
      <button onClick={() => saveFile(f)} className="py-2.5 rounded-xl bg-white/10 text-white text-xs font-bold">{t('save')}</button>
    </div>
  );
  const giftable = Object.entries(bank).filter(([id, n]) => CROPS[id] && n > 0);
  const crop = giftable.some(([id]) => id === giftCrop) ? giftCrop : giftable[0]?.[0] ?? '';
  const giveSeeds = () => {
    const have = bank[crop] ?? 0; if (!crop || have <= 0) return;
    const n = Math.min(GIFT_MAX, have);
    const url = giftLink({ crop, n, id: newGiftId() });
    setChat({ url, text: t('giftText', { n, crop: cropName(t, crop) }), gift: { crop, n } });
  };
  const potChallenge = async () => {
    const f = card ?? new File([await farmCard({ title, farm, stars, harvest, soilA, soilB, earned })], `${fileBase}.png`, { type: 'image/png' });
    toVibes(f, t('potCaption'));
  };

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={t('share')} className="fixed inset-0 z-[400] bg-black/75 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full max-w-sm max-h-[88dvh] overflow-y-auto bg-[#14110b] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 pb-8" onClick={(e) => e.stopPropagation()}>
        <p className="text-white font-black text-lg">{t('shareTitle', { x: title })}</p>
        <div className="mt-4 rounded-2xl bg-white/5 border border-white/10 p-3">
          <p className="text-white font-bold text-sm">🎞️ {t('timeLapse')}</p>
          <p className="text-white/55 text-xs">{t('timeLapseLine')}</p>
          {clip && urlRef.current ? (<><video src={urlRef.current} controls playsInline loop className="w-full mt-3 rounded-xl bg-black max-h-[40dvh]" />{row(clip)}</>)
            : progress !== null ? (
              <div className="mt-3">
                <div className="h-2 rounded-full bg-white/10 overflow-hidden"><div className="h-full bg-lime-400" style={{ width: `${Math.round(progress * 100)}%` }} /></div>
                <p className="text-white/60 text-xs mt-1">{t('makingClip')}</p>
              </div>
            ) : (
              <button disabled={!canMakeClips()} onClick={() => void make()} className="w-full mt-3 py-2.5 rounded-xl bg-lime-400 text-black text-sm font-black disabled:opacity-40">{canMakeClips() ? t('makeClip') : t('clipsNeedBrowser')}</button>
            )}
        </div>
        <div className="mt-3 rounded-2xl bg-white/5 border border-white/10 p-3">
          <p className="text-white font-bold text-sm">🖼️ {t('farmCard')}</p>
          {card ? row(card) : <button onClick={() => void makeCard()} className="w-full mt-3 py-2.5 rounded-xl bg-white/10 text-white text-sm font-bold">{t('makeCard')}</button>}
        </div>
        <button onClick={() => setChat({ url: link, text: shareText })} className="w-full mt-3 py-3 rounded-2xl bg-white/10 text-white text-sm font-bold">💬 {t('sendChat')}</button>
        <div className="mt-3 rounded-2xl bg-white/5 border border-white/10 p-3">
          <p className="text-white font-bold text-sm">🫘 {t('giftSeeds')}</p>
          <p className="text-white/55 text-xs">{t('giftSeedsLine', { n: GIFT_MAX })}</p>
          {giftable.length ? (
            <>
              <div className="flex gap-2 overflow-x-auto mt-2" role="radiogroup">
                {giftable.map(([id, n]) => <button key={id} role="radio" aria-checked={crop === id} onClick={() => setGiftCrop(id)} className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-black ${crop === id ? 'bg-lime-400 text-black' : 'bg-white/10 text-white'}`}>{cropName(t, id)} · {n}</button>)}
              </div>
              <button onClick={giveSeeds} className="w-full mt-2 py-2.5 rounded-xl bg-white/10 text-white text-sm font-bold">{t('sendSeeds', { n: Math.min(GIFT_MAX, bank[crop] ?? 0), crop: cropName(t, crop) })}</button>
            </>
          ) : <p className="text-white/60 text-xs mt-2">{t('seedBankEmpty')}</p>}
        </div>
        <div className="mt-3 rounded-2xl bg-white/5 border border-white/10 p-3">
          <p className="text-white font-bold text-sm">🪴 {t('potChallenge')}</p>
          <p className="text-white/55 text-xs">{t('potChallengeLine')}</p>
          <button onClick={() => void potChallenge()} className="w-full mt-2 py-2.5 rounded-xl bg-white/10 text-white text-sm font-bold">{t('potChallengeGo')}</button>
        </div>
        {note && <p role="status" className="text-amber-200 text-xs mt-3">{note}</p>}
        <button onClick={onClose} className="w-full mt-3 py-2.5 rounded-2xl text-white/70 text-sm font-bold">{t('close')}</button>
      </div>
      <PulseSendSheet
        isOpen={!!chat}
        onClose={() => setChat(null)}
        post={{ id: `mitti_${special ?? seasonNo}`, caption: chat?.text ?? shareText }}
        linkShare={{ url: chat?.url ?? link, message: `${chat?.text ?? shareText}\n${chat?.url ?? link}`, title: 'Share Mitti 🌱' }}
        onShareComplete={(_x: unknown, message?: string) => { if (chat?.gift) setBank(withdrawSeeds({ [chat.gift.crop]: chat.gift.n })); setNote(message || t('sent')); }}
      />
    </div>,
    document.body,
  );
}
