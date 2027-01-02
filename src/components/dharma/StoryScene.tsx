/**
 * Sanatana Dharma round 2: the drawing at the top of each story chapter.
 * Deities and sages are never drawn as faces or figures: each scene shows
 * the story's signs (a fish with a horn, a lotus, a bow, a flute) in the
 * yuga's colours. Flat SVG with depth, so it shows on every phone.
 */
import React, { useId } from 'react';
import { DepthDefs, depthFilter } from '../depth';
import type { SceneKind } from '../../lib/dharma/types';

const W = 400;
const H = 200;

function Motif({ kind, c0, c1, f }: { kind: SceneKind; c0: string; c1: string; f: (k: 'shadow' | 'glow' | 'bevel') => string }) {
  switch (kind) {
    case 'ocean':
    case 'fish':
      return (
        <g>
          <path d="M120 112 Q170 70 240 100 L270 82 L262 112 L270 142 L240 124 Q170 154 120 112 Z" fill={c0} filter={f('bevel')} />
          <path d="M150 96 L158 60 L166 96 Z" fill={c1} />
          <circle cx={140} cy={108} r={4} fill="#111" />
          <path d="M60 168 Q200 150 340 168" stroke="#fff" strokeOpacity={0.3} fill="none" />
        </g>
      );
    case 'churning':
      return (
        <g>
          <path d="M170 150 L190 40 L210 40 L230 150 Z" fill="#78716c" filter={f('bevel')} />
          <path d="M120 100 Q200 80 280 100 Q200 120 120 100" fill="none" stroke="#16a34a" strokeWidth={8} />
          <ellipse cx={200} cy={160} rx={60} ry={12} fill="#14532d" filter={f('shadow')} />
          <path d="M150 158 Q200 140 250 158" fill="none" stroke="#fef3c7" strokeWidth={2} />
          <circle cx={200} cy={34} r={10} fill={c1} filter={f('glow')} />
        </g>
      );
    case 'boar':
      return (
        <g>
          <circle cx={200} cy={80} r={34} fill="#3b82f6" filter={f('bevel')} />
          <path d="M176 70 Q200 56 224 70" stroke="#16a34a" strokeWidth={6} fill="none" />
          <path d="M150 140 Q200 110 250 140 Q200 150 150 140 Z" fill="#57534e" />
          <path d="M184 118 Q190 98 196 114 M216 118 Q210 98 204 114" stroke="#f8fafc" strokeWidth={4} fill="none" strokeLinecap="round" />
        </g>
      );
    case 'pillar':
      return (
        <g>
          <rect x={180} y={40} width={40} height={120} fill="#a8a29e" filter={f('bevel')} />
          <path d="M196 60 L204 60 L210 100 L200 90 L192 110 Z" fill={c1} filter={f('glow')} />
          <circle cx={200} cy={90} r={36} fill={c0} fillOpacity={0.25} filter={f('glow')} />
        </g>
      );
    case 'star':
      return (
        <g>
          <path d="M200 30 L208 56 L236 56 L214 72 L222 98 L200 82 L178 98 L186 72 L164 56 L192 56 Z" fill={c1} filter={f('glow')} />
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i / 12) * Math.PI * 2;
            return <circle key={i} cx={200 + Math.cos(a) * 80} cy={66 + Math.sin(a) * 36} r={2} fill="#fff" fillOpacity={0.6} />;
          })}
          <path d="M120 160 L200 150 L280 160" stroke="#fff" strokeOpacity={0.2} fill="none" />
        </g>
      );
    case 'sage':
      return (
        <g>
          <ellipse cx={200} cy={150} rx={50} ry={10} fill="#000" fillOpacity={0.4} />
          <path d="M184 150 L184 90 Q200 74 216 90 L216 150 Z" fill="#a8a29e" filter={f('bevel')} />
          <ellipse cx={200} cy={90} rx={16} ry={8} fill="#78716c" />
          <path d="M194 70 L200 52 L206 70 Z" fill={c1} filter={f('glow')} />
          <path d="M170 50 L200 30 L230 50" stroke="#fde68a" strokeWidth={2} fill="none" />
        </g>
      );
    case 'lotus':
      return (
        <g filter={f('shadow')}>
          {[-3, -2, -1, 0, 1, 2, 3].map((k) => (
            <path key={k} d={`M200 140 Q${200 + k * 14 - 14} ${110} ${200 + k * 12} ${70 + Math.abs(k) * 8} Q${200 + k * 14 + 14} ${110} 200 140 Z`} fill={k === 0 ? '#f472b6' : '#fbcfe8'} stroke="#be185d" strokeOpacity={0.4} />
          ))}
          <ellipse cx={200} cy={146} rx={70} ry={10} fill="#166534" />
          <path d="M260 60 L268 100 L276 60" stroke="#e5e7eb" strokeWidth={3} fill="none" />
          <circle cx={268} cy={56} r={8} fill="none" stroke={c1} strokeWidth={3} />
        </g>
      );
    case 'dwarf':
      return (
        <g>
          {[0, 1, 2].map((i) => <ellipse key={i} cx={120 + i * 80} cy={150 - i * 40} rx={22} ry={8} fill={c1} fillOpacity={0.3 + i * 0.25} filter={f('glow')} />)}
          <path d="M100 160 Q200 20 300 80" stroke={c1} strokeDasharray="4 8" fill="none" />
          <rect x={186} y={120} width={28} height={30} rx={6} fill="#fbbf24" filter={f('bevel')} />
          <circle cx={200} cy={112} r={8} fill="#fde68a" />
        </g>
      );
    case 'axe':
      return (
        <g filter={f('shadow')}>
          <line x1={170} y1={160} x2={230} y2={50} stroke="#78350f" strokeWidth={8} strokeLinecap="round" />
          <path d="M222 48 Q260 50 262 90 Q240 74 216 68 Z" fill="#cbd5e1" filter={f('bevel')} />
          <path d="M120 160 L160 120 L200 160 Z M220 160 L260 110 L300 160 Z" fill="#475569" />
        </g>
      );
    case 'ganga':
      return (
        <g>
          <path d="M200 20 Q180 60 200 90 Q230 120 180 160 L220 160 Q260 120 220 90 Q200 60 220 20 Z" fill="#7dd3fc" fillOpacity={0.85} filter={f('glow')} />
          <path d="M120 100 Q200 70 280 100" stroke="#1f2937" strokeWidth={10} fill="none" strokeLinecap="round" />
          <path d="M60 170 Q200 150 340 170" stroke="#7dd3fc" strokeWidth={6} fill="none" />
        </g>
      );
    case 'forest':
      return (
        <g>
          {[90, 140, 260, 310].map((x, i) => (
            <g key={x}><rect x={x - 4} y={120} width={8} height={40} fill="#78350f" /><circle cx={x} cy={110 - (i % 2) * 10} r={26} fill="#166534" filter={f('bevel')} /></g>
          ))}
          <path d="M180 160 L200 120 L220 160 Z" fill="#a16207" filter={f('shadow')} />
          <path d="M170 170 Q200 150 230 170" stroke="#fef3c7" strokeOpacity={0.5} fill="none" />
        </g>
      );
    case 'bow':
      return (
        <g filter={f('shadow')}>
          <path d="M150 40 Q250 100 150 160" stroke="#a16207" strokeWidth={7} fill="none" strokeLinecap="round" />
          <line x1={150} y1={40} x2={150} y2={160} stroke="#f8fafc" strokeWidth={1.5} />
          <line x1={150} y1={100} x2={280} y2={100} stroke="#e5e7eb" strokeWidth={3} />
          <path d="M280 92 L296 100 L280 108 Z" fill={c1} />
        </g>
      );
    case 'deer':
      return (
        <g filter={f('glow')}>
          <ellipse cx={200} cy={110} rx={40} ry={18} fill="#fbbf24" />
          <rect x={172} y={120} width={5} height={32} fill="#f59e0b" /><rect x={222} y={120} width={5} height={32} fill="#f59e0b" />
          <circle cx={244} cy={88} r={12} fill="#fbbf24" />
          <path d="M240 78 L232 56 M248 78 L258 56 M235 64 L226 60 M254 64 L264 60" stroke="#fde68a" strokeWidth={3} />
          {[0, 1, 2, 3, 4].map((i) => <circle key={i} cx={186 + i * 7} cy={104 + (i % 2) * 6} r={2.5} fill="#fff7ed" />)}
        </g>
      );
    case 'bridge':
      return (
        <g>
          <path d="M40 150 Q200 110 360 150" stroke="#0ea5e9" strokeWidth={24} strokeOpacity={0.4} fill="none" />
          {Array.from({ length: 10 }, (_, i) => <ellipse key={i} cx={70 + i * 29} cy={138 - Math.sin((i / 9) * Math.PI) * 18} rx={14} ry={7} fill="#a8a29e" filter={f('bevel')} />)}
          <circle cx={330} cy={60} r={16} fill={c1} filter={f('glow')} />
        </g>
      );
    case 'lanka':
      return (
        <g>
          {[130, 170, 210, 250].map((x, i) => <path key={x} d={`M${x} 160 L${x} ${110 - (i % 2) * 20} L${x + 15} ${90 - (i % 2) * 20} L${x + 30} ${110 - (i % 2) * 20} L${x + 30} 160 Z`} fill="#b45309" filter={f('bevel')} />)}
          <path d="M120 60 Q200 30 280 60" stroke="#f97316" strokeWidth={6} fill="none" filter={f('glow')} />
          <path d="M100 170 L300 170" stroke="#0ea5e9" strokeWidth={6} />
        </g>
      );
    case 'crown':
    case 'palace':
      return (
        <g>
          <path d="M120 160 L120 90 L160 70 L160 160 Z M240 160 L240 70 L280 90 L280 160 Z" fill="#d6d3d1" filter={f('bevel')} />
          <path d="M160 160 L160 80 L200 50 L240 80 L240 160 Z" fill="#fafaf9" filter={f('bevel')} />
          <circle cx={200} cy={46} r={5} fill={c1} />
          {kind === 'crown' && [130, 160, 190, 220, 250, 280].map((x) => <g key={x}><rect x={x - 4} y={164} width={8} height={4} fill="#b45309" /><path d={`M${x - 2} 164 Q${x} 156 ${x + 2} 164 Z`} fill="#fde047" filter={f('glow')} /></g>)}
        </g>
      );
    case 'monkey':
      return (
        <g>
          <path d="M60 150 Q200 20 340 150" stroke={c1} strokeDasharray="6 8" strokeWidth={2} fill="none" />
          <path d="M100 160 L130 120 L160 160 Z" fill="#475569" />
          <path d="M260 160 L290 110 L320 160 Z" fill="#475569" />
          <circle cx={200} cy={62} r={14} fill="#ea580c" filter={f('glow')} />
          <path d="M214 62 Q240 50 238 30" stroke="#ea580c" strokeWidth={4} fill="none" strokeLinecap="round" />
        </g>
      );
    case 'flute':
      return (
        <g filter={f('shadow')}>
          <line x1={120} y1={130} x2={280} y2={80} stroke="#a16207" strokeWidth={10} strokeLinecap="round" />
          {[150, 180, 210, 240].map((x) => <circle key={x} cx={x} cy={121 - (x - 120) * 0.31} r={2.5} fill="#1c1917" />)}
          <path d="M270 80 Q300 40 276 20 Q260 50 270 80 Z" fill="#0d9488" />
          <ellipse cx={278} cy={40} rx={7} ry={9} fill="#1d4ed8" />
          <circle cx={278} cy={40} r={3} fill="#fbbf24" />
        </g>
      );
    case 'mountain':
      return (
        <g>
          <path d="M120 150 L200 60 L280 150 Z" fill="#4d7c0f" filter={f('bevel')} />
          <line x1={200} y1={150} x2={200} y2={172} stroke="#78350f" strokeWidth={6} />
          {[0, 1, 2, 3, 4, 5].map((i) => <line key={i} x1={80 + i * 50} y1={20} x2={70 + i * 50} y2={50} stroke="#93c5fd" strokeOpacity={0.6} />)}
        </g>
      );
    case 'dice':
      return (
        <g filter={f('shadow')}>
          <rect x={150} y={90} width={40} height={40} rx={6} fill="#f8fafc" transform="rotate(-12 170 110)" />
          <rect x={212} y={96} width={40} height={40} rx={6} fill="#f8fafc" transform="rotate(10 232 116)" />
          {[[162, 102], [176, 116], [224, 108], [238, 122], [231, 115]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={3} fill="#991b1b" />)}
          <rect x={110} y={140} width={180} height={12} rx={3} fill="#7c2d12" />
        </g>
      );
    case 'chariot':
      return (
        <g filter={f('shadow')}>
          <rect x={150} y={90} width={90} height={40} rx={6} fill="#b45309" filter={f('bevel')} />
          <circle cx={170} cy={140} r={18} fill="none" stroke="#78350f" strokeWidth={5} />
          <circle cx={222} cy={140} r={18} fill="none" stroke="#78350f" strokeWidth={5} />
          <line x1={240} y1={110} x2={300} y2={110} stroke="#78350f" strokeWidth={4} />
          <path d="M196 90 L196 40 L226 52 L196 62" fill="#f97316" stroke="#78350f" strokeWidth={2} />
        </g>
      );
    case 'battle':
      return (
        <g>
          {[100, 160, 240, 300].map((x, i) => <path key={x} d={`M${x} 160 L${x} 90 L${x + (i < 2 ? 22 : -22)} 102 L${x} 114`} fill={i < 2 ? '#f97316' : '#64748b'} stroke="#44403c" strokeWidth={2} />)}
          <circle cx={200} cy={60} r={20} fill={c1} fillOpacity={0.6} filter={f('glow')} />
          <path d="M60 170 L340 170" stroke="#a16207" strokeWidth={4} />
        </g>
      );
    case 'farewell':
      return (
        <g>
          <path d="M60 170 Q200 140 340 170" stroke="#0ea5e9" strokeWidth={10} strokeOpacity={0.6} fill="none" />
          <rect x={186} y={80} width={6} height={70} fill="#78350f" />
          <circle cx={200} cy={70} r={30} fill={c0} fillOpacity={0.35} filter={f('glow')} />
          <path d="M194 66 Q220 40 204 20 Q190 44 194 66 Z" fill="#0d9488" />
        </g>
      );
    case 'kaliage':
      return (
        <g>
          {[120, 150, 180, 220, 250, 280].map((x, i) => <rect key={x} x={x} y={150 - (i % 3 + 2) * 18} width={22} height={(i % 3 + 2) * 18} fill="#334155" filter={f('bevel')} />)}
          <path d="M186 150 Q200 118 214 150 Z" fill="#b45309" />
          <path d="M197 124 Q200 104 203 124 Z" fill="#fde047" filter={f('glow')} />
        </g>
      );
    case 'horse':
      return (
        <g filter={f('glow')}>
          <path d="M140 130 Q160 90 220 96 L250 70 L262 78 L246 104 Q250 130 230 134 L226 160 L218 160 L216 136 L168 136 L162 160 L154 160 Z" fill="#f8fafc" />
          <path d="M250 70 Q240 60 236 76" stroke="#e2e8f0" strokeWidth={4} fill="none" />
          <circle cx={200} cy={60} r={40} fill={c1} fillOpacity={0.15} />
        </g>
      );
    case 'saint':
      return (
        <g>
          <circle cx={200} cy={90} r={46} fill={c1} fillOpacity={0.2} filter={f('glow')} />
          <path d="M160 160 L180 100 L220 100 L240 160 Z" fill="#ea580c" filter={f('bevel')} />
          <circle cx={200} cy={88} r={14} fill="#fcd34d" fillOpacity={0.6} />
          <path d="M120 60 Q140 40 160 60 M240 60 Q260 40 280 60" stroke="#fde68a" fill="none" />
        </g>
      );
    case 'temple':
      return (
        <g filter={f('shadow')}>
          <rect x={150} y={120} width={100} height={40} fill="#b45309" />
          {[0, 1, 2, 3].map((i) => <path key={i} d={`M${160 + i * 8} ${120 - i * 20} L${168 + i * 8} ${100 - i * 20} L${232 - i * 8} ${100 - i * 20} L${240 - i * 8} ${120 - i * 20} Z`} fill={['#d97706', '#f59e0b', '#fbbf24', '#fcd34d'][i]} />)}
          <circle cx={200} cy={36} r={5} fill="#fde68a" filter={f('glow')} />
          <path d="M190 160 L190 140 Q200 130 210 140 L210 160 Z" fill="#fde68a" />
        </g>
      );
    case 'veena':
      return (
        <g filter={f('shadow')}>
          <circle cx={150} cy={120} r={28} fill="#92400e" filter={f('bevel')} />
          <line x1={170} y1={110} x2={290} y2={70} stroke="#a16207" strokeWidth={10} strokeLinecap="round" />
          <circle cx={270} cy={66} r={14} fill="#92400e" />
          {[0, 1, 2].map((i) => <line key={i} x1={150} y1={114 + i * 4} x2={288} y2={68 + i * 4} stroke="#fef3c7" strokeWidth={0.8} />)}
        </g>
      );
    default:
      return null;
  }
}

export function StoryScene({ kind, colors, label }: { kind: SceneKind; colors: [string, string]; label: string }) {
  const fid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const f = (k: 'shadow' | 'glow' | 'bevel') => depthFilter(fid, k);
  return (
    <div className="rounded-3xl overflow-hidden border border-white/10" style={{ background: `linear-gradient(180deg, ${colors[0]}33, #0b0714 80%)` }}>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block" role="img" aria-label={label}>
        <DepthDefs id={fid} />
        {Array.from({ length: 18 }, (_, i) => <circle key={i} cx={(i * 113) % W} cy={(i * 37) % 70} r={i % 3 ? 0.8 : 1.3} fill="#fff" fillOpacity={0.5} />)}
        <Motif kind={kind} c0={colors[0]} c1={colors[1]} f={f} />
      </svg>
    </div>
  );
}

export default StoryScene;
