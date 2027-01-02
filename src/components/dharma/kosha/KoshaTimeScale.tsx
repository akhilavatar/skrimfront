/**
 * Gyana Kosha: the time-scale explorer. Each ring of Puranic time is drawn
 * as a bar on a log scale (each step is far larger than the last), with
 * where we stand now in the traditional count and a way into the Yuga map.
 */
import React, { useState } from 'react';
import { TIME_LEVELS, inIndian, inWords, kaliYear, kaliLeft, YUGA_YEARS } from '../../../lib/dharma/kosha/time';

const MAX = Math.log10(TIME_LEVELS[TIME_LEVELS.length - 1].years);
const MIN = Math.log10(YUGA_YEARS.kali) - 1;
const width = (years: number) => `${Math.max(8, ((Math.log10(years) - MIN) / (MAX - MIN)) * 100)}%`;

export function KoshaTimeScale({ onYuga }: { onYuga?: (yuga: string) => void }) {
  const [open, setOpen] = useState<string>('mahayuga');
  const year = new Date().getFullYear();
  const yugas: { id: keyof typeof YUGA_YEARS; name: string; tone: string }[] = [
    { id: 'satya', name: 'Satya', tone: '#F5B700' }, { id: 'treta', name: 'Treta', tone: '#B8C4D6' },
    { id: 'dvapara', name: 'Dvapara', tone: '#C8733A' }, { id: 'kali', name: 'Kali', tone: '#9AA5B1' },
  ];
  return (
    <section aria-label="Time-scale explorer" className="rounded-3xl border border-white/10 bg-white/[0.03] p-4 flex flex-col gap-4">
      <div>
        <h3 className="text-sm font-bold">From one yuga to Brahma's life</h3>
        <p className="text-xs text-white/60">Each bar is on a stepped scale: every row is hundreds of times longer than the one above.</p>
      </div>
      <ol className="flex flex-col gap-2">
        {TIME_LEVELS.map((l) => (
          <li key={l.key}>
            <button type="button" onClick={() => setOpen(l.key)} aria-expanded={open === l.key} className="w-full text-left flex flex-col gap-1">
              <span className="flex items-baseline justify-between gap-2 text-xs">
                <span className="font-semibold">{l.name}</span>
                <span className="text-white/60">{inWords(l.years)} years</span>
              </span>
              <span className="block h-2.5 rounded-full bg-white/10 overflow-hidden">
                <span className="block h-full rounded-full" style={{ width: width(l.years), background: 'linear-gradient(90deg,#f59e0b,#fde68a)' }} />
              </span>
            </button>
            {open === l.key && <p className="mt-1 text-[11px] text-white/70">{inIndian(l.years)} years: {l.made}.</p>}
          </li>
        ))}
      </ol>
      <div>
        <p className="text-xs font-semibold mb-1">One mahayuga</p>
        <div className="flex h-8 rounded-xl overflow-hidden" role="list" aria-label="The four yugas, 4 : 3 : 2 : 1">
          {yugas.map((y) => (
            <button key={y.id} type="button" role="listitem" onClick={() => onYuga?.(y.id)} disabled={!onYuga}
              className="h-full text-[10px] font-bold text-black/80 flex items-center justify-center"
              style={{ flex: YUGA_YEARS[y.id], background: y.tone }} aria-label={`${y.name} Yuga, ${inIndian(YUGA_YEARS[y.id])} years`}>
              {y.name}
            </button>
          ))}
        </div>
        {onYuga && <p className="text-[11px] text-white/50 mt-1">Tap an age to open it on the Yuga Yatra map.</p>}
      </div>
      <div className="rounded-2xl border border-amber-300/30 bg-amber-300/10 p-3 text-xs flex flex-col gap-1">
        <p className="font-bold text-amber-100">Where we are, in the traditional count</p>
        <p>The 51st year of Brahma's life, in the Shveta Varaha Kalpa, in the age of the seventh Manu (Vaivasvata), in the 28th mahayuga, in the Kali Yuga.</p>
        <p>Counting the Kali Yuga from 3102 BCE, {year} is Kali year {inIndian(kaliYear(year))}, with {inIndian(kaliLeft(year))} years of it still to run.</p>
        <p className="text-white/50">These are the words of the sankalpa said at the start of a puja, and the numbers of the Puranas and the Surya Siddhanta. They are tradition, not a measurement.</p>
      </div>
    </section>
  );
}
