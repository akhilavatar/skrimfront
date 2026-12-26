/**
 * 3D round J7 — the Vimshottari Dashas as a path on the Dasha tab, with
 * today marked. Tapping a stretch opens that Mahadasha in the list below.
 *
 * 2.5D round 3: drawn flat with depth instead of 3D, so it shows on every
 * phone and laptop. The Mahadashas are a winding road you swipe along
 * (each stretch coloured by its planet, its length by its years); the small
 * stones are its Antardashas; a glowing pin shows today. It opens scrolled
 * to today. It shows periods only. (The file keeps its old name so nothing
 * else has to change.)
 */
import React, { useEffect, useId, useMemo, useRef } from 'react';
import { GRAHA_SHORT, type VimMahadasha } from '../../lib/jyotishApi';
import { GRAHA_COLOURS } from '../../lib/jyotish3d/wheelMath';
import { roadPath, roadWidth, roadY, xAt } from '../../lib/depth/roadMath';
import { reducedMotion } from '../../lib/threeD';
import { DepthDefs, depthFilter, PickButtons } from '../depth';

type Words = (key: string, english: string) => string;
const year = (iso: string) => new Date(iso).getUTCFullYear();
const PX_PER_YEAR = 26;
const H = 190;
const MID = 112;

export function DashaPath3D({ mahas, names, ui, onPick }: { mahas: VimMahadasha[]; names: Record<string, string>; ui: Words; onPick: (index: number) => void }) {
  const fid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const box = useRef<HTMLDivElement>(null);
  const now = useMemo(() => Date.now(), []);
  const startMs = mahas.length ? Date.parse(mahas[0].start) : 0;
  const width = useMemo(() => roadWidth(mahas, PX_PER_YEAR), [mahas]);
  const nowX = xAt(startMs, now, PX_PER_YEAR);
  const nowIn = mahas.length > 0 && now >= startMs && now <= Date.parse(mahas[mahas.length - 1].end);

  // Open with today in view.
  useEffect(() => {
    const el = box.current;
    if (!el || !nowIn) return;
    el.scrollTo({ left: Math.max(0, nowX - el.clientWidth / 2), behavior: reducedMotion() ? 'auto' : 'smooth' });
  }, [nowX, nowIn]);

  if (!mahas.length) return null;
  const title = ui('ui.3d.dasha_title', 'Your Dasha path');
  const nowY = roadY(nowX, MID);

  return (
    <section className="flex flex-col gap-1.5" aria-label={title}>
      <p className="text-sm font-bold">{title}</p>
      <div ref={box} className="overflow-x-auto rounded-2xl border border-white/10 bg-gradient-to-b from-[#1b2160] to-[#070a1f] snap-x" style={{ scrollbarWidth: 'thin' }}>
        <svg
          width={width}
          height={H}
          viewBox={`0 0 ${width} ${H}`}
          className="block"
          role="group"
          aria-label={`${title}: ${mahas.map((m) => `${names[m.lord] ?? m.lord} ${year(m.start)}–${year(m.end)}`).join(', ')}`}
        >
          <DepthDefs id={fid} />
          {/* Road shadow, then each Mahadasha's stretch on top */}
          <path d={roadPath(xAt(startMs, startMs, PX_PER_YEAR), width - 24, MID, 8, 6)} stroke="#000" strokeOpacity={0.45} strokeWidth={22} fill="none" strokeLinecap="round" />
          {mahas.map((m, i) => {
            const x0 = xAt(startMs, Date.parse(m.start), PX_PER_YEAR);
            const x1 = xAt(startMs, Date.parse(m.end), PX_PER_YEAR);
            const col = GRAHA_COLOURS[m.lord] ?? '#94a3b8';
            const midX = (x0 + x1) / 2;
            const ly = roadY(midX, MID);
            const label = names[m.lord] ?? m.lord;
            return (
              <g
                key={m.start}
                role="button"
                tabIndex={0}
                aria-label={`${label} ${year(m.start)}–${year(m.end)}`}
                onClick={() => onPick(i)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(i); } }}
                className="cursor-pointer focus:outline-none"
              >
                <path d={roadPath(x0 + 1, x1 - 1, MID)} stroke={col} strokeOpacity={0.9} strokeWidth={18} fill="none" filter={depthFilter(fid, 'bevel')} />
                <path d={roadPath(x0 + 1, x1 - 1, MID, 8, -5)} stroke="#fff" strokeOpacity={0.18} strokeWidth={2} fill="none" />
                {m.antardashas.slice(1).map((a) => {
                  const ax = xAt(startMs, Date.parse(a.start), PX_PER_YEAR);
                  return <ellipse key={a.start} cx={ax} cy={roadY(ax, MID)} rx={3.2} ry={2.4} fill="#f8fafc" fillOpacity={0.85} filter={depthFilter(fid, 'shadow')} />;
                })}
                <line x1={x0} y1={roadY(x0, MID) - 14} x2={x0} y2={roadY(x0, MID) + 14} stroke="#fff" strokeOpacity={0.5} strokeWidth={1.5} />
                <text x={midX} y={ly - 24} textAnchor="middle" fontSize={12} fontWeight={700} fill="#fff" filter={depthFilter(fid, 'shadow')}>
                  {x1 - x0 > 70 ? label : GRAHA_SHORT[m.lord]}
                </text>
                <text x={midX} y={ly + 30} textAnchor="middle" fontSize={10} fill="#c7d2fe">
                  {year(m.start)}–{year(m.end)}
                </text>
                {/* A wide, invisible strip so the stretch is easy to tap */}
                <path d={roadPath(x0, x1, MID)} stroke="transparent" strokeWidth={44} fill="none" />
              </g>
            );
          })}
          {nowIn && (
            <g pointerEvents="none">
              <line x1={nowX} y1={nowY - 4} x2={nowX} y2={nowY - 40} stroke="#ffd98a" strokeWidth={2} />
              <circle cx={nowX} cy={nowY - 44} r={7} fill="#ffd98a" filter={depthFilter(fid, 'glow')} />
              <text x={nowX} y={nowY - 56} textAnchor="middle" fontSize={11} fontWeight={700} fill="#ffd98a">{ui('ui.3d.today', 'Today')}</text>
            </g>
          )}
        </svg>
      </div>
      <PickButtons label={title} items={mahas.map((m, i) => ({ id: String(i), label: `${names[m.lord] ?? m.lord} ${year(m.start)}` }))} onPick={(id) => onPick(Number(id))} />
      <p className="text-[11px] text-white/50">{ui('ui.25d.dasha_hint', 'Swipe along the road. Each stretch is a Mahadasha; the small stones are its Antardashas. The marker shows today.')}</p>
    </section>
  );
}

export default DashaPath3D;
