/**
 * Dharmakshetra — the daily Chakravyuha: break into the seven-ring formation
 * in as few moves as you can. Drawn from above: seven turning rings of foot
 * soldiers (🛡), chariots (🛞) and elephants (🐘), with gaps between them.
 * Buttons: In, Left, Right, Wait, Undo and Start again. When you reach the
 * middle, the moves go to the server, which checks them and keeps your best.
 * The rules are in lib/dharma/chakravyuha.ts (the same file as the server's).
 */
import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, RotateCcw, Undo2 } from 'lucide-react';
import confetti from 'canvas-confetti';
import { formationFor, guardAt, play, PLACES, RINGS, type Move, type Pos } from '../../lib/dharma/chakravyuha';
import { fetchChakraToday, sendChakra, type ChakraResult, type ChakraToday } from '../../lib/dharma/chakraApi';
import { dailyKey } from '../../lib/dharma/maker';

const fmt = (n: number) => n.toLocaleString('en-IN');
const START: Pos = { ring: -1, at: 0, t: 0 };

export function Chakravyuha({ onBack, t }: { onBack: () => void; t: (k: string, v?: Record<string, string | number>) => string }) {
  const day = dailyKey();
  const f = useMemo(() => formationFor(day), [day]);
  const [path, setPath] = useState('');
  const [trail, setTrail] = useState<Pos[]>([START]);
  const pos = trail[trail.length - 1];
  const [today, setToday] = useState<ChakraToday | null>(null);
  const [result, setResult] = useState<ChakraResult | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const done = pos.ring >= RINGS;
  useEffect(() => { fetchChakraToday().then(setToday).catch(() => { /* offline: play anyway */ }); }, []);

  const move = (m: Move) => {
    if (done || sending) return;
    const n = play(f, pos, m);
    if (!n) { setBlocked(true); window.setTimeout(() => setBlocked(false), 500); return; }
    const p2 = path + m;
    setPath(p2); setTrail([...trail, n]);
    if (n.ring >= RINGS) {
      setSending(true); setErr(null);
      sendChakra(day, p2).then((r) => { setResult(r); setToday(r); if (r.improved) confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 } }); })
        .catch((e: Error & { kind?: string }) => setErr(e.kind === 'late' ? t('chakraLate') : e.kind === 'signin' ? t('chakraSignin') : e.kind === 'offline' ? t('chakraOffline') : t('chakraWrong')))
        .finally(() => setSending(false));
    }
  };
  const undo = () => { if (trail.length > 1 && !done) { setTrail(trail.slice(0, -1)); setPath(path.slice(0, -1)); } };
  const restart = () => { setTrail([START]); setPath(''); setResult(null); setErr(null); };

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowup' || k === 'w') move('i'); else if (k === 'arrowleft' || k === 'a') move('l'); else if (k === 'arrowright' || k === 'd') move('r');
      else if (k === ' ' || k === 's' || k === 'arrowdown') move('w'); else if (k === 'z' || k === 'backspace') undo(); else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  });

  // the picture: ring 0 is the outer ring; the brother stands at the top when outside
  const cx = 160, cy = 160, R0 = 150, step = 19;
  const ringR = (r: number) => R0 - r * step - step / 2;
  const angle = (at: number) => (at / PLACES) * Math.PI * 2 - Math.PI / 2;
  const icon = (g: number) => (g === 1 ? '🛡️' : g === 2 ? '🛞' : '🐘');
  const heroR = pos.ring < 0 ? R0 + 6 : pos.ring >= RINGS ? 0 : ringR(pos.ring);
  const share = () => {
    const text = `${t('chakraShare', { n: pos.t, d: day })} ${window.location.origin}/games/dharmakshetra?level=chakra`;
    if (navigator.share) void navigator.share({ text }).catch(() => {}); else void navigator.clipboard?.writeText(text);
  };
  return (
    <div className="flex-1 min-h-0 overflow-y-auto flex flex-col items-center px-4 pb-8 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
      <div className="w-full max-w-md flex items-center gap-3 mb-2">
        <button onClick={onBack} aria-label={t('back')} className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-5 h-5 text-white" /></button>
        <div className="flex-1">
          <p className="text-white font-black">🌀 {t('chakraTitle')}</p>
          <p className="text-white/55 text-[11px]">{t('chakraLine', { d: day })}{today ? ` · ${t('chakraPlayers', { n: fmt(today.players) })}` : ''}</p>
        </div>
        <div className="px-3 py-1.5 rounded-xl bg-black/40 text-right">
          <p className="text-amber-300 font-black text-sm leading-tight">{t('chakraMoves', { n: pos.t })}</p>
          {today?.mine && <p className="text-white/70 text-[10px]">{t('chakraBest', { n: today.mine.moves })}</p>}
        </div>
      </div>
      <svg viewBox="0 0 320 320" className={`w-full max-w-sm ${blocked ? 'animate-[shake_0.3s]' : ''}`} role="img" aria-label={t('chakraTitle')}>
        <circle cx={cx} cy={cy} r={R0} fill="#a07850" stroke="#1c1410" strokeWidth="3" />
        {Array.from({ length: RINGS }, (_, r) => (
          <g key={r}>
            <circle cx={cx} cy={cy} r={ringR(r) + step / 2} fill="none" stroke={r % 2 ? '#7f1d1d' : '#facc15'} strokeWidth="1.5" opacity={0.7} />
            {Array.from({ length: PLACES }, (_, at) => {
              const g = guardAt(f, r, at, pos.t);
              if (!g) return null;
              const a = angle(at), x = cx + Math.cos(a) * ringR(r), y = cy + Math.sin(a) * ringR(r);
              return <text key={at} x={x} y={y + 4} textAnchor="middle" fontSize={11 - r * 0.6}>{icon(g)}</text>;
            })}
          </g>
        ))}
        <circle cx={cx} cy={cy} r={step * 0.9} fill="#fde68a" stroke="#1c1410" strokeWidth="2" />
        <text x={cx} y={cy + 5} textAnchor="middle" fontSize="14">🚩</text>
        {(() => { const a = angle(pos.at), x = cx + Math.cos(a) * heroR, y = cy + Math.sin(a) * heroR; return <g><circle cx={x} cy={y} r={8} fill="#b91c1c" stroke="#fde68a" strokeWidth="2.5" /><text x={x} y={y + 3.5} textAnchor="middle" fontSize="9">⚔️</text></g>; })()}
      </svg>
      <p className="text-white/60 text-xs text-center mt-1 max-w-sm">{t('chakraHow')}</p>
      {!done ? (
        <div className="grid grid-cols-3 gap-2 mt-3 w-full max-w-xs">
          <button onClick={() => move('l')} className="py-3 rounded-2xl bg-white/10 text-white font-black text-sm">↺ {t('chakraLeft')}</button>
          <button onClick={() => move('i')} className="py-3 rounded-2xl bg-amber-300 text-black font-black text-sm">⬇ {t('chakraIn')}</button>
          <button onClick={() => move('r')} className="py-3 rounded-2xl bg-white/10 text-white font-black text-sm">{t('chakraRight')} ↻</button>
          <button onClick={undo} disabled={trail.length < 2} className="py-2.5 rounded-2xl bg-white/5 text-white/80 text-xs font-bold disabled:opacity-30 flex items-center justify-center gap-1"><Undo2 className="w-3.5 h-3.5" /> {t('chakraUndo')}</button>
          <button onClick={() => move('w')} className="py-2.5 rounded-2xl bg-sky-300/90 text-black text-xs font-black">⏳ {t('chakraWait')}</button>
          <button onClick={restart} className="py-2.5 rounded-2xl bg-white/5 text-white/80 text-xs font-bold flex items-center justify-center gap-1"><RotateCcw className="w-3.5 h-3.5" /> {t('chakraRestart')}</button>
        </div>
      ) : (
        <div className="mt-3 w-full max-w-sm rounded-3xl bg-[#1c1410] border border-amber-300/30 p-4 text-center">
          <p className="text-white font-black text-lg">{t('chakraBroke', { n: pos.t })}</p>
          {sending && <p className="text-white/60 text-xs mt-1">{t('saving')}</p>}
          {err && <p className="text-red-300 text-xs mt-1">{err}</p>}
          {result && (
            <>
              <p className="text-amber-200 font-black mt-1">{t('score', { n: fmt(result.mine?.score ?? 0) })}</p>
              {result.fewest !== null && <p className="text-white/70 text-xs mt-1">{t('chakraFewest', { n: result.fewest })}</p>}
              {!result.improved && <p className="text-white/60 text-xs mt-1">{t('chakraNotBetter', { n: result.mine?.moves ?? pos.t })}</p>}
              {result.coinsAwarded ? <p className="text-lime-300 text-xs font-bold mt-1">{t('coins', { n: result.coinsAwarded })}</p> : null}
            </>
          )}
          <div className="flex gap-2 mt-3">
            <button onClick={restart} className="flex-1 py-2.5 rounded-2xl bg-white/10 text-white text-sm font-bold">{t('chakraAgain')}</button>
            <button onClick={share} className="flex-1 py-2.5 rounded-2xl bg-amber-300 text-black text-sm font-black">📤 {t('share')}</button>
          </div>
        </div>
      )}
      <p className="text-white/40 text-[10px] mt-4 max-w-sm text-center">{t('chakraStory')}</p>
    </div>
  );
}
