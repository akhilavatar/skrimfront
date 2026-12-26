/**
 * 3D round J8 — on a Nakshatra's Learn page: its main star among the other
 * 26 Nakshatra stars. Tapping another star opens that Nakshatra's page.
 *
 * 2.5D round 5: a flat star chart by default, so it shows on every phone and
 * laptop. The 27 main stars sit round the Sun's path (the ecliptic) at their
 * real longitude, a little inside or outside it by their latitude; the 27
 * Nakshatra stretches are marked on the ring, this one lit. It opens with
 * this Nakshatra's star at the top; drag to turn. Phones that can run 3D also
 * get a "3D globe" button for the old 3D view.
 */
import React, { useId, useMemo, useState } from 'react';
import { Scene3D, can3D } from './Scene3D';
import { NAKSHATRA_NAMES } from '../../lib/jyotishApi';
import { YOGATARAS } from '../../lib/jyotish3d/starData';
import type { StarsData } from '../../lib/jyotish3d/stars';
import { eclipticOf } from '../../lib/depth/skyChart';
import { polar, ringSlice } from '../../lib/depth/svgMath';
import { reducedMotion } from '../../lib/threeD';
import { DepthDefs, depthFilter, useDragTurn } from '../depth';

const loadStars = () => import('../../lib/jyotish3d/stars');
const STARS_3D_KEY = 'skrim_jyotish_stars_3d';
/** Lahiri ayanamsha near J2000 (degrees): where the sidereal Nakshatras start on the J2000 ecliptic. */
const AYANAMSHA_J2000 = 23.86;
const SPAN = 360 / 27;
type Words = (key: string, english: string) => string;
const C = 200;
const R = 128;

function FlatStars({ nakshatra, onOpen, label }: { nakshatra: number; onOpen: (n: number) => void; label: string }) {
  const fid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const turn = useDragTurn(0);
  const rot = turn.angle;
  const [twinkle] = useState(() => !reducedMotion());
  const stars = useMemo(() => YOGATARAS.map((s) => ({ ...s, ...eclipticOf(s.raH, s.decD) })), []);
  const sel = stars.find((s) => s.nakshatra === nakshatra);
  const selLon = sel?.lon ?? 0;
  // This Nakshatra's star starts at the top; longitude grows anticlockwise.
  const ang = (lon: number) => 90 + (lon - selLon);
  const upright = (x: number, y: number): React.CSSProperties => ({ transform: `rotate(${-rot}deg)`, transformOrigin: `${x}px ${y}px` });
  return (
    <svg
      viewBox="0 0 400 400"
      className="w-full max-w-[420px] mx-auto h-auto block select-none rounded-full outline-none focus-visible:ring-2 focus-visible:ring-neon-blue"
      role="group"
      aria-label={label}
      tabIndex={0}
      ref={turn.bind.ref as (el: SVGSVGElement | null) => void}
      onPointerDown={turn.bind.onPointerDown}
      onKeyDown={turn.bind.onKeyDown}
      style={turn.bind.style}
    >
      <DepthDefs id={fid} />
      {twinkle && <style>{`@keyframes ${fid}tw{0%,100%{opacity:.55}50%{opacity:1}}`}</style>}
      <circle cx={C} cy={C} r={199} fill={`url(#${fid}-night)`} />
      <g style={{ transform: `rotate(${rot}deg)`, transformOrigin: '200px 200px' }}>
        {/* The 27 Nakshatra stretches on the Sun's path */}
        {Array.from({ length: 27 }, (_, i) => {
          const a0 = ang(AYANAMSHA_J2000 + i * SPAN);
          const on = i + 1 === nakshatra;
          return <path key={i} d={ringSlice(C, C, R - 6, R + 6, a0 + 0.3, a0 + SPAN - 0.3)} fill={on ? '#ffd98a' : i % 2 ? '#2e3a8c' : '#1e2766'} fillOpacity={on ? 0.55 : 0.8} />;
        })}
        {stars.map((s) => {
          const [x, y] = polar(C, C, R + s.lat * 1.8, ang(s.lon));
          const on = s.nakshatra === nakshatra;
          return (
            <g
              key={s.nakshatra}
              role={on ? undefined : 'button'}
              tabIndex={on ? undefined : 0}
              aria-label={`${NAKSHATRA_NAMES[s.nakshatra - 1]}, ${s.name}`}
              onClick={on ? undefined : () => { if (!turn.wasDrag()) onOpen(s.nakshatra); }}
              onKeyDown={on ? undefined : (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(s.nakshatra); } }}
              style={{ cursor: on ? 'default' : 'pointer' }}
            >
              <circle cx={x} cy={y} r={14} fill="transparent" />
              <circle
                cx={x}
                cy={y}
                r={on ? 7 : 3.4}
                fill={on ? '#fff7d6' : '#dbeafe'}
                filter={depthFilter(fid, 'glow')}
                style={twinkle && !on ? { animation: `${fid}tw ${2.4 + (s.nakshatra % 5) * 0.5}s ease-in-out infinite` } : undefined}
              />
              {on && (
                <text x={x} y={y - 14} style={upright(x, y - 14)} textAnchor="middle" fontSize={12} fontWeight={800} fill="#ffd98a">
                  {NAKSHATRA_NAMES[s.nakshatra - 1]} · {s.name}
                </text>
              )}
              {!on && (
                <text x={x} y={y + 12} style={upright(x, y + 12)} textAnchor="middle" fontSize={7} fill="#c7d2fe" fillOpacity={0.8}>
                  {NAKSHATRA_NAMES[s.nakshatra - 1].slice(0, 6)}
                </text>
              )}
            </g>
          );
        })}
      </g>
    </svg>
  );
}

