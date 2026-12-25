/**
 * 3D round J7 — today's Moon on the Panchang day view: a lit 3D Moon whose
 * phase follows the day's first Tithi. Only on phones that can run 3D.
 */
import React, { useMemo, useState } from 'react';
import { Scene3D, can3D } from './Scene3D';
import { useJyotishUi } from '../../hooks/useJyotishUi';
import type { MoonData } from '../../lib/jyotish3d/moon';

const loadMoon = () => import('../../lib/jyotish3d/moon');

export function TithiMoon({ tithi, name, paksha }: { tithi: number; name: string; paksha: 'shukla' | 'krishna' }) {
  const [able] = useState(can3D);
  const { t: ui } = useJyotishUi();
  const label = `${paksha === 'shukla' ? 'Shukla' : 'Krishna'} ${name}`;
  const data = useMemo<MoonData>(() => ({ tithi, label }), [tithi, label]);
  if (!able) return null;
  return (
    <section className="flex flex-col gap-1" aria-label={ui('ui.3d.moon_title', "Today's Moon")}>
      <p className="text-sm font-bold">{ui('ui.3d.moon_title', "Today's Moon")}</p>
      <Scene3D load={loadMoon} data={data} height={240} t={ui} label={`${ui('ui.3d.moon_title', "Today's Moon")}: ${label}`} fallback={null} />
      <p className="text-[11px] text-white/50">{ui('ui.3d.moon_hint', "The lit part shows today's Tithi: the Moon's angle from the Sun, 12° for each Tithi.")}</p>
    </section>
  );
}
