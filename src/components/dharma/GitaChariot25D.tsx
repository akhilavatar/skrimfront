/**
 * Sanatana Dharma round 4: the flat Kurukshetra drawing for phones without
 * 3D (slow, less motion asked for, or no WebGL). The same signs: the chariot,
 * white horses, the saffron banner, Krishna (yellow robe, blue, peacock
 * feather) and Arjuna (white, red sash, bow), with a glow on whoever speaks.
 */
import React, { useId } from 'react';
import { DepthDefs, depthFilter } from '../depth';
import type { GitaSpeaker } from '../../lib/dharma/gita/types';

export function GitaChariot25D({ speaker, chapter, verse, label }: { speaker: GitaSpeaker; chapter: number; verse: number; label: string }) {
  const fid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const f = (k: 'shadow' | 'glow' | 'bevel') => depthFilter(fid, k);
  const cosmic = chapter === 11 && verse >= 9 && verse <= 50;
  const bowDown = chapter <= 2 && !(chapter === 2 && verse > 10);
  return (
    <svg viewBox="0 0 400 220" className="w-full h-full block" role="img" aria-label={label}>
      <defs>
        <linearGradient id={`${fid}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1b1538" /><stop offset="0.5" stopColor="#6b3d6e" /><stop offset="0.8" stopColor="#e58a5a" /><stop offset="1" stopColor="#ffd59a" />
        </linearGradient>
      </defs>
      <DepthDefs id={fid} />
      <rect width="400" height="220" fill={`url(#${fid}-sky)`} />
      <rect y="160" width="400" height="60" fill="#8a6a3e" />
      {Array.from({ length: 22 }, (_, i) => <path key={`l${i}`} d={`M${4 + i * 3.5} 162 l2 -8 l2 8 Z`} fill="#7a2e2e" />)}
      {Array.from({ length: 22 }, (_, i) => <path key={`r${i}`} d={`M${318 + i * 3.5} 162 l2 -8 l2 8 Z`} fill="#6b5a2e" />)}
      {cosmic && <circle cx="205" cy="96" r="80" fill="#ffd27a" fillOpacity="0.35" filter={f('glow')} />}
      {/* horses */}
      {[0, 1].map((i) => (
        <g key={i} filter={f('shadow')}>
          <ellipse cx={290 + i * 34} cy={142 - i * 4} rx="22" ry="10" fill="#f4f1ea" />
          <path d={`M${306 + i * 34} ${136 - i * 4} L${318 + i * 34} ${116 - i * 4} L${326 + i * 34} ${120 - i * 4} L${314 + i * 34} ${140 - i * 4} Z`} fill="#f4f1ea" />
          {[-14, -6, 6, 14].map((d) => <rect key={d} x={290 + i * 34 + d} y={148 - i * 4} width="3" height="14" fill="#e7e2d8" />)}
        </g>
      ))}
      <line x1="230" y1="138" x2="300" y2="138" stroke="#8b4a1f" strokeWidth="3" />
      {/* chariot */}
      <g filter={f('shadow')}>
        <rect x="150" y="118" width="90" height="30" rx="4" fill="#8b4a1f" filter={f('bevel')} />
        <rect x="146" y="114" width="98" height="6" rx="2" fill="#e0b44c" />
        <circle cx="175" cy="152" r="16" fill="none" stroke="#e0b44c" strokeWidth="4" />
        <circle cx="175" cy="152" r="3" fill="#e0b44c" />
        <line x1="162" y1="40" x2="162" y2="116" stroke="#e0b44c" strokeWidth="2.5" />
        <path d="M162 40 L196 48 L162 58 Z" fill="#f97316" />
      </g>
      {/* Arjuna */}
      <g filter={speaker === 'A' ? f('glow') : undefined}>
        <path d="M172 116 L176 86 L192 86 L196 116 Z" fill="#f8fafc" />
        <rect x="175" y="96" width="18" height="4" fill="#b91c1c" />
        <circle cx={184} cy={bowDown ? 80 : 78} r="7" fill="#c98b5e" />
        <rect x="179" y="68" width="10" height="5" rx="1" fill="#e0b44c" />
        {bowDown
          ? <path d="M150 116 Q170 108 190 116" fill="none" stroke="#7c4a1e" strokeWidth="2.5" />
          : <path d="M198 70 Q214 90 198 112" fill="none" stroke="#7c4a1e" strokeWidth="2.5" />}
      </g>
      {/* Krishna */}
      <g filter={speaker === 'K' || cosmic ? f('glow') : undefined}>
        <path d="M206 116 L210 84 L226 84 L230 116 Z" fill="#facc15" />
        <circle cx="218" cy="76" r="7" fill="#2f5fb3" />
        <rect x="213" y="66" width="10" height="5" rx="1" fill="#e0b44c" />
        <path d="M222 66 Q228 54 224 46 Q219 56 222 66 Z" fill="#0f766e" />
        <circle cx="224.5" cy="52" r="2" fill="#1d4ed8" />
        <path d={speaker === 'K' ? 'M226 90 L240 78' : 'M226 92 L246 112'} stroke="#2f5fb3" strokeWidth="3" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export default GitaChariot25D;
