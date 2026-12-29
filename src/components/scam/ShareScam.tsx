/**
 * UPI Scam Buster — sharing a round: send a link to a chat (a "beat my score"
 * link, or a family challenge with its board), and a score card picture for
 * chats, Vibes and status. The picture shows the result only, never a
 * practice message. Pictures stay on the phone until the player shares them.
 */
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { PulseSendSheet } from '../PulseSheets';
import { setPendingVibeFile } from '../../lib/vibeHandoff';
import { saveFile, scoreCard, shareFile } from '../../lib/scam/share';
import { useScamT } from '../../lib/scam/i18n';

export function ShareScam({ open, onClose, onOpenVibes, id, title, world, stars, right, total, score, link, linkText, worldNo, rank }: {
  open: boolean; onClose: () => void; onOpenVibes: () => void;
  id: string; title: string; world: string; stars: number; right: number; total: number; score: number;
  /** the link to send (beat my score, or a family challenge) and the message with it */
  link: string; linkText: string;
  /** round 9: the room behind the card and the player's shield rank */
  worldNo?: number; rank?: string;
}) {
  const { t } = useScamT();
  const [card, setCard] = useState<File | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [chat, setChat] = useState(false);
  if (!open) return null;

  const makeCard = async () => {
    try { setCard(new File([await scoreCard({ title, world, stars, right, total, score, line: t('caughtLine', { r: right, n: total }), worldNo, rank })], `scam-buster-${id}.png`, { type: 'image/png' })); }
    catch { setNote(t('cardFailed')); }
  };
  const share = async (f: File) => { if (!(await shareFile(f, `${linkText} ${link}`))) { saveFile(f); setNote(t('savedInstead')); } };

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={t('share')} className="fixed inset-0 z-[400] bg-black/75 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full max-w-sm max-h-[88dvh] overflow-y-auto bg-[#0f1a24] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 pb-8" onClick={(e) => e.stopPropagation()}>
        <p className="text-white font-black text-lg">{t('shareTitle')}</p>
        <p className="text-white/60 text-xs mt-1">{t('shareLine')}</p>
        <button onClick={() => setChat(true)} className="w-full mt-4 py-3 rounded-2xl bg-sky-300 text-black text-sm font-black">💬 {t('sendChat')}</button>
        <div className="mt-3 rounded-2xl bg-white/5 border border-white/10 p-3">
          <p className="text-white font-bold text-sm">🖼️ {t('scoreCard')}</p>
          {card ? (
            <div className="grid grid-cols-3 gap-2 mt-3">
              <button onClick={() => void share(card)} className="py-2.5 rounded-xl bg-sky-300 text-black text-xs font-black">{t('share')}</button>
              <button onClick={() => { setPendingVibeFile(card, linkText); onOpenVibes(); }} className="py-2.5 rounded-xl bg-white/10 text-white text-xs font-bold">{t('postVibes')}</button>
              <button onClick={() => saveFile(card)} className="py-2.5 rounded-xl bg-white/10 text-white text-xs font-bold">{t('save')}</button>
            </div>
          ) : <button onClick={() => void makeCard()} className="w-full mt-3 py-2.5 rounded-xl bg-white/10 text-white text-sm font-bold">{t('makeCard')}</button>}
        </div>
        {note && <p role="status" className="text-amber-200 text-xs mt-3">{note}</p>}
        <button onClick={onClose} className="w-full mt-3 py-2.5 rounded-2xl text-white/70 text-sm font-bold">{t('close')}</button>
      </div>
      <PulseSendSheet
        isOpen={chat}
        onClose={() => setChat(false)}
        post={{ id: `scambuster_${id}`, caption: linkText }}
        linkShare={{ url: link, message: `${linkText}\n${link}`, title: 'UPI Scam Buster 🛡️' }}
        onShareComplete={(_x: unknown, message?: string) => { setChat(false); setNote(message || t('sent')); }}
      />
    </div>,
    document.body,
  );
}
