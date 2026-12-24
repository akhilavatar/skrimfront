/**
 * Dharmakshetra — the painted still-scene player. Each panel is a flat,
 * outlined painting (inspired by Kalamkari and Pattachitra) drawn in SVG:
 * a patterned border, a backdrop for the setting, and the people of the
 * scene as simple painted figures. Narration reads the text aloud with the
 * phone's own voice (Web Speech) when the reader turns it on. A draft scene
 * carries a "Draft" label.
 */
import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Volume2, VolumeX, X } from 'lucide-react';
import { GITA_LINES, type Figure, type Panel, type Scene, type Setting } from '../../lib/dharma/story';

const SKY: Record<Setting, [string, string]> = {
  palace: ['#f4c27a', '#fbe6c2'], court: ['#7f1d1d', '#b45309'], field: ['#f6d58e', '#fff3d6'], forest: ['#6b8f71', '#cfe3c3'],
  river: ['#7dd3fc', '#e0f2fe'], night: ['#1e1b4b', '#4338ca'], battlefield: ['#e8a87c', '#f6d7c3'], chariot: ['#f59e0b', '#fde68a'], hermitage: ['#d9f99d', '#fefce8'],
};
const GROUND: Record<Setting, string> = { palace: '#d9b27a', court: '#78350f', field: '#d6b47a', forest: '#4d7c0f', river: '#0284c7', night: '#312e81', battlefield: '#a07850', chariot: '#a16207', hermitage: '#a3a35c' };

function Backdrop({ s }: { s: Setting }) {
  const g = GROUND[s];
  return (
    <g>
      <rect x="0" y="150" width="360" height="90" fill={g} />
      {s === 'palace' && [40, 130, 230, 320].map((x, i) => <g key={i}><rect x={x - 22} y={70} width={44} height={80} fill="#f1dfb8" stroke="#1c1410" strokeWidth="2" /><path d={`M${x - 24} 70 Q${x} 30 ${x + 24} 70 Z`} fill={i % 2 ? '#7f1d1d' : '#1e3a8a'} stroke="#1c1410" strokeWidth="2" /></g>)}
      {s === 'court' && <>{[30, 90, 270, 330].map((x) => <rect key={x} x={x - 8} y={40} width={16} height={110} fill="#facc15" stroke="#1c1410" strokeWidth="2" />)}<rect x={150} y={95} width={60} height={55} fill="#b91c1c" stroke="#1c1410" strokeWidth="2" /></>}
      {s === 'field' && [20, 70, 290, 340].map((x) => <g key={x}><line x1={x} y1={150} x2={x} y2={95} stroke="#1c1410" strokeWidth="2" /><path d={`M${x} 95 l22 7 l-22 7 Z`} fill="#b91c1c" stroke="#1c1410" strokeWidth="1.5" /></g>)}
      {(s === 'forest' || s === 'hermitage') && [25, 85, 285, 340].map((x, i) => <g key={x}><rect x={x - 4} y={110} width={8} height={40} fill="#78350f" /><circle cx={x} cy={100 - (i % 2) * 8} r={26} fill={s === 'forest' ? '#166534' : '#65a30d'} stroke="#1c1410" strokeWidth="2" /></g>)}
      {s === 'river' && [160, 180, 200, 220].map((y) => <path key={y} d={`M0 ${y} q30 -8 60 0 t60 0 t60 0 t60 0 t60 0 t60 0`} fill="none" stroke="#e0f2fe" strokeWidth="2" />)}
      {s === 'night' && <><circle cx={300} cy={45} r={18} fill="#fef9c3" />{[40, 90, 150, 210, 250].map((x, i) => <circle key={x} cx={x} cy={25 + (i % 3) * 15} r={1.8} fill="#fff" />)}</>}
      {s === 'battlefield' && [50, 310].map((x) => <g key={x}><rect x={x - 25} y={118} width={50} height={22} fill="#b45309" stroke="#1c1410" strokeWidth="2" /><circle cx={x - 12} cy={145} r={10} fill="none" stroke="#1c1410" strokeWidth="3" /><circle cx={x + 12} cy={145} r={10} fill="none" stroke="#1c1410" strokeWidth="3" /></g>)}
      {s === 'chariot' && <g><rect x={120} y={120} width={120} height={30} fill="#b45309" stroke="#1c1410" strokeWidth="2.5" /><circle cx={140} cy={160} r={22} fill="none" stroke="#1c1410" strokeWidth="4" /><circle cx={220} cy={160} r={22} fill="none" stroke="#1c1410" strokeWidth="4" /><line x1={230} y1={60} x2={230} y2={120} stroke="#1c1410" strokeWidth="2" /><path d="M230 60 l26 9 l-26 9 Z" fill="#f97316" stroke="#1c1410" strokeWidth="1.5" /></g>}
    </g>
  );
}

