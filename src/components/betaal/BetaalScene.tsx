/**
 * Vikram aur Betaal — the night scene: a moonlit forest path and the old banyan,
 * with King Vikram and Betaal drawn in an Indian storybook style made for adults.
 * No cremation ground, nothing gory: Betaal is eerie and cheeky, not frightening.
 *
 * mood: 'walk'  — Vikram walks the path with Betaal riding on his shoulder,
 *                 Betaal asks the riddle in his speech bubble;
 *       'right' — Betaal settles happily, sparkles around him;
 *       'wrong' — Betaal laughs, flies back to the banyan and hangs upside down
 *                 from his branch, and Vikram turns and walks back for him.
 * reading: the player is reading the riddle (Betaal leans in).
 * picked:  the player has picked an answer (Betaal grins; it never hints which one is right).
 * Painted in layers that shift a little with the phone's tilt or the mouse, for a 2.5D feel.
 *
 * Rule kept everywhere: an SVG transform attribute and a CSS animation (or
 * transition) never sit on the same element. Positions go on an outer <g>,
 * movement on an inner <g>, because a CSS transform replaces the attribute.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';

export type SceneMood = 'walk' | 'right' | 'wrong';

/** Vikram's lantern and robe colours and Betaal's face (0 to 9), from the puzzle path's looks. */
export interface SceneLook { lantern?: string; robe?: string; face?: number }

