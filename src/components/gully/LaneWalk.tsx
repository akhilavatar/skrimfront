/**
 * Gully Cricket round 6: the map as a walk down the lane. The overs around
 * where you are stand as doorsteps along a winding path, you stand at your
 * next over, and the full grid of the gully is behind "All overs".
 */
import { useGullyT } from '../../lib/gully/i18n';

const fmt = (n: number) => n.toLocaleString('en-IN');
const ROW = 64;

export interface WalkStep { n: number; open: boolean; stars: number }

export function LaneWalk({ steps, next, colour, onPlay }: { steps: WalkStep[]; next: number; colour: string; onPlay: (n: number) => void }) {
  const { t } = useGullyT();
  // the path runs bottom (earlier overs) to top (later ones), swinging left and right
  const pts = steps.map((s, i) => ({ s, x: 50 + Math.sin(i * 1.1) * 32, y: (steps.length - 1 - i) * ROW + 36 }));
  const h = steps.length * ROW + 16;
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' ');
  return (
    <div className="relative mb-3 rounded-2xl overflow-hidden border border-white/10" style={{ height: h, background: `linear-gradient(180deg, #1f2937, ${colour}55)` }}>
      <svg className="absolute inset-0 w-full h-full" viewBox={`0 0 100 ${h}`} preserveAspectRatio="none" aria-hidden="true">
        <path d={path} stroke="#d6d3d1" strokeOpacity="0.35" strokeWidth="9" fill="none" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        <path d={path} stroke="#fef3c7" strokeOpacity="0.5" strokeWidth="1.5" strokeDasharray="4 6" fill="none" vectorEffect="non-scaling-stroke" />
      </svg>
      {pts.map(({ s, x, y }) => {
        const special = s.n % 1000 === 0 ? '🏆' : s.n % 100 === 0 ? '👑' : s.n % 10 === 0 ? '⚡' : null;
        const here = s.n === next;
        return (
          <button key={s.n} disabled={!s.open} onClick={() => onPlay(s.n)} aria-label={`${t('over', { n: s.n })}${s.open ? '' : ', locked'}${here ? `, ${t('youAreHere')}` : ''}`}
            className={`absolute -translate-x-1/2 -translate-y-1/2 w-14 h-14 rounded-2xl flex flex-col items-center justify-center border-2 shadow-lg ${here ? 'border-amber-300 bg-amber-300 text-black' : s.open ? 'border-white/30 bg-[#292524] text-white' : 'border-white/10 bg-[#1c1917] text-white/35'}`}
            style={{ left: `${x}%`, top: y }}>
            <span className="font-black text-sm leading-none">{special ?? (s.open ? fmt(s.n) : '🔒')}</span>
            <span className={`text-[9px] leading-none mt-1 ${here ? 'text-black/70' : 'text-amber-300'}`}>{s.stars ? '★'.repeat(s.stars) : ' '}</span>
            {here && <span className="absolute -top-6 text-2xl drop-shadow" aria-hidden="true">🏏</span>}
          </button>
        );
      })}
    </div>
  );
}
