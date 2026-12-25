/**
 * India Unbound — making a device safe: read the notebook's legend, then cut
 * the three wires in the order the panel shows. A wrong cut, or the clock
 * running out, means the bomb squad takes over safely, which costs time.
 */
import { useEffect, useMemo, useState } from 'react';
import { defusePuzzle, DEVICE_SECONDS } from '../../lib/unbound/case/defuse';
import { sfx } from '../../lib/unbound/sound';

type TFn = (key: string, vars?: Record<string, string | number>) => string;
const HEX: Record<string, string> = { red: '#dc2626', blue: '#2563eb', green: '#16a34a', yellow: '#facc15', white: '#f8fafc', black: '#111827' };

export function DefuseView({ seed, device, of, t, onDone }: { seed: number; device: number; of: number; t: TFn; onDone: (clean: boolean) => void }) {
  const p = useMemo(() => defusePuzzle(seed, device), [seed, device]);
  const [cut, setCut] = useState<number[]>([]);
  const [left, setLeft] = useState(DEVICE_SECONDS);
  const [end, setEnd] = useState<null | 'safe' | 'squad'>(null);
  useEffect(() => {
    if (end) return;
    const id = setInterval(() => { setLeft((x) => x - 1); sfx.beep(); }, 1000);
    return () => clearInterval(id);
  }, [end]);
  useEffect(() => { if (left <= 0 && !end) { setEnd('squad'); setTimeout(() => onDone(false), 1600); } }, [left, end, onDone]);
  const tap = (i: number) => {
    if (end || cut.includes(i)) return;
    sfx.cut();
    if (p.answer[cut.length] !== i) { setEnd('squad'); setTimeout(() => onDone(false), 1600); return; }
    const next = [...cut, i];
    setCut(next);
    if (next.length === p.answer.length) { sfx.safe(); setEnd('safe'); setTimeout(() => onDone(true), 1200); }
  };
  return (
    <div className="fixed inset-0 z-[80] bg-[#0f1219] flex flex-col p-4">
      <div className="flex justify-between items-center">
        <p className="text-white font-black">🧯 {t('dfTitle', { n: device + 1, of })}</p>
        <span className={`font-mono font-black ${left <= 20 ? 'text-red-400' : 'text-white'}`}>{Math.floor(Math.max(0, left) / 60)}:{String(Math.max(0, left) % 60).padStart(2, '0')}</span>
      </div>
      <p className="text-white/70 text-sm mt-1">{t('dfLine')}</p>
      <div className="mt-3 rounded-2xl bg-[#f3ead7] text-[#2b2116] p-3">
        <p className="text-xs font-black uppercase tracking-widest opacity-60">{t('dfNotebook')}</p>
        <div className="flex flex-wrap gap-2 mt-2">{p.legend.map((l) => <span key={l.shape} className="flex items-center gap-1 text-sm font-bold"><span className="text-lg">{l.shape}</span> = <span className="w-4 h-4 rounded-sm border border-black/30" style={{ background: HEX[l.colour] }} /> {t(`colour_${l.colour}`)}</span>)}</div>
      </div>
      <div className="mt-3 rounded-2xl bg-black/50 border border-white/10 p-3 text-center">
        <p className="text-white/50 text-[10px] uppercase tracking-widest">{t('dfPanel')}</p>
        <p className="text-3xl text-amber-300 tracking-[0.5em] mt-1">{p.code.join('')}</p>
      </div>
      <div className="flex-1 flex flex-col justify-center gap-3 mt-4">
        {p.wires.map((w, i) => (
          <button key={i} onClick={() => tap(i)} aria-label={t('dfWire', { colour: t(`colour_${w}`) })} className="relative h-10 rounded-full overflow-hidden border border-white/10 bg-black/30">
            <span className="absolute inset-y-3 left-3 right-3 rounded-full" style={{ background: HEX[w], opacity: cut.includes(i) ? 0.2 : 1 }} />
            {cut.includes(i) && <span className="absolute inset-0 flex items-center justify-center text-white font-black">✂️ {cut.indexOf(i) + 1}</span>}
          </button>
        ))}
      </div>
      {end && <div className="absolute inset-0 bg-black/60 flex items-center justify-center p-6"><p className="text-white font-black text-xl text-center">{end === 'safe' ? `✅ ${t('dfSafe')}` : t('dfSquad')}</p></div>}
    </div>
  );
}
