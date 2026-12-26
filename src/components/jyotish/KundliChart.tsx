/**
 * Jyotish Mitra round 3 — the birth chart drawing, North or South Indian style.
 * Every house is a button: tapping it opens its explanation.
 *
 * North Indian: houses are fixed (1 at the top centre, counting
 * anticlockwise), and each house shows its Rashi number.
 * South Indian: Rashis are fixed (Meena top-left, Mesha next, clockwise), and
 * the Lagna's box is marked with a diagonal line and "Lagna".
 */
import React from 'react';
import { GRAHA_SHORT, RASHI_NAMES, type BirthChart, type GrahaId } from '../../lib/jyotishApi';

export type ChartStyle = 'north' | 'south';

interface Props {
  chart: BirthChart;
  style: ChartStyle;
  onHouse: (house: number, rashi: number) => void;
  /**
   * 2.5D round 2: draw the chart as raised tiles with soft shadows, the
   * Lagna's house glowing and `lifted` (a house number) standing up. Off by
   * default, so other users of the chart (reports) look as before.
   */
  depth?: boolean;
  lifted?: number | null;
}

/** 2.5D round 2: shadows and a soft light for the raised tiles (sized for the 100×100 chart). */
function BoardDefs() {
  return (
    <defs>
      <filter id="kb-shadow" x="-20%" y="-20%" width="140%" height="150%">
        <feDropShadow dx="0" dy="0.9" stdDeviation="0.9" floodColor="#000" floodOpacity="0.6" />
      </filter>
      <filter id="kb-lift" x="-30%" y="-30%" width="160%" height="170%">
        <feDropShadow dx="0" dy="2.4" stdDeviation="1.8" floodColor="#000" floodOpacity="0.7" />
      </filter>
      <filter id="kb-glow" x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="1.2" result="b" />
        <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
      </filter>
      <linearGradient id="kb-tile" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#2a2f63" />
        <stop offset="100%" stopColor="#151935" />
      </linearGradient>
      <linearGradient id="kb-lagna" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#5b4a1c" />
        <stop offset="100%" stopColor="#2b2210" />
      </linearGradient>
    </defs>
  );
}

/** How a tile is drawn in the 2.5D board. */
function tileLook(depth: boolean, isLagna: boolean, isLifted: boolean): { fill?: string; filter?: string; style?: React.CSSProperties; className: string } {
  if (!depth) return { className: 'fill-white/[0.03] hover:fill-white/[0.08] stroke-neon-purple/60' };
  return {
    fill: isLagna ? 'url(#kb-lagna)' : 'url(#kb-tile)',
    filter: isLifted ? 'url(#kb-lift)' : 'url(#kb-shadow)',
    style: { transform: isLifted ? 'translateY(-1.6px)' : undefined, transition: 'transform 180ms ease-out' },
    className: isLagna ? 'stroke-amber-300/80' : 'stroke-neon-purple/50 hover:brightness-125',
  };
}

/** Up to two planet labels per line so crowded houses still fit. */
function lines(names: string[]): string[] {
  if (names.length <= 2) return names;
  const out: string[] = [];
  for (let i = 0; i < names.length; i += 2) out.push(names.slice(i, i + 2).join(' '));
  return out;
}

function labelFor(chart: BirthChart, id: GrahaId): string {
  const g = chart.grahas.find((x) => x.id === id);
  if (!g) return GRAHA_SHORT[id];
  return `${GRAHA_SHORT[id]}${g.retrograde && id !== 'rahu' && id !== 'ketu' ? 'ʀ' : ''}${g.combust ? 'ᶜ' : ''}`;
}

// North Indian: house polygons on a 100×100 square.
export const NORTH: Array<{ house: number; points: string; cx: number; cy: number }> = [
  { house: 1, points: '50,0 75,25 50,50 25,25', cx: 50, cy: 22 },
  { house: 2, points: '0,0 50,0 25,25', cx: 25, cy: 8 },
  { house: 3, points: '0,0 25,25 0,50', cx: 8, cy: 25 },
  { house: 4, points: '0,50 25,25 50,50 25,75', cx: 22, cy: 50 },
  { house: 5, points: '0,50 25,75 0,100', cx: 8, cy: 75 },
  { house: 6, points: '0,100 25,75 50,100', cx: 25, cy: 92 },
  { house: 7, points: '50,100 25,75 50,50 75,75', cx: 50, cy: 78 },
  { house: 8, points: '50,100 75,75 100,100', cx: 75, cy: 92 },
  { house: 9, points: '100,100 75,75 100,50', cx: 92, cy: 75 },
  { house: 10, points: '100,50 75,75 50,50 75,25', cx: 78, cy: 50 },
  { house: 11, points: '100,50 75,25 100,0', cx: 92, cy: 25 },
  { house: 12, points: '100,0 75,25 50,0', cx: 75, cy: 8 },
];

