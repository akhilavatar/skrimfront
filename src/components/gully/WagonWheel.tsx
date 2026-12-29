/**
 * Gully Cricket: the wagon wheel. Where each ball of the over went, seen
 * from above with you at the bottom: sixes gold, fours blue, runs white,
 * nothing grey, outs red with a cross.
 */
import { wagonColour, wagonEnd } from '../../lib/gully/cam';
import type { Outcome } from '../../lib/gully/sim';

const CX = 80, CY = 104;

export default function WagonWheel({ results, laneEnd, lefty, label }: { results: Outcome[]; laneEnd: number; lefty?: boolean; label: string }) {
  return (
    <figure className="mt-3 rounded-2xl bg-white/5 border border-white/10 p-2">
      <figcaption className="text-white/70 text-[11px] font-bold text-left px-1">{label}</figcaption>
      <svg viewBox="0 0 160 112" className="w-full max-w-[220px] mx-auto block" role="img" aria-label={label}>
        {/* the lane from above: its walls, the pitch and the end house */}
        <path d="M80 104 L4 30 A92 92 0 0 1 156 30 Z" fill="#78716c22" stroke="#ffffff22" />
        <rect x="76" y="40" width="8" height="64" rx="2" fill="#d6d3d133" />
        {results.map((o, i) => {
          const e = wagonEnd(o, laneEnd, lefty), col = wagonColour(o);
          if (o.how === 'miss' || o.how === 'bowled') return <circle key={i} cx={CX + (i - 2.5) * 5} cy={CY + 4} r={2} fill={col} />;
          return (
            <g key={i}>
              <line x1={CX} y1={CY} x2={e.x} y2={e.y} stroke={col} strokeWidth={o.runs >= 4 ? 2.4 : 1.6} strokeLinecap="round" strokeDasharray={o.loft ? '0' : '3 2'} />
              {o.out ? <path d={`M${e.x - 3} ${e.y - 3} L${e.x + 3} ${e.y + 3} M${e.x + 3} ${e.y - 3} L${e.x - 3} ${e.y + 3}`} stroke={col} strokeWidth={2} /> : <circle cx={e.x} cy={e.y} r={2.4} fill={col} />}
            </g>
          );
        })}
        <circle cx={CX} cy={CY} r={3.5} fill="#fde68a" />
      </svg>
    </figure>
  );
}
