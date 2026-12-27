/**
 * Awaaz Uchhal — the level map as a winding village road: the levels of one
 * part (up to 100) sit on a road that snakes down the screen, 5 to a row,
 * with the part's flag at the top and the boss or journey at the end.
 * Pure drawing: which levels are open and their stars come from the caller.
 */
import { Lock } from 'lucide-react';

export interface RoadStop { level: number; open: boolean; stars: number; next: boolean; boss: string | null; badge?: boolean }

const PER_ROW = 5;
const ROW_H = 74;

export function LevelRoad({ stops, onPlay, label }: { stops: RoadStop[]; onPlay: (level: number) => void; label: string }) {
  const rows = Math.ceil(stops.length / PER_ROW);
  // each stop's place (in % across, px down): rows go left to right, then right to left
  const place = (i: number) => {
    const r = Math.floor(i / PER_ROW), c = i % PER_ROW;
    const col = r % 2 === 0 ? c : PER_ROW - 1 - c;
    return { x: 10 + col * 20, y: 46 + r * ROW_H };
  };
  const height = 46 + rows * ROW_H;
  const points = stops.map((_, i) => place(i));
  // the road: straight along a row, a curve down to the next row
  let d = '';
  points.forEach((p, i) => {
    if (i === 0) { d = `M ${p.x} ${p.y}`; return; }
    const q = points[i - 1];
    if (p.y === q.y) d += ` L ${p.x} ${p.y}`;
    else { const bend = q.x > 50 ? 8 : -8; d += ` C ${q.x + bend} ${q.y}, ${p.x + bend} ${p.y}, ${p.x} ${p.y}`; }
  });
  return (
    <div className="relative w-full" style={{ height }} aria-label={label}>
      <svg className="absolute inset-0 w-full h-full" viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" aria-hidden="true">
        <path d={d} fill="none" stroke="rgba(214,170,110,0.35)" strokeWidth={9} strokeLinecap="round" vectorEffect="non-scaling-stroke" style={{ strokeWidth: 26 }} />
        <path d={d} fill="none" stroke="rgba(255,255,255,0.18)" strokeDasharray="2 6" vectorEffect="non-scaling-stroke" style={{ strokeWidth: 2 }} />
      </svg>
      <p className="absolute left-1 top-0 text-[11px] font-black text-amber-200">🚩 {label}</p>
      {stops.map((st, i) => {
        const p = points[i];
        const big = !!st.boss;
        return (
          <button key={st.level} disabled={!st.open} onClick={() => onPlay(st.level)}
            aria-label={`Level ${st.level}${st.open ? (st.next ? ', play next' : '') : ', locked'}`}
            className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 flex flex-col items-center justify-center active:scale-95 transition
              ${big ? 'w-16 h-16' : 'w-12 h-12'}
              ${!st.open ? 'bg-[#1a1712] border-white/10 text-white/25' : st.next ? 'bg-amber-400 border-amber-200 text-black shadow-[0_0_0_4px_rgba(251,191,36,0.25)] animate-pulse' : st.stars ? 'bg-[#3b2f1a] border-amber-300/70 text-white' : 'bg-[#2a241b] border-white/20 text-white'}`}
            style={{ left: `${p.x}%`, top: p.y }}>
            {!st.open ? <Lock className="w-3.5 h-3.5" /> : <span className={`font-black leading-none ${big ? 'text-base' : 'text-xs'}`}>{st.boss ?? ''}{st.level}</span>}
            {st.open && st.stars > 0 && <span className="text-[9px] leading-none text-yellow-300 mt-0.5">{'★'.repeat(st.stars)}</span>}
            {st.badge && <span className="absolute -top-1 -right-1 text-[11px]" aria-label="time badge">⏱️</span>}
          </button>
        );
      })}
    </div>
  );
}
