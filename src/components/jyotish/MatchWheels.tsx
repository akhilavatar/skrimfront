/**
 * 3D round J6 — the two charts side by side under the Guna score, with their
 * Moons' Nakshatras joined.
 *
 * 2.5D round 4: drawn flat with depth (SVG) instead of 3D, so it shows on
 * every phone and laptop. Two Nakshatra rings with each person's planets
 * (faint) and Moon (bright), a glowing arch between the two Moons, and the
 * Guna total filling a ring in the middle.
 */
import React, { useEffect, useId, useMemo, useState } from 'react';
import { getProfileChart, GRAHA_SHORT, NAKSHATRA_NAMES, type BirthChart } from '../../lib/jyotishApi';
import { GRAHA_COLOURS } from '../../lib/jyotish3d/wheelMath';
import { polar, ringSlice } from '../../lib/depth/svgMath';
import { reducedMotion } from '../../lib/threeD';
import { DepthDefs, depthFilter } from '../depth';

type Words = (key: string, english: string) => string;
const SPAN = 360 / 27;
/** Nakshatra 1 (Ashwini) starts at the top; the ring is read anticlockwise like the sky. */
const ang = (lon: number) => 90 + lon;

interface Side { name: string; lons: Record<string, number>; moonNak: number }

function Ring({ side, cx, cy, fid }: { side: Side; cx: number; cy: number; fid: string }) {
  const r1 = 64;
  const r2 = 86;
  const moonLon = side.lons.moon ?? 0;
  return (
    <g>
      <circle cx={cx} cy={cy} r={r2 + 6} fill="#0b0f2e" filter={depthFilter(fid, 'lift')} />
      {Array.from({ length: 27 }, (_, i) => {
        const on = i + 1 === side.moonNak;
        return <path key={i} d={ringSlice(cx, cy, r1, r2, ang(i * SPAN) + 0.3, ang((i + 1) * SPAN) - 0.3)} fill={on ? '#ffd98a' : i % 2 ? '#2e3a8c' : '#1e2766'} fillOpacity={on ? 0.9 : 1} filter={on ? depthFilter(fid, 'glow') : undefined} />;
      })}
      {Object.entries(side.lons).filter(([id]) => id !== 'moon').map(([id, lon]) => {
        const [x, y] = polar(cx, cy, 52, ang(lon));
        return <circle key={id} cx={x} cy={y} r={3.2} fill={GRAHA_COLOURS[id] ?? '#fff'} opacity={0.5} />;
      })}
      {(() => {
        const [x, y] = polar(cx, cy, 52, ang(moonLon));
        return <circle cx={x} cy={y} r={6.5} fill="#e2e8f0" filter={depthFilter(fid, 'glow')} />;
      })()}
      <text x={cx} y={cy + 4} textAnchor="middle" fontSize={11} fontWeight={700} fill="#fff">{GRAHA_SHORT.moon}</text>
      <text x={cx} y={cy + r2 + 22} textAnchor="middle" fontSize={12} fontWeight={700} fill="#fff">{side.name}</text>
      <text x={cx} y={cy + r2 + 37} textAnchor="middle" fontSize={10} fill="#c7d2fe">{NAKSHATRA_NAMES[side.moonNak - 1]}</text>
    </g>
  );
}

