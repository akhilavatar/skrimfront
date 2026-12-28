/**
 * Kheti Duniya — one lesson: what farmers do, why it helps, what scientists
 * say (where research is mixed), the learning-only note, and a 3-question
 * check. A lesson the expert hasn't checked yet shows only on test servers,
 * marked "draft".
 */
import { useEffect, useState } from 'react';
import { isChecked, LEARNING_NOTE, optionOrder, type Lesson } from '../../lib/kheti/lessons';
import type { Tf } from '../../lib/kheti/i18n';
import { Btn } from './Sheet';

export function LessonView({ t, lesson, passed, onPass, coins, teacher }: {
  t: Tf; lesson: Lesson; passed: boolean; onPass: () => void; coins?: number | null; teacher?: string;
}) {
  const [step, setStep] = useState(-1); // -1 reading, 0..2 a question, 3 done
  const [wrong, setWrong] = useState(false);
  const [right, setRight] = useState(0);
  useEffect(() => { setStep(-1); setWrong(false); setRight(0); }, [lesson.id]);
  const draft = !isChecked(lesson.id);

  const answer = (opt: number) => {
    const q = lesson.quiz[step];
    const ok = opt === q.answer;
    if (!ok) { setWrong(true); return; }
    setWrong(false);
    setRight((r) => r + 1);
    if (step === 2) { setStep(3); if (!passed) onPass(); } else setStep(step + 1);
  };

  return (
    <div className="space-y-3 text-sm">
      {teacher && <p className="text-xs text-white/60">{teacher}</p>}
      {draft && <p className="inline-block text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200">{t('draft')}</p>}
      {step === -1 && (
        <>
          <div><h3 className="font-semibold text-lime-300 mb-1">{t('l_what')}</h3><p className="text-white/85">{lesson.what}</p></div>
          <div><h3 className="font-semibold text-lime-300 mb-1">{t('l_why')}</h3><p className="text-white/85">{lesson.why}</p></div>
          {lesson.science && <div><h3 className="font-semibold text-sky-300 mb-1">{t('l_science')}</h3><p className="text-white/85">{lesson.science}</p></div>}
          <p className="text-xs text-white/50 border-t border-white/10 pt-2">{LEARNING_NOTE}</p>
          <div className="flex gap-2 items-center">
            <Btn kind="main" onClick={() => setStep(0)}>{passed ? t('l_checkAgain') : t('l_check')}</Btn>
            {passed && <span className="text-xs text-lime-300">✓ {t('l_passed')}</span>}
          </div>
        </>
      )}
      {step >= 0 && step <= 2 && (() => {
        const q = lesson.quiz[step];
        return (
          <div className="space-y-2">
            <p className="text-xs text-white/50">{t('l_q', { n: step + 1 })}</p>
            <p className="font-semibold">{q.q}</p>
            {optionOrder(lesson.id, step).map((o) => (
              <button key={o} onClick={() => answer(o)} className="block w-full text-left px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/15">{q.options[o]}</button>
            ))}
            {wrong && <p className="text-amber-300 text-xs" role="status">{t('l_tryAgain')}</p>}
            <button onClick={() => setStep(-1)} className="text-xs text-white/60 underline">{t('l_readAgain')}</button>
          </div>
        );
      })()}
      {step === 3 && (
        <div className="space-y-2 text-center py-2">
          <p className="text-3xl" aria-hidden>🎉</p>
          <p className="font-semibold">{t('l_done', { n: right })}</p>
          {!passed && <p className="text-xs text-lime-300">{t('l_reward')}</p>}
          {coins ? <p className="text-xs text-amber-300">{t('l_coins', { n: coins })}</p> : null}
          <Btn onClick={() => setStep(-1)}>{t('l_readAgain')}</Btn>
        </div>
      )}
    </div>
  );
}
