/**
 * India Unbound — sharing a closed case (round 21): send a "Solve it faster"
 * link to a chat, make a "Case closed" picture, make a clip of the best fight
 * in the case, and add your score to a group board that travels in the link.
 * Pictures and clips stay on the phone until the player shares them. None of
 * this pays coins.
 */
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { PulseSendSheet } from '../PulseSheets';
import { setPendingVibeFile } from '../../lib/vibeHandoff';
import { addEntry, caseCard, cleanName, groupLink, loadMyName, saveFile, saveMyName, shareFile, type Group } from '../../lib/unbound/share';
import { canMakeClips, makeFightClip } from '../../lib/unbound/clip';
import { lastFight } from '../../lib/unbound/fight/record';

type TFn = (k: string, v?: Record<string, string | number>) => string;

export function ShareCase({ onClose, onOpenVibes, id, title, caseLine, district, accent, stars, score, mins, link, linkText, group, onGroup, blood, t }: {
  onClose: () => void; onOpenVibes: () => void;
  id: string; title: string; caseLine: string; district: string; accent: string; stars: number; score: number; mins: number;
  link: string; linkText: string;
  /** the group board for this case (a new one starts with you) */
  group: Group; onGroup: (g: Group) => void;
  blood: boolean; t: TFn;
}) {
  const [card, setCard] = useState<File | null>(null);
  const [clip, setClip] = useState<File | null>(null);
  const [making, setMaking] = useState<number | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [chat, setChat] = useState<null | { url: string; text: string; id: string }>(null);
  const [name, setName] = useState(loadMyName);
  const fight = lastFight();

  const makeCard = async () => {
    try { setCard(new File([await caseCard({ title: t('title'), closed: t('closed'), caseLine, district, stars, scoreLine: t('score', { n: score.toLocaleString('en-IN') }), minsLine: t('time', { m: mins }), line: t('fasterShort'), accent })], `india-unbound-${id}.png`, { type: 'image/png' })); }
    catch { setNote(t('cardFailed')); }
  };
  const makeClip = async () => {
    if (!fight) return;
    setMaking(0);
    try {
      const b = await makeFightClip({ rec: fight, title, blood, onProgress: (f) => setMaking(Math.round(f * 100)) });
      setClip(new File([b], `india-unbound-${id}.${b.type.includes('mp4') ? 'mp4' : 'webm'}`, { type: b.type }));
    } catch { setNote(t('clipFailed')); }
    setMaking(null);
  };
  const sendGroup = () => {
    const n = cleanName(name) || t('me');
    saveMyName(n);
    const g = addEntry(group, { name: n, score, mins });
    onGroup(g);
    setChat({ url: groupLink(g), text: t('groupText', { m: mins }), id: `unbound_group_${Date.now()}` });
  };
  const share = async (f: File) => { if (!(await shareFile(f, `${linkText} ${link}`))) { saveFile(f); setNote(t('savedInstead')); } };
  const actions = (f: File) => (
    <div className="grid grid-cols-3 gap-2 mt-3">
      <button onClick={() => void share(f)} className="py-2.5 rounded-xl bg-amber-400 text-black text-xs font-black">{t('share')}</button>
      <button onClick={() => { setPendingVibeFile(f, linkText); onOpenVibes(); }} className="py-2.5 rounded-xl bg-white/10 text-white text-xs font-bold">{t('postVibes')}</button>
      <button onClick={() => saveFile(f)} className="py-2.5 rounded-xl bg-white/10 text-white text-xs font-bold">{t('save')}</button>
    </div>
  );
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={t('share')} className="fixed inset-0 z-[400] bg-black/75 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full max-w-sm max-h-[88dvh] overflow-y-auto bg-[#14161c] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 pb-8" onClick={(e) => e.stopPropagation()}>
        <p className="text-white font-black text-lg">{t('shareTitle')}</p>
        <p className="text-white/60 text-xs mt-1">{t('shareLine')}</p>
        <button onClick={() => setChat({ url: link, text: linkText, id: `unbound_${id}` })} className="w-full mt-4 py-3 rounded-2xl bg-amber-400 text-black text-sm font-black">💬 {t('sendChat')}</button>
        <div className="mt-3 rounded-2xl bg-white/5 border border-white/10 p-3">
          <p className="text-white font-bold text-sm">🖼️ {t('caseCard')}</p>
          {card ? actions(card) : <button onClick={() => void makeCard()} className="w-full mt-3 py-2.5 rounded-xl bg-white/10 text-white text-sm font-bold">{t('makeCard')}</button>}
        </div>
        {fight && canMakeClips() && (
          <div className="mt-3 rounded-2xl bg-white/5 border border-white/10 p-3">
            <p className="text-white font-bold text-sm">🎬 {t('fightClip')}</p>
            {clip ? actions(clip)
              : making !== null ? <p className="text-white/70 text-xs mt-3">{t('making', { n: making })}</p>
              : <button onClick={() => void makeClip()} className="w-full mt-3 py-2.5 rounded-xl bg-white/10 text-white text-sm font-bold">{t('makeClip')}</button>}
          </div>
        )}
        <div className="mt-3 rounded-2xl bg-white/5 border border-white/10 p-3">
          <p className="text-white font-bold text-sm">👥 {t('groupBoard')}</p>
          {group.entries.map((e, i) => (
            <div key={e.name} className="flex items-center gap-2 text-sm text-white py-0.5">
              <span className="w-5 text-white/50 text-xs">{i + 1}.</span><span className="flex-1 font-bold truncate">{e.name}</span>
              <span className="text-white/60 text-xs">{t('time', { m: e.mins })}</span><span className="w-14 text-right tabular-nums">{e.score.toLocaleString('en-IN')}</span>
            </div>
          ))}
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={12} placeholder={t('yourName')} aria-label={t('yourName')} className="w-full mt-2 px-3 py-2 rounded-xl bg-white/10 text-white text-sm outline-none" />
          <button onClick={sendGroup} className="w-full mt-2 py-2.5 rounded-xl bg-sky-300 text-black text-sm font-black">{group.entries.length ? t('groupAddMe') : t('groupSend')}</button>
          <p className="text-white/50 text-[11px] mt-2">{t('groupNoCoins')}</p>
        </div>
        {note && <p role="status" className="text-amber-200 text-xs mt-3">{note}</p>}
        <button onClick={onClose} className="w-full mt-3 py-2.5 rounded-2xl text-white/70 text-sm font-bold">{t('close')}</button>
      </div>
      <PulseSendSheet
        isOpen={!!chat}
        onClose={() => setChat(null)}
        post={{ id: chat?.id ?? `unbound_${id}`, caption: chat?.text ?? linkText }}
        linkShare={{ url: chat?.url ?? link, message: `${chat?.text ?? linkText}\n${chat?.url ?? link}`, title: 'India Unbound 🕵️' }}
        onShareComplete={(_x: unknown, message?: string) => { setChat(null); setNote(message || t('sent')); }}
      />
    </div>,
    document.body,
  );
}
