/**
 * 3D round O1 — the 3D Orbit view above the list of people.
 *
 * Shows only what the app already has: each person's coarse label from the
 * server (inner ring "same area", outer ring "nearby"), mood colour, first
 * letter and shared-interest score. Places on a ring are shuffled every time
 * the view opens and never show direction or distance. Tapping a ball jumps
 * to that person's card in the list below, where all the usual actions are.
 * Falls back to nothing extra (just the list) on phones without 3D.
 */
import React, { useMemo, useState } from 'react';
import { Scene3D, can3D } from '../three';
import { ORBIT_3D_KEY } from '../../lib/threeD';
import { MOOD_META, type MoodStatus } from '../../lib/mock/mockOrbit';
import type { OrbitUser } from '../../hooks/useOrbit';
import type { OrbitData, OrbitBallStatus } from '../../lib/three/orbit';

const loadOrbit = () => import('../../lib/three/orbit');

export function orbitCardId(publicId: string) {
  return `orbit-card-${publicId}`;
}

export function Orbit3D({ users, myMood, statusFor }: { users: OrbitUser[]; myMood: MoodStatus; /** 3D round O2: who waved at you, and whose request of yours is waiting. */ statusFor?: (publicId: string) => string }) {
  // 3D round O2: show only one mood if the person picks it.
  const [moodFilter, setMoodFilter] = useState<MoodStatus | 'all'>('all');
  const moodsHere = useMemo(() => [...new Set(users.map((u) => u.mood))], [users]);
  const shown = useMemo(() => (moodFilter === 'all' ? users : users.filter((u) => u.mood === moodFilter)), [users, moodFilter]);
  // A new shuffle each time Orbit opens (kept while it stays open, so a refresh doesn't move people).
  const [seed] = useState(() => Math.random());
  const [able] = useState(can3D);
  const data = useMemo<OrbitData>(() => ({
    me: MOOD_META[myMood]?.color ?? '#B026FF',
    seed,
    people: shown.map((u) => ({
      id: u.publicId,
      proximity: u.proximity,
      score: u.compatibilityScore,
      letter: (u.nickname || '?').trim().charAt(0).toUpperCase() || '?',
      color: MOOD_META[u.mood]?.color ?? '#3B82F6',
      status: toBallStatus(statusFor?.(u.publicId)),
    })),
  }), [shown, myMood, seed, statusFor]);

  const sameArea = shown.filter((u) => u.proximity === 'same_area').length;
  const nearby = shown.length - sameArea;
  const waved = shown.filter((u) => statusFor?.(u.publicId) === 'received').length;

  const jump = (id: string) => {
    const el = document.getElementById(orbitCardId(id));
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.focus({ preventScroll: true });
  };

  if (!able || users.length === 0) return null;
  return (
    <div className="px-4 mb-3">
      <Scene3D<OrbitData>
        load={loadOrbit}
        data={data}
        onPick={jump}
        prefKey={ORBIT_3D_KEY}
        height={260}
        bg="#07061a"
        label={`People in your Orbit: ${sameArea} in your area on the inner ring, ${nearby} nearby on the outer ring. Bigger balls share more of your interests. Places on the rings are shuffled and don't show direction or distance.${waved ? ` ${waved} reached out to you and glow.` : ''}`}
        fallback={null}
      />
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

export default Orbit3D;

function toBallStatus(s: string | undefined): OrbitBallStatus {
  return s === 'received' ? 'received' : s === 'sent' ? 'sent' : 'none';
}
