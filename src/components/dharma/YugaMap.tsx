/**
 * Sanatana Dharma round 1: the Yuga Yatra map. Four floating islands, one per
 * age, joined by a winding path from golden Satya Yuga down to iron Kali
 * Yuga. Each island carries its sign (lotus, sacred fire, flute, lamp), the
 * legs dharma stands on, and how far you've read. 2.5D: SVG on a card that
 * leans as you drag, so it shows on every phone. The same choices are real
 * buttons under the view.
 */
import React, { useId } from 'react';
import { DepthCard, DepthDefs, depthFilter, PickButtons } from '../depth';
import { YUGAS } from '../../lib/dharma/yugas';
import type { YugaId } from '../../lib/dharma/types';

const W = 400;
const H = 320;
const SPOT: Record<YugaId, [number, number]> = { satya: [110, 70], treta: [290, 122], dvapara: [110, 180], kali: [290, 240] };
const HW = 62;
const HH = 22;

function Sign({ id, x, y, c }: { id: YugaId; x: number; y: number; c: string }) {
  if (id === 'satya') {
    return (
      <g>
        {Array.from({ length: 10 }, (_, i) => {
          const a = (i / 10) * Math.PI * 2;
          return <line key={i} x1={x + Math.cos(a) * 16} y1={y - 14 + Math.sin(a) * 16} x2={x + Math.cos(a) * 22} y2={y - 14 + Math.sin(a) * 22} stroke="#FFE08A" strokeWidth={1.5} strokeOpacity={0.7} />;
        })}
        {[-2, -1, 0, 1, 2].map((k) => (
          <path key={k} d={`M${x} ${y - 2} Q${x + k * 6 - 6} ${y - 14} ${x + k * 5} ${y - 24} Q${x + k * 6 + 6} ${y - 14} ${x} ${y - 2} Z`} fill={k === 0 ? '#fda4af' : '#fecdd3'} stroke="#be185d" strokeOpacity={0.4} strokeWidth={0.6} />
        ))}
      </g>
    );
  }
  if (id === 'treta') {
    return (
      <g>
        <path d={`M${x - 14} ${y} L${x + 14} ${y} L${x + 10} ${y - 8} L${x - 10} ${y - 8} Z`} fill="#78716c" />
        <path d={`M${x - 8} ${y - 8} Q${x} ${y - 34} ${x + 8} ${y - 8} Z`} fill="#f97316" />
        <path d={`M${x - 4} ${y - 8} Q${x} ${y - 22} ${x + 4} ${y - 8} Z`} fill="#fde047" />
      </g>
    );
  }
  if (id === 'dvapara') {
    return (
      <g>
        <line x1={x - 18} y1={y - 4} x2={x + 18} y2={y - 14} stroke="#a16207" strokeWidth={4} strokeLinecap="round" />
        {[-10, -3, 4, 11].map((d) => <circle key={d} cx={x + d} cy={y - 9 - d * 0.28} r={1} fill="#1c1917" />)}
        <path d={`M${x + 16} ${y - 14} Q${x + 24} ${y - 34} ${x + 12} ${y - 40} Q${x + 8} ${y - 28} ${x + 16} ${y - 14} Z`} fill="#0d9488" />
        <ellipse cx={x + 14} cy={y - 32} rx={3.5} ry={4.5} fill="#1d4ed8" />
        <circle cx={x + 14} cy={y - 32} r={1.6} fill="#fbbf24" />
      </g>
    );
  }
  return (
    <g>
      <path d={`M${x - 14} ${y - 6} Q${x} ${y + 6} ${x + 14} ${y - 6} Z`} fill="#b45309" />
      <path d={`M${x + 10} ${y - 6} L${x + 18} ${y - 10}`} stroke="#b45309" strokeWidth={3} strokeLinecap="round" />
      <path d={`M${x - 3} ${y - 7} Q${x} ${y - 24} ${x + 3} ${y - 7} Z`} fill="#fde047" />
      <circle cx={x} cy={y - 14} r={9} fill={c} fillOpacity={0.25} />
    </g>
  );
}