/** Splits Betaal's bubble text into at most `rows` lines of about `max` characters (… when cut). */
export function bubbleLines(text: string, max = 30, rows = 3): string[] {
  const lines: string[] = [];
  let cur = '';
  for (let w of text.trim().split(/\s+/).filter(Boolean)) {
    while (w.length > max) { if (cur) { lines.push(cur); cur = ''; } lines.push(w.slice(0, max)); w = w.slice(max); }
    if (!w) continue;
    if (!cur) cur = w; else if (cur.length + 1 + w.length <= max) cur += ' ' + w; else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  if (lines.length <= rows) return lines;
  const keep = lines.slice(0, rows);
  const last = keep[rows - 1];
  keep[rows - 1] = (last.length >= max ? last.slice(0, max - 1) : last) + '…';
  return keep;
}

// ---- palette ----
const GOLD = '#e2b04a', GOLD_D = '#a8782a', SKIN = '#c68a5c', SKIN_D = '#9c6440', RIM = '#e4ecff';
const GHOST = '#dfe7ef', GHOST_D = '#aab7c9', GHOST_DD = '#7d8aa3', SOCKET = '#252a40', IRIS = '#eaff9c', INK = '#1c1424', MOUTH = '#2a1420';
const PAPER = '#f4ead2', PAPER_INK = '#2b1d12';

/** Where Vikram stands (his feet) and where Betaal sits on his back shoulder (Betaal's hips). */
const VX = 168, GY = 262, RIDE = { x: 15, y: -99 };
/** Betaal is drawn a little larger than his own sketch, and where his feet hook the branch (in his own drawing). */
const BS = 1.15, FEET = 22;
/** Betaal's hips when he hangs upside down from his branch, as a move from where he rides. */
const HANG = { dx: 80, dy: -2 };
const STARS = Array.from({ length: 36 }, (_, i) => ({ x: (i * 97) % 400, y: (i * 53) % 120, r: 0.6 + ((i * 7) % 3) * 0.4, d: (i % 5) * 0.6 }));
const FIREFLIES = [[30, 214], [96, 228], [136, 198], [250, 214], [352, 208], [62, 252], [380, 248], [204, 190]];
const SPARKS = [[-22, -14], [22, -18], [0, -32], [-28, 8], [28, 6], [-12, -28], [14, 18]];

/** A star shape (for starry eyes, the robe and the cloak). */
function starPath(x: number, y: number, r: number, points = 5) {
  let d = '';
  for (let i = 0; i < points * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / points, rr = i % 2 ? r * 0.45 : r;
    d += `${i ? 'L' : 'M'}${(x + rr * Math.cos(a)).toFixed(2)} ${(y + rr * Math.sin(a)).toFixed(2)} `;
  }
  return d + 'Z';
}
/** A CSS animation style, or nothing when motion is off. */
const anim = (calm: boolean, a?: string) => (calm || !a ? undefined : { animation: a });

const CSS = `
  @keyframes bt-twinkle { 0%,100% { opacity: .3 } 50% { opacity: 1 } }
  @keyframes bt-bobv { 0%,50%,100% { transform: translateY(0) } 25%,75% { transform: translateY(-2.2px) } }
  @keyframes bt-breathe { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-1px) } }
  @keyframes bt-thA { 0%,100% { transform: rotate(20deg) } 50% { transform: rotate(-20deg) } }
  @keyframes bt-thB { 0%,100% { transform: rotate(-20deg) } 50% { transform: rotate(20deg) } }
  @keyframes bt-shA { 0%,100% { transform: rotate(0) } 40% { transform: rotate(-6deg) } 50% { transform: rotate(-12deg) } 68% { transform: rotate(-50deg) } 88% { transform: rotate(-10deg) } }
  @keyframes bt-shB { 0%,100% { transform: rotate(-12deg) } 18% { transform: rotate(-50deg) } 38% { transform: rotate(-10deg) } 50% { transform: rotate(0) } 90% { transform: rotate(-6deg) } }
  @keyframes bt-armA { 0%,100% { transform: rotate(-7deg) } 50% { transform: rotate(7deg) } }
  @keyframes bt-armB { 0%,100% { transform: rotate(12deg) } 50% { transform: rotate(-12deg) } }
  @keyframes bt-cape { 0%,100% { transform: rotate(-2deg) } 50% { transform: rotate(3deg) } }
  @keyframes bt-sword { 0%,100% { transform: rotate(-4deg) } 50% { transform: rotate(4deg) } }
  @keyframes bt-lamp { 0%,100% { transform: rotate(7deg) } 50% { transform: rotate(-7deg) } }
  @keyframes bt-turn { 0% { transform: translateX(0) scaleX(1) } 9% { transform: translateX(0) scaleX(-1) } 100% { transform: translateX(45px) scaleX(-1) } }
  @keyframes bt-bob { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-1.6px) } }
  @keyframes bt-foot { 0%,100% { transform: rotate(16deg) } 50% { transform: rotate(-12deg) } }
  @keyframes bt-hair { 0%,100% { transform: rotate(-3deg) } 50% { transform: rotate(4deg) } }
  @keyframes bt-blink { 0%,93%,100% { transform: scaleY(1) } 96% { transform: scaleY(.1) } }
  @keyframes bt-glow { 0%,100% { opacity: .6 } 50% { opacity: 1 } }
  @keyframes bt-fly { 0% { transform: translate(0,0) rotate(0) } 40% { transform: translate(26px,-64px) rotate(100deg) } 75% { transform: translate(66px,-42px) rotate(170deg) } 100% { transform: translate(${HANG.dx}px,${HANG.dy}px) rotate(180deg) } }
  @keyframes bt-swing { 0%,100% { transform: rotate(-6deg) } 50% { transform: rotate(6deg) } }
  @keyframes bt-ha { 0% { opacity: 0; transform: translateY(0) } 30% { opacity: 1 } 100% { opacity: 0; transform: translateY(-24px) } }
  @keyframes bt-spark { 0% { opacity: 0; transform: scale(.4) } 40% { opacity: 1 } 100% { opacity: 0; transform: scale(1.4) } }
  @keyframes bt-ff { 0%,100% { opacity: .15; transform: translate(0,0) } 50% { opacity: .95; transform: translate(3px,-4px) } }
  @keyframes bt-pop { 0% { opacity: 0; transform: translateY(5px) } 100% { opacity: 1; transform: translateY(0) } }
  .bt-still * { animation: none !important; transition: none !important }
  @media (prefers-reduced-motion: reduce) { .bt-root * { animation: none !important } }
`;

// =========================================================
// King Vikram (drawn facing left, feet at 0, 0)
// =========================================================
const CROWN = 'M-9 0 L-10 -6 L-6 -4 L-4 -12 L-1 -6 L1 -17 L3 -6 L6 -12 L7 -4 L10 -6 L9 0 Z';
/** His crown (a royal mukut) with a ruby. */
function crown(u: string) {
  return (
    <g transform="translate(-0.5 -116.5)">
      <path d={CROWN} fill={GOLD} />
      <path d={CROWN} fill={`url(#${u}shade)`} />
      <path d="M-9.4 -0.4 L9.4 -0.4" stroke={GOLD_D} strokeWidth="1.6" />
      <circle cx="0" cy="-4" r="1.6" fill="#c8203a" /><circle cx="-0.5" cy="-4.5" r="0.5" fill="#ffd0d8" />
    </g>
  );
}
/** His talwar in its scabbard, hilt forward, drawn round the belt point. */
function sword() {
  return (
    <>
      <path d="M-3 -1 Q14.5 10.5 22 30" stroke="#5a1a22" strokeWidth="3.6" strokeLinecap="round" fill="none" />
      <path d="M-2 -2.2 Q15.1 9.1 22.2 28.6" stroke="#fff" strokeOpacity="0.2" strokeWidth="0.7" fill="none" />
      <circle cx="22" cy="30" r="2.2" fill={GOLD} />
      <circle cx="-2.6" cy="-0.6" r="2.2" fill={GOLD_D} />
      <path d="M-3.4 -1.6 L-10 -8.4" stroke="#2a1a14" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M-6 1.6 L-0.4 -4.4" stroke={GOLD} strokeWidth="2" strokeLinecap="round" />
      <path d="M-1.4 -3.2 Q-3 -11 -10.6 -9.6" stroke={GOLD} strokeWidth="1" fill="none" />
      <ellipse cx="-11" cy="-9.4" rx="3" ry="1.4" transform="rotate(-45 -11 -9.4)" fill={GOLD} /><path d="M-12 -10.4 L-13.4 -11.8" stroke={GOLD} strokeWidth="1" />
    </>
  );
}

const CAPE = 'M-8 0 Q4 -4 14 1 C22 22 30 44 32 64 Q18 70 2 66 C4 44 0 22 -8 0 Z';
const ROBE = 'M-12 -93 C-16 -84 -15 -72 -12 -62 C-14 -52 -16 -40 -18 -28 Q2 -24 22 -28 C20 -38 16 -50 12 -62 C13 -72 14 -84 13 -94 Q0 -99 -12 -93 Z';
const HEAD = 'M-9 -110 C-9.5 -118 -3 -121.5 3 -120 C9 -118.5 10.5 -111 8.5 -103.5 C7.5 -99.5 3.5 -97 -1 -97 C-5 -97 -8 -99 -9 -102 L-11.2 -104.4 L-9.2 -106.4 Z';
const SLEEVE_UP = 'M-3.6 -1 Q0 -3 3.6 -1 L2.6 16 L-3.4 16.5 Z';
const SLEEVE_LOW = 'M-3.4 15 L2.6 15.5 L-9 27.6 L-13.4 24.4 Z';

interface CharOpts { u: string; look: SceneLook; mood: SceneMood; calm: boolean; reading: boolean; picked: boolean }

function vikram(o: CharOpts, rider: ReactNode) {
  const { u, look, mood, calm } = o;
  const robe = look.robe ?? '#8c1d2c', cape = '#2c1a46', lamp = look.lantern ?? '#ffcf6b';
  // the walk cycle runs while he walks, and for four steps when he turns back for Betaal
  const walk = (name: string) => (mood === 'walk' ? `${name} 1.1s ease-in-out infinite` : mood === 'wrong' ? `${name} 1.1s ease-in-out 1.3s 4` : undefined);
  const st = (a?: string) => anim(calm, a);
  const leg = (x: number, a: 'A' | 'B', far: boolean) => {
    const cloth = far ? '#bfb39a' : '#ece2ca';
    return (
      <g transform={`translate(${x} -50)`}><g style={st(walk('bt-th' + a))}>
        <path d="M-5 0 L5 0 L4.5 25 L-4 25 Z" fill={cloth} />
        <g transform="translate(0.2 24)"><g style={st(walk('bt-sh' + a))}>
          <path d="M-4 0 L4.5 0 L3.6 21 L-3 21 Z" fill={cloth} />
          <path d="M1.4 0 L4.5 0 L3.6 21 L1 21 Z" fill="#000" opacity="0.16" />
          <path d="M-3.6 20 L4 20 L4.4 25.4 L-8 25.4 Q-12.6 25.4 -12 21.4 Q-8 23 -3.6 22 Z" fill={far ? '#6a2a1e' : '#8a3424'} />
          <path d="M-11.4 23.6 Q-6 25 4.2 24" stroke={GOLD} strokeWidth="0.9" fill="none" />
        </g></g>
      </g></g>
    );
  };
  // turning back for Betaal: a CSS animation, or (with motion off) the end pose as a plain transform
  const turnAttr = mood === 'wrong' && calm ? 'translate(45 0) scale(-1 1)' : undefined;
  const turnAnim = mood === 'wrong' ? 'bt-turn 4.8s ease-out 0.8s forwards' : undefined;
  return (
    <g transform={`translate(${VX} ${GY})`}>
      <g transform={turnAttr} style={st(turnAnim)}>
        <ellipse cx="3" cy="0" rx="24" ry="4.5" fill="#000" opacity="0.35" />
        <g style={st(mood === 'right' ? 'bt-breathe 4s ease-in-out infinite' : walk('bt-bobv'))}>
          {/* cape, behind everything */}
          <g transform="translate(5 -94)"><g style={st(walk('bt-cape'))}>
            <path d={CAPE} fill={cape} />
            <path d="M8 4 C15 24 21 44 23 66 L15 67 C13 46 10 26 3 4 Z" fill="#000" opacity="0.28" />
            <path d="M-6 2 C1 22 4 44 3 64 L7 65 C8 44 5 22 -1 1 Z" fill="#fff" opacity="0.07" />
            <path d="M14 1 C22 22 30 44 32 64 Q18 70 2 66" stroke={GOLD} strokeWidth="1.3" fill="none" />
          </g></g>
          {/* far arm */}
          <g transform="translate(7 -90)"><g style={st(walk('bt-armB'))}>
            <path d="M-3.5 0 Q0 -2 3.5 0 L3 20 L2.6 30 L-2.6 30 L-3 20 Z" fill={robe} />
            <path d="M-3.5 0 Q0 -2 3.5 0 L3 20 L2.6 30 L-2.6 30 L-3 20 Z" fill="#000" opacity="0.35" />
            <circle cx="0" cy="32" r="3" fill={SKIN_D} />
          </g></g>
          {leg(4, 'B', true)}
          {leg(-3, 'A', false)}
          {/* the robe (angarkha): base, shading bands, gold trim */}
          <path d={ROBE} fill={robe} />
          <path d="M-12 -93 C-16 -84 -15 -72 -12 -62 C-14 -52 -16 -40 -18 -28 L-14 -27.5 C-12 -40 -10 -52 -9 -62 C-11 -72 -12 -84 -9 -94 Z" fill="#fff" opacity="0.12" />
          <path d="M6 -95 Q10 -94 13 -94 C14 -84 13 -72 12 -62 C16 -50 20 -38 22 -28 Q16 -26 12 -26 C12 -40 9 -52 7 -62 C8 -74 8 -86 6 -95 Z" fill="#000" opacity="0.24" />
          <path d="M-18 -28 Q2 -24 22 -28" stroke={GOLD} strokeWidth="2.2" fill="none" />
          <path d="M-5 -96 C-8 -82 -8 -72 -6 -66" stroke={GOLD} strokeWidth="1.2" fill="none" />
          {/* sash (patka) */}
          <path d="M-13.4 -66 Q0 -62 13 -66 L13.2 -60 Q0 -56 -13.6 -60 Z" fill={GOLD} />
          <path d="M6 -64.5 Q10 -65 13 -66 L13.2 -60 Q10 -59 6 -58.6 Z" fill={GOLD_D} />
          <path d="M-9 -59 L-12 -42 L-7.5 -41 L-5.6 -58.5 Z" fill={GOLD} />
          <path d="M-9.6 -50 L-6.6 -49.6" stroke="#8c1d2c" strokeWidth="1" />
          {/* sword at his side, swinging a little as he walks */}
          <g transform="translate(-1 -62)"><g style={st(walk('bt-sword'))}>{sword()}</g></g>
          {/* neck, hair, head */}
          <path d="M-4 -100 L4 -100 L4 -93 L-4 -93 Z" fill={SKIN_D} />
          <path d="M-1 -120.5 C8 -122 12.5 -114 11.5 -104 C12 -97 11 -92 7.5 -88 C7.5 -94 6 -99 3.5 -101 C5.5 -106 5 -113 -1 -116 Z" fill="#1a1013" />
          <path d="M3 -119 C9 -117 11 -110 10 -103" stroke="#5a4a60" strokeWidth="0.8" fill="none" opacity="0.6" />
          <path d="M-6 -96 Q0 -93 6 -96" stroke={GOLD} strokeWidth="1.4" fill="none" />
          <g fill="#f4ecd8"><circle cx="-5" cy="-91.5" r="0.9" /><circle cx="-3.5" cy="-89.6" r="0.9" /><circle cx="-1.2" cy="-88.8" r="0.9" /><circle cx="1.2" cy="-89.4" r="0.9" /><circle cx="3.4" cy="-91" r="0.9" /></g>
          <path d={HEAD} fill={SKIN} />
          <path d="M3 -120 C9 -118.5 10.5 -111 8.5 -103.5 C7.5 -99.5 3.5 -97 -1 -97 C2 -100 4 -106 3 -112 Z" fill={SKIN_D} opacity="0.7" />
          <ellipse cx="2.8" cy="-106.5" rx="1.8" ry="2.6" fill={SKIN_D} />
          <circle cx="2.8" cy="-102.8" r="1.2" fill={GOLD} />
          <path d="M-7.6 -109.4 Q-5.6 -111 -3.6 -109.6 Q-5.6 -108.4 -7.6 -109.4 Z" fill="#f2ead8" />
          <circle cx="-6" cy="-109.6" r="1" fill="#1a1013" />
          <path d={mood === 'wrong' ? 'M-8.6 -113.4 Q-6 -112.6 -3.2 -111.8' : 'M-8.4 -112.4 Q-6 -113.8 -3.2 -112.6'} stroke="#1a1013" strokeWidth="1.1" fill="none" strokeLinecap="round" />
          <path d="M-9.4 -106.6 L-10.6 -104.4 L-8.6 -103.8" stroke={SKIN_D} strokeWidth="0.8" fill="none" />
          <path d="M-8.6 -101.6 C-8.2 -97.6 -4 -95.4 1 -97 C3.6 -98 5 -100 5.4 -102.6 C3 -100.4 -2 -99.6 -5 -100.8 Z" fill="#2a1a16" />
          <path d="M-10.6 -102.4 Q-8 -104.2 -5.4 -102.4 Q-3.6 -101.6 -2 -102.8 M-10.6 -102.4 Q-12 -102.6 -11.8 -104" stroke="#1a1013" strokeWidth="1.1" fill="none" strokeLinecap="round" />
          <path d="M-8.2 -116.4 L-7.8 -113.4" stroke="#d1342a" strokeWidth="1.1" strokeLinecap="round" />
          {crown(u)}
          {/* near arm, holding the lantern out in front */}
          <g transform="translate(-7 -90)"><g style={st(walk('bt-armA'))}>
            <path d={SLEEVE_UP} fill={robe} /><path d={SLEEVE_UP} fill={`url(#${u}shade)`} />
            <path d={SLEEVE_LOW} fill={robe} /><path d={SLEEVE_LOW} fill="#000" opacity="0.12" />
            <path d="M-8.4 27.6 L-13.8 24.2" stroke={GOLD} strokeWidth="2" />
            <circle cx="-13.6" cy="27.4" r="2.8" fill={SKIN} />
            <g transform="translate(-13.6 28)"><g style={st('bt-lamp 1.1s ease-in-out infinite')}>
              <circle cx="0" cy="9" r="10" fill={lamp} opacity="0.25" />
              <path d="M-2.8 4 Q0 -1 2.8 4" stroke="#3a2a1a" strokeWidth="0.9" fill="none" />
              <path d="M-3.4 4.4 L3.4 4.4 L2.4 2.6 L-2.4 2.6 Z" fill={GOLD_D} />
              <rect x="-3.2" y="4.4" width="6.4" height="9" rx="1.6" fill={lamp} />
              <ellipse cx="0" cy="9.6" rx="1.4" ry="2.4" fill="#fffbe8" />
              <path d="M-3.2 4.4 V13.4 M3.2 4.4 V13.4 M0 4.4 V13.4" stroke={GOLD_D} strokeWidth="0.6" />
              <path d="M-3.6 13.4 L3.6 13.4 L2.6 15.4 L-2.6 15.4 Z" fill={GOLD_D} />
            </g></g>
          </g></g>
          {rider}
        </g>
      </g>
    </g>
  );
}
// =========================================================
// Betaal (drawn round his hips, as he sits)
// =========================================================
const TORSO = 'M-6.4 -4 C-7.4 -10 -7.2 -16 -6.2 -21 Q-1 -24.6 5.2 -21.4 C6.2 -16 6.2 -10 6.4 -4 Q0 -2.6 -6.4 -4 Z';
const BHEAD = 'M-8.4 -34.6 C-9.2 -42.6 -4.4 -46.6 -0.4 -46.6 C4.6 -46.6 8.2 -42.6 7.4 -34.6 C7 -29.4 3.8 -25 -0.4 -25 C-3.6 -25 -6 -26.6 -7.4 -29.6 Z';
const EARS = 'M-8.2 -36 L-12.6 -39.6 L-8 -31.6 Z M7.2 -36 L11.6 -39.6 L7 -31.6 Z';
const HAIR = 'M-6 2 C-6 -6 6 -9 10 -2 C14 4 15 14 18 24 C20 32 24 38 28 42 C20 42 14 36 12 28 C11 34 12 40 15 46 C7 42 4 32 5 22 C2 28 1 34 3 40 C-3 32 -2 18 0 10 C-2 8 -4 6 -6 2 Z';
const LOIN = 'M-7.4 -5 Q0 -8 7 -5 L6.4 2.4 L3 1.4 L1 3.6 L-1.6 1.6 L-4.4 3.4 L-6.8 1.8 Z';
const GRIN = 'M-4.6 -29.6 Q-0.4 -25.8 4 -29.6 Q-0.4 -28.2 -4.6 -29.6 Z';
type BState = 'ride' | 'happy' | 'laugh';

function betaal(u: string, o: { face: number; state: BState; picked: boolean; calm: boolean; hanging?: boolean }) {
  const { face, state, picked, calm, hanging } = o;
  const laugh = state === 'laugh';
  const foot = state === 'happy' ? 2.6 : 1.7;
  const leg = (x: number, phase: number) => (
    <g transform={`translate(${x} 2)`}>
      <ellipse cx="0" cy="-0.4" rx="3.2" ry="2.6" fill={GHOST} />
      <g style={hanging ? undefined : anim(calm, `bt-foot ${foot}s ease-in-out ${-phase * foot}s infinite`)}>
        <path d="M-1.9 0 L1.9 0 L1.5 18 L-1.3 18 Z" fill={GHOST} />
        <path d="M0.5 0 L1.9 0 L1.5 18 L0.3 18 Z" fill={GHOST_D} />
        <path d="M-1.4 17.4 L1.6 17.4 Q2.8 20.4 0.4 21 L-5.2 21 Q-6.4 19.6 -1.4 18.6 Z" fill={GHOST} />
      </g>
    </g>
  );
  const eye = (x: number, closed: boolean) => {
    if (closed) return <path key={x} d={`M${x - 2.2} 0.2 Q${x} 1.8 ${x + 2.2} 0.2`} stroke={INK} strokeWidth="1" fill="none" strokeLinecap="round" />;
    if (face === 7) return <path key={x} d={starPath(x, 0, 2.7)} fill="#ffd75a" />;
    if (face === 2) return (
      <g key={x}><path d={`M${x - 2.5} -0.2 Q${x} 2.6 ${x + 2.5} -0.2 Z`} fill={SOCKET} /><circle cx={x - 0.2} cy="0.7" r="0.8" fill={IRIS} /><path d={`M${x - 2.7} -0.3 H${x + 2.7}`} stroke={GHOST_DD} strokeWidth="0.8" /></g>
    );
    const big = face === 3;
    return (
      <g key={x}><ellipse cx={x} cy="0" rx={big ? 3 : 2.5} ry={big ? 3 : 2.1} fill={SOCKET} /><circle cx={x - 0.5} cy={picked ? 0.6 : 0.1} r={big ? 0.9 : 1.15} fill={IRIS} /><circle cx={x - 0.9} cy="-0.5" r="0.35" fill="#fff" /></g>
    );
  };
  const eyes = laugh
    ? <path d="M-5.8 -1.4 L-2.6 0 L-5.8 1.4 M4.8 -1.4 L1.6 0 L4.8 1.4" stroke={INK} strokeWidth="1.1" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    : state === 'happy'
      ? <path d="M-6 0.8 Q-3.8 -1.8 -1.6 0.8 M1 0.8 Q3.2 -1.8 5.4 0.8" stroke={INK} strokeWidth="1.1" fill="none" strokeLinecap="round" />
      : <>{eye(-3.8, false)}{eye(2.8, face === 1)}</>;
  const mouth = laugh
    ? <><path d="M-4.6 -29.6 Q-0.4 -22.6 4 -29.6 Q-0.4 -27.8 -4.6 -29.6 Z" fill={MOUTH} /><path d="M-3.8 -29.2 Q-0.4 -27.9 3.2 -29.2" stroke="#f4f1e6" strokeWidth="0.8" fill="none" /></>
    : state === 'happy'
      ? <path d="M-3.6 -28.8 Q-0.4 -26 3 -28.8" stroke={INK} strokeWidth="1" fill="none" strokeLinecap="round" />
      : picked
        ? <path d="M-5 -29.8 Q-0.4 -26.4 4.6 -30.2 M4.6 -30.2 L5.4 -31" stroke={INK} strokeWidth="1.1" fill="none" strokeLinecap="round" />
        : face === 2 ? <path d="M-2.4 -28.4 Q-0.4 -27.6 1.8 -28.4" stroke={INK} strokeWidth="0.9" fill="none" strokeLinecap="round" />
          : face === 3 ? <ellipse cx="-0.4" cy="-28" rx="1.6" ry="2" fill={MOUTH} />
            : face === 6 ? <><path d={GRIN} fill={MOUTH} /><rect x="-2.3" y="-29.4" width="1.9" height="2.6" rx="0.4" fill="#fbf8ee" /><rect x="-0.2" y="-29.4" width="1.9" height="2.6" rx="0.4" fill="#fbf8ee" /></>
              : <><path d={GRIN} fill={MOUTH} /><path d="M-3.8 -29.3 Q-0.4 -28.4 3.2 -29.3" stroke="#f4f1e6" strokeWidth="0.6" fill="none" />{face === 4 && <ellipse cx="0.4" cy="-27.4" rx="1.6" ry="1.3" fill="#e8788a" />}</>;
  const brow = picked && !laugh ? -1 : 0;
  return (
    <g>
      {/* long hair streaming behind, swaying */}
      <g transform="translate(-1 -40)"><g style={anim(calm, 'bt-hair 3s ease-in-out infinite')}>
        <path d={HAIR} fill="#8e98ad" />
        <path d={HAIR} fill={`url(#${u}shade)`} />
        <path d="M2 -4 C8 4 10 18 14 30 M5 -2 C12 8 14 22 20 36 M0 4 C2 14 4 24 6 34" stroke="#c9d1de" strokeWidth="0.6" fill="none" opacity="0.7" />
      </g></g>
      {leg(4, 0.5)}
      {leg(-2, 0)}
      <path d={LOIN} fill="#463652" />
      <path d={LOIN} fill={`url(#${u}shade)`} />
      {/* gaunt body: shading and ribs */}
      <path d={TORSO} fill={GHOST} />
      <path d={TORSO} fill={`url(#${u}shade)`} />
      <path d="M-4 -17 Q-1 -15.6 2 -17 M-4.4 -14 Q-1 -12.4 2.4 -14 M-4.4 -11 Q-1 -9.6 2.4 -11" stroke={GHOST_DD} strokeWidth="0.6" fill="none" opacity="0.8" />
      {/* far arm: a long finger at his chin, or thrown up laughing */}
      <path d={laugh ? 'M4.6 -20 Q10.6 -32 8.6 -52' : 'M4.6 -20 L8.4 -12.4 L4.4 -24.6'} stroke={GHOST_D} strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      {!laugh && <path d="M4.4 -24.6 L3 -28.6" stroke={GHOST_D} strokeWidth="1" strokeLinecap="round" />}
      <path d="M-2.4 -22.6 L1.4 -22.6 L1 -26.4 L-2 -26.4 Z" fill={GHOST_D} />
      {/* head */}
      <path d={EARS} fill={GHOST_D} />
      <path d={BHEAD} fill={GHOST} />
      <path d={BHEAD} fill={`url(#${u}shade)`} />
      <path d="M-6.6 -31.4 Q-5 -28.6 -3.2 -28.4 M5.6 -31.4 Q4 -28.6 2.2 -28.4" stroke={GHOST_DD} strokeWidth="0.7" fill="none" />
      <path d={`M-6.4 ${-38.6 + brow} Q-3.6 ${-40.4 + brow} -1.6 ${-38.4 + brow} M0.6 ${-38.4 + brow} Q2.8 ${-40.4 + brow} 5.4 ${-38.8 + brow}`} stroke={GHOST_DD} strokeWidth="0.9" fill="none" strokeLinecap="round" />
      <g transform="translate(0 -35.4)"><g style={laugh || state === 'happy' ? undefined : anim(calm, 'bt-blink 4.6s ease-in-out infinite')}>{eyes}</g></g>
      <path d="M-0.6 -34 L-1.6 -31 L-0.2 -30.6" stroke={GHOST_DD} strokeWidth="0.7" fill="none" />
      {mouth}
      {face === 5 && <path d="M-5.2 -30.6 Q-3 -32.2 -0.4 -30.8 Q2.2 -32.2 4.6 -30.6 M-5.2 -30.6 Q-6.6 -30.4 -6.4 -31.8 M4.6 -30.6 Q6 -30.4 5.8 -31.8" stroke="#4a5266" strokeWidth="1.2" fill="none" strokeLinecap="round" />}
      {face === 8 && <g fill="#ff9db3" opacity="0.6"><circle cx="-5.6" cy="-30.8" r="1.6" /><circle cx="4.6" cy="-30.8" r="1.6" /></g>}
      {face === 9 && <g transform="translate(-0.4 -45.6)"><path d="M-5 0 L-5.6 -4.4 L-2.8 -2.4 L-0.4 -6.4 L2 -2.4 L4.8 -4.4 L4.2 0 Z" fill={GOLD} /></g>}
      {/* near arm: resting on his knee, or thrown up laughing */}
      <path d={laugh ? 'M-5.6 -20 Q-11.6 -32 -9.6 -52' : 'M-5.6 -20 Q-9.4 -12 -7.6 -4.4 L-5.6 1.4'} stroke={GHOST} strokeWidth="2.3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      {!laugh && <path d="M-5.6 1.4 L-4.4 4.2 M-5.6 1.4 L-6.4 4.4 M-5.6 1.4 L-3 3" stroke={GHOST_D} strokeWidth="0.7" strokeLinecap="round" />}
    </g>
  );
}

// =========================================================
// The characters, sparkles and the speech bubble
// =========================================================
function characters(o: CharOpts & { bubble?: string }) {
  const { look, mood, calm, reading, picked } = o;
  const face = Math.floor(look.face ?? 0);
  // Betaal leans in while you read, sits back pleased when you're right
  const lean = mood === 'right' ? 'rotate(4deg)' : reading ? 'translate(1px,-2px) rotate(-5deg) scale(1.06)' : picked ? 'rotate(-3deg)' : 'none';
  const rider = mood === 'wrong' ? null : (
    <g transform={`translate(${RIDE.x} ${RIDE.y})`}><g style={anim(calm, `bt-bob ${mood === 'right' ? 2.6 : 1.8}s ease-in-out infinite`)}>
      <g style={{ transform: lean, transition: 'transform .8s ease' }}><g transform={`scale(${BS})`}>
        {betaal(o.u, { face, state: mood === 'right' ? 'happy' : 'ride', picked, calm })}
      </g></g>
    </g></g>
  );
  const lines = o.bubble ? bubbleLines(o.bubble) : [];
  const head = { x: VX + RIDE.x - 0.5, y: GY + RIDE.y - 35.4 * BS };
  return (
    <>
      {vikram(o, rider)}
      {mood === 'right' && SPARKS.map(([dx, dy], i) => (
        <g key={i} transform={`translate(${head.x + dx} ${head.y + dy})`}>
          <path d="M0 -5 L1.5 -1.5 L5 0 L1.5 1.5 L0 5 L-1.5 1.5 L-5 0 L-1.5 -1.5 Z" fill="#ffe27a" style={calm ? undefined : { transformBox: 'fill-box', transformOrigin: 'center', animation: `bt-spark 1.4s ease-out ${i * 0.17}s infinite` }} />
        </g>
      ))}
      {lines.length > 0 && speechBubble(lines, mood === 'wrong' ? { x: 252, y: 140 } : { x: head.x, y: head.y - 16 }, calm, o.bubble ?? '')}
    </>
  );
}

/** Betaal's speech bubble: painted paper, up to 3 lines, its tail pointing at him. */
function speechBubble(lines: string[], to: { x: number; y: number }, calm: boolean, key: string) {
  const w = Math.min(200, Math.max(64, Math.max(...lines.map((l) => l.length)) * 6.2 + 20));
  const h = lines.length * 13 + 12;
  const x0 = 148, y0 = 96 - h;
  const ax = Math.max(x0 + 14, Math.min(x0 + w - 28, to.x - 8));
  return (
    <g key={key} style={anim(calm, 'bt-pop .45s ease-out both')}>
      <rect x={x0 + 2} y={y0 + 2.5} width={w} height={h} rx="9" fill="#000" opacity="0.25" />
      <path d={`M${ax} ${y0 + h - 1} L${to.x} ${to.y} L${ax + 14} ${y0 + h - 1} Z`} fill={PAPER} stroke={PAPER_INK} strokeWidth="1" strokeLinejoin="round" />
      <rect x={x0} y={y0} width={w} height={h} rx="9" fill={PAPER} stroke={PAPER_INK} strokeWidth="1" />
      <path d={`M${ax + 0.8} ${y0 + h - 0.6} L${ax + 13.2} ${y0 + h - 0.6}`} stroke={PAPER} strokeWidth="2.2" />
      <text x={x0 + 10} y={y0 + 17} fontSize="11" fontWeight="600" fill={PAPER_INK}>
        {lines.map((l, i) => <tspan key={i} x={x0 + 10} dy={i ? 13 : 0}>{l}</tspan>)}
      </text>
    </g>
  );
}
/** Betaal laughing his way back to the banyan, drawn with the tree so he hangs right on his branch. */
function hangGroup(o: CharOpts) {
  const { u, look, calm } = o;
  const face = Math.floor(look.face ?? 0);
  const start = { x: VX + RIDE.x, y: GY + RIDE.y };
  const ha = { fontSize: 13, fontWeight: 800, fill: RIM, stroke: '#1a1230', strokeWidth: 2.4, paintOrder: 'stroke' } as const;
  return (
    <>
      <g transform={`translate(${start.x} ${start.y})`}>
        <g transform={calm ? `translate(${HANG.dx} ${HANG.dy}) rotate(180)` : undefined} style={anim(calm, 'bt-fly 1.6s ease-in-out forwards')}>
          {/* hanging by his feet: the swing pivots where his feet hook the branch */}
          <g transform={`translate(0 ${FEET * BS})`}><g style={anim(calm, 'bt-swing 2.4s ease-in-out 1.6s infinite')}><g transform={`translate(0 ${-FEET * BS}) scale(${BS})`}>
            {betaal(u, { face, state: 'laugh', picked: false, calm, hanging: true })}
          </g></g></g>
        </g>
      </g>
      {calm
        ? <text x="276" y="178" {...ha}>ha ha ha!</text>
        : <>
          <text x="196" y="118" {...ha} style={{ animation: 'bt-ha 1.4s ease-out 0.2s 2 both' }}>ha</text>
          <text x="232" y="96" {...ha} style={{ animation: 'bt-ha 1.4s ease-out 0.6s 2 both' }}>ha</text>
          <text x="272" y="112" {...ha} style={{ animation: 'bt-ha 1.4s ease-out 1s 2 both' }}>ha!</text>
        </>}
    </>
  );
}

let sceneCount = 0;

export function BetaalScene({ mood, still = false, look = {}, bubble, reading = false, picked = false }: {
  mood: SceneMood; still?: boolean; look?: SceneLook;
  /** Short text Betaal says in his speech bubble (wraps over up to 3 lines); empty hides it. */
  bubble?: string;
  /** True while the player reads the riddle; picked: an answer is chosen (Betaal grins, no hint). */
  reading?: boolean; picked?: boolean;
}) {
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
  // ids for gradients, unique per scene on the page
  const [u] = useState(() => `bts${++sceneCount}`);
  const [reduce] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const calm = still || reduce;
  const o = { u, look, mood, calm, reading, picked };

  return (
    <div ref={box} className={`bt-root relative w-full overflow-hidden rounded-3xl ${still ? 'bt-still' : ''}`} style={{ aspectRatio: '4 / 3', perspective: 600 }}>
      <style>{CSS}</style>
      <svg viewBox="0 0 400 300" className="absolute inset-0 w-full h-full" role="img" aria-label="King Vikram walks a moonlit forest path with Betaal on his shoulder">
        <defs>
          <linearGradient id={`${u}sky`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0b1030" /><stop offset="0.7" stopColor="#24306a" /><stop offset="1" stopColor="#3b3f7a" /></linearGradient>
          <radialGradient id={`${u}moon`}><stop offset="0" stopColor="#fff8dc" /><stop offset="0.55" stopColor="#ffeab0" /><stop offset="1" stopColor="#ffeab0" stopOpacity="0" /></radialGradient>
          <linearGradient id={`${u}path`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6d5a8a" /><stop offset="1" stopColor="#a58e6e" /></linearGradient>
          {/* the painted shading band: the side away from the moon steps into shadow */}
          <linearGradient id={`${u}shade`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#000" stopOpacity="0" /><stop offset="0.5" stopColor="#000" stopOpacity="0" /><stop offset="0.66" stopColor="#000" stopOpacity="0.2" /><stop offset="1" stopColor="#000" stopOpacity="0.32" /></linearGradient>
        </defs>
        <rect width="400" height="300" fill={`url(#${u}sky)`} />
        <g style={layer(3)}>
          {STARS.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#fff" style={anim(calm, `bt-twinkle ${2 + s.d}s ease-in-out ${s.d}s infinite`)} />)}
          <circle cx="80" cy="62" r="46" fill={`url(#${u}moon)`} opacity="0.55" />
          <circle cx="80" cy="62" r="22" fill="#fff6d5" />
        </g>
        <g style={layer(6)}>
          <path d="M0 190 Q60 150 120 175 T240 165 T400 170 V300 H0 Z" fill="#1b2350" />
        </g>
        {/* the old banyan tree, with hanging roots and Betaal's branch */}
        <g style={layer(10)}>
          <path d="M300 230 C296 190 290 150 300 120 L318 120 C326 150 322 190 326 230 Z" fill="#2a1d2e" />
          <ellipse cx="310" cy="105" rx="90" ry="46" fill="#163028" />
          <ellipse cx="270" cy="95" rx="50" ry="30" fill="#1c3a30" />
          <ellipse cx="350" cy="92" rx="48" ry="30" fill="#1a362d" />
          {[226, 240, 284, 340, 356, 372, 384].map((x, i) => <path key={x} d={`M${x} ${110 + (i % 3) * 4} Q${x + 3} ${160 + i * 3} ${x - 1} ${200 + (i % 2) * 14}`} stroke="#3a2a33" strokeWidth="1.6" fill="none" />)}
          <path d="M304 146 C288 138 268 134 240 132" stroke="#2a1d2e" strokeWidth="7" strokeLinecap="round" fill="none" />
          <path d="M246 132.2 C236 131.8 230 130 222 126" stroke="#2a1d2e" strokeWidth="3" strokeLinecap="round" fill="none" />
          {mood === 'wrong' && hangGroup(o)}
        </g>
        <g style={layer(14)}>
          <path d="M150 300 C170 260 200 235 250 228 L270 232 C230 245 210 270 220 300 Z" fill={`url(#${u}path)`} opacity="0.85" />
          <path d="M0 250 Q80 235 160 250 T400 245 V300 H0 Z" fill="#12183a" />
          {FIREFLIES.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.8" fill="#f7ff8a" style={anim(calm, `bt-twinkle ${1.5 + i * 0.3}s ease-in-out ${i * 0.4}s infinite`)} />)}
        </g>
        <g style={layer(18)}>{characters({ ...o, bubble })}</g>
      </svg>
    </div>
  );
}