// South Indian: fixed Rashi boxes on a 4×4 grid (col, row).
export const SOUTH: Record<number, [number, number]> = {
  12: [0, 0], 1: [1, 0], 2: [2, 0], 3: [3, 0],
  4: [3, 1], 5: [3, 2], 6: [3, 3], 7: [2, 3],
  8: [1, 3], 9: [0, 3], 10: [0, 2], 11: [0, 1],
};

export function KundliChart({ chart, style, onHouse, depth = false, lifted = null }: Props) {
  const houseOfRashi = (rashi: number) => chart.houses.find((h) => h.rashi === rashi)!;
  const lagnaRashi = chart.houses[0].rashi;

  if (style === 'north') {
    return (
      <svg viewBox="-1 -1 102 102" className="w-full max-w-sm mx-auto aspect-square" role="group" aria-label="Birth chart, North Indian style">
        {depth && <BoardDefs />}
        {depth && <rect x={-1} y={-1} width={102} height={102} rx={3} fill="#0b0e24" />}
        {[...NORTH].sort((a, b) => (a.house === lifted ? 1 : 0) - (b.house === lifted ? 1 : 0)).map((cell) => {
          const h = chart.houses[cell.house - 1];
          const names = lines(h.grahas.map((g) => labelFor(chart, g)));
          const look = tileLook(depth, cell.house === 1, cell.house === lifted);
          return (
            <g key={cell.house} role="button" tabIndex={0} aria-label={`House ${cell.house}, ${RASHI_NAMES[h.rashi - 1]}${names.length ? `, ${h.grahas.join(', ')}` : ''}`}
              onClick={() => onHouse(cell.house, h.rashi)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onHouse(cell.house, h.rashi); }}
              className="cursor-pointer focus:outline-none">
              <g style={look.style}>
                <polygon points={cell.points} className={look.className} fill={look.fill} filter={look.filter} strokeWidth={0.5} />
                <text x={cell.cx} y={cell.cy - 4} textAnchor="middle" className="fill-white/40" fontSize={3.6}>{h.rashi}</text>
                {names.map((n, i) => (
                  <text key={n} x={cell.cx} y={cell.cy + 1 + i * 4.2} textAnchor="middle" className="fill-white" fontSize={3.6} fontWeight={700} filter={depth ? 'url(#kb-glow)' : undefined}>{n}</text>
                ))}
              </g>
            </g>
          );
        })}
        <text x={50} y={29} textAnchor="middle" className="fill-neon-blue" fontSize={2.8}>{chart.lagna ? 'Lagna' : 'Moon'}</text>
      </svg>
    );
  }

  return (
    <svg viewBox="-1 -1 102 102" className="w-full max-w-sm mx-auto aspect-square" role="group" aria-label="Birth chart, South Indian style">
      {depth && <BoardDefs />}
      {depth && <rect x={-1} y={-1} width={102} height={102} rx={3} fill="#0b0e24" />}
      {Object.entries(SOUTH).sort(([a], [b]) => (houseOfRashi(Number(a)).house === lifted ? 1 : 0) - (houseOfRashi(Number(b)).house === lifted ? 1 : 0)).map(([r, [col, row]]) => {
        const rashi = Number(r);
        const h = houseOfRashi(rashi);
        const x = col * 25;
        const y = row * 25;
        const names = lines(h.grahas.map((g) => labelFor(chart, g)));
        const look = tileLook(depth, rashi === lagnaRashi, h.house === lifted);
        const pad = depth ? 0.6 : 0;
        return (
          <g key={rashi} role="button" tabIndex={0} aria-label={`${RASHI_NAMES[rashi - 1]}, house ${h.house}${names.length ? `, ${h.grahas.join(', ')}` : ''}`}
            onClick={() => onHouse(h.house, rashi)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onHouse(h.house, rashi); }}
            className="cursor-pointer focus:outline-none">
            <g style={look.style}>
              <rect x={x + pad} y={y + pad} width={25 - pad * 2} height={25 - pad * 2} rx={depth ? 1.4 : 0} className={look.className} fill={look.fill} filter={look.filter} strokeWidth={0.5} />
              {rashi === lagnaRashi && <line x1={x} y1={y + 6} x2={x + 6} y2={y} className="stroke-neon-blue" strokeWidth={0.6} />}
              <text x={x + 24} y={y + 4} textAnchor="end" className="fill-white/40" fontSize={3}>{RASHI_NAMES[rashi - 1]}</text>
              {rashi === lagnaRashi && <text x={x + 1.5} y={y + 23.5} className="fill-neon-blue" fontSize={2.8}>{chart.lagna ? 'Lagna' : 'Moon'}</text>}
              {names.map((n, i) => (
                <text key={n} x={x + 12.5} y={y + 10 + i * 4.2} textAnchor="middle" className="fill-white" fontSize={3.6} fontWeight={700} filter={depth ? 'url(#kb-glow)' : undefined}>{n}</text>
              ))}
            </g>
          </g>
        );
      })}
      <text x={50} y={48} textAnchor="middle" className="fill-white/50" fontSize={4}>Rashi chart</text>
      <text x={50} y={54} textAnchor="middle" className="fill-white/30" fontSize={2.8}>tap a box to learn more</text>
    </svg>
  );
}
