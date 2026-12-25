/**
 * 3D round J4 — "The sky when you were born" on the Kundli screen: a button
 * that opens the 3D sky dome (fetched only then), with each planet listed as
 * above or below the horizon. Shown only on phones that can run 3D. Without
 * a birth time it says so instead of guessing a sky.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Scene3D, can3D } from './Scene3D';
import { getBirthSky, GRAHA_SHORT, type BirthSkyReport, type GrahaId } from '../../lib/jyotishApi';
import type { SkyData } from '../../lib/jyotish3d/sky';

const loadSky = () => import('../../lib/jyotish3d/sky');
type Words = (key: string, english: string) => string;

export function BirthSky({ profileId, ui, names, onPlanet }: { profileId: string; ui: Words; names: Record<string, string>; onPlanet: (id: GrahaId) => void }) {
  const [able] = useState(can3D);
  const [open, setOpen] = useState(false);
  const [rep, setRep] = useState<BirthSkyReport | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!open || rep) return;
    let live = true;
    getBirthSky(profileId).then((r) => { if (live) setRep(r); }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [open, rep, profileId]);
  useEffect(() => { setRep(null); setFailed(false); }, [profileId]);

  const data = useMemo<SkyData | null>(() => (rep ? {
    key: `${profileId}:${rep.sky.grahas.map((g) => g.altitude).join(',')}`,
    grahas: rep.sky.grahas.map((g) => ({ id: g.id, short: GRAHA_SHORT[g.id], altitude: g.altitude, azimuth: g.azimuth })),
    lagna: rep.sky.lagna,
    words: { east: ui('ui.3d.east', 'East'), west: ui('ui.3d.west', 'West'), north: ui('ui.3d.north', 'North'), south: ui('ui.3d.south', 'South'), lagna: ui('ui.3d.lagna', 'Lagna') },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- ui is a new function each render
  } : null), [rep, profileId]);

  if (!able) return null;
  const above = ui('ui.3d.above', 'Above the horizon');
  const below = ui('ui.3d.below', 'Below the horizon');
  return (
    <section className="flex flex-col gap-2" aria-label={ui('ui.3d.sky_title', 'The sky when you were born')}>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="min-h-11 rounded-2xl bg-gradient-to-r from-indigo-500/20 to-sky-500/15 border border-white/10 text-sm font-bold">
        {ui('ui.3d.sky_title', 'The sky when you were born')}
      </button>
      {open && failed && <p className="text-xs text-white/60">{ui('ui.common.try_again', 'Try again')}</p>}
      {open && !failed && !rep && <div className="h-72 rounded-2xl bg-white/5 animate-pulse" role="status" />}
      {open && rep && rep.needsTime && <p className="text-xs text-amber-100">{ui('ui.3d.sky_time', 'Needs a birth time')}</p>}
      {open && rep && !rep.needsTime && data && (
        <>
          <Scene3D
            load={loadSky}
            data={data}
            height={340}
            t={ui}
            onPick={(id) => { const g = id.split(':')[1] as GrahaId; if (g) onPlanet(g); }}
            label={`${ui('ui.3d.sky_label', 'Planets in the sky at birth')}: ${rep.sky.grahas.map((g) => `${names[g.id] ?? g.id} ${g.altitude >= 0 ? above : below}`).join(', ')}`}
            items={rep.sky.grahas.map((g) => ({ id: `graha:${g.id}`, label: `${names[g.id] ?? g.id} ${g.altitude >= 0 ? '↑' : '↓'}` }))}
            itemsLabel={`${above} ↑ · ${below} ↓`}
            fallback={null}
          />
          <p className="text-[11px] text-white/50">{ui('ui.3d.sky_hint', 'The dome is the sky over the birth place. Planets above the ground were up at birth; the Lagna rises in the east.')} ↑ {above} · ↓ {below}</p>
        </>
      )}
    </section>
  );
}
