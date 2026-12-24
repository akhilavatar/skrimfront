/**
 * Mitti — one Kheti Pathshala lesson: what farmers do, why it helps, what
 * scientists say (where research is mixed), the learning-only note, and a
 * 3-question check that gives bonus seed the first time it is passed.
 */
import { useState } from 'react';
import { isChecked, LEARNING_NOTE, markPassed, optionOrder, QUIZ_BONUS, type Lesson, type Quiz } from '../../lib/mitti/lessons';
import { useMittiT } from '../../lib/mitti/i18n';

export function LessonSheet({ lesson, onClose, onBonus }: { lesson: Lesson; onClose: () => void; onBonus?: (n: number) => void }) {
  const { t } = useMittiT();
  const [step, setStep] = useState<-1 | 0 | 1 | 2 | 3>(-1);
  const [right, setRight] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const draft = !isChecked(lesson.id);
  const q = step >= 0 && step < 3 ? (lesson.quiz as Quiz[])[step] : null;
  const passed = step === 3 && right >= 2;
  const next = () => {
    const nr = right + (picked === q!.answer ? 1 : 0);
    setRight(nr); setPicked(null);
    if (step === 2) {
      setStep(3);
      if (nr >= 2 && markPassed(lesson.id)) onBonus?.(QUIZ_BONUS);
    } else setStep((step + 1) as 1 | 2);
  };
  return (
    <div role="dialog" aria-modal="true" aria-label={lesson.title} className="fixed inset-0 z-[400] bg-black/75 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full max-w-md max-h-[85dvh] overflow-y-auto bg-[#14110b] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5" onClick={(e) => e.stopPropagation()}>
        <p className="text-lime-300 text-[11px] font-black uppercase tracking-widest">📖 {t('pathshala')}{draft ? ` · ${t('draft')}` : ''}</p>
        <p className="text-white font-black text-lg mt-1">{lesson.emoji} {lesson.title}</p>
        {draft && <p className="text-amber-300 text-[11px] font-bold mt-1">{t('draftLine')}</p>}
        {step === -1 && (
          <>
            <p className="text-white/60 text-[11px] font-black uppercase mt-3">{t('whatFarmersDo')}</p>
            <p className="text-white/90 text-sm">{lesson.what}</p>
            <p className="text-white/60 text-[11px] font-black uppercase mt-3">{t('whyItHelps')}</p>
            <p className="text-white/90 text-sm">{lesson.why}</p>
            {lesson.science && (<><p className="text-white/60 text-[11px] font-black uppercase mt-3">{t('whatScientistsSay')}</p><p className="text-white/90 text-sm">{lesson.science}</p></>)}
            <p className="text-white/50 text-[11px] mt-3 border-t border-white/10 pt-2">{LEARNING_NOTE}</p>
            <div className="flex gap-2 mt-4">
              <button onClick={onClose} className="flex-1 py-3 rounded-2xl bg-white/10 text-white font-bold">{t('close')}</button>
              <button onClick={() => setStep(0)} className="flex-1 py-3 rounded-2xl bg-lime-400 text-black font-black">{t('checkYourself')}</button>
            </div>
          </>
        )}
        {q && (
          <div className="mt-3">
            <p className="text-white/60 text-[11px] font-bold">{t('questionN', { n: step + 1 })}</p>
            <p className="text-white font-black text-sm mt-1">{q.q}</p>
            <div className="mt-2 space-y-2" role="radiogroup">
              {optionOrder(lesson.id, step as number).map((k) => [q.options[k], k] as const).map(([o, k]) => (
                <button key={k} role="radio" aria-checked={picked === k} onClick={() => setPicked(k)}
                  className={`w-full text-left px-3 py-2.5 rounded-xl text-sm font-bold ${picked === k ? 'bg-lime-400 text-black' : 'bg-white/10 text-white'}`}>{o}</button>
              ))}
            </div>
            <button disabled={picked === null} onClick={next} className="w-full mt-3 py-3 rounded-2xl bg-lime-400 text-black font-black disabled:opacity-40">{t('nextQ')}</button>
          </div>
        )}
        {step === 3 && (
          <div className="mt-3">
            <p className="text-white font-black">{t('quizScore', { n: right })}</p>
            <p className="text-white/70 text-sm mt-1">{passed ? t('quizPassed', { n: QUIZ_BONUS }) : t('quizTryAgain')}</p>
            <div className="flex gap-2 mt-4">
              {!passed && <button onClick={() => { setStep(-1); setRight(0); }} className="flex-1 py-3 rounded-2xl bg-white/10 text-white font-bold">{t('readAgain')}</button>}
              <button onClick={onClose} className="flex-1 py-3 rounded-2xl bg-lime-400 text-black font-black">{t('close')}</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
