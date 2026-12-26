/**
 * 3D round O1 — the Orbit view above the list of people.
 *
 * 2.5D round 10: drawn flat with depth (SVG) instead of 3D, so it shows on
 * every phone and laptop. You are a glowing core; two tilted rings go round
 * you: the inner ring for "same area", the outer for "nearby". Each person is
 * an avatar bubble in their mood's colour, bigger when you share more
 * interests; bubbles at the front of a ring are drawn larger and on top, so
 * the rings read as tilted. They drift slowly (not on reduced motion, and
 * never while off screen). Anyone who waved at you glows; a white ring means
 * your request is waiting. Tapping a bubble jumps to that person's card in
 * the list below, where all the usual actions are.
 *
 * Privacy is unchanged: it shows only what the app already has: each
 * person's coarse label from the server (which ring), mood, first letter and
 * shared-interest score. Places on a ring are shuffled every time the view
 * opens, and drift together, so they never show direction or distance.
 * (The file keeps its old name so nothing else has to change.)
 */
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { reducedMotion } from '../../lib/threeD';
import { MOOD_META, type MoodStatus } from '../../lib/mock/mockOrbit';
import type { OrbitUser } from '../../hooks/useOrbit';
import { layoutOrbit, RING_RADIUS } from '../../lib/three/orbitMath';
import { DepthDefs, depthFilter } from '../depth';

export function orbitCardId(publicId: string) {
  return `orbit-card-${publicId}`;
}

type BallStatus = 'received' | 'sent' | 'none';
const W = 400;
const H = 260;
const CX = W / 2;
const CY = H / 2 + 6;
/** Ring sizes in px (the 3D radii scaled), and how flat the tilted rings look. */
const PX = 62;
const FLAT = 0.42;

export function Orbit3D({ users, myMood, statusFor }: { users: OrbitUser[]; myMood: MoodStatus; /** 3D round O2: who waved at you, and whose request of yours is waiting. */ statusFor?: (publicId: string) => string }) {
  const fid = useId().replace(/[^a-zA-Z0-9]/g, '');
  // 3D round O2: show only one mood if the person picks it.
  const [moodFilter, setMoodFilter] = useState<MoodStatus | 'all'>('all');
  const moodsHere = useMemo(() => [...new Set(users.map((u) => u.mood))], [users]);
  const shown = useMemo(() => (moodFilter === 'all' ? users : users.filter((u) => u.mood === moodFilter)), [users, moodFilter]);
  // A new shuffle each time Orbit opens (kept while it stays open, so a refresh doesn't move people).
  const [seed] = useState(() => Math.random());
  const spots = useMemo(() => layoutOrbit(shown.map((u) => ({ id: u.publicId, proximity: u.proximity, score: u.compatibilityScore })), seed), [shown, seed]);
  const byId = useMemo(() => Object.fromEntries(shown.map((u) => [u.publicId, u])), [shown]);

  // Slow drift: the rings turn together, a little, while on screen.
  const [drift, setDrift] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (reducedMotion()) return;
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let onScreen = true;
    const step = (now: number) => {
      const dt = now - last;
      last = now;
      acc += dt;
      if (acc > 50) { setDrift((d) => d + (acc / 1000) * 0.08); acc = 0; } // about 4.5° a second, 20 updates a second
      if (onScreen && document.visibilityState === 'visible') raf = requestAnimationFrame(step);
      else raf = 0;
    };
    const start = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } };
    const io = typeof IntersectionObserver !== 'undefined' && box.current
      ? new IntersectionObserver((en) => { onScreen = en.some((x) => x.isIntersecting); if (onScreen) start(); })
      : null;
    if (io && box.current) io.observe(box.current);
    const onVis = () => { if (document.visibilityState === 'visible') start(); };
    document.addEventListener('visibilitychange', onVis);
    start();
    return () => { if (raf) cancelAnimationFrame(raf); io?.disconnect(); document.removeEventListener('visibilitychange', onVis); };
  }, []);

  const sameArea = shown.filter((u) => u.proximity === 'same_area').length;
  const nearby = shown.length - sameArea;
  const waved = shown.filter((u) => statusFor?.(u.publicId) === 'received').length;
  const me = MOOD_META[myMood]?.color ?? '#B026FF';

  const jump = (id: string) => {
    const el = document.getElementById(orbitCardId(id));
    if (!el) return;
    el.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'center' });
    el.focus({ preventScroll: true });
  };

  if (users.length === 0) return null;

  // Place each bubble; sort back to front so the front ones sit on top.
  const placed = spots.map((s) => {
    const a = s.angle + (s.ring === 0 ? drift : -drift * 0.7);
    const rx = s.radius * PX;
    const depth = Math.sin(a); // -1 back … 1 front
    return {
      s,
      x: CX + Math.cos(a) * rx,
      y: CY + Math.sin(a) * rx * FLAT - s.y * 18,
      depth,
      r: s.size * PX * (0.85 + 0.15 * (depth + 1)),
    };
  }).sort((p, q) => p.depth - q.depth);
  const ring = (i: 0 | 1, front: boolean) => {
    const rx = RING_RADIUS[i] * PX;
    const ry = rx * FLAT;
    // Half an ellipse: the back half first, the front half over the core.
    return <path d={`M${CX - rx} ${CY} A${rx} ${ry} 0 0 ${front ? 0 : 1} ${CX + rx} ${CY}`} fill="none" stroke={i === 0 ? '#c4b5fd' : '#93c5fd'} strokeOpacity={front ? 0.55 : 0.25} strokeWidth={front ? 2 : 1.4} strokeDasharray={i === 1 ? '6 5' : undefined} />;
  };

  return (
    <div className="px-4 mb-3" ref={box}>
      <div className="rounded-2xl overflow-hidden border border-white/10 bg-[radial-gradient(ellipse_at_center,#1b1450_0%,#07061a_70%)]">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-auto block select-none"
          role="group"
          aria-label={`People in your Orbit: ${sameArea} in your area on the inner ring, ${nearby} nearby on the outer ring. Bigger bubbles share more of your interests. Places on the rings are shuffled and don't show direction or distance.${waved ? ` ${waved} reached out to you and glow.` : ''}`}
        >
          <DepthDefs id={fid} />
          {ring(1, false)}
          {ring(0, false)}
          {placed.filter((p) => p.depth < 0).map((p) => <Bubble key={p.s.id} p={p} u={byId[p.s.id]} status={toBallStatus(statusFor?.(p.s.id))} fid={fid} onTap={jump} />)}
          {/* You, in the middle */}
          <circle cx={CX} cy={CY} r={26} fill={me} fillOpacity={0.25} filter={depthFilter(fid, 'glow')} />
          <circle cx={CX} cy={CY} r={16} fill={me} filter={depthFilter(fid, 'glow')} />
          <circle cx={CX - 5} cy={CY - 5} r={5} fill="#fff" fillOpacity={0.6} />
          <text x={CX} y={CY + 34} textAnchor="middle" fontSize={10} fontWeight={700} fill="#fff" fillOpacity={0.8}>You</text>
          {ring(1, true)}
          {ring(0, true)}
          {placed.filter((p) => p.depth >= 0).map((p) => <Bubble key={p.s.id} p={p} u={byId[p.s.id]} status={toBallStatus(statusFor?.(p.s.id))} fid={fid} onTap={jump} />)}
        </svg>
      </div>
      {moodsHere.length > 1 && (
        <div role="group" aria-label="Show one mood" className="flex flex-wrap gap-1.5 mt-1.5">
          {(['all', ...moodsHere] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMoodFilter(m)}
              aria-pressed={moodFilter === m}
              className={`min-h-9 px-3 rounded-full text-[11px] font-bold border ${moodFilter === m ? 'bg-white/15 border-white/30 text-white' : 'bg-white/5 border-white/10 text-white/70'}`}
            >
              {m === 'all' ? 'All moods' : `${MOOD_META[m].emoji} ${MOOD_META[m].label}`}
            </button>
          ))}
        </div>
      )}
      <p className="mt-1.5 text-[10px] text-white/45 leading-snug">
        Inner ring: your area · Outer ring: nearby · Bigger means more shared interests. Places are shuffled and never show where anyone is. A glowing ring means they reached out; a white ring means your request is waiting.
      </p>
    </div>
  );
}

