/**
 * The arcade kit: sharing a level. Send a link to a chat (a "beat my score"
 * link, or a group challenge with its board), a score card picture, and a
 * clip of the run (when the game makes clips), for chats, Vibes and status.
 * Pictures and clips stay on the phone until the player shares them.
 */
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { PulseSendSheet } from '../PulseSheets';
import { setPendingVibeFile } from '../../lib/vibeHandoff';
import { saveFile, scoreCard, shareFile } from '../../lib/arcade/share';
import { canMakeClips } from '../../lib/arcade/clip';
import type { ArcadeResult, ArcadeSpec } from '../../lib/arcade/spec';
import type { Input } from '../../lib/arcade/inputs';
import type { Settings } from '../../lib/arcade/settings';

export function ArcadeShareSheet<L>({ spec, open, onClose, onOpenVibes, id, title, sub, level, res, link, linkText, inputs, settings }: {
  spec: ArcadeSpec<L>; open: boolean; onClose: () => void; onOpenVibes: () => void;
  id: string; title: string; sub: string; level: L; res: ArcadeResult;
  link: string; linkText: string; inputs: Input[]; settings: Settings;
}) {
  const { t } = spec.useT();
  const [card, setCard] = useState<File | null>(null);
  const [clip, setClip] = useState<File | null>(null);
  const [making, setMaking] = useState<number | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [chat, setChat] = useState(false);
  if (!open) return null;
  const name = spec.id;

  const makeCard = async () => {
    try {
      const b = await scoreCard({ title, line: res.cardLine, sub, stars: res.stars, score: res.score, tag: t('title'), bg: spec.bg, art: spec.cardArt ? (g, s) => spec.cardArt!(g, s, level, res, settings) : undefined });
      setCard(new File([b], `${name}-${id}.png`, { type: 'image/png' }));
    } catch { setNote(t('cardFailed')); }
  };
  const makeClip = async () => {
    if (!spec.clip) return;
    setMaking(0);
    try {
      const b = await spec.clip({ level, inputs, title, label: res.clipLabel, settings, onProgress: (f) => setMaking(Math.round(f * 100)) });
      setClip(new File([b], `${name}-${id}.${b.type.includes('mp4') ? 'mp4' : 'webm'}`, { type: b.type }));
    } catch { setNote(t('clipFailed')); }
    setMaking(null);
  };
  const share = async (f: File) => { if (!(await shareFile(f, `${linkText} ${link}`))) { saveFile(f); setNote(t('savedInstead')); } };
  const actions = (f: File) => (
    <div className="grid grid-cols-3 gap-2 mt-3">
      <button onClick={() => void share(f)} className="py-2.5 rounded-xl text-black text-xs font-black" style={{ background: spec.accent }}>{t('share')}</button>
      <button onClick={() => { setPendingVibeFile(f, linkText); onOpenVibes(); }} className="py-2.5 rounded-xl bg-white/10 text-white text-xs font-bold">{t('postVibes')}</button>
      <button onClick={() => saveFile(f)} className="py-2.5 rounded-xl bg-white/10 text-white text-xs font-bold">{t('save')}</button>
    </div>
  );

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={t('share')} className="fixed inset-0 z-[400] bg-black/75 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full max-w-sm max-h-[88dvh] overflow-y-auto bg-[#1c1917] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 pb-8" onClick={(e) => e.stopPropagation()}>
        <p className="text-white font-black text-lg">{t('shareTitle')}</p>
        <p className="text-white/60 text-xs mt-1">{t('shareLine')}</p>
        <button onClick={() => setChat(true)} className="w-full mt-4 py-3 rounded-2xl text-black text-sm font-black" style={{ background: spec.accent }}>💬 {t('sendChat')}</button>
        <div className="mt-3 rounded-2xl bg-white/5 border border-white/10 p-3">
          <p className="text-white font-bold text-sm">🖼️ {t('scoreCard')}</p>
          {card ? actions(card) : <button onClick={() => void makeCard()} className="w-full mt-3 py-2.5 rounded-xl bg-white/10 text-white text-sm font-bold">{t('makeCard')}</button>}
        </div>
        {spec.clip && canMakeClips() && (
          <div className="mt-3 rounded-2xl bg-white/5 border border-white/10 p-3">
            <p className="text-white font-bold text-sm">🎬 {t('clipTitle')}</p>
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
        post={{ id: `${spec.key}_${id}`, caption: linkText }}
        linkShare={{ url: link, message: `${linkText}\n${link}`, title: `${t('title')} ${spec.emoji}` }}
        onShareComplete={(_x: unknown, message?: string) => { setChat(false); setNote(message || t('sent')); }}
      />
    </div>,
    document.body,
  );
}