export function NakshatraStars({ nakshatra, ui, onOpen }: { nakshatra: number; ui: Words; onOpen: (n: number) => void }) {
  const [able3d] = useState(can3D);
  const star = YOGATARAS.find((s) => s.nakshatra === nakshatra);
  const data = useMemo<StarsData | null>(() => (star ? { selected: nakshatra, names: NAKSHATRA_NAMES, selectedLabel: `${NAKSHATRA_NAMES[nakshatra - 1]} · ${star.name} (${star.bayer})` } : null), [nakshatra, star]);
  if (!star || !data) return null;
  const label = `${ui('ui.3d.stars_label', 'The 27 Nakshatra stars')}: ${NAKSHATRA_NAMES[nakshatra - 1]}, ${star.name} (${star.bayer})`;
  const flat = <FlatStars nakshatra={nakshatra} onOpen={onOpen} label={label} />;
  // The 3D frame's own switch reads "3D globe" / "Flat view" here.
  const globeWords: Words = (k, en) => (k === 'ui.3d.to_3d' ? ui('ui.25d.stars_3d', '3D globe') : k === 'ui.3d.to_2d' ? ui('ui.25d.flat', 'Flat view') : ui(k, en));
  return (
    <section className="flex flex-col gap-1" aria-label={ui('ui.3d.stars_title', "This Nakshatra's star in the sky")}>
      <p className="text-sm font-bold">{ui('ui.3d.stars_title', "This Nakshatra's star in the sky")}</p>
      {able3d ? (
        <Scene3D
          load={loadStars}
          data={data}
          height={300}
          t={globeWords}
          prefKey={STARS_3D_KEY}
          prefDefault={false}
          onPick={(id) => { const n = Number(id.split(':')[1]); if (n >= 1 && n <= 27 && n !== nakshatra) onOpen(n); }}
          label={label}
          fallback={flat}
        />
      ) : flat}
      <p className="text-[11px] text-white/50">{star.name} ({star.bayer}). {ui('ui.25d.stars_hint', "This Nakshatra's main star is lit among the 27 Nakshatra stars. Drag to turn. Some books name other stars.")}</p>
    </section>
  );
}
