/**
 * Awaaz Uchhal — sharing a finished level: a 15-second replay clip made on
 * the phone (game picture only, unless the player added their voice for that
 * level), a score card picture, or a message in a chat.
 * Clips and pictures stay on the phone until the player shares or saves them.
 */
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { PulseSendSheet } from '../PulseSheets';
import { canMakeClips, makeClip, saveFile, scoreCard, shareFile } from '../../lib/awaaz/clip';
import { setPendingVibeFile } from '../../lib/vibeHandoff';
import type { Input, Level } from '../../lib/awaaz/engine';
import { HEROES } from '../../lib/awaaz/heroes';
import { tr, getLang } from '../../lib/awaaz/i18n';

export function awaazLink(level: number, origin: string = typeof window !== 'undefined' ? window.location.origin : ''): string {
  return level > 0 ? `${origin}/games/awaaz?level=${level}` : `${origin}/games/awaaz?daily=1`;
}

export function ShareResult({ open, onClose, onOpenVibes, level, levelNo, worldName, inputs, voice, stars, kaudi, score, heroId }: {
  open: boolean; onClose: () => void; onOpenVibes: () => void;
  level: Level; levelNo: number; worldName: string; inputs: Input[]; voice: Blob | null;
  stars: number; kaudi: string; score: string; heroId: string;
}) {
  const [clip, setClip] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [card, setCard] = useState<File | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const urlRef = useRef<string | null>(null);
  const title = levelNo > 0 ? `Level ${levelNo.toLocaleString('en-IN')}` : 'Aaj ki Daud';
  const shareText = levelNo > 0 ? `I cleared level ${levelNo.toLocaleString('en-IN')} of Awaaz Uchhal 🐔 Can you?` : 'I ran today’s Awaaz Uchhal daily run 🐔 Beat my score!';
  const hero = HEROES.find((h) => h.id === heroId) ?? HEROES[0];

  useEffect(() => () => { if (urlRef.current) URL.revokeObjectURL(urlRef.current); }, []);
  if (!open) return null;

  const make = async () => {
    setNote(null); setProgress(0);
    try {
      const blob = await makeClip({ level, inputs, title, hero: heroId, voice, onProgress: setProgress });
      const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
      const f = new File([blob], `awaaz-uchhal-${levelNo || 'daily'}.${ext}`, { type: blob.type });
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = URL.createObjectURL(f);
      setClip(f);
    } catch {
      setNote('The clip couldn’t be made on this phone. The score card still works.');
    } finally { setProgress(null); }
  };
  const makeCard = async () => {
    try {
      const b = await scoreCard({ title, world: worldName, stars, kaudi, score, heroEmoji: hero.emoji });
      setCard(new File([b], `awaaz-uchhal-${levelNo || 'daily'}.png`, { type: 'image/png' }));
    } catch { setNote('The score card couldn’t be made.'); }
  };
  const share = async (f: File) => { if (!(await shareFile(f, `${shareText} ${awaazLink(levelNo)}`))) { saveFile(f); setNote('Your phone can’t share files from here, so it was saved instead.'); } };
  const toVibes = (f: File) => { setPendingVibeFile(f, shareText); onOpenVibes(); };

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Share" className="fixed inset-0 z-[400] bg-black/75 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full max-w-sm max-h-[88dvh] overflow-y-auto bg-[#0F0F17] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 pb-8" onClick={(e) => e.stopPropagation()}>
        <p className="text-white font-black text-lg">Share {title}</p>

        {/* clip */}
        <div className="mt-4 rounded-2xl bg-white/5 border border-white/10 p-3">
          <p className="text-white font-bold text-sm">🎬 Replay clip</p>
          <p className="text-white/55 text-xs">The last 15 seconds of your run, made on this phone. {voice ? 'With your voice (you chose this for this level).' : 'Game picture only.'}</p>
          {clip && urlRef.current ? (
            <>
              <video src={urlRef.current} controls playsInline loop className="w-full mt-3 rounded-xl bg-black max-h-[40dvh]" />
              <div className="grid grid-cols-3 gap-2 mt-3">
                <button onClick={() => void share(clip)} className="py-2.5 rounded-xl bg-amber-400 text-black text-xs font-black">Share</button>
                <button onClick={() => toVibes(clip)} className="py-2.5 rounded-xl bg-white/10 text-white text-xs font-bold">Post to Vibes</button>
                <button onClick={() => saveFile(clip)} className="py-2.5 rounded-xl bg-white/10 text-white text-xs font-bold">Save</button>
              </div>
            </>
          ) : progress !== null ? (
            <div className="mt-3">
              <div className="h-2 rounded-full bg-white/10 overflow-hidden"><div className="h-full bg-amber-400" style={{ width: `${Math.round(progress * 100)}%` }} /></div>
              <p className="text-white/60 text-xs mt-1">Making your clip… (about 15 seconds)</p>
            </div>
          ) : (
            inputs.length === 0 ? (
              // a run carried on from a rest spot has no full list of moves to replay
              <p className="text-white/60 text-xs mt-3">{tr(getLang(), 'clipResumed')}</p>
            ) : (
              <button disabled={!canMakeClips()} onClick={() => void make()} className="w-full mt-3 py-2.5 rounded-xl bg-amber-400 text-black text-sm font-black disabled:opacity-40">
                {canMakeClips() ? 'Make my clip' : 'Clips need a newer browser'}
              </button>
            )
          )}
        </div>

        {/* score card */}
        <div className="mt-3 rounded-2xl bg-white/5 border border-white/10 p-3">
          <p className="text-white font-bold text-sm">🖼️ Score card</p>
          {card ? (
            <div className="grid grid-cols-3 gap-2 mt-3">
              <button onClick={() => void share(card)} className="py-2.5 rounded-xl bg-amber-400 text-black text-xs font-black">Share</button>
              <button onClick={() => toVibes(card)} className="py-2.5 rounded-xl bg-white/10 text-white text-xs font-bold">Post to Vibes</button>
              <button onClick={() => saveFile(card)} className="py-2.5 rounded-xl bg-white/10 text-white text-xs font-bold">Save</button>
            </div>
          ) : (
            <button onClick={() => void makeCard()} className="w-full mt-3 py-2.5 rounded-xl bg-white/10 text-white text-sm font-bold">Make a score card</button>
          )}
        </div>

        {/* chat */}
        <button onClick={() => setChatOpen(true)} className="w-full mt-3 py-3 rounded-2xl bg-white/10 text-white text-sm font-bold">💬 Send in a chat</button>
        {note && <p role="status" className="text-amber-200 text-xs mt-3">{note}</p>}
        <button onClick={onClose} className="w-full mt-3 py-2.5 rounded-2xl text-white/70 text-sm font-bold">Close</button>
      </div>
      <PulseSendSheet
        isOpen={chatOpen}
        onClose={() => setChatOpen(false)}
        post={{ id: `awaaz_${levelNo || 'daily'}`, caption: shareText }}
        linkShare={{ url: awaazLink(levelNo), message: `${shareText}\n${awaazLink(levelNo)}`, title: 'Share Awaaz Uchhal 🐔' }}
        onShareComplete={(_t: unknown, message?: string) => setNote(message || 'Sent.')}
      />
    </div>,
    document.body,
  );
}
