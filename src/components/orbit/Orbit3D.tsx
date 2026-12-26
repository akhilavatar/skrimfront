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
import type { OrbitData } from '../../lib/three/orbit';

const loadOrbit = () => import('../../lib/three/orbit');

export function orbitCardId(publicId: string) {
  return `orbit-card-${publicId}`;
}

export function Orbit3D({ users, myMood }: { users: OrbitUser[]; myMood: MoodStatus }) {
  // A new shuffle each time Orbit opens (kept while it stays open, so a refresh doesn't move people).
  const [seed] = useState(() => Math.random());
  const [able] = useState(can3D);
  const data = useMemo<OrbitData>(() => ({
    me: MOOD_META[myMood]?.color ?? '#B026FF',
    seed,
    people: users.map((u) => ({
      id: u.publicId,
      proximity: u.proximity,
      score: u.compatibilityScore,
      letter: (u.nickname || '?').trim().charAt(0).toUpperCase() || '?',
      color: MOOD_META[u.mood]?.color ?? '#3B82F6',
    })),
  }), [users, myMood, seed]);

  const sameArea = users.filter((u) => u.proximity === 'same_area').length;
  const nearby = users.length - sameArea;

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
        label={`People in your Orbit: ${sameArea} in your area on the inner ring, ${nearby} nearby on the outer ring. Bigger balls share more of your interests. Places on the rings are shuffled and don't show direction or distance.`}
        fallback={null}
      />
      <p className="mt-1.5 text-[10px] text-white/45 leading-snug">
        Inner ring: your area · Outer ring: nearby · Bigger means more shared interests. Places are shuffled and never show where anyone is.
      </p>
    </div>
  );
}

export default Orbit3D;
