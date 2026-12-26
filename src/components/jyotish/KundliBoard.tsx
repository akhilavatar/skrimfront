/**
 * 2.5D round 2 — the Kundli as a raised board, without 3D.
 *
 * The North or South Indian chart the person already uses, drawn as tiles
 * with soft shadows on a card that leans a little as you drag (or tilt the
 * phone). The Lagna's house glows; a tapped house stands up and opens its
 * meaning. On devices that ask for less motion the card stays flat; taps work
 * the same. No three.js, no WebGL: it shows on every phone and laptop.
 */
import React, { useState } from 'react';
import { KundliChart, type ChartStyle } from './KundliChart';
import { DepthCard } from '../depth';
import type { BirthChart } from '../../lib/jyotishApi';

export function KundliBoard({ chart, style, onHouse }: { chart: BirthChart; style: ChartStyle; onHouse: (house: number, rashi: number) => void }) {
  const [lifted, setLifted] = useState<number | null>(null);
  return (
    <DepthCard maxDeg={9} radius={20} askButton={false} className="w-full max-w-sm mx-auto" ariaLabel="Birth chart board">
      <div className="rounded-[20px] p-1.5 bg-gradient-to-b from-[#1b2160] to-[#070a1f] shadow-[0_18px_40px_-12px_rgba(0,0,0,0.8)] border border-white/10">
        <KundliChart
          chart={chart}
          style={style}
          depth
          lifted={lifted}
          onHouse={(house, rashi) => { setLifted(house); onHouse(house, rashi); }}
        />
      </div>
    </DepthCard>
  );
}

export default KundliBoard;
