/**
 * 3D round J8 — on a Nakshatra's Learn page: its main star on a 3D sky
 * globe with the other 26. Only on phones that can run 3D. Tapping another
 * star opens that Nakshatra's page.
 */
import React, { useMemo, useState } from 'react';
import { Scene3D, can3D } from './Scene3D';
import { NAKSHATRA_NAMES } from '../../lib/jyotishApi';
import { YOGATARAS } from '../../lib/jyotish3d/starData';
import type { StarsData } from '../../lib/jyotish3d/stars';

const loadStars = () => import('../../lib/jyotish3d/stars');
type Words = (key: string, english: string) => string;

export function NakshatraStars({ nakshatra, ui, onOpen }: { nakshatra: number; ui: Words; onOpen: (n: number) => void }) {
  const [able] = useState(can3D);
  const star = YOGATARAS.find((s) => s.nakshatra === nakshatra);
  const data = useMemo<StarsData | null>(() => (star ? { selected: nakshatra, names: NAKSHATRA_NAMES, selectedLabel: `${NAKSHATRA_NAMES[nakshatra - 1]} · ${star.name} (${star.bayer})` } : null), [nakshatra, star]);
  if (!able || !star || !data) return null;
  return (
    <section className="flex flex-col gap-1" aria-label={ui('ui.3d.stars_title', "This Nakshatra's star in the sky")}>
      <p className="text-sm font-bold">{ui('ui.3d.stars_title', "This Nakshatra's star in the sky")}</p>
      <Scene3D
        load={loadStars}
        data={data}
        height={300}
        t={ui}
        onPick={(id) => { const n = Number(id.split(':')[1]); if (n >= 1 && n <= 27 && n !== nakshatra) onOpen(n); }}
        label={`${ui('ui.3d.stars_label', 'The 27 Nakshatra stars')}: ${NAKSHATRA_NAMES[nakshatra - 1]}, ${star.name} (${star.bayer})`}
        fallback={null}
      />
      <p className="text-[11px] text-white/50">{star.name} ({star.bayer}). {ui('ui.3d.stars_hint', "The 27 main stars on the Sun and Moon's path; this Nakshatra's is lit. Some books name other stars.")}</p>
    </section>
  );
}
