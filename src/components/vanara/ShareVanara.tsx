/**
 * Vanara Veer — sharing a finished level: a 15-second replay clip made on
 * the phone, a score card picture, or a message in a chat. Clips and pictures
 * stay on the phone until the player shares or saves them.
 */
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { PulseSendSheet } from '../PulseSheets';
import { canMakeClips, makeClip, saveFile, scoreCard, shareFile, vanaraLink } from '../../lib/vanara/clip';
import { setPendingVibeFile } from '../../lib/vibeHandoff';
import type { Input, Level, Loadout } from '../../lib/vanara/engine';
import { useVanaraT } from '../../lib/vanara/i18n';

export function ShareVanara({ open, onClose, onOpenVibes, level, levelNo, kingdomName, inputs, loadout, stars, line, score, shareText }: {
  open: boolean; onClose: () => void; onOpenVibes: () => void;
  level: Level; levelNo: number; kingdomName: string; inputs: Input[]; loadout: Loadout;
  stars: number; line: string; score: string; shareText: string;
}) {
  const { t } = useVanaraT();
  const [clip, setClip] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [card, setCard] = useState<File | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const urlRef = useRef<string | null>(null);
  const title = levelNo > 0 ? `${t('level')} ${levelNo.toLocaleString('en-IN')}` : levelNo === -1 ? 'Hafte ki Daud' : 'Aaj ka Van';
  const fileBase = `vanara-veer-${levelNo > 0 ? levelNo : levelNo === -1 ? 'speed' : 'daily'}`;
  const link = vanaraLink(levelNo);

  useEffect(() => () => { if (urlRef.current) URL.revokeObjectURL(urlRef.current); }, []);
  if (!open) return null;

  const make = async () => {
    setNote(null); setProgress(0);
    try {
      const blob = await makeClip({ level, inputs, loadout, title, onProgress: setProgress });
      const f = new File([blob], `${fileBase}.${blob.type.includes('mp4') ? 'mp4' : 'webm'}`, { type: blob.type });
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = URL.createObjectURL(f);
      setClip(f);
    } catch { setNote(t('clipFailed')); } finally { setProgress(null); }
  };
  const makeCard = async () => {
    try { setCard(new File([await scoreCard({ title, kingdom: kingdomName, stars, line, score })], `${fileBase}.png`, { type: 'image/png' })); }
    catch { setNote(t('cardFailed')); }
  };
  const share = async (f: File) => { if (!(await shareFile(f, `${shareText} ${link}`))) { saveFile(f); setNote(t('savedInstead')); } };
  const toVibes = (f: File) => { setPendingVibeFile(f, shareText); onOpenVibes(); };
  const row = (f: File) => (
    <div className="grid grid-cols-3 gap-2 mt-3">
      <button onClick={() => void share(f)} className="py-2.5 rounded-xl bg-emerald-400 text-black text-xs font-black">{t('share')}</button>
      <button onClick={() => toVibes(f)} className="py-2.5 rounded-xl bg-white/10 text-white text-xs font-bold">{t('postVibes')}</button>
      <button onClick={() => saveFile(f)} className="py-2.5 rounded-xl bg-white/10 text-white text-xs font-bold">{t('save')}</button>
    </div>
  );

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={t('share')} className="fixed inset-0 z-[400] bg-black/75 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full max-w-sm max-h-[88dvh] overflow-y-auto bg-[#0F0F17] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 pb-8" onClick={(e) => e.stopPropagation()}>
        <p className="text-white font-black text-lg">{t('shareTitle', { x: title })}</p>
        <div className="mt-4 rounded-2xl bg-white/5 border border-white/10 p-3">
          <p className="text-white font-bold text-sm">{t('replayClip')}</p>
          <p className="text-white/55 text-xs">{t('clipLine')}</p>
          {clip && urlRef.current ? (<><video src={urlRef.current} controls playsInline loop className="w-full mt-3 rounded-xl bg-black max-h-[40dvh]" />{row(clip)}</>)
            : progress !== null ? (
              <div className="mt-3">
                <div className="h-2 rounded-full bg-white/10 overflow-hidden"><div className="h-full bg-emerald-400" style={{ width: `${Math.round(progress * 100)}%` }} /></div>
                <p className="text-white/60 text-xs mt-1">{t('makingClip')}</p>
              </div>
            ) : (
              <button disabled={!canMakeClips()} onClick={() => void make()} className="w-full mt-3 py-2.5 rounded-xl bg-emerald-400 text-black text-sm font-black disabled:opacity-40">{canMakeClips() ? t('makeClip') : t('clipsNeedBrowser')}</button>
            )}
        </div>
        <div className="mt-3 rounded-2xl bg-white/5 border border-white/10 p-3">
          <p className="text-white font-bold text-sm">{t('scoreCard')}</p>
          {card ? row(card) : <button onClick={() => void makeCard()} className="w-full mt-3 py-2.5 rounded-xl bg-white/10 text-white text-sm font-bold">{t('makeCard')}</button>}
        </div>
        <button onClick={() => setChatOpen(true)} className="w-full mt-3 py-3 rounded-2xl bg-white/10 text-white text-sm font-bold">{t('sendChat')}</button>
        {note && <p role="status" className="text-amber-200 text-xs mt-3">{note}</p>}
        <button onClick={onClose} className="w-full mt-3 py-2.5 rounded-2xl text-white/70 text-sm font-bold">{t('close')}</button>
      </div>
      <PulseSendSheet
        isOpen={chatOpen}
        onClose={() => setChatOpen(false)}
        post={{ id: `vanara_${levelNo}`, caption: shareText }}
        linkShare={{ url: link, message: `${shareText}\n${link}`, title: 'Share Vanara Veer 🐒' }}
        onShareComplete={(_x: unknown, message?: string) => setNote(message || t('sent'))}
      />
    </div>,
    document.body,
  );
}
