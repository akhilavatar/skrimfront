/**
 * 3D round J4 — "The sky when you were born" on the Kundli screen: a button
 * that opens the sky over the birth place (fetched only then), with each
 * planet listed as above or below the horizon. Without a birth time it says
 * so instead of guessing a sky.
 *
 * 2.5D round 5: the sky is a flat round chart by default, so it shows on
 * every phone and laptop: overhead in the middle, the horizon at the edge,
 * north at the top and east on the left (as when looking up), and planets
 * below the horizon faded in a band outside it. Drag to turn it. Phones that
 * can run 3D also get a "3D dome" button for the old 3D view.
 */
import React, { useEffect, useId, useMemo, useState } from 'react';
import { Scene3D, can3D } from './Scene3D';
import { getBirthSky, GRAHA_SHORT, type BirthSkyReport, type GrahaId } from '../../lib/jyotishApi';
import type { SkyData } from '../../lib/jyotish3d/sky';
import { GRAHA_COLOURS } from '../../lib/jyotish3d/wheelMath';
import { skyChartXY } from '../../lib/depth/skyChart';
import { DepthDefs, depthFilter, PickButtons, useDragTurn } from '../depth';

const loadSky = () => import('../../lib/jyotish3d/sky');
const SKY_3D_KEY = 'skrim_jyotish_sky_3d';
type Words = (key: string, english: string) => string;
const C = 200;
const R = 140;

