/**
 * UPI Scam Buster — "How to play", open from the map, the "?" in a round and
 * Settings at any time. The words fit the device: swipe and tap on a phone,
 * keys on a computer. A small moving picture shows the swipe.
 */
import { createPortal } from 'react-dom';
import { useScamT } from '../../lib/scam/i18n';
import { isTouch } from '../../lib/scam/howto';

const SWIPE_CSS = `
@keyframes scam-swipe { 0%,12% { transform: translateX(0) rotate(0) } 32% { transform: translateX(-46px) rotate(-10deg) } 44%,56% { transform: translateX(0) rotate(0) } 76% { transform: translateX(46px) rotate(10deg) } 88%,100% { transform: translateX(0) rotate(0) } }
@keyframes scam-swipe-l { 0%,20% { opacity: 0 } 32% { opacity: 1 } 44%,100% { opacity: 0 } }
@keyframes scam-swipe-r { 0%,64% { opacity: 0 } 76% { opacity: 1 } 88%,100% { opacity: 0 } }
@media (prefers-reduced-motion: reduce) { .scam-swipe-card, .scam-swipe-l, .scam-swipe-r { animation: none !important } }
`;

/** The little swipe picture: a message card that leans to Scam, then to Safe. */
export function SwipePicture() {
  const { t } = useScamT();
  return (
    <div className="relative h-28 flex items-center justify-center my-2" aria-hidden="true">
      <style>{SWIPE_CSS}</style>
      <span className="scam-swipe-l absolute left-3 px-2 py-1 rounded-lg border-2 border-red-400 text-red-300 text-xs font-black" style={{ animation: 'scam-swipe-l 4s infinite' }}>← {t('scam')}</span>
      <div className="scam-swipe-card w-20 h-24 rounded-2xl bg-gradient-to-b from-slate-700 to-sky-800 border-2 border-black/60 p-1.5 flex flex-col justify-end" style={{ animation: 'scam-swipe 4s ease-in-out infinite' }}>
        <div className="h-6 rounded-md bg-white/90" />
      </div>
      <span className="scam-swipe-r absolute right-3 px-2 py-1 rounded-lg border-2 border-lime-400 text-lime-300 text-xs font-black" style={{ animation: 'scam-swipe-r 4s infinite' }}>{t('safe')} →</span>
    </div>
  );
}

export function HowToSheet({ onClose, onPractice }: { onClose: () => void; onPractice?: () => void }) {
  const { t } = useScamT();
  const touch = isTouch();
  const lines = ['help1', touch ? 'help2Touch' : 'help2Keys', touch ? 'help3Touch' : 'help3Keys', 'help4', 'help5', 'help6'];
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={t('howTo')} className="fixed inset-0 z-[300] bg-black/70 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full max-w-sm max-h-[88dvh] overflow-y-auto overscroll-contain bg-[#0f1a24] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]" onClick={(e) => e.stopPropagation()}>
        <p className="text-white font-black text-lg">{t('howTo')} 🛡️</p>
        <p className="text-white/60 text-xs">{t('howToLine')}</p>
        <SwipePicture />
        {lines.map((k) => <p key={k} className="text-white/80 text-sm mb-2 leading-snug">• {t(k)}</p>)}
        {onPractice && <button onClick={onPractice} className="w-full mt-2 py-3 rounded-2xl bg-sky-300 text-black font-black">🎓 {t('practiceRound')}</button>}
        <button onClick={onClose} className="w-full mt-2 py-2.5 rounded-2xl bg-white/10 text-white text-sm font-bold">{t('close')}</button>
      </div>
    </div>,
    document.body,
  );
}
