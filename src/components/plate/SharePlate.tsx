/**
 * Shaadi Plate Stack — sharing a plate: send a link to a chat (a "Can you
 * carry this plate?" link, or a group challenge with its board), a score
 * card picture, and a clip of your walk to the table (your tower, or your
 * best collapse), for chats, Vibes and status. Pictures and clips stay on
 * the phone until the player shares them.
 */
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { PulseSendSheet } from '../PulseSheets';
import { setPendingVibeFile } from '../../lib/vibeHandoff';
import { saveFile, scoreCard, shareFile } from '../../lib/plate/share';
import { canMakeClips, makePlateClip } from '../../lib/plate/clip';
import { usePlateT } from '../../lib/plate/i18n';
import type { Input, PlateDef } from '../../lib/plate/sim';
import type { RenderOptions } from '../../lib/plate/render3d';

export function SharePlate({ open, onClose, onOpenVibes, id, title, line, sub, stars, score, tower, link, linkText, run, look }: {
  open: boolean; onClose: () => void; onOpenVibes: () => void;
  id: string; title: string; line: string; sub: string; stars: number; score: number;
  /** the dishes' colours, bottom up, for the card */
  tower: string[];
  link: string; linkText: string;
  /** the plate and your recorded taps, for the clip */
  run: { plate: PlateDef; inputs: Input[]; collapsed: boolean } | null;
  look?: RenderOptions['outfit'];
}) {
  const { t } = usePlateT();
  const [card, setCard] = useState<File | null>(null);
  const [clip, setClip] = useState<File | null>(null);
  const [making, setMaking] = useState<number | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [chat, setChat] = useState(false);
  if (!open) return null;

  const makeCard = async () => {
    try { setCard(new File([await scoreCard({ title, line, sub, stars, score, tower })], `shaadi-plate-${id}.png`, { type: 'image/png' })); }
    catch { setNote(t('cardFailed')); }
  };
  const makeClip = async () => {
    if (!run) return;
    setMaking(0);
    try {
      const b = await makePlateClip({ plate: run.plate, inputs: run.inputs, title, look, label: run.collapsed ? t('clipCollapse') : t('clipTower'), onProgress: (f) => setMaking(Math.round(f * 100)) });
      setClip(new File([b], `shaadi-plate-${id}.${b.type.includes('mp4') ? 'mp4' : 'webm'}`, { type: b.type }));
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
        {run && canMakeClips() && (
          <div className="mt-3 rounded-2xl bg-white/5 border border-white/10 p-3">
            <p className="text-white font-bold text-sm">🎬 {run.collapsed ? t('clipCollapseTitle') : t('clipTowerTitle')}</p>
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
        post={{ id: `plate_${id}`, caption: linkText }}
        linkShare={{ url: link, message: `${linkText}\n${link}`, title: 'Shaadi Plate Stack 🍛' }}
        onShareComplete={(_x: unknown, message?: string) => { setChat(false); setNote(message || t('sent')); }}
      />
    </div>,
    document.body,
  );
}
