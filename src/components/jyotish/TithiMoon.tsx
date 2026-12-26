/**
 * 3D round J7 — today's Moon on the Panchang day view, its phase following
 * the day's first Tithi.
 *
 * 2.5D round 4: drawn flat with depth (SVG) instead of 3D, so it shows on
 * every phone and laptop. A soft-lit Moon with a glow, faint craters, the
 * Sun's direction and the Sun–Moon angle.
 */
import React, { useId } from 'react';
import { useJyotishUi } from '../../hooks/useJyotishUi';
import { elongationForTithi, litFraction } from '../../lib/jyotish3d/moonDashaMath';
import { litPath } from '../../lib/depth/moonMath';
import { DepthDefs, depthFilter } from '../depth';

const CRATERS: Array<[number, number, number]> = [[-14, -18, 7], [16, -6, 9], [-6, 14, 6], [20, 20, 5], [-22, 6, 4], [6, -26, 4]];

export function TithiMoon({ tithi, name, paksha }: { tithi: number; name: string; paksha: 'shukla' | 'krishna' }) {
  const { t: ui } = useJyotishUi();
  const fid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const label = `${paksha === 'shukla' ? 'Shukla' : 'Krishna'} ${name}`;
  const elong = elongationForTithi(tithi);
  const lit = Math.round(litFraction(elong) * 100);
  const sunOnRight = elong < 180;
  const R = 62;
  const cx = 160;
  const cy = 100;
  return (
    <section className="flex flex-col gap-1" aria-label={ui('ui.3d.moon_title', "Today's Moon")}>
      <p className="text-sm font-bold">{ui('ui.3d.moon_title', "Today's Moon")}</p>
      <div className="rounded-2xl border border-white/10 bg-gradient-to-b from-[#1b2160] to-[#070a1f] overflow-hidden">
        <svg viewBox="0 0 320 200" className="w-full h-auto block" role="img" aria-label={`${ui('ui.3d.moon_title', "Today's Moon")}: ${label}, ${Math.round(elong)}°, ${lit}%`}>
          <DepthDefs id={fid} />
          <radialGradient id={`${fid}-dark`} cx="45%" cy="40%" r="70%">
            <stop offset="0%" stopColor="#2b3145" />
            <stop offset="100%" stopColor="#121624" />
          </radialGradient>
          <radialGradient id={`${fid}-lit`} cx={sunOnRight ? '70%' : '30%'} cy="38%" r="80%">
            <stop offset="0%" stopColor="#fffdf3" />
            <stop offset="70%" stopColor="#e9e4d1" />
            <stop offset="100%" stopColor="#b9b29b" />
          </radialGradient>
          <clipPath id={`${fid}-clip`}><circle cx={cx} cy={cy} r={R} /></clipPath>
          {/* Halo, dark disc, lit part, craters */}
          <circle cx={cx} cy={cy} r={R + 10} fill="#fff8d6" fillOpacity={0.06 + lit / 900} />
          <circle cx={cx} cy={cy} r={R} fill={`url(#${fid}-dark)`} filter={depthFilter(fid, 'lift')} />
          <path d={litPath(cx, cy, R, elong)} fill={`url(#${fid}-lit)`} filter={depthFilter(fid, 'glow')} />
          <g clipPath={`url(#${fid}-clip)`} opacity={0.18}>
            {CRATERS.map(([dx, dy, r], i) => <circle key={i} cx={cx + dx} cy={cy + dy} r={r} fill="#5b5a52" />)}
          </g>
          {/* Sun's direction */}
          <g opacity={0.85}>
            <circle cx={sunOnRight ? 300 : 20} cy={cy} r={9} fill="#fbbf24" filter={depthFilter(fid, 'glow')} />
            <line x1={sunOnRight ? 286 : 34} y1={cy} x2={sunOnRight ? cx + R + 14 : cx - R - 14} y2={cy} stroke="#fbbf24" strokeOpacity={0.35} strokeDasharray="3 4" />
          </g>
          <text x={cx} y={190} textAnchor="middle" fontSize={12} fontWeight={700} fill="#fff">{label} · {Math.round(elong)}° · {lit}%</text>
        </svg>
      </div>
      <p className="text-[11px] text-white/50">{ui('ui.3d.moon_hint', "The lit part shows today's Tithi: the Moon's angle from the Sun, 12° for each Tithi.")}</p>
    </section>
  );
}

export default TithiMoon;
