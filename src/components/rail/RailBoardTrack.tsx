/**
 * 2.5D round 6 — a station's next hours on a track, in place of the 3D
 * track. Each train due is a small raised train card on a track that runs
 * from "now" (left) to a few hours ahead (right), coloured by where its time
 * comes from (green: riders on board, amber: last known place, grey:
 * timetable), with its time and, when riders reported one, its platform.
 * Cards that would overlap stack in lanes. Tap a train to open it. No 3D, so
 * it shows on every phone and laptop.
 */
import React, { useId, useMemo } from 'react';
import { boardTrackX } from '../../lib/depth/stripMath';
import { DepthDefs, depthFilter } from '../depth';

export interface BoardTrackTrain { number: string; dueMs: number; time: string; source: 'live_riders' | 'last_known' | 'timetable'; platform?: string | null }

const W = 640;
const X0 = 40;
const X1 = W - 40;
const TRACK_Y = 150;
const COL = { live_riders: '#34d399', last_known: '#fbbf24', timetable: '#94a3b8' } as const;

export function RailBoardTrack({ trains, nowMs, hours, nowWord, endWord, label, onOpen, platformText = (p) => `PF ${p}` }: {
  trains: BoardTrackTrain[]; nowMs: number; hours: number; nowWord: string; endWord: string; label: string; onOpen: (number: string) => void;
  /** "PF 3" in the reader's language. */
  platformText?: (p: string) => string;
}) {
  const fid = useId().replace(/[^a-zA-Z0-9]/g, '');
  // Lanes: a card goes up a lane when it would sit on the one before.
  const placed = useMemo(() => {
    const sorted = [...trains].sort((a, b) => a.dueMs - b.dueMs);
    const laneEnd: number[] = [];
    return sorted.map((t) => {
      const x = boardTrackX(t.dueMs, nowMs, hours, X0, X1);
      let lane = 0;
      while (laneEnd[lane] !== undefined && x - laneEnd[lane] < 62) lane++;
      laneEnd[lane] = x;
      return { ...t, x, lane: Math.min(lane, 3) };
    });
  }, [trains, nowMs, hours]);
  const ticks = Array.from({ length: hours * 2 + 1 }, (_, i) => X0 + ((X1 - X0) * i) / (hours * 2));

  return (
    <div className="rounded-3xl border border-white/10 bg-gradient-to-b from-[#121a24] to-[#0b0f14] overflow-hidden">
      <svg viewBox={`0 0 ${W} 200`} className="w-full h-auto block" role="group" aria-label={label}>
        <DepthDefs id={fid} />
        <rect x={X0 - 10} y={TRACK_Y + 2} width={X1 - X0 + 20} height={14} rx={4} fill="#000" fillOpacity={0.4} />
        {ticks.map((x, i) => <rect key={i} x={x - 2} y={TRACK_Y - 8} width={4} height={18} fill="#3f3a36" />)}
        <line x1={X0 - 10} y1={TRACK_Y - 4} x2={X1 + 10} y2={TRACK_Y - 4} stroke="#94a3b8" strokeWidth={2.2} />
        <line x1={X0 - 10} y1={TRACK_Y + 6} x2={X1 + 10} y2={TRACK_Y + 6} stroke="#94a3b8" strokeWidth={2.2} />
        <text x={X0} y={TRACK_Y + 34} textAnchor="middle" fontSize={12} fontWeight={700} fill="#00F0FF">{nowWord}</text>
        <text x={X1} y={TRACK_Y + 34} textAnchor="middle" fontSize={12} fill="#94a3b8">{endWord}</text>
        {placed.map((t) => {
          const y = TRACK_Y - 30 - t.lane * 30;
          return (
            <g
              key={`${t.number}${t.dueMs}`}
              role="button"
              tabIndex={0}
              aria-label={`${t.number} ${t.time}${t.platform ? `, ${platformText(t.platform)}` : ''}`}
              onClick={() => onOpen(t.number)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(t.number); } }}
              style={{ cursor: 'pointer' }}
            >
              {t.lane > 0 && <line x1={t.x} y1={y + 12} x2={t.x} y2={TRACK_Y - 6} stroke={COL[t.source]} strokeOpacity={0.4} strokeDasharray="2 3" />}
              <rect x={t.x - 29} y={y - 12} width={58} height={24} rx={7} fill={COL[t.source]} filter={depthFilter(fid, 'shadow')} />
              <rect x={t.x - 29} y={y - 12} width={58} height={8} rx={4} fill="#fff" fillOpacity={0.35} />
              <text x={t.x} y={y + 1} textAnchor="middle" fontSize={10} fontWeight={800} fill="#0b0f14">{t.number}</text>
              <text x={t.x} y={y + 10} textAnchor="middle" fontSize={7.5} fontWeight={700} fill="#0b0f14">{t.time}{t.platform ? ` · ${platformText(t.platform)}` : ''}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default RailBoardTrack;