export function MatchWheels({ a, b, total, ui }: { a: { id: string; name: string }; b: { id: string; name: string }; total: number; ui: Words }) {
  const fid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [charts, setCharts] = useState<[BirthChart, BirthChart] | null>(null);
  const [shown, setShown] = useState(() => reducedMotion());
  useEffect(() => {
    let live = true;
    setCharts(null);
    Promise.all([getProfileChart(a.id), getProfileChart(b.id)])
      .then(([x, y]) => { if (live) setCharts([x.chart, y.chart]); })
      .catch(() => undefined); // the rest of the match result still shows
    return () => { live = false; };
  }, [a.id, b.id]);
  // Fill the score ring once, gently (at once on reduced motion).
  useEffect(() => {
    if (!charts || shown) return;
    const t = window.setTimeout(() => setShown(true), 60);
    return () => window.clearTimeout(t);
  }, [charts, shown]);

  const sides = useMemo<[Side, Side] | null>(() => {
    if (!charts) return null;
    const side = (c: BirthChart, name: string): Side => {
      const moon = c.grahas.find((g) => g.id === 'moon')!;
      return { name, lons: Object.fromEntries(c.grahas.map((g) => [g.id, g.longitude])), moonNak: moon.nakshatra };
    };
    return [side(charts[0], a.name), side(charts[1], b.name)];
  }, [charts, a.name, b.name]);

  if (!sides) return null;
  const score = ui('ui.3d.points', '{n} of 36').replace('{n}', String(total));
  const L = { x: 105, y: 110 };
  const R = { x: 415, y: 110 };
  const [ax, ay] = polar(L.x, L.y, 52, ang(sides[0].lons.moon ?? 0));
  const [bx, by] = polar(R.x, R.y, 52, ang(sides[1].lons.moon ?? 0));
  const circ = 2 * Math.PI * 34;
  const frac = Math.max(0, Math.min(1, total / 36));
  const scoreCol = total >= 18 ? '#34d399' : '#fbbf24';

  return (
    <section className="flex flex-col gap-1" aria-label={ui('ui.3d.match_title', 'Your two charts side by side')}>
      <p className="text-sm font-bold">{ui('ui.3d.match_title', 'Your two charts side by side')}</p>
      <div className="rounded-2xl border border-white/10 bg-gradient-to-b from-[#1b2160] to-[#070a1f] overflow-hidden">
        <svg viewBox="0 0 520 250" className="w-full h-auto block" role="img" aria-label={`${ui('ui.3d.match_title', 'Your two charts side by side')}: ${a.name} ${NAKSHATRA_NAMES[sides[0].moonNak - 1]}, ${b.name} ${NAKSHATRA_NAMES[sides[1].moonNak - 1]}, ${score}`}>
          <DepthDefs id={fid} />
          <Ring side={sides[0]} cx={L.x} cy={L.y} fid={fid} />
          <Ring side={sides[1]} cx={R.x} cy={R.y} fid={fid} />
          <path d={`M${ax.toFixed(1)} ${ay.toFixed(1)} Q260 ${Math.min(ay, by) - 120} ${bx.toFixed(1)} ${by.toFixed(1)}`} fill="none" stroke="#ffd98a" strokeWidth={2.2} strokeDasharray="5 4" filter={depthFilter(fid, 'glow')} />
          <g filter={depthFilter(fid, 'lift')}>
            <circle cx={260} cy={150} r={44} fill="#121735" />
          </g>
          <circle cx={260} cy={150} r={34} fill="none" stroke="#ffffff" strokeOpacity={0.12} strokeWidth={8} />
          <circle
            cx={260}
            cy={150}
            r={34}
            fill="none"
            stroke={scoreCol}
            strokeWidth={8}
            strokeLinecap="round"
            strokeDasharray={`${circ}`}
            strokeDashoffset={shown ? circ * (1 - frac) : circ}
            transform="rotate(-90 260 150)"
            style={{ transition: 'stroke-dashoffset 900ms ease-out' }}
          />
          <text x={260} y={148} textAnchor="middle" fontSize={20} fontWeight={800} fill="#fff">{total}</text>
          <text x={260} y={165} textAnchor="middle" fontSize={9} fill="#c7d2fe">{score}</text>
        </svg>
      </div>
      <p className="text-[11px] text-white/50">{ui('ui.3d.match_hint', "The line joins the two Moons' Nakshatras. The score in the middle is the Guna total.")}</p>
    </section>
  );
}

export default MatchWheels;
