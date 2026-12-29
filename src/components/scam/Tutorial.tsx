/**
 * UPI Scam Buster — the practice round: three messages and no clock. Each one
 * says what to look at (the clue words glow on the message) and which way to
 * swipe; a wrong choice just says "try again". The first round a new player
 * opens starts here, and "How to play" can open it any time.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { screenLabels, useScamT } from '../../lib/scam/i18n';
import { render } from '../../lib/scam/content';
import { msgText } from '../../lib/scam/msgLangs';
import { pattern } from '../../lib/scam/content';
import { drawPhone } from '../../lib/scam/draw';
import { worldTheme } from '../../lib/scam/theme';
import { tutorialSteps, type TutorialStep } from '../../lib/scam/howto';
import type { Answer } from '../../lib/scam/sim';

const SWIPE = 80;
const HAND_CSS = `
@keyframes tut-left { 0% { transform: translate(0,0); opacity: 0 } 20% { opacity: 1 } 80% { transform: translate(-70px,0); opacity: 1 } 100% { opacity: 0 } }
@keyframes tut-right { 0% { transform: translate(0,0); opacity: 0 } 20% { opacity: 1 } 80% { transform: translate(70px,0); opacity: 1 } 100% { opacity: 0 } }
@keyframes tut-up { 0% { transform: translate(0,0); opacity: 0 } 20% { opacity: 1 } 80% { transform: translate(0,-70px); opacity: 1 } 100% { opacity: 0 } }
@keyframes tut-shake { 0%,100% { transform: translateX(0) } 25% { transform: translateX(-8px) } 75% { transform: translateX(8px) } }
@keyframes tut-shake2 { 0%,100% { transform: translateX(0) } 25% { transform: translateX(-8px) } 75% { transform: translateX(8px) } }
@media (prefers-reduced-motion: reduce) { .tut-hand { animation: none !important } .tut-shake { animation: none !important } }
`;

export function Tutorial({ onDone, onClose }: { onDone: () => void; onClose: () => void }) {
  const { t, lang } = useScamT();
  const steps = useMemo<TutorialStep[]>(() => tutorialSteps(), []);
  const [i, setI] = useState(0);
  const [miss, setMiss] = useState(0);
  const [ok, setOk] = useState(false);
  const [drag, setDrag] = useState({ x: 0, y: 0 });
  const from = useRef<{ x: number; y: number } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const done = i >= steps.length;
  const step = steps[Math.min(i, steps.length - 1)];

  const redraw = useCallback(() => {
    const c = canvasRef.current;
    if (!c || done) return;
    const v = render(step.item, msgText(lang, step.item.pid, pattern(step.item.pid).from));
    drawPhone(c, {
      kind: v.kind, from: v.from, body: v.body, stamp: t('practice'), practiceLine: t('practiceLine'), sub: t(`kind_${v.kind}`), labels: screenLabels(t),
      marks: step.marks.length ? [...step.marks, ...v.clues] : undefined,
    }, worldTheme(1));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, lang, done]);
  useEffect(() => { redraw(); }, [redraw]);
  useEffect(() => {
    const c = canvasRef.current;
    const ro = c && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => redraw()) : null;
    if (c) ro?.observe(c);
    return () => ro?.disconnect();
  }, [redraw]);

  const answer = useCallback((a: Answer) => {
    if (done || ok) return;
    if (a === step.answer) {
      setOk(true);
      window.setTimeout(() => { setOk(false); setMiss(0); setI((n) => n + 1); }, 700);
    } else setMiss((m) => m + 1);
  }, [done, ok, step]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); answer('scam'); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); answer('safe'); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); answer('check'); }
      else if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [answer, onClose]);

  const onDown = (e: React.PointerEvent) => { (e.target as HTMLElement).setPointerCapture?.(e.pointerId); from.current = { x: e.clientX, y: e.clientY }; };
  const onMove = (e: React.PointerEvent) => { if (from.current) setDrag({ x: e.clientX - from.current.x, y: e.clientY - from.current.y }); };
  const onUp = () => {
    if (!from.current) return;
    from.current = null;
    if (drag.x <= -SWIPE) answer('scam'); else if (drag.x >= SWIPE) answer('safe'); else if (drag.y <= -SWIPE) answer('check');
    setDrag({ x: 0, y: 0 });
  };
  const hand = step.answer === 'scam' ? 'tut-left' : step.answer === 'safe' ? 'tut-right' : 'tut-up';

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={t('tutTitle')} className="fixed inset-0 z-[310] bg-[#0a121a] flex flex-col select-none">
      <style>{HAND_CSS}</style>
      <div className="flex items-center gap-2 px-3 pt-3 pb-2 shrink-0">
        <div className="flex-1 min-w-0">
          <p className="text-white font-black text-sm">🎓 {t('tutTitle')}</p>
          {!done && <p className="text-white/60 text-[11px]">{t('tutStep', { i: i + 1, n: steps.length })}</p>}
        </div>
        <button onClick={onClose} className="px-3 py-2 rounded-xl bg-white/10 text-white text-xs font-bold">{t('skip')}</button>
      </div>
      {done ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-3 p-6 text-center">
          <p className="text-5xl" aria-hidden="true">🛡️</p>
          <p className="text-white font-black text-xl">{t('tutDone')}</p>
          <p className="text-white/75 text-sm max-w-xs">{t('tutDoneLine')}</p>
          <button onClick={onDone} className="mt-2 px-8 py-3 rounded-2xl bg-sky-300 text-black font-black">{t('startPlaying')}</button>
        </div>
      ) : (
        <>
          <div className="px-3 shrink-0 w-full max-w-md mx-auto">
            <p role="status" className={`rounded-2xl px-4 py-3 text-sm leading-snug ${miss ? 'bg-red-500/15 border border-red-400/40 text-red-100' : 'bg-sky-300/10 border border-sky-300/30 text-white/90'}`}>
              {miss ? t('tutTryAgain') : t(step.text)}
            </p>
          </div>
          <div className="flex-1 min-h-0 relative flex items-center justify-center px-3 py-3">
            <div className={`relative w-full max-w-sm h-full max-h-[560px] touch-none ${miss ? 'tut-shake' : ''}`} style={miss ? { animation: `${miss % 2 ? 'tut-shake' : 'tut-shake2'} 0.3s` } : undefined}>
              <div className="w-full h-full" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
                style={{ transform: `translate(${drag.x}px, ${Math.min(0, drag.y)}px) rotate(${drag.x / 25}deg)`, transition: from.current ? 'none' : 'transform 0.2s' }}>
                <canvas ref={canvasRef} role="img" className="w-full h-full" aria-label={t(step.text)} />
              </div>
              {!ok && <span className="tut-hand pointer-events-none absolute left-1/2 top-1/2 -ml-4 text-4xl" style={{ animation: `${hand} 1.8s ease-in-out infinite` }} aria-hidden="true">👆</span>}
              {ok && <div className="absolute top-16 left-1/2 -translate-x-1/2 px-4 py-2 rounded-2xl bg-lime-500 text-black font-black text-lg">✓ {t('right')}</div>}
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 px-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] shrink-0 w-full max-w-md mx-auto">
            <button onClick={() => answer('scam')} className={`py-4 rounded-2xl bg-red-600 text-white font-black ${step.answer === 'scam' ? 'ring-4 ring-white/70' : ''}`}>← {t('scam')}</button>
            <button onClick={() => answer('check')} className={`py-4 rounded-2xl bg-amber-400 text-black font-black text-sm ${step.answer === 'check' ? 'ring-4 ring-white/70' : ''}`}>↑ {t('check')}</button>
            <button onClick={() => answer('safe')} className={`py-4 rounded-2xl bg-lime-500 text-black font-black ${step.answer === 'safe' ? 'ring-4 ring-white/70' : ''}`}>{t('safe')} →</button>
          </div>
        </>
      )}
    </div>,
    document.body,
  );
}
