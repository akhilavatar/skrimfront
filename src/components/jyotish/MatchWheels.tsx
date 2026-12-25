/**
 * 3D round J6 — the two charts side by side under the Guna score, with their
 * Moons' Nakshatras joined. Loads both charts only on phones that can run 3D.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Scene3D, can3D } from './Scene3D';
import { getProfileChart, GRAHA_SHORT, NAKSHATRA_NAMES, type BirthChart } from '../../lib/jyotishApi';
import type { MatchWheelsData } from '../../lib/jyotish3d/matchWheels';

const loadWheels = () => import('../../lib/jyotish3d/matchWheels');
type Words = (key: string, english: string) => string;

export function MatchWheels({ a, b, total, ui }: { a: { id: string; name: string }; b: { id: string; name: string }; total: number; ui: Words }) {
  const [able] = useState(can3D);
  const [charts, setCharts] = useState<[BirthChart, BirthChart] | null>(null);
  useEffect(() => {
    if (!able) return;
    let live = true;
    setCharts(null);
    Promise.all([getProfileChart(a.id), getProfileChart(b.id)])
      .then(([x, y]) => { if (live) setCharts([x.chart, y.chart]); })
      .catch(() => undefined); // the rest of the match result still shows
    return () => { live = false; };
  }, [a.id, b.id, able]);

  const data = useMemo<MatchWheelsData | null>(() => {
    if (!charts) return null;
    const side = (c: BirthChart, name: string) => {
      const moon = c.grahas.find((g) => g.id === 'moon')!;
      return { name, lons: Object.fromEntries(c.grahas.map((g) => [g.id, g.longitude])), moonNakshatra: NAKSHATRA_NAMES[moon.nakshatra - 1] };
    };
    return {
      key: `${a.id}:${b.id}:${total}`,
      a: side(charts[0], a.name),
      b: side(charts[1], b.name),
      scoreText: ui('ui.3d.points', '{n} of 36').replace('{n}', String(total)),
      shorts: GRAHA_SHORT as Record<string, string>,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- ui is a new function each render
  }, [charts, a.name, b.name, total]);

  if (!able || !data) return null;
  return (
    <section className="flex flex-col gap-1" aria-label={ui('ui.3d.match_title', 'Your two charts side by side')}>
      <p className="text-sm font-bold">{ui('ui.3d.match_title', 'Your two charts side by side')}</p>
      <Scene3D
        load={loadWheels}
        data={data}
        height={300}
        t={ui}
        label={`${ui('ui.3d.match_title', 'Your two charts side by side')}: ${a.name} ${data.a.moonNakshatra}, ${b.name} ${data.b.moonNakshatra}, ${data.scoreText}`}
        fallback={null}
      />
      <p className="text-[11px] text-white/50">{ui('ui.3d.match_hint', "The line joins the two Moons' Nakshatras. The score in the middle is the Guna total.")}</p>
    </section>
  );
}
