/**
 * 2.5D round 4 — divisional charts as a fanned stack of cards, in place of
 * the 3D stack of wheels. Each card is a small 12-sign ring with the planets
 * in their sign for that chart and the Lagna's sign lit (the same sign
 * positions on every card, so a planet's move between charts is easy to
 * follow). The chosen chart is the front card; the cards either side lean
 * back behind it. Swipe left or right, or tap a back card or a button, to
 * bring another chart forward. Shows on every phone and laptop; on reduced
 * motion the cards change at once instead of sliding.
 */
import React, { useId, useRef } from 'react';
import { GRAHA_COLOURS, spreadInSign, wheelAngleDeg } from '../../lib/jyotish3d/wheelMath';
import { polar, ringSlice } from '../../lib/depth/svgMath';
import { reducedMotion } from '../../lib/threeD';
import { DepthDefs, depthFilter, PickButtons, RASHI_TINTS } from '../depth';

export interface VargaCardData { varga: string; title: string; lagnaSign: number | null; signs: Record<string, number> }

function CardFace({ d, refLon, shorts, rashiNames, fid }: { d: VargaCardData; refLon: number; shorts: Record<string, string>; rashiNames: string[]; fid: string }) {
  const C = 120;
  const bySign: Record<number, string[]> = {};
  for (const [id, sign] of Object.entries(d.signs)) (bySign[sign] ||= []).push(id);
  return (
    <svg viewBox="0 0 240 262" className="w-full h-auto block" aria-hidden="true">
      <DepthDefs id={fid} />
      <circle cx={C} cy={C} r={112} fill={`url(#${fid}-night)`} />
      {Array.from({ length: 12 }, (_, i) => {
        const a0 = wheelAngleDeg(i * 30, refLon);
        const lag = d.lagnaSign === i + 1;
        return <path key={i} d={ringSlice(C, C, 84, 108, a0 + 0.5, a0 + 29.5)} fill={lag ? '#ffd98a' : RASHI_TINTS[i]} fillOpacity={lag ? 0.9 : 0.45} filter={depthFilter(fid, 'bevel')} />;
      })}
      {Array.from({ length: 12 }, (_, i) => {
        const [x, y] = polar(C, C, 96, wheelAngleDeg(i * 30 + 15, refLon));
        return <text key={`t${i}`} x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize={7.5} fontWeight={700} fill="#fff">{(rashiNames[i] ?? '').slice(0, 5)}</text>;
      })}
      {Object.entries(bySign).flatMap(([sign, ids]) => {
        const offs = spreadInSign(ids.length);
        return ids.map((id, k) => {
          const [x, y] = polar(C, C, 66 - (k % 2) * 14, wheelAngleDeg((Number(sign) - 1) * 30 + offs[k], refLon));
          return (
            <g key={id}>
              <circle cx={x} cy={y} r={5} fill={GRAHA_COLOURS[id] ?? '#fff'} filter={depthFilter(fid, 'glow')} />
              <text x={x} y={y - 8} textAnchor="middle" fontSize={7.5} fontWeight={700} fill="#fff">{shorts[id] ?? id}</text>
            </g>
          );
        });
      })}
      <text x={C} y={C + 6} textAnchor="middle" fontSize={20} fontWeight={800} fill="#fff">{d.varga}</text>
      <text x={C} y={250} textAnchor="middle" fontSize={12} fontWeight={700} fill="#c7d2fe">{d.title}</text>
    </svg>
  );
}

export function VargaCards({ cards, selected, onSelect, refLon, shorts, rashiNames, title, hint }: {
  cards: VargaCardData[]; selected: string; onSelect: (varga: string) => void; refLon: number;
  shorts: Record<string, string>; rashiNames: string[]; title: string; hint: string;
}) {
  const fid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const start = useRef<{ x: number; y: number } | null>(null);
  const idx = Math.max(0, cards.findIndex((c) => c.varga === selected));
  const go = (d: number) => { const n = idx + d; if (n >= 0 && n < cards.length) onSelect(cards[n].varga); };
  const still = reducedMotion();
  if (!cards.length) return null;

  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-sm font-bold">{title}</p>
      <div
        className="relative mx-auto w-full max-w-[300px] select-none"
        style={{ height: 330, perspective: 900, touchAction: 'pan-y' }}
        role="group"
        aria-roledescription="carousel"
        aria-label={`${title}: ${cards.map((c) => c.varga).join(', ')}`}
        onPointerDown={(e) => { start.current = { x: e.clientX, y: e.clientY }; }}
        onPointerUp={(e) => {
          const s = start.current;
          start.current = null;
          if (!s) return;
          const dx = e.clientX - s.x;
          if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(e.clientY - s.y)) go(dx < 0 ? 1 : -1);
        }}
        onKeyDown={(e) => { if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1); }}
        tabIndex={0}
      >
        {cards.map((c, i) => {
          const off = i - idx;
          if (Math.abs(off) > 2) return null;
          const front = off === 0;
          return (
            <button
              key={c.varga}
              type="button"
              tabIndex={front ? -1 : 0}
              aria-label={c.title}
              aria-pressed={front}
              onClick={() => { if (!front) onSelect(c.varga); }}
              className="absolute left-1/2 top-0 w-[240px] rounded-3xl border border-white/15 bg-[#0b0f2e] p-1.5"
              style={{
                transform: `translateX(calc(-50% + ${off * 46}px)) translateZ(${-Math.abs(off) * 70}px) rotateY(${-off * 14}deg)`,
                zIndex: 10 - Math.abs(off),
                opacity: front ? 1 : Math.abs(off) === 1 ? 0.7 : 0.35,
                boxShadow: front ? '0 22px 40px -12px rgba(0,0,0,0.85)' : '0 10px 20px -10px rgba(0,0,0,0.7)',
                transition: still ? 'none' : 'transform 280ms ease-out, opacity 280ms ease-out',
                cursor: front ? 'default' : 'pointer',
              }}
            >
              <CardFace d={c} refLon={refLon} shorts={shorts} rashiNames={rashiNames} fid={`${fid}${i}`} />
            </button>
          );
        })}
      </div>
      <PickButtons label={title} items={cards.map((c) => ({ id: c.varga, label: c.title, active: c.varga === selected }))} onPick={onSelect} />
      <p className="text-[11px] text-white/50">{hint}</p>
    </div>
  );
}

export default VargaCards;
