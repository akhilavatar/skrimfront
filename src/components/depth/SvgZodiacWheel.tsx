/**
 * 2.5D round 1 — the zodiac wheel drawn flat (SVG) with depth: a bevelled
 * Rashi band, the 27 Nakshatras with pada ticks, house numbers from the
 * Lagna, and planets as glowing dots at their exact degree. Drag (or use the
 * arrow keys) to turn it; text stays upright. Shared by the Kundli wheel,
 * transits, divisional charts and matching.
 *
 * It reuses the 3D wheel's maths (wheelMath.ts), so every planet sits where
 * it sat in 3D: the Lagna (or the Moon's sign) on the left, longitude
 * growing anticlockwise.
 *
 * Taps report "graha:<id>" and "rashi:<n>", like the 3D wheel did.
 */
import React, { useId, useMemo } from 'react';
import { GRAHA_COLOURS, planetLanes, wheelAngleDeg } from '../../lib/jyotish3d/wheelMath';
import { polar, ringSlice } from '../../lib/depth/svgMath';
import { DepthDefs, depthFilter } from './DepthDefs';
import { useDragTurn } from './useDragTurn';

export const RASHI_TINTS = ['#ef4444', '#16a34a', '#eab308', '#cbd5e1', '#f97316', '#65a30d', '#ec4899', '#b91c1c', '#a855f7', '#475569', '#0ea5e9', '#14b8a6'];

export interface WheelPlanet {
  id: string;
  short: string;
  lon: number;
  retro?: boolean;
  combust?: boolean;
  /** Drawn faint on the inner ring (birth places under moving planets). */
  faint?: boolean;
  colour?: string;
}

export interface SvgZodiacWheelProps {
  refLon: number;
  rashiNames: string[];
  nakshatraNames?: string[];
  firstHouseRashi?: number | null;
  houseWord?: string;
  lagnaLon?: number | null;
  lagnaWord?: string;
  planets: WheelPlanet[];
  /** Short trails behind planets (for example retrograde loops), as longitudes oldest first. */
  trails?: Record<string, number[]>;
  onPick?: (id: string) => void;
  /** Ids ("graha:sun", "rashi:3") drawn lifted. */
  active?: string[];
  label: string;
  /** Drawn inside the turning wheel, in its 400×400 space (centre 200,200). */
  children?: React.ReactNode;
  /** Drawn in the middle, not turning. */
  centre?: React.ReactNode;
  draggable?: boolean;
  className?: string;
  maxWidth?: number;
  /** Words for the reset button, in the reader's language. */
  resetLabel?: string;
}

const C = 200;

