/**
 * 3D round J7 — the Vimshottari Dashas as a rising 3D path on the Dasha tab,
 * with today marked. Only on phones that can run 3D. Tapping a turn opens
 * that Mahadasha in the list below.
 */
import React, { useMemo, useState } from 'react';
import { Scene3D, can3D } from './Scene3D';
import { GRAHA_SHORT, type VimMahadasha } from '../../lib/jyotishApi';
import type { DashaPathData } from '../../lib/jyotish3d/dashaPath';

const loadPath = () => import('../../lib/jyotish3d/dashaPath');
type Words = (key: string, english: string) => string;
const year = (iso: string) => new Date(iso).getUTCFullYear();

export function DashaPath3D({ mahas, names, ui, onPick }: { mahas: VimMahadasha[]; names: Record<string, string>; ui: Words; onPick: (index: number) => void }) {
  const [able] = useState(can3D);
  const data = useMemo<DashaPathData>(() => ({
    key: mahas.map((m) => m.start).join(','),
    mahas: mahas.map((m) => ({ lord: m.lord, short: GRAHA_SHORT[m.lord], start: m.start, end: m.end, years: `${year(m.start)}–${year(m.end)}`, antars: m.antardashas })),
    nowMs: Date.now(),
    todayWord: ui('ui.3d.today', 'Today'),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- ui is a new function each render
  }), [mahas]);
  if (!able || !mahas.length) return null;
  return (
    <section className="flex flex-col gap-1" aria-label={ui('ui.3d.dasha_title', 'Your Dasha path')}>
      <p className="text-sm font-bold">{ui('ui.3d.dasha_title', 'Your Dasha path')}</p>
      <Scene3D
        load={loadPath}
        data={data}
        height={340}
        t={ui}
        onPick={(id) => { const i = Number(id.split(':')[1]); if (Number.isInteger(i)) onPick(i); }}
        label={`${ui('ui.3d.dasha_title', 'Your Dasha path')}: ${mahas.map((m) => `${names[m.lord] ?? m.lord} ${year(m.start)}–${year(m.end)}`).join(', ')}`}
        fallback={null}
      />
      <p className="text-[11px] text-white/50">{ui('ui.3d.dasha_hint', 'Each turn is a Mahadasha; the small steps are its Antardashas. The marker shows today.')}</p>
    </section>
  );
}