function Bubble({ p, u, status, fid, onTap }: { p: { s: { id: string }; x: number; y: number; r: number; depth: number }; u: OrbitUser | undefined; status: BallStatus; fid: string; onTap: (id: string) => void }) {
  if (!u) return null;
  const col = MOOD_META[u.mood]?.color ?? '#3B82F6';
  const letter = (u.nickname || '?').trim().charAt(0).toUpperCase() || '?';
  const fade = 0.7 + 0.3 * ((p.depth + 1) / 2);
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={`${u.nickname || 'Someone'}${status === 'received' ? ', reached out to you' : status === 'sent' ? ', your request is waiting' : ''}`}
      onClick={() => onTap(u.publicId)}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onTap(u.publicId); } }}
      style={{ cursor: 'pointer' }}
      opacity={fade}
    >
      <ellipse cx={p.x} cy={p.y + p.r + 4} rx={p.r * 0.8} ry={p.r * 0.22} fill="#000" fillOpacity={0.35} />
      {status === 'received' && <circle cx={p.x} cy={p.y} r={p.r + 6} fill="none" stroke="#facc15" strokeWidth={3} filter={depthFilter(fid, 'glow')} />}
      {status === 'sent' && <circle cx={p.x} cy={p.y} r={p.r + 4} fill="none" stroke="#fff" strokeWidth={2} strokeOpacity={0.8} />}
      <circle cx={p.x} cy={p.y} r={p.r} fill={col} filter={depthFilter(fid, 'shadow')} />
      <circle cx={p.x - p.r * 0.3} cy={p.y - p.r * 0.35} r={p.r * 0.35} fill="#fff" fillOpacity={0.35} />
      <text x={p.x} y={p.y + p.r * 0.35} textAnchor="middle" fontSize={Math.max(9, p.r * 0.95)} fontWeight={800} fill="#fff">{letter}</text>
      <circle cx={p.x} cy={p.y} r={Math.max(p.r, 16)} fill="transparent" />
    </g>
  );
}

export default Orbit3D;

function toBallStatus(s: string | undefined): BallStatus {
  return s === 'received' ? 'received' : s === 'sent' ? 'sent' : 'none';
}
