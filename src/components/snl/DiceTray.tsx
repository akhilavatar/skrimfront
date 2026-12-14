/**
 * The dice under the board, for every roll (yours, a bot's, a friend's), in
 * the roller's colour: they spin while rolling, then show the faces; the
 * die that was used glows and the other fades. When it's your choice, the
 * dice are buttons with where each one would take you.
 */
import { useEffect, useState } from 'react';
import { motion } from 'motion/react';

const PIPS: Record<number, number[][]> = { 1: [[50, 50]], 2: [[28, 28], [72, 72]], 3: [[25, 25], [50, 50], [75, 75]], 4: [[28, 28], [72, 28], [28, 72], [72, 72]], 5: [[25, 25], [75, 25], [50, 50], [25, 75], [75, 75]], 6: [[28, 22], [72, 22], [28, 50], [72, 50], [28, 78], [72, 78]] };

export function Die({ v, size = 46, tint = '#fafafa', ring }: { v: number; size?: number; tint?: string; ring?: string }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-label={`Dice ${v}`}>
      <rect x="4" y="4" width="92" height="92" rx="18" fill={tint} stroke={ring ?? '#d4d4d8'} strokeWidth={ring ? 7 : 3} />
      {PIPS[v].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={v === 1 ? 13 : 9} fill={v === 1 ? '#dc2626' : '#111'} />)}
    </svg>
  );
}

export interface TrayDice { vals: number[]; tint: string; rolling: boolean; pick: number | null }

export function DiceTray({ dice, tags, onPick, caption }: { dice: TrayDice | null; tags?: { text: string; tone: 'good' | 'bad' | 'plain' }[]; onPick?: (i: number) => void; caption?: string }) {
  const [spin, setSpin] = useState<number[]>([1, 1]);
  useEffect(() => {
    if (!dice?.rolling) return;
    const t = setInterval(() => setSpin([1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)]), 80);
    return () => clearInterval(t);
  }, [dice?.rolling]);
  if (!dice) return <div className="h-[86px]" />;
  return (
    <div className="flex flex-col items-center gap-1 min-h-[86px] justify-center">
      <div className="flex items-end justify-center gap-3">
        {dice.vals.map((v, i) => {
          const used = dice.pick === i, faded = dice.pick !== null && !used && !dice.rolling;
          const tag = tags?.[i];
          const face = dice.rolling ? spin[i % 2] : v;
          const inner = (
            <motion.div animate={dice.rolling ? { rotate: [0, 90, 180, 270, 360] } : { rotate: 0, scale: used ? 1.12 : 1 }} transition={dice.rolling ? { repeat: Infinity, duration: 0.45, ease: 'linear' } : { type: 'spring' }}
              className={`rounded-2xl ${used ? 'drop-shadow-[0_0_10px_rgba(253,224,71,.9)]' : ''}`} style={{ opacity: faded ? 0.35 : 1 }}>
              <Die v={face} size={onPick ? 48 : 40} tint={dice.tint} ring={used ? '#fde047' : undefined} />
            </motion.div>
          );
          return onPick && !dice.rolling ? (
            <button key={i} onClick={() => onPick(i)} aria-label={`Use dice ${v}`}
              className={`flex flex-col items-center gap-1 px-2.5 py-1.5 rounded-2xl border active:scale-95 ${tag?.tone === 'bad' ? 'bg-red-500/15 border-red-400/40' : tag?.tone === 'good' ? 'bg-lime-500/15 border-lime-300/50' : 'bg-white/5 border-white/15'}`}>
              {inner}
              {tag && <span className={`text-[11px] font-black ${tag.tone === 'bad' ? 'text-red-300' : tag.tone === 'good' ? 'text-lime-300' : 'text-white/80'}`}>{tag.text}</span>}
            </button>
          ) : <div key={i}>{inner}</div>;
        })}
      </div>
      {caption && <p className="text-[11px] font-bold text-white/70 text-center">{caption}</p>}
    </div>
  );
}