export function SvgZodiacWheel({
  refLon, rashiNames, nakshatraNames, firstHouseRashi, houseWord = 'H', lagnaLon, lagnaWord = 'Lagna',
  planets, trails, onPick, active = [], label, children, centre, draggable = true, className = '', maxWidth = 420, resetLabel = 'Reset view',
}: SvgZodiacWheelProps) {
  const fid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const turn = useDragTurn(0, { disabled: !draggable });
  const rot = turn.angle;
  const upright = (x: number, y: number): React.CSSProperties => ({ transform: `rotate(${-rot}deg)`, transformOrigin: `${x}px ${y}px` });
  const pick = (id: string) => { if (!turn.wasDrag()) onPick?.(id); };
  const keyPick = (id: string) => (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick?.(id); } };
  const isOn = (id: string) => active.includes(id);

  const bright = planets.filter((p) => !p.faint);
  const faint = planets.filter((p) => p.faint);
  const lanes = useMemo(() => planetLanes(bright.map((p) => ({ id: p.id, lon: p.lon }))), [bright]);
  const faintLanes = useMemo(() => planetLanes(faint.map((p) => ({ id: p.id, lon: p.lon }))), [faint]);

  const rashiR: [number, number] = nakshatraNames ? [146, 176] : [150, 190];
  const nakR: [number, number] = [177, 197];

  return (
    <div className={`relative mx-auto w-full ${className}`} style={{ maxWidth }}>
      <svg
        viewBox="0 0 400 400"
        className="w-full h-auto block select-none rounded-full outline-none focus-visible:ring-2 focus-visible:ring-neon-blue"
        role="group"
        aria-label={label}
        tabIndex={draggable ? 0 : undefined}
        ref={turn.bind.ref as (el: SVGSVGElement | null) => void}
        onPointerDown={turn.bind.onPointerDown}
        onKeyDown={turn.bind.onKeyDown}
        style={turn.bind.style}
      >
        <DepthDefs id={fid} />
        <circle cx={C} cy={C} r={199} fill={`url(#${fid}-night)`} />
        <g style={{ transform: `rotate(${rot}deg)`, transformOrigin: '200px 200px' }}>
          {/* Rashi band */}
          <g filter={depthFilter(fid, 'bevel')}>
            {Array.from({ length: 12 }, (_, i) => {
              const a0 = wheelAngleDeg(i * 30, refLon);
              const id = `rashi:${i + 1}`;
              const on = isOn(id);
              return (
                <path
                  key={i}
                  d={ringSlice(C, C, rashiR[0] - (on ? 4 : 0), rashiR[1] + (on ? 3 : 0), a0 + 0.4, a0 + 29.6)}
                  fill={RASHI_TINTS[i]}
                  fillOpacity={on ? 0.85 : 0.5}
                  stroke="#ffffff"
                  strokeOpacity={0.12}
                  onClick={onPick ? () => pick(id) : undefined}
                  role={onPick ? 'button' : undefined}
                  tabIndex={onPick ? 0 : undefined}
                  aria-label={rashiNames[i]}
                  onKeyDown={onPick ? keyPick(id) : undefined}
                  style={{ cursor: onPick ? 'pointer' : undefined }}
                />
              );
            })}
          </g>
          {Array.from({ length: 12 }, (_, i) => {
            const mid = wheelAngleDeg(i * 30 + 15, refLon);
            const [x, y] = polar(C, C, (rashiR[0] + rashiR[1]) / 2, mid);
            const name = rashiNames[i] ?? String(i + 1);
            const house = firstHouseRashi ? ((i + 1 - firstHouseRashi + 12) % 12) + 1 : null;
            const [hx, hy] = polar(C, C, rashiR[0] - 12, mid);
            return (
              <g key={`t${i}`} pointerEvents="none">
                <text x={x} y={y} style={upright(x, y)} textAnchor="middle" dominantBaseline="central" fontSize={name.length > 7 ? 9 : 11} fontWeight={700} fill="#fff">
                  {name}
                </text>
                {house && (
                  <text x={hx} y={hy} style={upright(hx, hy)} textAnchor="middle" dominantBaseline="central" fontSize={9} fontWeight={700} fill={house === 1 ? '#ffd98a' : '#c7d2fe'}>
                    {houseWord}{house}
                  </text>
                )}
              </g>
            );
          })}
          {/* Nakshatra band with pada ticks */}
          {nakshatraNames && (
            <g>
              {Array.from({ length: 27 }, (_, i) => {
                const span = 360 / 27;
                const a0 = wheelAngleDeg(i * span, refLon);
                return (
                  <g key={`n${i}`}>
                    <path d={ringSlice(C, C, nakR[0], nakR[1], a0 + 0.2, a0 + span - 0.2)} fill={i % 2 ? '#2e3a8c' : '#1e2766'} />
                    {[1, 2, 3].map((p) => {
                      const [x1, y1] = polar(C, C, nakR[0], a0 + (span / 4) * p);
                      const [x2, y2] = polar(C, C, nakR[0] + 4, a0 + (span / 4) * p);
                      return <line key={p} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#93c5fd" strokeOpacity={0.5} strokeWidth={0.8} />;
                    })}
                  </g>
                );
              })}
              {Array.from({ length: 27 }, (_, i) => {
                const span = 360 / 27;
                const mid = wheelAngleDeg(i * span + span / 2, refLon);
                const [x, y] = polar(C, C, (nakR[0] + nakR[1]) / 2 + 1, mid);
                const short = (nakshatraNames[i] ?? '').slice(0, 4);
                return (
                  <text key={`nt${i}`} x={x} y={y} style={upright(x, y)} textAnchor="middle" dominantBaseline="central" fontSize={6.5} fill="#c7d2fe" pointerEvents="none">
                    {short}
                  </text>
                );
              })}
            </g>
          )}
          {/* Lagna line */}
          {lagnaLon != null && (() => {
            const a = wheelAngleDeg(lagnaLon, refLon);
            const [x1, y1] = polar(C, C, 40, a);
            const [x2, y2] = polar(C, C, rashiR[1] + 2, a);
            const [lx, ly] = polar(C, C, 52, a);
            return (
              <g pointerEvents="none">
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#ffd98a" strokeWidth={1.6} strokeDasharray="4 3" filter={depthFilter(fid, 'glow')} />
                <text x={lx} y={ly - 8} style={upright(lx, ly - 8)} textAnchor="middle" fontSize={9} fontWeight={700} fill="#ffd98a">{lagnaWord}</text>
              </g>
            );
          })()}
          {/* Trails */}
          {trails && Object.entries(trails).map(([id, lons]) => {
            if (lons.length < 2) return null;
            const lane = lanes[id] ?? 0;
            const r = 126 - lane * 16;
            const pts = lons.map((l) => polar(C, C, r, wheelAngleDeg(l, refLon)).map((n) => n.toFixed(1)).join(',')).join(' ');
            return <polyline key={`tr${id}`} points={pts} fill="none" stroke={GRAHA_COLOURS[id] ?? '#fff'} strokeOpacity={0.45} strokeWidth={2} strokeLinecap="round" pointerEvents="none" />;
          })}
          {/* Faint (birth) planets on the inner ring */}
          {faint.map((p) => {
            const lane = faintLanes[p.id] ?? 0;
            const [x, y] = polar(C, C, 82 - lane * 13, wheelAngleDeg(p.lon, refLon));
            const col = p.colour ?? GRAHA_COLOURS[p.id] ?? '#fff';
            return (
              <g key={`f${p.id}`} pointerEvents="none" opacity={0.5}>
                <circle cx={x} cy={y} r={4} fill="none" stroke={col} strokeWidth={1.4} />
                <text x={x} y={y - 8} style={upright(x, y - 8)} textAnchor="middle" fontSize={7.5} fill={col}>{p.short}</text>
              </g>
            );
          })}
          {children}
          {/* Planets */}
          {bright.map((p) => {
            const lane = lanes[p.id] ?? 0;
            const a = wheelAngleDeg(p.lon, refLon);
            const [x, y] = polar(C, C, 126 - lane * 16, a);
            const [tx, ty] = polar(C, C, rashiR[0], a);
            const col = p.colour ?? GRAHA_COLOURS[p.id] ?? '#fff';
            const id = `graha:${p.id}`;
            const on = isOn(id);
            return (
              <g
                key={p.id}
                onClick={onPick ? () => pick(id) : undefined}
                role={onPick ? 'button' : undefined}
                tabIndex={onPick ? 0 : undefined}
                aria-label={`${p.short}${p.retro ? ' ℞' : ''}`}
                onKeyDown={onPick ? keyPick(id) : undefined}
                style={{ cursor: onPick ? 'pointer' : undefined }}
              >
                <line x1={x} y1={y} x2={tx} y2={ty} stroke={col} strokeOpacity={0.35} strokeWidth={0.8} />
                {p.combust && <circle cx={x} cy={y} r={11} fill="#000" fillOpacity={0.45} />}
                <circle cx={x} cy={y} r={on ? 8.5 : 6.5} fill={col} filter={depthFilter(fid, 'glow')} opacity={p.combust ? 0.55 : 1} />
                <circle cx={x - 2} cy={y - 2} r={2} fill="#fff" fillOpacity={0.7} />
                <circle cx={x} cy={y} r={14} fill="transparent" />
                <text x={x} y={y - 11} style={upright(x, y - 11)} textAnchor="middle" fontSize={9} fontWeight={700} fill="#fff">
                  {p.short}{p.retro ? '℞' : ''}
                </text>
              </g>
            );
          })}
        </g>
        {centre && <g pointerEvents="none">{centre}</g>}
      </svg>
      {draggable && rot % 360 !== 0 && (
        <button type="button" onClick={turn.reset} className="absolute top-1 right-1 min-h-9 px-3 rounded-full bg-black/40 text-[11px] font-bold text-white/80">
          ↺ {resetLabel}
        </button>
      )}
    </div>
  );
}

export default SvgZodiacWheel;
