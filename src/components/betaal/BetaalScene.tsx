/**
 * Vikram aur Betaal — the night scene: a moonlit forest path and an old banyan
 * tree (friendly for all ages, no cremation ground). Painted in layers that
 * shift a little with the phone's tilt or the mouse, for a 2.5D feel.
 * mood: 'walk' (Vikram carries Betaal), 'right' (Betaal is pleased and stays),
 * 'wrong' (Betaal laughs and flies back to the tree).
 */
import { useEffect, useRef, useState } from 'react';

export type SceneMood = 'walk' | 'right' | 'wrong';

const STARS = Array.from({ length: 36 }, (_, i) => ({ x: (i * 97) % 400, y: (i * 53) % 120, r: 0.6 + ((i * 7) % 3) * 0.4, d: (i % 5) * 0.6 }));

/** Vikram's lantern and robe colours and Betaal's face (0 to 9), from the puzzle path's looks. */
export interface SceneLook { lantern?: string; robe?: string; face?: number }

export function BetaalScene({ mood, still = false, look = {} }: { mood: SceneMood; still?: boolean; look?: SceneLook }) {
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (still) return;
    const onMove = (e: PointerEvent) => {
      const r = box.current?.getBoundingClientRect(); if (!r) return;
      setTilt({ x: ((e.clientX - r.left) / r.width - 0.5) * 2, y: ((e.clientY - r.top) / r.height - 0.5) * 2 });
    };
    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return;
      setTilt({ x: Math.max(-1, Math.min(1, e.gamma / 30)), y: Math.max(-1, Math.min(1, (e.beta - 40) / 30)) });
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('deviceorientation', onTilt);
    return () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('deviceorientation', onTilt); };
  }, [still]);
  const layer = (depth: number) => ({ transform: `translate(${tilt.x * depth}px, ${tilt.y * depth * 0.5}px)`, transition: 'transform 0.4s ease-out' });
  const flying = mood === 'wrong';
  const face = look.face ?? 0;

  return (
    <div ref={box} className="relative w-full overflow-hidden rounded-3xl" style={{ aspectRatio: '4 / 3', perspective: 600 }}>
      <style>{`
        @keyframes bt-twinkle { 0%,100% { opacity: .3 } 50% { opacity: 1 } }
        @keyframes bt-walk { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-3px) } }
        @keyframes bt-fly { 0% { transform: translate(0,0) rotate(0) scale(1) } 60% { transform: translate(90px,-120px) rotate(20deg) scale(.8) } 100% { transform: translate(118px,-96px) rotate(180deg) scale(.7) } }
        @keyframes bt-bob { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-4px) } }
        @keyframes bt-fire { 0%,100% { opacity: .15 } 50% { opacity: .95 } }
        @keyframes bt-ha { 0% { opacity: 0; transform: translateY(0) } 30% { opacity: 1 } 100% { opacity: 0; transform: translateY(-24px) } }
        @keyframes bt-spark { 0% { opacity: 0; transform: scale(.4) } 40% { opacity: 1 } 100% { opacity: 0; transform: scale(1.4) } }
        .bt-still * { animation: none !important }
      `}</style>
      <svg viewBox="0 0 400 300" className={`absolute inset-0 w-full h-full ${still ? 'bt-still' : ''}`} role="img" aria-label="King Vikram walks a moonlit forest path with Betaal on his shoulder">
        <defs>
          <linearGradient id="bt-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0b1030" /><stop offset="0.7" stopColor="#24306a" /><stop offset="1" stopColor="#3b3f7a" /></linearGradient>
          <radialGradient id="bt-moon"><stop offset="0" stopColor="#fff8dc" /><stop offset="0.55" stopColor="#ffeab0" /><stop offset="1" stopColor="#ffeab0" stopOpacity="0" /></radialGradient>
          <linearGradient id="bt-path" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6d5a8a" /><stop offset="1" stopColor="#a58e6e" /></linearGradient>
        </defs>
        <rect width="400" height="300" fill="url(#bt-sky)" />
        <g style={layer(3)}>
          {STARS.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#fff" style={{ animation: `bt-twinkle ${2 + s.d}s ease-in-out ${s.d}s infinite` }} />)}
          <circle cx="80" cy="62" r="46" fill="url(#bt-moon)" opacity="0.55" />
          <circle cx="80" cy="62" r="22" fill="#fff6d5" />
        </g>
        <g style={layer(6)}>
          <path d="M0 190 Q60 150 120 175 T240 165 T400 170 V300 H0 Z" fill="#1b2350" />
        </g>
        {/* the old banyan tree, with hanging roots */}
        <g style={layer(10)}>
          <path d="M300 230 C296 190 290 150 300 120 L318 120 C326 150 322 190 326 230 Z" fill="#2a1d2e" />
          <ellipse cx="310" cy="105" rx="90" ry="46" fill="#163028" />
          <ellipse cx="270" cy="95" rx="50" ry="30" fill="#1c3a30" />
          <ellipse cx="350" cy="92" rx="48" ry="30" fill="#1a362d" />
          {[236, 250, 266, 340, 356, 372, 384].map((x, i) => <path key={x} d={`M${x} ${110 + (i % 3) * 4} Q${x + 3} ${160 + i * 3} ${x - 1} ${200 + (i % 2) * 14}`} stroke="#3a2a33" strokeWidth="1.6" fill="none" />)}
          {/* Betaal's branch */}
          <path d="M318 135 Q350 130 372 140" stroke="#2a1d2e" strokeWidth="6" fill="none" strokeLinecap="round" />
        </g>
        <g style={layer(14)}>
          <path d="M150 300 C170 260 200 235 250 228 L270 232 C230 245 210 270 220 300 Z" fill="url(#bt-path)" opacity="0.85" />
          <path d="M0 250 Q80 235 160 250 T400 245 V300 H0 Z" fill="#12183a" />
          {[[30, 200], [110, 215], [190, 190], [260, 210], [360, 200], [70, 240]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.8" fill="#f7ff8a" style={{ animation: `bt-fire ${1.5 + i * 0.3}s ease-in-out ${i * 0.4}s infinite` }} />)}
        </g>
        {/* King Vikram, walking with Betaal on his shoulder */}
        <g style={layer(18)}>
          {/* the position stays on this group and the walk bob on the inner one: a CSS animation's
              transform replaces an SVG transform on the same element, which drew the king at (0, 0) */}
          <g transform="translate(176 168)"><g style={{ animation: mood === 'walk' ? 'bt-walk 1.2s ease-in-out infinite' : undefined }}>
            <ellipse cx="0" cy="72" rx="26" ry="5" fill="#000" opacity="0.35" />
            <path d="M-12 34 L-16 70 L-6 70 L-2 44 L2 44 L6 70 L16 70 L12 34 Z" fill="#5a2a1a" />
            <path d="M-18 4 Q0 -4 18 4 L14 38 L-14 38 Z" fill={look.robe ?? '#8c1d2c'} />
            <path d="M-18 4 L-26 30" stroke="#e0b07a" strokeWidth="5" strokeLinecap="round" />
            <path d="M18 4 L28 -6" stroke="#e0b07a" strokeWidth="5" strokeLinecap="round" />
            <line x1="-24" y1="28" x2="-30" y2="60" stroke="#cfd6e0" strokeWidth="2.5" />
            {look.lantern && (
              <g transform="translate(-27 34)">
                <circle r="9" fill={look.lantern} opacity="0.25" />
                <rect x="-3.5" y="-4" width="7" height="9" rx="2" fill={look.lantern} />
                <line x1="0" y1="-4" x2="0" y2="-8" stroke="#3a2a1a" strokeWidth="1" />
              </g>
            )}
            <circle cx="0" cy="-8" r="10" fill="#e0b07a" />
            <path d="M-9 -15 L-7 -24 L-3 -18 L0 -26 L3 -18 L7 -24 L9 -15 Z" fill="#f2c230" />
            <path d="M-6 -4 Q0 0 6 -4" stroke="#3a1f12" strokeWidth="1.5" fill="none" />
          </g></g>
          {/* Betaal: a pale, grinning spirit with big eyes */}
          <g transform="translate(196 140)">
            <g style={{ animation: flying ? 'bt-fly 1.6s ease-in forwards' : 'bt-bob 1.8s ease-in-out infinite' }}>
              <path d="M-12 0 C-14 -22 14 -22 12 0 C12 10 8 18 4 24 L0 18 L-4 24 C-8 18 -12 10 -12 0 Z" fill="#e8f0ff" opacity="0.95" />
              {face === 1 ? <><circle cx="-5" cy="-6" r="3.4" fill="#1b2350" /><path d="M2 -6 h6" stroke="#1b2350" strokeWidth="1.6" /></>
                : face === 2 ? <><path d="M-8 -6 h6 M2 -6 h6" stroke="#1b2350" strokeWidth="1.6" /></>
                : face === 7 ? <><text x="-9" y="-3" fontSize="7" fill="#e0a800">★</text><text x="1" y="-3" fontSize="7" fill="#e0a800">★</text></>
                : <><circle cx="-5" cy="-6" r={face === 3 ? 4.2 : 3.4} fill="#1b2350" /><circle cx="5" cy="-6" r={face === 3 ? 4.2 : 3.4} fill="#1b2350" />
                  <circle cx="-4" cy="-7" r="1" fill="#fff" /><circle cx="6" cy="-7" r="1" fill="#fff" /></>}
              {face === 5 && <path d="M-7 1 Q-3 -1 0 1 Q3 -1 7 1" stroke="#1b2350" strokeWidth="1.6" fill="none" />}
              {face === 8 && <><circle cx="-8" cy="0" r="2" fill="#ff9eb5" opacity="0.7" /><circle cx="8" cy="0" r="2" fill="#ff9eb5" opacity="0.7" /></>}
              {face === 9 && <path d="M-6 -15 L-4 -20 L-1 -16 L1 -21 L3 -16 L6 -20 L7 -15 Z" fill="#f2c230" />}
              {face === 6 && <rect x="-3" y="2" width="6" height="3" fill="#fff" stroke="#1b2350" strokeWidth="0.8" />}
              {face === 4 && <ellipse cx="0" cy="6" rx="2" ry="2.5" fill="#ff7a8a" />}
              <path d={mood === 'right' ? 'M-5 3 Q0 8 5 3' : 'M-6 2 Q0 9 6 2 Z'} stroke="#1b2350" strokeWidth="1.6" fill={mood === 'right' ? 'none' : '#1b2350'} />
            </g>
          </g>
          {flying && (
            <g fontSize="13" fontWeight="700" fill="#e8f0ff">
              <text x="230" y="120" style={{ animation: 'bt-ha 1.4s ease-out 0.2s both' }}>ha</text>
              <text x="262" y="100" style={{ animation: 'bt-ha 1.4s ease-out 0.6s both' }}>ha</text>
              <text x="296" y="86" style={{ animation: 'bt-ha 1.4s ease-out 1s both' }}>ha!</text>
            </g>
          )}
          {mood === 'right' && [[-22, -20], [24, -18], [0, -34], [-28, 6], [28, 8]].map(([dx, dy], i) => (
            <g key={i} transform={`translate(${196 + dx} ${136 + dy})`}>
              <path d="M0 -5 L1.5 -1.5 L5 0 L1.5 1.5 L0 5 L-1.5 1.5 L-5 0 L-1.5 -1.5 Z" fill="#ffe27a" style={{ transformBox: 'fill-box', transformOrigin: 'center', animation: `bt-spark 1.2s ease-out ${i * 0.15}s infinite` }} />
            </g>
          ))}
        </g>
      </svg>
    </div>
  );
}
