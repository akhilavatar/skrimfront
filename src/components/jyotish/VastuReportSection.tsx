/**
 * Home Vastu check, round 5: the "Home Vastu" section of the full report and
 * its PDF. It appears only when a home was checked on this phone (the layout
 * is kept on the phone, never on the server). The server scores the saved
 * layout for this profile and forgets it again.
 */
import React, { useEffect, useState } from 'react';
import { checkHome, getTexts, type ExplainText, type HomeFit, type HomeReading } from '../../lib/jyotishApi';
import { cleanLayout, DIR_NAME, loadLastMode, loadSavedHome } from '../../lib/vastu/homeGrid';
import { loadSavedDrawing } from '../../lib/vastu/drawing';

const BAND_WORD: Record<HomeReading['band'], string> = { good: 'Good Vastu', fairly_good: 'Fairly good Vastu', mixed: 'Mixed Vastu', needs_care: 'Needs care' };
const FIT_WORD: Record<HomeFit['band'], string> = { good: 'Traditionally a good fit', mixed: 'A mixed fit', less: 'Traditionally less supportive' };

/** Is there a saved home on this phone to put in the report? */
export function hasSavedHome(): boolean {
  const home = loadSavedHome();
  const drawing = loadSavedDrawing();
  const gridRooms = home ? Object.values(home.cells).some((r) => (r ?? []).length > 0) : false;
  const drawnRooms = drawing ? drawing.boxes.some((b) => b.room !== 'cut') : false;
  return gridRooms || drawnRooms;
}

export function VastuReportSection({ profileId, lang, Section }: {
  profileId: string; lang: string;
  Section: (p: { id?: string; title: string; children: React.ReactNode }) => React.ReactElement;
}) {
  const [data, setData] = useState<{ home: HomeReading; fit: HomeFit | null; texts: Record<string, ExplainText> } | null>(null);
  useEffect(() => {
    let live = true;
    void (async () => {
      const home = loadSavedHome();
      const drawing = loadSavedDrawing();
      if (!home || !hasSavedHome()) return;
      const useDrawing = (loadLastMode() ?? 'grid') === 'draw' && !!drawing && drawing.boxes.some((b) => b.room !== 'cut');
      const sized = useDrawing && drawing && !home.lengthFt && !home.widthFt ? { ...home, lengthFt: drawing.height, widthFt: drawing.width } : home;
      const r = await checkHome(cleanLayout(sized), profileId, useDrawing && drawing ? drawing : undefined);
      const texts = await getTexts([...r.home.keys, ...(r.fit?.keys ?? [])], lang);
      if (live) setData({ home: r.home, fit: r.fit, texts });
    })().catch(() => { /* the report stands without it */ });
    return () => { live = false; };
  }, [profileId, lang]);
  if (!data) return null;
  const say = (k: string) => data.texts[k];
  const band = say(`vastu.home.band.${data.home.band}`);
  const points = data.home.findings.filter((f) => f.rating === 'avoid').slice(0, 5);
  const fitBand = data.fit ? say(`vastu.fit.band.${data.fit.band}`) : undefined;
  return (
    <Section id="vastu_home" title={say('vastu.home.intro')?.title ? `Home Vastu: ${say('vastu.home.intro')!.title}` : 'Home Vastu'}>
      <p className="text-[13px] text-neutral-800"><b>{data.home.score} out of 100, {band?.title ?? BAND_WORD[data.home.band]}.</b> {band?.simple ?? ''}</p>
      {points.length > 0 && (
        <div className="flex flex-col gap-1.5">
          {points.map((f) => {
            const t = say(f.key);
            const rem = f.remedyKey ? say(f.remedyKey) : undefined;
            return (
              <p key={f.id} className="text-[13px] text-neutral-800">
                <b>{t?.title ?? f.id}{f.zone && f.zone !== 'C' && f.area === 'room' ? ` (${DIR_NAME[f.zone]})` : ''}.</b>{' '}
                {rem ? <span className="text-emerald-800">{rem.simple}</span> : t?.simple}
              </p>
            );
          })}
        </div>
      )}
      {data.fit && (
        <div className="flex flex-col gap-1">
          <p className="text-[13px] font-bold text-violet-800">{fitBand?.title ?? FIT_WORD[data.fit.band]}</p>
          {fitBand && <p className="text-[13px] text-neutral-800">{fitBand.simple}</p>}
          <p className="text-[12px] text-neutral-600">Supportive directions: {data.fit.supportive.map((s) => DIR_NAME[s.direction]).join(', ')}. Desk: face {DIR_NAME[data.fit.tips.deskFacing]}. Sleep: head to the {DIR_NAME[data.fit.tips.sleepHead].toLowerCase()}.</p>
        </div>
      )}
      <p className="text-[11px] text-neutral-500">{say('vastu.home.disclaimer')?.simple ?? 'Vastu is a tradition, not a science or a guarantee.'} The home layout was kept on this phone; it is not stored anywhere else.</p>
    </Section>
  );
}
