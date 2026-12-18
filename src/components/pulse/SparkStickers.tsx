/**
 * Improvements round 6 (SPK-I03): Question and Poll stickers on a Spark.
 * Answers and votes are kept on the server, so the poster sees them on any
 * device. Viewers see poll results after voting; only the poster sees the
 * typed answers.
 */
import React, { useEffect, useState } from 'react';
import { HelpCircle, BarChart3, Send, Check } from 'lucide-react';
import { answerSparkSticker, getSparkStickerResponses, type StickerSummary } from '../../lib/pulse/pulseExtrasApi';
import { pollPercents } from '../../lib/pulse/round6';

const CARD = 'rounded-2xl bg-black/55 backdrop-blur-xl border border-white/15 p-3 text-left shadow-lg';

function useStickerSummary(serverSparkId: string | undefined) {
  const [summary, setSummary] = useState<StickerSummary | null>(null);
  useEffect(() => {
    if (!serverSparkId) return;
    let live = true;
    getSparkStickerResponses(serverSparkId).then((s) => { if (live) setSummary(s); }).catch(() => {});
    return () => { live = false; };
  }, [serverSparkId]);
  return [summary, setSummary] as const;
}

export function QuestionStickerCard({ serverSparkId, prompt, isOwn, onTyping }: {
  serverSparkId?: string;
  prompt: string;
  isOwn: boolean;
  /** Pauses the Spark while someone types, and resumes after. */
  onTyping?: (typing: boolean) => void;
}) {
  const [summary, setSummary] = useStickerSummary(serverSparkId);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [showAnswers, setShowAnswers] = useState(false);
  const answered = !!summary?.myAnswer;
  const answers = summary?.answers ?? [];

  const send = async () => {
    const answer = text.trim();
    if (!answer || !serverSparkId || sending) return;
    setSending(true); setError('');
    try {
      setSummary(await answerSparkSticker(serverSparkId, { kind: 'question', answer }));
      setText('');
      onTyping?.(false);
    } catch {
      setError("Your answer didn't send. Try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className={CARD} data-testid="spark-question-sticker" onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
      <p className="flex items-center gap-1.5 text-[11px] font-bold text-neon-blue"><HelpCircle className="w-3.5 h-3.5" /> Question</p>
      <p className="text-sm text-white font-semibold leading-tight mt-1">{prompt}</p>
      {isOwn ? (
        <>
          <button type="button" onClick={() => { setShowAnswers((v) => !v); onTyping?.(!showAnswers); }} className="mt-2 min-h-11 text-xs font-bold text-white/80" data-testid="spark-question-answers-toggle">
            {showAnswers ? 'Hide answers' : `See answers (${answers.length})`}
          </button>
          {showAnswers && (
            <ul className="mt-1 flex flex-col gap-1 max-h-40 overflow-y-auto">
              {answers.length === 0 && <li className="text-xs text-white/50">No answers yet.</li>}
              {answers.map((a) => <li key={a.userId} className="text-xs text-white/85 bg-white/10 rounded-lg px-2 py-1.5">{a.answer}</li>)}
            </ul>
          )}
        </>
      ) : answered ? (
        <p className="mt-2 flex items-center gap-1 text-xs text-white/70"><Check className="w-3.5 h-3.5 text-green-400" /> You answered: {summary?.myAnswer}</p>
      ) : !serverSparkId ? (
        <p className="mt-2 text-xs text-white/50">Answers open once this Spark is posted.</p>
      ) : (
        <div className="mt-2 flex items-center gap-2">
          <input value={text} maxLength={300} onChange={(e) => setText(e.target.value)}
            onFocus={() => onTyping?.(true)} onBlur={() => { if (!text.trim()) onTyping?.(false); }}
            onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') void send(); }}
            placeholder="Type your answer" aria-label="Your answer"
            className="flex-1 min-w-0 min-h-11 rounded-xl bg-white/10 border border-white/15 px-3 text-sm text-white placeholder:text-white/40 outline-none" />
          <button type="button" onClick={() => void send()} disabled={!text.trim() || sending} aria-label="Send answer"
            className="w-11 h-11 shrink-0 rounded-xl bg-neon-purple text-white flex items-center justify-center disabled:opacity-40">
            <Send className="w-4 h-4" />
          </button>
        </div>
      )}
      {error && <p className="mt-1 text-[11px] text-red-300" role="alert">{error}</p>}
    </div>
  );
}

export function PollStickerCard({ serverSparkId, question, options, isOwn }: {
  serverSparkId?: string;
  question: string;
  options: string[];
  isOwn: boolean;
}) {
  const [summary, setSummary] = useStickerSummary(serverSparkId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const counts = options.map((_, i) => summary?.pollCounts?.[i] ?? 0);
  const percents = pollPercents(counts);
  const mine = summary?.myPollChoice ?? null;
  const showResults = isOwn || mine !== null;
  const total = counts.reduce((a, b) => a + b, 0);

  const vote = async (i: number) => {
    if (!serverSparkId || busy || isOwn) return;
    setBusy(true); setError('');
    try {
      setSummary(await answerSparkSticker(serverSparkId, { kind: 'poll', optionIndex: i }));
    } catch {
      setError("Your vote didn't count. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={CARD} data-testid="spark-poll-sticker" onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
      <p className="flex items-center gap-1.5 text-[11px] font-bold text-neon-blue"><BarChart3 className="w-3.5 h-3.5" /> Poll</p>
      <p className="text-sm text-white font-semibold leading-tight mt-1">{question}</p>
      <div className="mt-2 flex flex-col gap-1.5">
        {options.map((opt, i) => (
          <button key={i} type="button" onClick={() => void vote(i)} disabled={busy || isOwn || !serverSparkId}
            aria-pressed={mine === i}
            className={`relative overflow-hidden min-h-11 rounded-xl border px-3 text-left text-sm font-semibold text-white ${mine === i ? 'border-neon-purple' : 'border-white/15'} bg-white/[0.08]`}>
            {showResults && <span aria-hidden="true" className="absolute inset-y-0 left-0 bg-neon-purple/35" style={{ width: `${percents[i]}%` }} />}
            <span className="relative flex items-center justify-between gap-2">
              <span className="truncate">{opt}</span>
              {showResults && <span className="text-xs text-white/80 shrink-0">{percents[i]}%</span>}
            </span>
          </button>
        ))}
      </div>
      {showResults && <p className="mt-1 text-[11px] text-white/50">{total === 1 ? '1 vote' : `${total} votes`}{!isOwn ? ' · you can change your vote' : ''}</p>}
      {error && <p className="mt-1 text-[11px] text-red-300" role="alert">{error}</p>}
    </div>
  );
}
