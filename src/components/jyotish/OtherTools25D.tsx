/**
 * 2.5D round 14 — the earlier Jyotish tools (round 45: tarot, Lo Shu grid,
 * Vastu plot, Pancha Pakshi birds and the KP wheel), drawn flat with depth
 * (SVG and CSS) instead of 3D, so they show on every phone and laptop. Four
 * of them showed nothing at all without 3D before. On devices that ask for
 * less motion nothing moves by itself; taps and dragging still work.
 */
import React, { useEffect, useId, useState } from 'react';
import { useJyotishUi } from '../../hooks/useJyotishUi';
import { reducedMotion } from '../../lib/threeD';
import { LOSHU_ORDER } from '../../lib/jyotish3d/loshuMath';
import type { KpPart } from '../../lib/jyotish3d/kpMath';
import { polar, ringSlice } from '../../lib/depth/svgMath';
import { DepthCard, DepthDefs, depthFilter, RASHI_TINTS, useDragTurn } from '../depth';

/* ── Tarot: cards that turn over ─────────────────────────────────────── */

export function TarotCards({ drawId, cards }: { drawId: number; cards: Array<{ position: string; name: string; reversed: boolean }> }) {
  const { t: ui } = useJyotishUi();
  const [still] = useState(() => reducedMotion());
  const [open, setOpen] = useState<boolean[]>([]);
  useEffect(() => { setOpen(cards.map(() => false)); }, [drawId, cards.length]);
  const reversedWord = ui('ui.25d.reversed', 'Reversed');
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap justify-center gap-2" role="group" aria-label={`Tarot cards: ${cards.map((c) => `${c.name}${c.reversed ? ` ${reversedWord}` : ''}`).join(', ')}`}>
        {cards.map((c, i) => {
          const up = !!open[i];
          return (
            <button
              key={`${drawId}-${i}`}
              type="button"
              aria-pressed={up}
              aria-label={up ? `${c.position}: ${c.name}${c.reversed ? `, ${reversedWord}` : ''}` : `${c.position}: turn over`}
              onClick={() => setOpen((o) => o.map((v, k) => (k === i ? !v : v)))}
              className="relative w-[92px] h-[148px]"
              style={{ perspective: 700 }}
            >
              <span
                className="absolute inset-0 block"
                style={{ transformStyle: 'preserve-3d', transform: `rotateY(${up ? 180 : 0}deg)`, transition: still ? 'none' : 'transform 520ms cubic-bezier(.2,.8,.25,1)' }}
              >
                {/* Back */}
                <span
                  className="absolute inset-0 rounded-xl border-2 border-premium-gold/70 flex items-center justify-center text-3xl"
                  style={{ backfaceVisibility: 'hidden', background: 'repeating-linear-gradient(45deg,#2b1b5a 0 8px,#1b1240 8px 16px)', boxShadow: '0 10px 18px -6px rgba(0,0,0,0.7)' }}
                  aria-hidden="true"
                >
                  ✦
                </span>
                {/* Face */}
                <span
                  className="absolute inset-0 rounded-xl border-2 border-premium-gold bg-gradient-to-b from-[#fff7e0] to-[#e9d8a6] text-[#2b1b0e] flex flex-col items-center justify-between p-1.5"
                  style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)', boxShadow: '0 14px 22px -8px rgba(0,0,0,0.8)' }}
                  aria-hidden="true"
                >
                  <span className="text-[9px] font-bold uppercase tracking-wide opacity-70">{c.position}</span>
                  <span className="text-2xl" style={{ transform: c.reversed ? 'rotate(180deg)' : undefined }}>☾</span>
                  <span className="text-[11px] font-black leading-tight text-center" style={{ transform: c.reversed ? 'rotate(180deg)' : undefined }}>{c.name}</span>
                  {c.reversed && <span className="text-[8px] font-bold rounded-full bg-[#2b1b0e]/10 px-1.5">{reversedWord}</span>}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      <p className="text-[11px] text-white/50 text-center">{ui('ui.25d.tarot_hint', 'Tap a card to turn it over.')}</p>
    </div>
  );
}

/* ── Lo Shu: raised and sunken tiles ─────────────────────────────────── */

export function LoShuTiles({ counts, birth, destiny }: { counts: Record<number, number>; birth: number; destiny: number }) {
  return (
    <DepthCard maxDeg={8} radius={18} askButton={false} className="max-w-xs mx-auto w-full" ariaLabel="Lo Shu grid">
      <div className="grid grid-cols-3 gap-2 p-2 rounded-2xl bg-gradient-to-b from-[#1b2160] to-[#070a1f] border border-white/10" aria-label="Lo Shu grid">
        {LOSHU_ORDER.map((n) => {
          const on = !!counts[n];
          const ring = n === birth || n === destiny;
          return (
            <div
              key={n}
              className={`aspect-square rounded-xl flex flex-col items-center justify-center ${ring ? 'ring-2 ring-premium-gold' : ''}`}
              style={on
                ? { background: 'linear-gradient(180deg,#7c3aed,#4c1d95)', boxShadow: '0 8px 14px -4px rgba(0,0,0,0.7), inset 0 2px 0 rgba(255,255,255,0.25)', transform: 'translateY(-2px)' }
                : { background: '#0b0e24', boxShadow: 'inset 0 3px 8px rgba(0,0,0,0.8)', color: 'rgba(255,255,255,0.35)' }}
            >
              <span className="text-xl font-bold">{on ? String(n).repeat(Math.min(3, counts[n])) : n}</span>
            </div>
          );
        })}
      </div>
    </DepthCard>
  );
}

/* ── Vastu: a plot seen from above ───────────────────────────────────── */

const VASTU_CELLS = ['NW', 'N', 'NE', 'W', '', 'E', 'SW', 'S', 'SE'] as const;

export function VastuPlot<D extends string>({ best, avoid, selected, label, onPick }: { best: D[]; avoid: D[]; selected: D; label: string; onPick: (d: D) => void }) {
  return (
    <DepthCard maxDeg={10} radius={20} askButton={false} className="max-w-xs mx-auto w-full" ariaLabel={label}>
      <div className="relative rounded-2xl p-3 pt-6 bg-gradient-to-b from-[#3b2f1c] to-[#1a140b] border border-white/10" style={{ boxShadow: '0 18px 30px -12px rgba(0,0,0,0.8)' }}>
        <span className="absolute top-1 left-1/2 -translate-x-1/2 text-[10px] font-black text-amber-200">N ▲</span>
        <div className="grid grid-cols-3 gap-1.5" role="group" aria-label={label}>
          {VASTU_CELLS.map((d, i) => {
            if (!d) return <div key={i} className="aspect-square rounded-lg flex items-center justify-center text-[10px] text-white/40" style={{ background: '#2a2114', boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.6)' }}>Centre</div>;
            const dd = d as unknown as D;
            const good = best.includes(dd);
            const bad = avoid.includes(dd);
            const on = selected === dd;
            return (
              <button
                key={d}
                type="button"
                aria-pressed={on}
                aria-label={`${d}${good ? ', best' : bad ? ', avoid' : ''}`}
                onClick={() => onPick(dd)}
                className={`aspect-square rounded-lg text-xs font-black ${on ? 'ring-2 ring-neon-purple' : ''}`}
                style={good
                  ? { background: 'linear-gradient(180deg,#34d399,#047857)', boxShadow: '0 8px 12px -4px rgba(0,0,0,0.7), 0 0 14px rgba(52,211,153,0.45)', transform: 'translateY(-2px)', color: '#022c22' }
                  : bad
                    ? { background: '#3b1616', boxShadow: 'inset 0 3px 8px rgba(0,0,0,0.8)', color: '#fda4af' }
                    : { background: 'linear-gradient(180deg,#5b4a2e,#3d311d)', boxShadow: '0 4px 8px -3px rgba(0,0,0,0.6)', color: '#fde68a' }}
              >
                {d}
              </button>
            );
          })}
        </div>
      </div>
    </DepthCard>
  );
}

/* ── Pancha Pakshi: five birds, yours lifted ─────────────────────────── */

const BIRD_ICON: Record<string, string> = { vulture: '🦅', owl: '🦉', crow: '🐦', cock: '🐓', peacock: '🦚' };
const BIRD_ORDER = ['vulture', 'owl', 'crow', 'cock', 'peacock'];

export function PakshiBirds({ bird }: { bird: string | null }) {
  const fid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [still] = useState(() => reducedMotion());
  return (
    <svg viewBox="0 0 320 220" className="w-full h-auto block rounded-2xl bg-gradient-to-b from-[#1b2160] to-[#070a1f]" role="img" aria-label={`The five Pancha Pakshi birds; yours is the ${bird ?? 'not known yet'}`}>
      <DepthDefs id={fid} />
      {!still && <style>{`@keyframes ${fid}float{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}`}</style>}
      <ellipse cx={160} cy={118} rx={118} ry={70} fill="none" stroke="#a5b4fc" strokeOpacity={0.35} strokeDasharray="4 5" />
      {BIRD_ORDER.map((b, i) => {
        const [x, y] = polar(160, 118, 1, 90 + i * 72);
        const px = 160 + (x - 160) * 118;
        const py = 118 + (y - 118) * 70;
        const mine = b === bird;
        return (
          <g key={b} style={mine && !still ? { animation: `${fid}float 2.6s ease-in-out infinite` } : undefined}>
            <ellipse cx={px} cy={py + (mine ? 30 : 22)} rx={mine ? 24 : 16} ry={mine ? 6 : 4} fill="#000" fillOpacity={0.35} />
            <circle cx={px} cy={py} r={mine ? 28 : 19} fill={mine ? '#fbbf24' : '#312e81'} fillOpacity={mine ? 0.3 : 0.8} filter={depthFilter(fid, mine ? 'glow' : 'shadow')} />
            <text x={px} y={py + (mine ? 9 : 6)} textAnchor="middle" fontSize={mine ? 28 : 18}>{BIRD_ICON[b]}</text>
            <text x={px} y={py + (mine ? 46 : 36)} textAnchor="middle" fontSize={mine ? 12 : 10} fontWeight={mine ? 800 : 500} fill={mine ? '#fde68a' : '#c7d2fe'} style={{ textTransform: 'capitalize' }}>{b}</text>
          </g>
        );
      })}
    </svg>
  );
}

/* ── KP wheel: the 249 parts, the chosen one lit ─────────────────────── */

const LORD_TINT: Record<string, string> = { ketu: '#fb923c', venus: '#f9a8d4', sun: '#fbbf24', moon: '#e2e8f0', mars: '#ef4444', rahu: '#a78bfa', jupiter: '#facc15', saturn: '#60a5fa', mercury: '#22c55e' };

export function KpWheelFlat({ parts, number, label, rashiNames }: { parts: KpPart[]; number: number | null; label: string; rashiNames: string[] }) {
  const fid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const turn = useDragTurn(0);
  const p = number ? parts[number - 1] : null;
  // The chosen part starts at the top; longitude grows anticlockwise.
  const focus = p ? (p.start + p.end) / 2 : 0;
  const ang = (lon: number) => 90 + lon - focus;
  const C = 200;
  const upright = (x: number, y: number): React.CSSProperties => ({ transform: `rotate(${-turn.angle}deg)`, transformOrigin: `${x}px ${y}px` });
  return (
    <svg
      viewBox="0 0 400 400"
      className="w-full max-w-[380px] mx-auto h-auto block select-none rounded-full outline-none focus-visible:ring-2 focus-visible:ring-neon-blue"
      role="img"
      aria-label={label}
      tabIndex={0}
      ref={turn.bind.ref as (el: SVGSVGElement | null) => void}
      onPointerDown={turn.bind.onPointerDown}
      onKeyDown={turn.bind.onKeyDown}
      style={turn.bind.style}
    >
      <DepthDefs id={fid} />
      <circle cx={C} cy={C} r={199} fill={`url(#${fid}-night)`} />
      <g style={{ transform: `rotate(${turn.angle}deg)`, transformOrigin: '200px 200px' }}>
        {Array.from({ length: 12 }, (_, i) => (
          <path key={i} d={ringSlice(C, C, 150, 186, ang(i * 30) + 0.4, ang(i * 30 + 30) - 0.4)} fill={RASHI_TINTS[i]} fillOpacity={0.45} filter={depthFilter(fid, 'bevel')} />
        ))}
        {Array.from({ length: 12 }, (_, i) => {
          const [x, y] = polar(C, C, 168, ang(i * 30 + 15));
          return <text key={`t${i}`} x={x} y={y} style={upright(x, y)} textAnchor="middle" dominantBaseline="central" fontSize={10} fontWeight={700} fill="#fff">{rashiNames[i]}</text>;
        })}
        {parts.map((q) => (
          <path key={q.number} d={ringSlice(C, C, 112, 146, ang(q.start) + 0.05, ang(q.end) - 0.05)} fill={LORD_TINT[q.subLord] ?? '#94a3b8'} fillOpacity={p && q.number === p.number ? 1 : 0.28} />
        ))}
        {p && (() => {
          const [x, y] = polar(C, C, 98, ang((p.start + p.end) / 2));
          return (
            <g>
              <path d={ringSlice(C, C, 108, 192, ang(p.start) - 0.6, ang(p.end) + 0.6)} fill="none" stroke="#ffd98a" strokeWidth={2.5} filter={depthFilter(fid, 'glow')} />
              <text x={x} y={y} style={upright(x, y)} textAnchor="middle" dominantBaseline="central" fontSize={14} fontWeight={800} fill="#ffd98a">{p.number}</text>
            </g>
          );
        })()}
      </g>
    </svg>
  );
}