export function YugaMap({ progress, onPick }: {
  /** Finished and total chapters per yuga. */
  progress: Record<YugaId, { done: number; total: number }>;
  onPick: (id: YugaId) => void;
}) {
  const fid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const pts = YUGAS.map((y) => SPOT[y.id]);
  const road = pts.map(([x, y], i) => {
    if (i === 0) return `M${x} ${y + 10}`;
    const [px, py] = pts[i - 1];
    return `C${px + (x > px ? 90 : -90)} ${py + 30} ${x + (x > px ? -90 : 90)} ${y - 10} ${x} ${y + 10}`;
  }).join(' ');

  return (
    <div className="flex flex-col gap-2">
      <DepthCard maxDeg={6} radius={24} askButton={false} ariaLabel="Map of the four yugas">
        <div className="rounded-3xl overflow-hidden border border-white/10" style={{ background: 'radial-gradient(ellipse at 30% 10%, #f5b70033, #120a1f 60%, #07050d)' }}>
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block select-none" role="group" aria-label={`The four yugas. ${YUGAS.map((y) => `${y.name}: ${progress[y.id].done} of ${progress[y.id].total} stories read`).join('. ')}.`}>
            <DepthDefs id={fid} />
            {Array.from({ length: 30 }, (_, i) => <circle key={i} cx={(i * 131) % W} cy={(i * 71) % H} r={i % 4 ? 0.8 : 1.4} fill="#fff" fillOpacity={0.5} />)}
            <path d={road} fill="none" stroke="#fde68a" strokeOpacity={0.35} strokeWidth={3} strokeDasharray="2 7" strokeLinecap="round" />
            {YUGAS.map((y) => {
              const [x, cy] = SPOT[y.id];
              const p = progress[y.id];
              const frac = p.total ? p.done / p.total : 0;
              const dia = (dy: number) => `M${x} ${cy - HH + dy} L${x + HW} ${cy + dy} L${x} ${cy + HH + dy} L${x - HW} ${cy + dy} Z`;
              return (
                <g
                  key={y.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`${y.name}, ${y.tagline}. ${p.done} of ${p.total} stories read.`}
                  onClick={() => onPick(y.id)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(y.id); } }}
                  style={{ cursor: 'pointer' }}
                >
                  <ellipse cx={x} cy={cy + HH + 16} rx={HW * 0.7} ry={7} fill="#000" fillOpacity={0.45} />
                  <path d={`M${x - HW} ${cy} L${x} ${cy + HH} L${x + HW} ${cy} L${x + HW} ${cy + 10} L${x} ${cy + HH + 10} L${x - HW} ${cy + 10} Z`} fill={y.colors[0]} fillOpacity={0.55} />
                  <path d={dia(0)} fill={y.colors[0]} filter={depthFilter(fid, 'bevel')} />
                  <path d={dia(0)} fill="none" stroke={y.colors[1]} strokeWidth={1.2} strokeOpacity={0.8} />
                  <g filter={depthFilter(fid, 'shadow')}><Sign id={y.id} x={x} y={cy + 4} c={y.colors[1]} /></g>
                  <text x={x} y={cy + HH + 26} textAnchor="middle" fontSize={12} fontWeight={800} fill="#fff" filter={depthFilter(fid, 'shadow')}>{y.name}</text>
                  <g>
                    {Array.from({ length: 4 }, (_, i) => (
                      <rect key={i} x={x - 15 + i * 8} y={cy + HH + 31} width={5} height={5} rx={1.5} fill={i < y.legs ? y.colors[1] : '#ffffff'} fillOpacity={i < y.legs ? 0.95 : 0.15} />
                    ))}
                  </g>
                  <rect x={x - 26} y={cy + HH + 40} width={52} height={3} rx={1.5} fill="#fff" fillOpacity={0.15} />
                  <rect x={x - 26} y={cy + HH + 40} width={52 * frac} height={3} rx={1.5} fill={y.colors[1]} />
                </g>
              );
            })}
          </svg>
        </div>
      </DepthCard>
      <PickButtons
        label="The four yugas"
        items={YUGAS.map((y) => ({ id: y.id, label: `${y.name} · ${progress[y.id].done}/${progress[y.id].total}` }))}
        onPick={(id) => onPick(id as YugaId)}
      />
    </div>
  );
}

export default YugaMap;