const SKIN = '#b4783f';
function Person({ f }: { f: Figure }) {
  const sc = f.scale ?? 1, x = f.x * 360, base = 200;
  const h = (f.kind === 'child' ? 46 : 70) * sc;
  const cloth = f.colour ?? ({ prince: '#b91c1c', king: '#7c2d12', queen: '#be185d', guru: '#f8fafc', elder: '#f1f5f9', warrior: '#4b5563', crowd: '#9ca3af', krishna: '#facc15', sage: '#fef3c7', child: '#dc2626', woman: '#9d174d' } as Record<string, string>)[f.kind];
  const skin = f.kind === 'krishna' ? '#2563eb' : SKIN;
  const ink = f.silhouette ? '#1c1410' : undefined;
  if (f.kind === 'crowd') return <g opacity={0.85}>{[-18, 0, 18].map((d, i) => <g key={i}><circle cx={x + d} cy={base - 52 + (i % 2) * 4} r={8} fill={ink ?? '#a16c3a'} stroke="#1c1410" strokeWidth="1.5" /><path d={`M${x + d - 10} ${base} L${x + d - 7} ${base - 44} L${x + d + 7} ${base - 44} L${x + d + 10} ${base} Z`} fill={ink ?? cloth} stroke="#1c1410" strokeWidth="1.5" /></g>)}</g>;
  const top = base - h;
  return (
    <g>
      <path d={`M${x - 16 * sc} ${base} L${x - 10 * sc} ${top + 18 * sc} L${x + 10 * sc} ${top + 18 * sc} L${x + 16 * sc} ${base} Z`} fill={ink ?? cloth} stroke="#1c1410" strokeWidth="2" />
      <circle cx={x} cy={top + 9 * sc} r={10 * sc} fill={ink ?? skin} stroke="#1c1410" strokeWidth="2" />
      {(f.kind === 'prince' || f.kind === 'king' || f.kind === 'krishna') && <path d={`M${x - 8 * sc} ${top + 2 * sc} L${x} ${top - 12 * sc} L${x + 8 * sc} ${top + 2 * sc} Z`} fill={ink ?? '#eab308'} stroke="#1c1410" strokeWidth="1.5" />}
      {f.kind === 'krishna' && !f.silhouette && <path d={`M${x + 4 * sc} ${top - 6 * sc} q8 -10 4 -18 q-6 6 -4 18 Z`} fill="#0f766e" stroke="#1c1410" strokeWidth="1" />}
      {(f.kind === 'guru' || f.kind === 'sage' || f.kind === 'elder') && !f.silhouette && <path d={`M${x - 7 * sc} ${top + 14 * sc} q7 12 14 0`} fill="#f8fafc" stroke="#1c1410" strokeWidth="1" />}
      {(f.kind === 'queen' || f.kind === 'woman') && !f.silhouette && <path d={`M${x - 12 * sc} ${top + 4 * sc} q12 -16 24 0 L${x + 14 * sc} ${top + 30 * sc} L${x - 14 * sc} ${top + 30 * sc} Z`} fill={cloth} opacity={0.6} stroke="#1c1410" strokeWidth="1" />}
      {f.label && <text x={x} y={base + 16} textAnchor="middle" fontSize="11" fontWeight="700" fill="#1c1410" stroke="#fef3c7" strokeWidth="3" paintOrder="stroke">{f.label}</text>}
    </g>
  );
}

