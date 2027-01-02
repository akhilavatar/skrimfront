/**
 * Sanatana Dharma round 2: one story chapter. The drawing, the story in
 * short paragraphs, the text it follows, then a three-question quiz.
 * Reading to the end marks the chapter read; two or more right answers mark
 * the quiz passed. No coins and no timers: it's for remembering the story.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Check, X as XIcon, ChevronRight, RotateCcw } from 'lucide-react';
import { StoryScene } from './StoryScene';
import type { StoryChapter, Yuga } from '../../lib/dharma/types';

export function ChapterReader({ yuga, chapter, index, total, read, quizPassed, onRead, onQuizPassed, onNext }: {
  yuga: Yuga;
  chapter: StoryChapter;
  index: number;
  total: number;
  read: boolean;
  quizPassed: boolean;
  onRead: () => void;
  onQuizPassed: () => void;
  onNext: (() => void) | null;
}) {
  const [step, setStep] = useState<'story' | 'quiz' | 'result'>('story');
  const [qi, setQi] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [right, setRight] = useState(0);
  const top = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setStep('story'); setQi(0); setPicked(null); setRight(0);
    top.current?.scrollIntoView({ block: 'start' });
  }, [chapter.id]);

  const startQuiz = () => {
    if (!read) onRead();
    setStep('quiz'); setQi(0); setPicked(null); setRight(0);
  };

  const q = chapter.quiz[qi];
  const pick = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    if (i === q.answer) setRight((r) => r + 1);
  };
  const nextQ = () => {
    if (qi + 1 < chapter.quiz.length) { setQi(qi + 1); setPicked(null); return; }
    setStep('result');
    if (right >= 2 && !quizPassed) onQuizPassed();
  };

  return (
    <div ref={top} className="flex flex-col gap-4">
      <StoryScene kind={chapter.scene} colors={yuga.colors} label={`Drawing for ${chapter.title}`} />
      <div>
        <p className="text-xs uppercase tracking-wider text-white/55">{yuga.name} · Chapter {index + 1} of {total}</p>
        <h2 className="text-xl font-black mt-1">{chapter.title}</h2>
      </div>

      {step === 'story' && (
        <>
          <div className="flex flex-col gap-3 text-[15px] leading-relaxed text-white/90">
            {chapter.paras.map((p, i) => <p key={i}>{p}</p>)}
          </div>
          <p className="text-xs text-white/50">Retold in our own words from: {chapter.source}.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={startQuiz} className="min-h-11 px-5 rounded-full font-bold text-black" style={{ background: yuga.colors[1] }}>
              {read ? 'Take the quiz again' : 'I\u2019ve read this · Quiz'}
            </button>
            {!read && <button type="button" onClick={onRead} className="min-h-11 px-4 rounded-full border border-white/15 text-sm">Mark as read</button>}
            {onNext && <button type="button" onClick={onNext} className="min-h-11 px-4 rounded-full border border-white/15 text-sm flex items-center gap-1">Next chapter <ChevronRight className="w-4 h-4" /></button>}
          </div>
        </>
      )}

      {step === 'quiz' && q && (
        <section aria-label="Quiz" className="rounded-2xl border border-white/10 bg-white/5 p-4 flex flex-col gap-3">
          <p className="text-xs text-white/60">Question {qi + 1} of {chapter.quiz.length}</p>
          <p className="font-bold">{q.q}</p>
          <div className="flex flex-col gap-2" role="group" aria-label="Answers">
            {q.options.map((o, i) => {
              const isRight = picked !== null && i === q.answer;
              const isWrong = picked === i && i !== q.answer;
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => pick(i)}
                  disabled={picked !== null}
                  aria-pressed={picked === i}
                  className={`min-h-11 px-4 rounded-xl text-left text-sm border flex items-center gap-2 ${isRight ? 'border-emerald-400/60 bg-emerald-500/15' : isWrong ? 'border-red-400/60 bg-red-500/15' : 'border-white/10 bg-white/5'}`}
                >
                  <span className="flex-1">{o}</span>
                  {isRight && <Check className="w-4 h-4 text-emerald-300" aria-label="Right answer" />}
                  {isWrong && <XIcon className="w-4 h-4 text-red-300" aria-label="Not this one" />}
                </button>
              );
            })}
          </div>
          {picked !== null && (
            <button type="button" onClick={nextQ} className="self-end min-h-11 px-5 rounded-full font-bold text-black" style={{ background: yuga.colors[1] }}>
              {qi + 1 < chapter.quiz.length ? 'Next question' : 'See how you did'}
            </button>
          )}
        </section>
      )}

      {step === 'result' && (
        <section aria-live="polite" className="rounded-2xl border border-white/10 bg-white/5 p-4 flex flex-col gap-3">
          <p className="text-lg font-black">{right} of {chapter.quiz.length} right</p>
          <p className="text-sm text-white/75">{right === chapter.quiz.length ? 'You remember it well.' : right >= 2 ? 'Well remembered.' : 'Read it once more and try again whenever you like.'}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setStep('story')} className="min-h-11 px-4 rounded-full border border-white/15 text-sm">Read the story again</button>
            <button type="button" onClick={startQuiz} className="min-h-11 px-4 rounded-full border border-white/15 text-sm flex items-center gap-1"><RotateCcw className="w-4 h-4" /> Try again</button>
            {onNext && <button type="button" onClick={onNext} className="min-h-11 px-5 rounded-full font-bold text-black flex items-center gap-1" style={{ background: yuga.colors[1] }}>Next chapter <ChevronRight className="w-4 h-4" /></button>}
          </div>
        </section>
      )}
    </div>
  );
}

export default ChapterReader;
