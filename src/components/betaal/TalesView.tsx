/**
 * Vikram aur Betaal — tale mode. Pick a tale, read it scene by scene (each
 * scene a small storybook card), then answer Betaal's question and hear the
 * king's answer. One tale opens after another.
 */
import { useState } from 'react';
import { BookOpen, ChevronRight, Lock } from 'lucide-react';
import { TaleArt } from './TaleArt';
import { TellText } from './TellText';
import { agreesWithKing, loadNights, loadTales, markPlayed, saveTale, talesIn, talesOpen, type Tale } from '../../lib/betaal/tales';
import { sendTaleVote, voteShares } from '../../lib/betaal/api';
import { istDay } from '../../lib/betaal/time';

export interface TalesText {
  tales: string; taleNo: (n: number) => string; read: string; next: string; question: string; kingSays: string;
  agree: string; disagree: string; silent: string; back: string; lockedTale: string; again: string;
  /** "{p}% of players agreed with you" and "…with the king" (round 6). */
  agreedYou: (p: number) => string; agreedKing: (p: number) => string; firstVoters: string;
}

function Card({ taleId, scene, cast, text, step, of }: { taleId: number; scene: number; cast: string[]; text: string; step: number; of: number }) {
  return (
    <div className="rounded-3xl bg-[#f4ead2] text-[#2b1d12] p-4 shadow-xl" style={{ transform: 'perspective(600px) rotateX(3deg)' }}>
      <TaleArt taleId={taleId} scene={scene} cast={cast} />
      <TellText text={text} className="mt-3 leading-relaxed" />
      <p className="text-xs text-[#7a5a3a] mt-2 text-right">{step} / {of}</p>
    </div>
  );
}

export function TalesView({ tt, lang }: { tt: TalesText; lang: string }) {
  const [progress, setProgress] = useState(loadTales);
  const [open, setOpen] = useState<Tale | null>(null);
  const [step, setStep] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const [nights, setNights] = useState(() => loadNights().length);
  const [shares, setShares] = useState<number[] | null | 'few'>(null);
  const TALES = talesIn(lang);
  const opened = talesOpen(nights);
  const choose = (t: Tale, i: number) => {
    setPick(i); setProgress(saveTale(progress, t.id, i)); setShares(null);
    setNights(markPlayed(istDay()).length);
    sendTaleVote(t.id, i).then((v) => setShares(voteShares(v) ?? 'few')).catch(() => setShares(null));
  };

  if (!open) {
    return (
      <div className="grid gap-2 mt-3">
        {TALES.map((t, i) => {
          const locked = i >= opened;
          const done = progress.done[t.id] !== undefined;
          return (
            <button key={t.id} disabled={locked} onClick={() => { setOpen(t); setStep(0); setPick(null); }}
              className={`flex items-center gap-3 text-left px-3 py-3 rounded-2xl ${locked ? 'bg-white/5 text-indigo-300' : 'bg-white/10 hover:bg-white/15'}`}>
              <span className="text-2xl w-8 text-center">{locked ? <Lock className="w-4 h-4 inline" /> : t.cast[0][0]}</span>
              <span className="flex-1 min-w-0">
                <span className="block text-xs text-indigo-200">{tt.taleNo(t.id)}</span>
                <span className="block font-semibold truncate">{locked ? tt.lockedTale : t.title}</span>
              </span>
              {done ? <span className="text-amber-300 text-sm">✓</span> : !locked && <ChevronRight className="w-4 h-4" />}
            </button>
          );
        })}
      </div>
    );
  }

  const asking = step >= open.scenes.length;
  const answered = pick !== null;
  return (
    <div className="mt-3">
      <button onClick={() => setOpen(null)} className="text-sm text-indigo-200 mb-2">← {tt.back}</button>
      <h2 className="font-bold text-lg mb-2 flex items-center gap-2"><BookOpen className="w-5 h-5" />{open.title}</h2>
      {!asking && (
        <>
          <Card taleId={open.id} scene={step} cast={open.cast[step] ?? open.cast[0]} text={open.scenes[step]} step={step + 1} of={open.scenes.length} />
          <button onClick={() => setStep(step + 1)} className="w-full mt-3 py-3 rounded-2xl bg-[#3b2a6a] font-bold">{step + 1 < open.scenes.length ? tt.next : tt.question}</button>
        </>
      )}
      {asking && (
        <div className="rounded-3xl bg-[#f4ead2] text-[#2b1d12] p-4 shadow-xl">
          <p className="text-xs uppercase tracking-wide text-[#7a5a3a]">{tt.question}</p>
          <p className="mt-1 font-semibold">{open.question}</p>
          <div className="grid gap-2 mt-3">
            {open.choices.map((c, i) => {
              const kings = open.answer === -1 ? i === open.choices.length - 1 : i === open.answer;
              const cls = !answered ? 'bg-white/70 border-[#d8c8a8] hover:bg-white'
                : kings ? 'bg-emerald-600 text-white border-emerald-700' : i === pick ? 'bg-rose-500 text-white border-rose-600' : 'bg-white/50 border-[#d8c8a8] opacity-70';
              return (
                <button key={i} disabled={answered} onClick={() => choose(open, i)}
                  className={`text-left px-3 py-2.5 rounded-xl border-2 font-medium ${cls}`}>{c}</button>
              );
            })}
          </div>
          {answered && (
            <div className="mt-3">
              <p className="font-bold">{open.answer === -1 ? tt.silent : agreesWithKing(open, pick!) ? tt.agree : tt.disagree}</p>
              <p className="text-sm mt-1"><span className="font-semibold">{tt.kingSays} </span>{open.king}</p>
              {Array.isArray(shares) && open.answer !== -1 && (
                <div className="mt-2 text-sm rounded-xl bg-white/60 px-3 py-2">
                  <p>{tt.agreedYou(shares[pick!] ?? 0)}</p>
                  {pick !== open.answer && <p>{tt.agreedKing(shares[open.answer] ?? 0)}</p>}
                </div>
              )}
              {shares === 'few' && <p className="mt-2 text-xs text-[#7a5a3a]">{tt.firstVoters}</p>}
              <div className="flex gap-2 mt-3">
                <button onClick={() => { setStep(0); setPick(null); setShares(null); }} className="flex-1 py-2 rounded-xl border-2 border-[#2b1d12] font-semibold">{tt.again}</button>
                <button onClick={() => setOpen(null)} className="flex-1 py-2 rounded-xl bg-[#2b1d12] text-[#f4ead2] font-semibold">{tt.tales}</button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
