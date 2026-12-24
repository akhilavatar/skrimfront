/**
 * Vanik — sharing a scenario: the "My trading house" map card, a time-lapse
 * of your routes growing, and a "beat my score" link sent in a chat. Clips
 * and pictures stay on the phone until the player shares or saves them.
 */
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { PulseSendSheet } from '../PulseSheets';
import { setPendingVibeFile } from '../../lib/vibeHandoff';
import { beatLink, canMakeClips, houseCard, makeClip, saveFile, shareFile, type GameLog } from '../../lib/vanik/share';
import { inr, useVanikT } from '../../lib/vanik/i18n';
import { scoreFor, type State } from '../../lib/vanik/sim';

export function ShareVanik({ open, onClose, onOpenVibes, s, log, level, title, flag }: {
  open: boolean; onClose: () => void; onOpenVibes: () => void;
  s: State; log: GameLog; level: number | 'daily' | 'weekly'; title: string; flag?: string;
}) {
  const { t } = useVanikT();
  const [clip, setClip] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [card, setCard] = useState<File | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [chat, setChat] = useState(false);
  const urlRef = useRef<string | null>(null);
  const score = scoreFor(s);
  const fileBase = `vanik-${level}`;
  const link = beatLink(level, score);
  const shareText = t('beatText', { x: title, n: inr(score) });
  const names = (k: string) => t(k);

  useEffect(() => () => { if (urlRef.current) URL.revokeObjectURL(urlRef.current); }, []);
  if (!open) return null;

  const make = async () => {
    setNote(null); setProgress(0);
    try {
      const blob = await makeClip({ def: s.def, log, title, flag, names, seasonWord: (n) => t('season', { n, m: s.def.turns }), onProgress: setProgress });
      const f = new File([blob], `${fileBase}.${blob.type.includes('mp4') ? 'mp4' : 'webm'}`, { type: blob.type });
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = URL.createObjectURL(f);
      setClip(f);
    } catch { setNote(t('clipFailed')); } finally { setProgress(null); }
  };
  const makeCard = async () => {
    try {
      const blob = await houseCard({ s, title, house: t('myHouse'), flag, names, words: { towns: t('wTowns'), workshops: t('wWorkshops'), pratishtha: t('pratishtha') } });
      setCard(new File([blob], `${fileBase}.png`, { type: 'image/png' }));
    } catch { setNote(t('cardFailed')); }
  };
  const share = async (f: File) => { if (!(await shareFile(f, `${shareText} ${link}`))) { saveFile(f); setNote(t('savedInstead')); } };
  const toVibes = (f: File) => { setPendingVibeFile(f, `${shareText} ${link}`); onOpenVibes(); };
  const row = (f: File) => (
    <div className="grid grid-cols-3 gap-2 mt-3">
      <button onClick={() => void share(f)} className="py-2.5 rounded-xl bg-amber-400 text-black text-xs font-black">{t('share')}</button>
      <button onClick={() => toVibes(f)} className="py-2.5 rounded-xl bg-white/10 text-white text-xs font-bold">{t('postVibes')}</button>
      <button onClick={() => saveFile(f)} className="py-2.5 rounded-xl bg-white/10 text-white text-xs font-bold">{t('save')}</button>
    </div>
  );

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={t('share')} className="fixed inset-0 z-[400] bg-black/75 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full max-w-sm max-h-[88dvh] overflow-y-auto bg-[#2a1d12] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 pb-8" onClick={(e) => e.stopPropagation()}>
        <p className="text-white font-black text-lg">{t('shareTitle', { x: title })}</p>
        <button onClick={() => setChat(true)} className="w-full mt-4 py-3 rounded-2xl bg-amber-400 text-black text-sm font-black">💬 {t('sendBeat', { n: inr(score) })}</button>
        <p className="text-white/55 text-xs mt-1">{t('sendBeatLine')}</p>
        <div className="mt-3 rounded-2xl bg-white/5 border border-white/10 p-3">
          <p className="text-white font-bold text-sm">🖼️ {t('myHouse')}</p>
          <p className="text-white/55 text-xs">{t('houseCardLine')}</p>
          {card ? row(card) : <button onClick={() => void makeCard()} className="w-full mt-3 py-2.5 rounded-xl bg-white/10 text-white text-sm font-bold">{t('makeCard')}</button>}
        </div>
        <div className="mt-3 rounded-2xl bg-white/5 border border-white/10 p-3">
          <p className="text-white font-bold text-sm">🎞️ {t('timeLapse')}</p>
          <p className="text-white/55 text-xs">{t('timeLapseLine')}</p>
          {clip && urlRef.current ? (<><video src={urlRef.current} controls playsInline loop className="w-full mt-3 rounded-xl bg-black max-h-[40dvh]" />{row(clip)}</>)
            : progress !== null ? (
              <div className="mt-3">
                <div className="h-2 rounded-full bg-white/10 overflow-hidden"><div className="h-full bg-amber-400" style={{ width: `${Math.round(progress * 100)}%` }} /></div>
                <p className="text-white/60 text-xs mt-1">{t('makingClip')}</p>
              </div>
            ) : (
              <button disabled={!canMakeClips()} onClick={() => void make()} className="w-full mt-3 py-2.5 rounded-xl bg-white/10 text-white text-sm font-bold disabled:opacity-40">{canMakeClips() ? t('makeClip') : t('clipsNeedBrowser')}</button>
            )}
        </div>
        {note && <p role="status" className="text-amber-200 text-xs mt-3">{note}</p>}
        <button onClick={onClose} className="w-full mt-3 py-2.5 rounded-2xl text-white/70 text-sm font-bold">{t('close')}</button>
      </div>
      <PulseSendSheet
        isOpen={chat}
        onClose={() => setChat(false)}
        post={{ id: `vanik_${level}`, caption: shareText }}
        linkShare={{ url: link, message: `${shareText}\n${link}`, title: 'Vanik 🐂' }}
        onShareComplete={(_x: unknown, message?: string) => setNote(message || t('sent'))}
      />
    </div>,
    document.body,
  );
}