function FlatSky({ rep, ui, names, onPlanet, label }: { rep: BirthSkyReport; ui: Words; names: Record<string, string>; onPlanet: (id: GrahaId) => void; label: string }) {
  const fid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const turn = useDragTurn(0);
  const rot = turn.angle;
  const upright = (x: number, y: number): React.CSSProperties => ({ transform: `rotate(${-rot}deg)`, transformOrigin: `${x}px ${y}px` });
  const tap = (id: GrahaId) => { if (!turn.wasDrag()) onPlanet(id); };
  const compass: Array<[string, number]> = [[ui('ui.3d.north', 'North'), 0], [ui('ui.3d.east', 'East'), 90], [ui('ui.3d.south', 'South'), 180], [ui('ui.3d.west', 'West'), 270]];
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
      <radialGradient id={`${fid}-sky`} cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#24307a" />
        <stop offset="100%" stopColor="#0d1240" />
      </radialGradient>
      <circle cx={C} cy={C} r={199} fill="#05071a" />
      <g style={{ transform: `rotate(${rot}deg)`, transformOrigin: '200px 200px' }}>
        {/* Below-the-horizon band, then the sky */}
        <circle cx={C} cy={C} r={R * 1.3} fill="#1a1208" fillOpacity={0.55} />
        <circle cx={C} cy={C} r={R} fill={`url(#${fid}-sky)`} filter={depthFilter(fid, 'lift')} />
        {[30, 60].map((alt) => <circle key={alt} cx={C} cy={C} r={((90 - alt) / 90) * R} fill="none" stroke="#93c5fd" strokeOpacity={0.15} strokeDasharray="3 5" />)}
        <circle cx={C} cy={C} r={R} fill="none" stroke="#93c5fd" strokeOpacity={0.45} strokeWidth={1.5} />
        {compass.map(([word, az]) => {
          const [x, y] = skyChartXY(0, az, R + 16);
          return <text key={az} x={C + x} y={C + y} style={upright(C + x, C + y)} textAnchor="middle" dominantBaseline="central" fontSize={11} fontWeight={700} fill={az === 90 ? '#ffd98a' : '#c7d2fe'}>{word}</text>;
        })}
        {rep.sky.lagna && (() => {
          const [x, y] = skyChartXY(rep.sky.lagna.altitude, rep.sky.lagna.azimuth, R);
          return (
            <g pointerEvents="none">
              <circle cx={C + x} cy={C + y} r={6} fill="none" stroke="#ffd98a" strokeWidth={2} filter={depthFilter(fid, 'glow')} />
              <text x={C + x} y={C + y + 16} style={upright(C + x, C + y + 16)} textAnchor="middle" fontSize={9} fontWeight={700} fill="#ffd98a">{ui('ui.3d.lagna', 'Lagna')}</text>
            </g>
          );
        })()}
        {rep.sky.grahas.map((g) => {
          const [x, y] = skyChartXY(g.altitude, g.azimuth, R);
          const up = g.altitude >= 0;
          const col = GRAHA_COLOURS[g.id] ?? '#fff';
          return (
            <g
              key={g.id}
              role="button"
              tabIndex={0}
              aria-label={`${names[g.id] ?? g.id} ${up ? ui('ui.3d.above', 'Above the horizon') : ui('ui.3d.below', 'Below the horizon')}`}
              onClick={() => tap(g.id)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPlanet(g.id); } }}
              style={{ cursor: 'pointer' }}
              opacity={up ? 1 : 0.45}
            >
              <circle cx={C + x} cy={C + y} r={14} fill="transparent" />
              <circle cx={C + x} cy={C + y} r={up ? 7 : 5.5} fill={col} filter={up ? depthFilter(fid, 'glow') : undefined} stroke={up ? undefined : col} strokeDasharray={up ? undefined : '2 2'} fillOpacity={up ? 1 : 0.5} />
              <text x={C + x} y={C + y - 11} style={upright(C + x, C + y - 11)} textAnchor="middle" fontSize={9} fontWeight={700} fill="#fff">{GRAHA_SHORT[g.id]}</text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}

export function BirthSky({ profileId, ui, names, onPlanet }: { profileId: string; ui: Words; names: Record<string, string>; onPlanet: (id: GrahaId) => void }) {
  const [able3d] = useState(can3D);
  const [open, setOpen] = useState(false);
  const [rep, setRep] = useState<BirthSkyReport | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!open || rep) return;
    let live = true;
    getBirthSky(profileId).then((r) => { if (live) setRep(r); }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [open, rep, profileId]);
  useEffect(() => { setRep(null); setFailed(false); }, [profileId]);

  const above = ui('ui.3d.above', 'Above the horizon');
  const below = ui('ui.3d.below', 'Below the horizon');
  const label = rep ? `${ui('ui.3d.sky_label', 'Planets in the sky at birth')}: ${rep.sky.grahas.map((g) => `${names[g.id] ?? g.id} ${g.altitude >= 0 ? above : below}`).join(', ')}` : '';
  const data = useMemo<SkyData | null>(() => (rep ? {
    key: `${profileId}:${rep.sky.grahas.map((g) => g.altitude).join(',')}`,
    grahas: rep.sky.grahas.map((g) => ({ id: g.id, short: GRAHA_SHORT[g.id], altitude: g.altitude, azimuth: g.azimuth })),
    lagna: rep.sky.lagna,
    words: { east: ui('ui.3d.east', 'East'), west: ui('ui.3d.west', 'West'), north: ui('ui.3d.north', 'North'), south: ui('ui.3d.south', 'South'), lagna: ui('ui.3d.lagna', 'Lagna') },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- ui is a new function each render
  } : null), [rep, profileId]);
  // The 3D frame's own switch reads "3D dome" / "Flat view" here.
  const domeWords: Words = (k, en) => (k === 'ui.3d.to_3d' ? ui('ui.25d.sky_3d', '3D dome') : k === 'ui.3d.to_2d' ? ui('ui.25d.flat', 'Flat view') : ui(k, en));

  return (
    <section className="flex flex-col gap-2" aria-label={ui('ui.3d.sky_title', 'The sky when you were born')}>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="min-h-11 rounded-2xl bg-gradient-to-r from-indigo-500/20 to-sky-500/15 border border-white/10 text-sm font-bold">
        {ui('ui.3d.sky_title', 'The sky when you were born')}
      </button>
      {open && failed && <p className="text-xs text-white/60">{ui('ui.common.try_again', 'Try again')}</p>}
      {open && !failed && !rep && <div className="h-72 rounded-2xl bg-white/5 animate-pulse" role="status" />}
      {open && rep && rep.needsTime && <p className="text-xs text-amber-100">{ui('ui.3d.sky_time', 'Needs a birth time')}</p>}
      {open && rep && !rep.needsTime && (
        <>
          {able3d && data ? (
            // Flat by default; "3D dome" switches to the 3D view (remembered).
            <Scene3D
              load={loadSky}
              data={data}
              height={340}
              t={domeWords}
              prefKey={SKY_3D_KEY}
              prefDefault={false}
              onPick={(id) => { const g = id.split(':')[1] as GrahaId; if (g) onPlanet(g); }}
              label={label}
              fallback={<FlatSky rep={rep} ui={ui} names={names} onPlanet={onPlanet} label={label} />}
            />
          ) : (
            <FlatSky rep={rep} ui={ui} names={names} onPlanet={onPlanet} label={label} />
          )}
          <PickButtons
            label={`${above} ↑ · ${below} ↓`}
            items={rep.sky.grahas.map((g) => ({ id: g.id, label: `${names[g.id] ?? g.id} ${g.altitude >= 0 ? '↑' : '↓'}` }))}
            onPick={(id) => onPlanet(id as GrahaId)}
          />
          <p className="text-[11px] text-white/50">
            {ui('ui.25d.sky_hint', 'The circle is the sky over the birth place: overhead in the middle, the horizon at the edge. Faded planets were below the horizon. The Lagna rises in the east.')}
            {' '}↑ {above} · ↓ {below}
          </p>
        </>
      )}
    </section>
  );
}
