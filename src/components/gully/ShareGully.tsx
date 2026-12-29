/**
 * Gully Cricket Super Over — sharing an over: send a link to a chat (a
 * "beat my score" link, or a group challenge with its board), a score card
 * picture with your best shot in it, and a clip of your best shot (round 10:
 * any hit, not only a six), for chats, Vibes and status. Pictures and
 * clips stay on the phone until the player shares them.
 */
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { PulseSendSheet } from '../PulseSheets';
import { setPendingVibeFile } from '../../lib/vibeHandoff';
import { saveFile, scoreCard, shareFile } from '../../lib/gully/share';
import { canMakeClips, clipLabel, makeShotClip, shotPicture } from '../../lib/gully/clip';
import { useGullyT } from '../../lib/gully/i18n';
import type { Outcome, OverDef } from '../../lib/gully/sim';
import type { KitLook } from '../../lib/gully/view';

export function ShareGully({ open, onClose, onOpenVibes, id, title, gully, stars, runs, score, balls, link, linkText, six }: {
  open: boolean; onClose: () => void; onOpenVibes: () => void;
  id: string; title: string; gully: string; stars: number; runs: number; score: number; balls: string[];
  /** the link to send (beat my score, or a group challenge) and the message with it */
  link: string; linkText: string;
  /** your best shot of the over, for the card's picture and the clip */
  six?: { over: OverDef; index: number; outcome: Outcome; look?: KitLook } | null;
}) {
  const { t } = useGullyT();
  const [card, setCard] = useState<File | null>(null);
  const [clip, setClip] = useState<File | null>(null);
  const [making, setMaking] = useState<number | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [chat, setChat] = useState(false);
  if (!open) return null;

  const makeCard = async () => {
    // the best shot's picture at the top of the card; the card still works without it
    let shot: HTMLCanvasElement | null = null;
    if (six) { try { shot = await shotPicture(six); } catch { shot = null; } }
    try { setCard(new File([await scoreCard({ title, gully, stars, score, balls, line: t('scoreLine', { r: runs }), shot, shotLabel: six ? clipLabel(six.outcome) : undefined })], `gully-cricket-${id}.png`, { type: 'image/png' })); }
    catch { setNote(t('cardFailed')); }
  };
  const makeClip = async () => {
    if (!six) return;
    setMaking(0);
    try {
      const b = await makeShotClip({ ...six, title, label: clipLabel(six.outcome), onProgress: (f) => setMaking(Math.round(f * 100)) });
      setClip(new File([b], `gully-${six.outcome.how === 'six' ? 'six' : 'shot'}-${id}.${b.type.includes('mp4') ? 'mp4' : 'webm'}`, { type: b.type }));
    } catch { setNote(t('clipFailed')); }
    setMaking(null);
  };
  const share = async (f: File) => { if (!(await shareFile(f, `${linkText} ${link}`))) { saveFile(f); setNote(t('savedInstead')); } };
  const actions = (f: File) => (
    <div className="grid grid-cols-3 gap-2 mt-3">
      <button onClick={() => void share(f)} className="py-2.5 rounded-xl bg-amber-300 text-black text-xs font-black">{t('share')}</button>
      <button onClick={() => { setPendingVibeFile(f, linkText); onOpenVibes(); }} className="py-2.5 rounded-xl bg-white/10 text-white text-xs font-bold">{t('postVibes')}</button>
      <button onClick={() => saveFile(f)} className="py-2.5 rounded-xl bg-white/10 text-white text-xs font-bold">{t('save')}</button>
    </div>
  );

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={t('share')} className="fixed inset-0 z-[400] bg-black/75 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full max-w-sm max-h-[88dvh] overflow-y-auto bg-[#1c1917] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 pb-8" onClick={(e) => e.stopPropagation()}>
        <p className="text-white font-black text-lg">{t('shareTitle')}</p>
        <p className="text-white/60 text-xs mt-1">{t('shareLine')}</p>
        <button onClick={() => setChat(true)} className="w-full mt-4 py-3 rounded-2xl bg-amber-300 text-black text-sm font-black">💬 {t('sendChat')}</button>
        <div className="mt-3 rounded-2xl bg-white/5 border border-white/10 p-3">
          <p className="text-white font-bold text-sm">🖼️ {t('scoreCard')}</p>
          {card ? actions(card) : <button onClick={() => void makeCard()} className="w-full mt-3 py-2.5 rounded-xl bg-white/10 text-white text-sm font-bold">{t('makeCard')}</button>}
        </div>
        {six && canMakeClips() && (
          <div className="mt-3 rounded-2xl bg-white/5 border border-white/10 p-3">
            <p className="text-white font-bold text-sm">🎬 {t(six.outcome.how === 'six' ? 'sixClip' : 'shotClip')}</p>
            {clip ? actions(clip)
              : making !== null ? <p className="text-white/70 text-xs mt-3">{t('making', { n: making })}</p>
              : <button onClick={() => void makeClip()} className="w-full mt-3 py-2.5 rounded-xl bg-white/10 text-white text-sm font-bold">{t('makeClip')}</button>}
          </div>
        )}
        {note && <p role="status" className="text-amber-200 text-xs mt-3">{note}</p>}
        <button onClick={onClose} className="w-full mt-3 py-2.5 rounded-2xl text-white/70 text-sm font-bold">{t('close')}</button>
      </div>
      <PulseSendSheet
        isOpen={chat}
        onClose={() => setChat(false)}
        post={{ id: `gully_${id}`, caption: linkText }}
        linkShare={{ url: link, message: `${linkText}\n${link}`, title: 'Gully Cricket Super Over 🏏' }}
        onShareComplete={(_x: unknown, message?: string) => { setChat(false); setNote(message || t('sent')); }}
      />
    </div>,
    document.body,
  );
}
