/**
 * Gully Cricket Super Over — How to play, any time: small moving pictures of
 * early, perfect and late timing and of a lofted shot, the gully rules, and
 * the controls for the device you are on. Opens the first time you play, and
 * from the ? in an over, the map and Settings.
 */
import { useGullyT } from '../../lib/gully/i18n';
import { isTouch, loadLefty } from '../../lib/gully/settings';
import { reducedMotion } from '../../lib/threeD';

const RULES = ['rule_four', 'rule_six', 'rule_wall', 'rule_window', 'rule_tip', 'rule_catch', 'rule_wkts'];

/** The lane seen from above: the ball comes down, the bat meets it, and it goes left, straight or right. */
function TimingPicture({ still, lefty }: { still: boolean; lefty: boolean }) {
  const { t } = useGullyT();
  // early goes to the leg side: the left of the lane for a right-hander, the right for a left-hander
  const dirs = [{ k: 'early', dx: lefty ? 70 : -70, c: '#fbbf24' }, { k: 'perfect', dx: 0, c: '#a3e635' }, { k: 'late', dx: lefty ? -70 : 70, c: '#fb923c' }];
  return (
    <div className="grid grid-cols-3 gap-2" aria-hidden="true">
      {dirs.map((d, i) => (
        <figure key={d.k} className="rounded-2xl bg-white/5 border border-white/10 p-1.5 text-center">
          <svg viewBox="0 0 100 150" className="w-full h-auto">
            <rect x="15" y="4" width="70" height="142" rx="6" fill="#57534e" />
            <rect x="40" y="4" width="20" height="142" fill="#a8a29e" opacity="0.5" />
            <rect x="15" y="4" width="70" height="10" fill="#b45309" />
            {/* the bat */}
            <rect x="44" y="120" width="12" height="4" rx="2" fill="#c8a165" />
            <circle r="4" fill="#ef4444" cx="50" cy="20">
              {!still && <animate attributeName="cy" values="20;120;120" keyTimes="0;0.45;1" dur="2.4s" begin={`${i * 0.25}s`} repeatCount="indefinite" />}
            </circle>
            <line x1="50" y1="120" x2={50 + d.dx * 0.5} y2="20" stroke={d.c} strokeWidth="3" strokeDasharray="5 4" opacity="0.9" />
            <polygon points={`${50 + d.dx * 0.5},16 ${46 + d.dx * 0.5},26 ${54 + d.dx * 0.5},26`} fill={d.c} />
          </svg>
          <figcaption className="text-[11px] font-black" style={{ color: d.c }}>{t(`ht_${d.k}`)}</figcaption>
        </figure>
      ))}
    </div>
  );
}

/** Hold, then let go: the meter fills, and the ball flies onto the end house roof. */
function LoftPicture({ still }: { still: boolean }) {
  const { t } = useGullyT();
  return (
    <figure className="rounded-2xl bg-white/5 border border-white/10 p-2 flex items-center gap-3" aria-hidden="true">
      <svg viewBox="0 0 160 80" className="w-40 h-20 shrink-0">
        <rect x="0" y="66" width="160" height="14" fill="#57534e" />
        <rect x="118" y="36" width="42" height="30" fill="#fde68a" />
        <polygon points="114,36 164,36 150,24 128,24" fill="#b45309" />
        <rect x="8" y="8" width="8" height="50" rx="4" fill="#ffffff22" />
        <rect x="8" y="58" width="8" height="0" rx="4" fill="#7dd3fc">
          {!still && <animate attributeName="height" values="0;50;50;0" keyTimes="0;0.35;0.9;1" dur="2.6s" repeatCount="indefinite" />}
          {!still && <animate attributeName="y" values="58;8;8;58" keyTimes="0;0.35;0.9;1" dur="2.6s" repeatCount="indefinite" />}
        </rect>
        <path id="loftArc" d="M30 62 Q 85 -10 138 26" fill="none" stroke="#a3e635" strokeWidth="2" strokeDasharray="4 4" />
        <circle r="4" fill="#ef4444" cx="30" cy="62">
          {!still && <animateMotion dur="2.6s" keyPoints="0;0;1;1" keyTimes="0;0.4;0.85;1" calcMode="linear" repeatCount="indefinite" path="M30 62 Q 85 -10 138 26" />}
        </circle>
      </svg>
      <figcaption className="text-white/85 text-xs">{t('ht_loft')}</figcaption>
    </figure>
  );
}

export function HowToSheet({ onClose, onNets }: { onClose: () => void; onNets?: () => void }) {
  const { t } = useGullyT();
  const still = reducedMotion();
  const lefty = loadLefty();
  return (
    <div role="dialog" aria-modal="true" aria-label={t('howToPlay')} className="fixed inset-0 z-[320] bg-black/75 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full max-w-sm max-h-[92dvh] overflow-y-auto overscroll-contain bg-[#1c1917] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 pb-[calc(env(safe-area-inset-bottom)+1.5rem)]" onClick={(e) => e.stopPropagation()}>
        <p className="text-white font-black text-lg">🏏 {t('howToPlay')}</p>
        <p className="text-white/70 text-xs mt-1 mb-3">{t(isTouch() ? 'ht_touch' : 'ht_keys')}</p>
        <TimingPicture still={still} lefty={lefty} />
        <p className="text-white/80 text-xs mt-2 mb-3">{t(lefty ? 'rule_timing_lefty' : 'rule_timing')}</p>
        <LoftPicture still={still} />
        <p className="text-white font-black text-sm mt-4 mb-1.5">{t('howTitle')}</p>
        <ul className="space-y-1.5 text-white/85 text-sm">
          {RULES.map((k) => <li key={k}>• {t(k)}</li>)}
        </ul>
        <p className="text-white/55 text-[11px] mt-3">{t('ht_ring')}</p>
        <p className="text-white font-black text-sm mt-4 mb-1.5">{t('ht_more')}</p>
        <ul className="space-y-1.5 text-white/85 text-sm">
          {['ht_aim', 'ht_step', 'ht_defend', 'ht_gaps'].map((k) => <li key={k}>• {t(k)}</li>)}
        </ul>
        <div className="flex gap-2 mt-4">
          {onNets && <button onClick={onNets} className="flex-1 py-3 rounded-2xl bg-white/10 text-white text-sm font-bold">🥅 {t('nets')}</button>}
          <button onClick={onClose} className="flex-1 py-3 rounded-2xl bg-amber-300 text-black font-black">{t('gotIt')}</button>
        </div>
      </div>
    </div>
  );
}
