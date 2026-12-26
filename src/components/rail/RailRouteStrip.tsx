/**
 * 2.5D round 6 — a train's whole route as a sideways strip, in place of the
 * 3D route line. Stations stand as small raised platforms along a track
 * (gaps follow the km between them), with their times underneath; stations
 * already passed are dimmed, the next one is purple; the train glows where it
 * is and slides between updates. It needs no map, so it works offline from
 * the saved timetable and on every phone and laptop. It opens scrolled to
 * the train. Tap a station to see its time and expected arrival.
 */
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { stripXs, stripXAtKm } from '../../lib/depth/stripMath';
import { reducedMotion } from '../../lib/threeD';
import { DepthDefs, depthFilter } from '../depth';
import { stopClock } from '../../lib/rail/format';
import type { StopRow } from '../../lib/railApi';

const H = 190;
const TRACK_Y = 104;

export function RailRouteStrip({ trainNumber, stops, trainKm, nextCode, nextTime, lastCode, label }: {
  trainNumber: string;
  stops: StopRow[];
  trainKm: number | null;
  nextCode: string | null;
  nextTime: string | null;
  lastCode: string | null;
  label: string;
}) {
  const fid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const box = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const kms = useMemo(() => stops.map((s) => s.km), [stops]);
  const xs = useMemo(() => stripXs(kms), [kms]);
  const width = (xs[xs.length - 1] ?? 0) + 60;
  const trainX = trainKm !== null ? stripXAtKm(trainKm, kms, xs) : null;
  const lastIdx = lastCode ? stops.findIndex((s) => s.code === lastCode) : -1;
  const smooth = !reducedMotion();

  // Open with the train (or the next station) in view, and follow it.
  const focusX = trainX ?? (nextCode ? xs[stops.findIndex((s) => s.code === nextCode)] : null);
  useEffect(() => {
    const el = box.current;
    if (!el || focusX == null) return;
    el.scrollTo({ left: Math.max(0, focusX - el.clientWidth / 2), behavior: smooth ? 'smooth' : 'auto' });
  }, [focusX, smooth]);

  const pickedStop = picked ? stops.find((s) => s.code === picked) : null;
  const clock = (s: StopRow) => stopClock(s.arr ?? s.dep);

  return (
    <div className="flex flex-col gap-2">
      <div ref={box} className="overflow-x-auto rounded-3xl border border-white/10 bg-gradient-to-b from-[#121a24] to-[#0b0f14]" style={{ scrollbarWidth: 'thin' }}>
        <svg width={width} height={H} viewBox={`0 0 ${width} ${H}`} className="block" role="group" aria-label={label}>
          <DepthDefs id={fid} />
          <pattern id={`${fid}-sleepers`} width="12" height="20" patternUnits="userSpaceOnUse">
            <rect x="4" y="0" width="4" height="20" fill="#3f3a36" />
          </pattern>
          {/* Track: shadow, sleepers, two rails */}
          <rect x={20} y={TRACK_Y - 6} width={width - 40} height={20} rx={4} fill="#000" fillOpacity={0.4} transform="translate(0 6)" />
          <rect x={20} y={TRACK_Y - 10} width={width - 40} height={20} fill={`url(#${fid}-sleepers)`} />
          <line x1={20} y1={TRACK_Y - 5} x2={width - 20} y2={TRACK_Y - 5} stroke="#94a3b8" strokeWidth={2.2} />
          <line x1={20} y1={TRACK_Y + 5} x2={width - 20} y2={TRACK_Y + 5} stroke="#94a3b8" strokeWidth={2.2} />
          {trainX !== null && <line x1={20} y1={TRACK_Y} x2={trainX} y2={TRACK_Y} stroke="#00F0FF" strokeOpacity={0.35} strokeWidth={14} />}
          {stops.map((s, i) => {
            const x = xs[i];
            const passed = lastIdx >= 0 && i <= lastIdx;
            const next = s.code === nextCode;
            const ends = i === 0 || i === stops.length - 1;
            const c = clock(s);
            return (
              <g
                key={`${s.code}${i}`}
                role="button"
                tabIndex={0}
                aria-label={`${s.name}${c ? `, ${c.hhmm}` : ''}`}
                aria-pressed={picked === s.code}
                onClick={() => setPicked((p) => (p === s.code ? null : s.code))}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setPicked((p) => (p === s.code ? null : s.code)); } }}
                style={{ cursor: 'pointer' }}
                opacity={passed && !next ? 0.5 : 1}
              >
                <rect x={x - 22} y={TRACK_Y - 30} width={44} height={60} fill="transparent" />
                <rect x={x - (ends ? 13 : 9)} y={TRACK_Y - 26} width={ends ? 26 : 18} height={12} rx={3} fill={next ? '#B026FF' : ends ? '#00F0FF' : '#cbd5e1'} filter={depthFilter(fid, 'shadow')} />
                <rect x={x - (ends ? 13 : 9)} y={TRACK_Y - 26} width={ends ? 26 : 18} height={4} rx={2} fill="#fff" fillOpacity={0.35} />
                <text x={x} y={TRACK_Y - 34} transform={`rotate(-35 ${x} ${TRACK_Y - 34})`} fontSize={ends || next ? 11 : 10} fontWeight={ends || next ? 700 : 500} fill="#fff">
                  {s.name.length > 18 ? `${s.name.slice(0, 17)}…` : s.name}
                </text>
                {c && <text x={x} y={TRACK_Y + 30} textAnchor="middle" fontSize={10} fill="#c7d2fe">{c.hhmm}</text>}
                {next && nextTime && <text x={x} y={TRACK_Y + 44} textAnchor="middle" fontSize={10} fontWeight={700} fill="#d8b4fe">→ {nextTime}</text>}
              </g>
            );
          })}
          {trainX !== null && (
            <g style={{ transform: `translateX(${trainX}px)`, transition: smooth ? 'transform 900ms ease-out' : 'none' }} pointerEvents="none">
              <rect x={-20} y={TRACK_Y - 11} width={40} height={22} rx={7} fill="#00F0FF" filter={depthFilter(fid, 'glow')} />
              <rect x={-20} y={TRACK_Y - 11} width={40} height={8} rx={4} fill="#fff" fillOpacity={0.4} />
              <text x={0} y={TRACK_Y + 4} textAnchor="middle" fontSize={10} fontWeight={800} fill="#0b0f14">{trainNumber}</text>
            </g>
          )}
        </svg>
      </div>
      {pickedStop && (() => {
        const a = stopClock(pickedStop.arr);
        const d = stopClock(pickedStop.dep);
        return (
          <p className="text-xs text-white/75" aria-live="polite">
            <span className="font-bold text-white">{pickedStop.name}</span>
            {a ? ` · ${a.hhmm}` : ''}{d && (!a || d.hhmm !== a.hhmm) ? ` → ${d.hhmm}` : ''}
            {pickedStop.km !== null ? ` · ${Math.round(pickedStop.km)} km` : ''}
          </p>
        );
      })()}
    </div>
  );
}

export default RailRouteStrip;