function Painting({ p }: { p: Panel }) {
  const [a, b] = SKY[p.setting];
  return (
    <svg viewBox="0 0 360 240" className="w-full rounded-2xl" role="img" aria-label={p.text}>
      <defs>
        <linearGradient id="dsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient>
        <pattern id="dborder" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="16" height="16" fill="#7f1d1d" /><circle cx="8" cy="8" r="4" fill="#facc15" stroke="#1c1410" strokeWidth="1" /><path d="M0 8 h16" stroke="#1c1410" strokeWidth="0.6" /></pattern>
      </defs>
      <rect width="360" height="240" fill="url(#dsky)" />
      <Backdrop s={p.setting} />
      {p.figures.map((f, i) => <Person key={i} f={f} />)}
      <rect x="4" y="4" width="352" height="232" fill="none" stroke="url(#dborder)" strokeWidth="10" rx="10" />
    </svg>
  );
}

export function StoryScene({ scene, draft, onClose, t }: { scene: Scene; draft: boolean; onClose: () => void; t: (k: string, v?: Record<string, string | number>) => string }) {
  const [i, setI] = useState(0);
  const [voice, setVoice] = useState(false);
  const gita = scene.id === 'gita';
  const pages = scene.panels.length + (gita ? GITA_LINES.length : 0);
  const panel = scene.panels[Math.min(i, scene.panels.length - 1)];
  const line = gita && i >= scene.panels.length ? GITA_LINES[i - scene.panels.length] : null;
  useEffect(() => {
    if (!voice || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(line ? line.meaning : panel.text);
    u.rate = 0.95; window.speechSynthesis.speak(u);
    return () => window.speechSynthesis.cancel();
  }, [i, voice, line, panel]);
  useEffect(() => () => { try { window.speechSynthesis?.cancel(); } catch { /* ignore */ } }, []);
  return (
    <div className="fixed inset-0 z-50 bg-[#1c1410] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="flex items-center gap-2 mb-2">
          <p className="flex-1 text-amber-200 font-black text-sm">{scene.title}{draft && <span className="ml-2 px-1.5 py-0.5 rounded bg-amber-300 text-black text-[10px] font-black align-middle">{t('draft')}</span>}</p>
          {'speechSynthesis' in window && <button onClick={() => setVoice((v) => !v)} aria-label={t('narration')} className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center">{voice ? <Volume2 className="w-4 h-4 text-white" /> : <VolumeX className="w-4 h-4 text-white" />}</button>}
          <button onClick={onClose} aria-label={t('skip')} className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center"><X className="w-4 h-4 text-white" /></button>
        </div>
        {line ? (
          <div className="rounded-2xl bg-[#fef3c7] border-4 border-[#7f1d1d] p-5 text-center">
            <p className="text-[#7f1d1d] text-[11px] font-black mb-2">{t('gitaRef', { ref: line.ref })}</p>
            <p className="text-[#1c1410] text-lg leading-relaxed whitespace-pre-line font-semibold" lang="sa">{line.sa}</p>
            <p className="text-[#57534e] text-xs italic whitespace-pre-line mt-2">{line.roman}</p>
          </div>
        ) : <Painting p={panel} />}
        <p className="text-white/90 text-sm leading-relaxed mt-3 min-h-[4.5rem]">{line ? line.meaning : panel.text}</p>
        <div className="flex items-center justify-between mt-3">
          <button disabled={i === 0} onClick={() => setI((x) => x - 1)} aria-label={t('back')} className="w-11 h-11 rounded-full bg-white/10 flex items-center justify-center disabled:opacity-30"><ChevronLeft className="w-5 h-5 text-white" /></button>
          <span className="text-white/50 text-xs">{i + 1} / {pages}</span>
          {i + 1 < pages
            ? <button onClick={() => setI((x) => x + 1)} aria-label={t('nextPage')} className="w-11 h-11 rounded-full bg-amber-300 flex items-center justify-center"><ChevronRight className="w-5 h-5 text-black" /></button>
            : <button onClick={onClose} className="px-4 h-11 rounded-full bg-amber-300 text-black text-sm font-black">{t('continue')}</button>}
        </div>
        {scene.storyOnly && <p className="text-white/40 text-[11px] text-center mt-3">{t('storyOnlyNote')}</p>}
      </div>
    </div>
  );
}
