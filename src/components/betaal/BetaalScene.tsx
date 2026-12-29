/**
 * Vikram aur Betaal — the night scene: a moonlit forest path and the old banyan
 * (Betaal's Tree), painted in an Indian storybook style made for adults. No
 * cremation ground, nothing gory: Betaal is eerie and cheeky, not frightening.
 *
 * mood: 'walk'  — Vikram walks the path with Betaal riding on his shoulder,
 *                 Betaal asks the riddle in his speech bubble;
 *       'right' — Betaal settles happily, sparkles around him;
 *       'wrong' — Betaal laughs, flies back to the banyan and hangs upside down
 *                 from his branch, and Vikram turns and walks back for him.
 * reading: the player is reading the riddle (Betaal leans in, the camera pushes in slowly).
 * picked:  the player has picked an answer (Betaal grins; it never hints which one is right).
 *
 * Six depth layers (sky, far hills, forest, banyan, ground, characters) shift a
 * little with the phone's tilt or the mouse, for a 2.5D feel. Each layer is its
 * own SVG on its own GPU layer: textures and soft filters sit only on layers
 * that never animate, so cheap phones only repaint the small moving parts.
 *
 * Rule kept everywhere: an SVG transform attribute and a CSS animation (or
 * transition) never sit on the same element. Positions go on an outer <g>,
 * movement on an inner <g>, because a CSS transform replaces the attribute.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { askMotionPermission, motionNeedsPermission } from '../../lib/threeD';

export type SceneMood = 'walk' | 'right' | 'wrong';

/**
 * Vikram's lantern and robe colours and Betaal's face (0 to 9), from the puzzle path's looks.
 * The extras (all optional, 0 to 9 unless said; leaving them out keeps today's look):
 * robePattern, crown and sword for Vikram, cape (a colour), and outfit for Betaal.
 */
export interface SceneLook {
  lantern?: string; robe?: string; face?: number;
  robePattern?: number; crown?: number; sword?: number; cape?: string; outfit?: number;
}
/** Betaal's Tree: what hangs on the banyan (up to 12 lanterns, 8 bells and 8 ribbons). */
export interface SceneTree { lanterns: number; bells: number; ribbons: number }

/** English names of the look extras, in id order (0 to 9), for pickers. */
export const LOOK_EXTRAS = {
  robePattern: ['Plain', 'Stripes', 'Checks', 'Paisley dots', 'Temple border', 'Chevrons', 'Stars', 'Leaves', 'Waves', 'Royal brocade'],
  crown: ['Royal mukut', 'Three points', 'Turban with plume', 'Temple tiers', 'Sun rays', 'Peacock feather', 'Jewelled circlet', 'Domed crown', 'Lotus crown', 'Star crown'],
  sword: ['Gold talwar', 'Khanda', 'Pata', 'Firangi', 'Silver talwar', 'Ruby talwar', 'Jade talwar', 'Shamsher', 'Tasselled khanda', 'Royal jewelled sword'],
  outfit: ['None', 'Shawl', 'Marigold garland', 'Turban', 'Earrings', 'Necklace', 'Scarf', 'Crown of leaves', 'Bell anklets', 'Starry cloak'],
};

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

const STARS = Array.from({ length: 40 }, (_, i) => ({ x: (i * 97 + 13) % 420 - 10, y: (i * 53) % 130 - 6, r: 0.5 + ((i * 7) % 3) * 0.4, d: (i % 5) * 0.6 }));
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
  @keyframes bt-mist { 0% { transform: translateX(-4%) } 100% { transform: translateX(4%) } }
  @keyframes bt-pop { 0% { opacity: 0; transform: translateY(5px) } 100% { opacity: 1; transform: translateY(0) } }
  .bt-still * { animation: none !important; transition: none !important }
  .bt-paused * { animation-play-state: paused !important }
  .bt-paused .bt-keep { animation-play-state: running !important }
  @media (prefers-reduced-motion: reduce) { .bt-root * { animation: none !important } }
`;

/** Props shared by every layer's <svg>: all six use the same 400 × 300 picture space. */
const SVG = { viewBox: '0 0 400 300', preserveAspectRatio: 'xMidYMid slice', className: 'absolute inset-0 w-full h-full', style: { overflow: 'visible' }, 'aria-hidden': true } as const;

// =====================================================================
// Layer 1: sky, stars and the moon (the key light), with shared textures
// =====================================================================
function skyLayer(u: string, calm: boolean) {
  return (
    <svg {...SVG}>
      <defs>
        <linearGradient id={`${u}sky`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#090d2a" /><stop offset="0.65" stopColor="#1f2a62" /><stop offset="1" stopColor="#3a3f7a" /></linearGradient>
        {/* glow sprites (bloom look) */}
        <radialGradient id={`${u}halo`}><stop offset="0" stopColor="#fff6d8" stopOpacity="0.6" /><stop offset="0.22" stopColor="#ffeab0" stopOpacity="0.25" /><stop offset="1" stopColor="#ffeab0" stopOpacity="0" /></radialGradient>
        <radialGradient id={`${u}moon`} cx="0.4" cy="0.38"><stop offset="0" stopColor="#fffdf2" /><stop offset="0.7" stopColor="#f8ecc4" /><stop offset="1" stopColor="#ecd9a0" /></radialGradient>
        <linearGradient id={`${u}cloud`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#b8c2f0" stopOpacity="0" /><stop offset="0.5" stopColor="#b8c2f0" stopOpacity="0.4" /><stop offset="1" stopColor="#b8c2f0" stopOpacity="0" /></linearGradient>
        <linearGradient id={`${u}beam`} x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stopColor="#e8eeff" stopOpacity="0.12" /><stop offset="1" stopColor="#e8eeff" stopOpacity="0" /></linearGradient>
        <radialGradient id={`${u}ao`}><stop offset="0" stopColor="#000" stopOpacity="0.6" /><stop offset="0.6" stopColor="#000" stopOpacity="0.25" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
        <radialGradient id={`${u}ghost`}><stop offset="0" stopColor="#c4f4ff" stopOpacity="0.4" /><stop offset="1" stopColor="#c4f4ff" stopOpacity="0" /></radialGradient>
        <radialGradient id={`${u}warm`}><stop offset="0" stopColor="#ffd77a" stopOpacity="0.5" /><stop offset="1" stopColor="#ffd77a" stopOpacity="0" /></radialGradient>
        <radialGradient id={`${u}ff`}><stop offset="0" stopColor="#f6ff9a" stopOpacity="0.75" /><stop offset="1" stopColor="#f6ff9a" stopOpacity="0" /></radialGradient>
        <radialGradient id={`${u}tlamp`}><stop offset="0" stopColor="#ffc860" stopOpacity="0.65" /><stop offset="1" stopColor="#ffc860" stopOpacity="0" /></radialGradient>
        <linearGradient id={`${u}moonlit`} x1="0" y1="0" x2="1" y2="0.3"><stop offset="0" stopColor="#8a9ad8" stopOpacity="0.14" /><stop offset="0.6" stopColor="#8a9ad8" stopOpacity="0" /></linearGradient>
        <linearGradient id={`${u}path`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5a4f78" /><stop offset="1" stopColor="#b29a78" /></linearGradient>
        {/* the painted shading band: a hard step into shadow on the side away from the moon */}
        <linearGradient id={`${u}shade`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#000" stopOpacity="0" /><stop offset="0.5" stopColor="#000" stopOpacity="0" /><stop offset="0.66" stopColor="#000" stopOpacity="0.2" /><stop offset="1" stopColor="#000" stopOpacity="0.32" /></linearGradient>
        {/* the texture set, drawn in code; used only on shapes that never move */}
        <pattern id={`${u}leaf`} width="12" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(-18)">
          <ellipse cx="3" cy="3" rx="3" ry="1.3" fill="#3d6a3c" opacity="0.55" /><ellipse cx="9" cy="7" rx="2.6" ry="1.1" fill="#0b1a12" opacity="0.5" /><ellipse cx="8" cy="2" rx="1.8" ry="0.8" fill="#5c8a4a" opacity="0.35" />
        </pattern>
        <pattern id={`${u}bark`} width="7" height="16" patternUnits="userSpaceOnUse">
          <path d="M1 0 Q3 4 1.5 8 T1 16" stroke="#160d13" strokeWidth="0.9" fill="none" opacity="0.7" /><path d="M4.6 0 Q6 5 4.4 9 T5 16" stroke="#6a5460" strokeWidth="0.6" fill="none" opacity="0.5" />
        </pattern>
        <pattern id={`${u}stone`} width="18" height="9" patternUnits="userSpaceOnUse">
          <g fill="#e2d0aa" fillOpacity="0.22" stroke="#2e2226" strokeOpacity="0.35" strokeWidth="0.5">
            <rect x="1" y="1" width="8" height="3.4" rx="1.6" /><rect x="10" y="1.6" width="6.5" height="3" rx="1.4" /><rect x="5" y="5.4" width="7.4" height="3" rx="1.4" /><rect x="13.4" y="5.6" width="4" height="2.8" rx="1.2" />
          </g>
        </pattern>
        <pattern id={`${u}cloth`} width="3" height="3" patternUnits="userSpaceOnUse"><path d="M0 3 L3 0" stroke="#fff" strokeWidth="0.5" opacity="0.3" /></pattern>
        <filter id={`${u}soft`} x="-5%" y="-20%" width="110%" height="140%"><feGaussianBlur stdDeviation="1.4" /></filter>
        <filter id={`${u}edge`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.2" /></filter>
        {/* painted mottling for bark and earth */}
        <filter id={`${u}mottle`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.035 0.12" numOctaves="2" seed="3" result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.6 0 0 0 -0.75" result="d" />
          <feComposite in="d" in2="SourceGraphic" operator="in" result="m" />
          <feMerge><feMergeNode in="SourceGraphic" /><feMergeNode in="m" /></feMerge>
        </filter>
      </defs>
      <rect x="-40" y="-40" width="480" height="380" fill={`url(#${u}sky)`} />
      {STARS.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#fff" style={anim(calm, `bt-twinkle ${2 + s.d}s ease-in-out ${s.d}s infinite`)} />)}
      <circle cx="78" cy="58" r="92" fill={`url(#${u}halo)`} />
      <circle cx="78" cy="58" r="19" fill={`url(#${u}moon)`} />
      <g fill="#c8b480" opacity="0.16"><circle cx="72" cy="52" r="4" /><circle cx="84" cy="63" r="3" /><circle cx="70" cy="66" r="2" /><circle cx="88" cy="50" r="1.6" /></g>
      <path d="M86 41 A19 19 0 0 1 86 75 A22 22 0 0 0 86 41 Z" fill="#a89060" opacity="0.18" />
      <ellipse cx="112" cy="80" rx="72" ry="5" fill={`url(#${u}cloud)`} />
      <ellipse cx="44" cy="94" rx="52" ry="4" fill={`url(#${u}cloud)`} />
      <ellipse cx="300" cy="30" rx="80" ry="4" fill={`url(#${u}cloud)`} opacity="0.6" />
    </svg>
  );
}

// =========================================================
// Layer 2: far hills, pre-softened (depth of field look)
// =========================================================
function hillsLayer(u: string) {
  return (
    <svg {...SVG}>
      <g filter={`url(#${u}soft)`}>
        <path d="M-40 196 Q20 160 80 176 Q130 150 190 172 Q250 156 300 170 Q360 150 440 172 V320 H-40 Z" fill="#2e3a78" />
        {/* a small hill temple, one lamp lit */}
        <path d="M122 168 L122 160 L125 160 L126.5 152 L128.5 146 L130.5 152 L132 160 L135 160 L135 168 Z M128.5 146 L128.5 141 L132 142.5 L128.5 144 Z" fill="#232c66" />
        <circle cx="128.5" cy="163" r="0.9" fill="#ffcf6b" />
        <path d="M-40 212 Q40 186 120 200 Q190 184 260 198 Q340 182 440 196 V320 H-40 Z" fill="#222c62" />
      </g>
    </svg>
  );
}

// =========================================================
// Layer 3: the forest edge and a faint moonbeam
// =========================================================
const TREELINE = (() => {
  let d = 'M-40 240 L-40 206';
  for (let i = 0, x = -40; x < 440; i++) {
    const w = 18 + ((i * 7) % 12), h = 14 + ((i * 11) % 16);
    d += ` Q${x + w / 2} ${206 - h * 1.6} ${x + w} ${206 - ((i * 5) % 6)}`;
    x += w;
  }
  return d + ' L460 340 L-40 340 Z';
})();
function forestLayer(u: string) {
  return (
    <svg {...SVG}>
      <path d={TREELINE} fill="#18214e" />
      <path d={TREELINE} fill={`url(#${u}leaf)`} opacity="0.5" />
      <path d="M-40 226 Q100 214 220 224 T440 220 V340 H-40 Z" fill="#141b44" />
      <path d="M52 64 L104 52 L300 300 L160 300 Z" fill={`url(#${u}beam)`} />
    </svg>
  );
}

// =========================================================
// Layer 4: the banyan, Betaal's Tree
// =========================================================
const TRUNK = 'M282 244 C292 222 296 192 294 152 C293 132 297 118 303 110 L323 110 C329 122 331 140 329 160 C327 196 333 224 348 244 Z';
const CANOPY: [number, number, number, number, string][] = [
  [312, 96, 100, 52, '#10251c'], [246, 104, 50, 30, '#14301f'], [376, 100, 46, 32, '#122a1e'], [292, 74, 60, 34, '#183a28'],
  [350, 70, 46, 28, '#1a3d2b'], [256, 82, 38, 24, '#1c4230'], [322, 112, 66, 22, '#15321f'], [226, 120, 28, 15, '#173524'],
];
const ROOTS: [number, number, number][] = [[222, 128, 236], [236, 132, 240], [286, 136, 238], [344, 132, 236], [360, 128, 200], [376, 124, 238], [392, 118, 190]];
const TREE_LANTERNS = [[216, 126, 9], [232, 134, 13], [246, 138, 8], [284, 140, 12], [338, 144, 9], [352, 143, 14], [366, 141, 9], [380, 136, 13], [394, 128, 8], [322, 146, 12], [228, 108, 8], [392, 112, 9]];
const TREE_BELLS = [[224, 128, 5], [240, 137, 6], [292, 141, 5], [330, 146, 6], [344, 144, 5], [372, 139, 6], [386, 132, 5], [300, 142, 7]];
const RIBBON_COLOURS = ['#d12a2a', '#f2c12e', '#e8781e', '#f4f1e6', '#e05a9a', '#3fa65a', '#3a6ad8', '#ff9a3a'];

function treeLayer(u: string, tree?: SceneTree) {
  const n = (v: number | undefined, max: number) => Math.max(0, Math.min(max, Math.floor(v ?? 0)));
  const lanterns = n(tree?.lanterns, 12), bells = n(tree?.bells, 8), ribbons = n(tree?.ribbons, 8);
  return (
    <svg {...SVG}>
      {/* darkening where the roots meet the ground (ambient occlusion look) */}
      <ellipse cx="314" cy="244" rx="58" ry="9" fill={`url(#${u}ao)`} />
      {ROOTS.map(([x, top, bottom]) => <path key={x} d={`M${x} ${top} Q${x + 4} ${(top + bottom) / 2} ${x - 1} ${bottom}`} stroke="#3e2e36" strokeWidth="1.5" fill="none" />)}
      <g filter={`url(#${u}mottle)`}>
        <path d={TRUNK} fill="#3a2a32" />
        <path d={TRUNK} fill={`url(#${u}bark)`} />
        <path d="M290 236 C282 242 272 246 262 248 Q278 250 294 246 Z M336 236 C344 242 356 246 366 248 Q350 250 332 246 Z M310 240 C312 246 314 248 318 250 L304 250 C306 246 307 243 306 240 Z" fill="#33242c" />
      </g>
      <path d={TRUNK} fill={`url(#${u}shade)`} />
      <path d="M294 152 C296 192 292 222 282 244" stroke={RIM} strokeOpacity="0.35" strokeWidth="1.4" fill="none" />
      {/* the canopy, with moonlit leaf edges glowing through (a soft lit fringe) */}
      {CANOPY.map(([cx, cy, rx, ry, f], i) => (
        <g key={i}>
          <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={f} />
          <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={`url(#${u}leaf)`} />
          <path d={`M${cx - rx + 1} ${cy + 3} A${rx} ${ry} 0 0 1 ${cx + 6} ${cy - ry + 0.6}`} stroke="#b9e8a0" strokeOpacity="0.3" strokeWidth="1.8" fill="none" strokeLinecap="round" filter={`url(#${u}edge)`} />
        </g>
      ))}
      {/* Betaal's branch */}
      <path d="M304 146 C288 138 268 134 240 132" stroke="#33242c" strokeWidth="7" strokeLinecap="round" fill="none" />
      <path d="M246 132.2 C236 131.8 230 130 222 126" stroke="#33242c" strokeWidth="3" strokeLinecap="round" fill="none" />
      <path d="M300 141.6 C286 135 266 131 242 129.4" stroke={RIM} strokeOpacity="0.3" strokeWidth="1" fill="none" />
      <path d="M302 112 C303 140 300 196 296 236 M316 116 C318 150 320 200 324 238" stroke="#4a3840" strokeWidth="1.2" fill="none" />
      {/* Betaal's Tree: wish ribbons tied round the trunk, lanterns and bells in the branches */}
      {RIBBON_COLOURS.slice(0, ribbons).map((c, i) => {
        const y = 152 + i * 8, l = 294.5, r = 329;
        const band = `M${l} ${y} Q311 ${y + 3.4} ${r} ${y - 0.6} L${r} ${y + 1.8} Q311 ${y + 5.8} ${l} ${y + 2.4} Z`;
        return (
          <g key={c}>
            <path d={band} fill={c} /><path d={band} fill={`url(#${u}cloth)`} />
            <path d={i % 2 ? `M${l + 3} ${y + 2} q-4 5 -2 11` : `M${r - 3} ${y + 1.6} q4 5 2 11`} stroke={c} strokeWidth="1.4" fill="none" strokeLinecap="round" />
          </g>
        );
      })}
      {TREE_LANTERNS.slice(0, lanterns).map(([x, y, len]) => (
        <g key={`l${x}`} transform={`translate(${x} ${y})`}>
          <line x1="0" y1="0" x2="0" y2={len} stroke="#2a1d24" strokeWidth="0.6" />
          <circle cy={len + 3} r="9" fill={`url(#${u}tlamp)`} />
          <path d={`M-1.8 ${len} h3.6 l-0.6 1 h-2.4 Z`} fill={GOLD_D} />
          <rect x="-1.9" y={len + 1} width="3.8" height="4.6" rx="1.2" fill="#ffbf5a" />
          <rect x="-1.9" y={len + 5.4} width="3.8" height="0.8" fill={GOLD_D} />
        </g>
      ))}
      {TREE_BELLS.slice(0, bells).map(([x, y, len]) => (
        <g key={`b${x}`} transform={`translate(${x} ${y})`}>
          <line x1="0" y1="0" x2="0" y2={len} stroke="#2a1d24" strokeWidth="0.5" />
          <path d={`M-2 ${len + 3.2} Q-2 ${len} 0 ${len} Q2 ${len} 2 ${len + 3.2} L2.6 ${len + 4} L-2.6 ${len + 4} Z`} fill={GOLD} />
          <path d={`M-1.2 ${len + 3} Q-1.2 ${len + 0.8} 0 ${len + 0.6}`} stroke="#fff3c0" strokeWidth="0.4" fill="none" />
          <circle cy={len + 4.5} r="0.7" fill={GOLD_D} />
        </g>
      ))}
    </svg>
  );
}

// =========================================================
// Layer 5: the ground and the path
// =========================================================
const GROUND = 'M-40 238 Q60 228 150 236 T300 238 T440 234 V340 H-40 Z';
const PATH = 'M80 320 C110 284 160 258 236 244 Q262 238 286 240 C256 252 236 276 242 320 Z';
const GRASS = [[20, 244], [60, 262], [120, 238], [200, 241], [268, 254], [330, 264], [372, 246], [100, 288], [300, 292], [40, 294], [250, 246]];
function groundLayer(u: string) {
  return (
    <svg {...SVG}>
      <g filter={`url(#${u}mottle)`}><path d={GROUND} fill="#1a2149" /></g>
      <path d={GROUND} fill={`url(#${u}moonlit)`} />
      <path d="M-40 240 Q60 230 150 238 T300 240 T440 236" stroke="#05081c" strokeOpacity="0.5" strokeWidth="6" fill="none" filter={`url(#${u}edge)`} />
      <path d={PATH} fill={`url(#${u}path)`} />
      <path d={PATH} fill={`url(#${u}stone)`} />
      <path d={PATH} fill="none" stroke="#06081a" strokeOpacity="0.4" strokeWidth="3" filter={`url(#${u}edge)`} />
      <path d="M84 316 C112 282 160 259 234 245.4" stroke={RIM} strokeOpacity="0.22" strokeWidth="1.2" fill="none" />
      {/* two rocks, each with its contact shadow */}
      {[[58, 272, 1], [354, 278, 1.3]].map(([x, y, s]) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
          <ellipse cx="1" cy="1.5" rx="11" ry="2.6" fill={`url(#${u}ao)`} />
          <path d="M-8 1 C-9 -4 -4 -8 1 -7 C6 -7 9 -3 8 1 Z" fill="#34375a" />
          <path d="M-8 1 C-9 -4 -4 -8 1 -7 C6 -7 9 -3 8 1 Z" fill={`url(#${u}shade)`} />
          <path d="M-7.6 -1 C-8 -4 -4 -7 0 -6.6" stroke={RIM} strokeOpacity="0.4" strokeWidth="0.8" fill="none" />
        </g>
      ))}
      <g fill="#0e1430">
        {GRASS.map(([x, y]) => <path key={`${x}-${y}`} d={`M${x - 4} ${y} L${x - 2} ${y - 7} L${x} ${y} L${x + 1.5} ${y - 9} L${x + 3} ${y} L${x + 5} ${y - 6} L${x + 6} ${y} Z`} />)}
      </g>
    </svg>
  );
}

// =========================================================
// Vikram's crowns, swords and robe patterns (look extras)
// =========================================================
const CROWNS: { d: string; jy: number; fill?: string; extra?: ReactNode }[] = [
  { d: 'M-9 0 L-10 -6 L-6 -4 L-4 -12 L-1 -6 L1 -17 L3 -6 L6 -12 L7 -4 L10 -6 L9 0 Z', jy: -4 },
  { d: 'M-9 0 L-9 -9 L-5 -5 L0 -13 L5 -5 L9 -9 L9 0 Z', jy: -4 },
  {
    d: 'M-10 0 C-12 -8 -6 -13 0 -13 C6 -13 11 -9 10 0 Q0 2 -10 0 Z', jy: -6, fill: '#d9772a',
    extra: <><path d="M-9 -4 Q0 -10 9 -5 M-8 -8 Q0 -12 7 -9" stroke="#9a4a16" strokeWidth="0.8" fill="none" /><path d="M3 -12 C2 -20 8 -24 10 -22 C6 -20 5 -16 5 -12 Z" fill="#f2efe6" /></>,
  },
  { d: 'M-8 0 L-8 -5 L-6 -5 L-6 -10 L-4 -10 L-4 -15 L-2 -15 L0 -21 L2 -15 L4 -15 L4 -10 L6 -10 L6 -5 L8 -5 L8 0 Z', jy: -3 },
  {
    d: 'M-9 0 L-9 -5 Q0 -7 9 -5 L9 0 Z', jy: -2.6,
    extra: <>{[-150, -125, -100, -80, -55, -30].map((a) => { const r = (a * Math.PI) / 180; return <path key={a} d={`M${(6 * Math.cos(r)).toFixed(1)} ${(-6 + 6 * Math.sin(r)).toFixed(1)} L${(12 * Math.cos(r)).toFixed(1)} ${(-6 + 12 * Math.sin(r)).toFixed(1)}`} stroke={GOLD} strokeWidth="1.8" strokeLinecap="round" />; })}<circle cx="0" cy="-7" r="3.4" fill={GOLD} /><circle cx="0" cy="-7" r="2" fill="#f7d66a" /></>,
  },
  {
    d: 'M-9 0 L-8 -6 Q0 -9 8 -6 L9 0 Z', jy: -3,
    extra: <><path d="M-1 -7 C-1 -13 -3 -18 -6 -22" stroke="#2f7a5a" strokeWidth="1" fill="none" /><ellipse cx="-6.4" cy="-23" rx="2.6" ry="3.4" fill="#1f8a7a" transform="rotate(-25 -6.4 -23)" /><ellipse cx="-6.5" cy="-23" rx="1.4" ry="2" fill="#2a3fa8" transform="rotate(-25 -6.5 -23)" /><circle cx="-6.6" cy="-23" r="0.7" fill="#ffd23f" /></>,
  },
  { d: 'M-10 0 Q0 -3 10 0 L10 -3.4 Q0 -6.4 -10 -3.4 Z', jy: -5.6 },
  { d: 'M-9 0 L-9 -5 C-9 -14 9 -14 9 -5 L9 0 Z', jy: -5, extra: <><path d="M0 -12 L0 -17" stroke={GOLD} strokeWidth="1" /><circle cx="0" cy="-12.6" r="1.4" fill={GOLD} /></> },
  { d: 'M-9 0 C-11 -6 -8 -10 -5 -8 C-5 -13 -2 -15 0 -16 C2 -15 5 -13 5 -8 C8 -10 11 -6 9 0 Z', jy: -5, extra: <path d="M-5 -8 Q-3 -4 0 -2 Q3 -4 5 -8 M0 -16 L0 -6" stroke={GOLD_D} strokeWidth="0.6" fill="none" /> },
  {
    d: 'M-9 0 L-10 -8 L-6 -5 L-5 -14 L-2 -6 L0 -16 L2 -6 L5 -14 L6 -5 L10 -8 L9 0 Z', jy: -4,
    extra: <><circle cx="-5" cy="-12.4" r="0.9" fill="#5ab0ff" /><circle cx="5" cy="-12.4" r="0.9" fill="#5ab0ff" /><circle cx="0" cy="-14.2" r="1" fill="#ff5a7a" /></>,
  },
];
function crown(u: string, i: number) {
  const c = CROWNS[i] ?? CROWNS[0];
  return (
    <g transform="translate(-0.5 -116.5)">
      <path d={c.d} fill={RIM} opacity="0.7" transform="translate(-0.9 -0.4)" />
      <path d={c.d} fill={c.fill ?? GOLD} />
      {c.extra}
      <path d={c.d} fill={`url(#${u}shade)`} />
      <path d="M-9.4 -0.4 L9.4 -0.4" stroke={GOLD_D} strokeWidth="1.6" />
      <circle cx="0" cy={c.jy} r="1.6" fill="#c8203a" /><circle cx="-0.5" cy={c.jy - 0.5} r="0.5" fill="#ffd0d8" />
    </g>
  );
}

interface Sword { curve: number; w: number; scab: string; grip: string; hilt: string; guard: 'cross' | 'knuckle' | 'basket' | 'gauntlet'; pommel: 'disk' | 'dome' | 'ring'; gem?: string; tassel?: string }
const SWORDS: Sword[] = [
  { curve: 1, w: 3.6, scab: '#5a1a22', grip: '#2a1a14', hilt: GOLD, guard: 'knuckle', pommel: 'disk' },
  { curve: 0, w: 5, scab: '#1e1a22', grip: '#3a2a20', hilt: '#c9cfd8', guard: 'basket', pommel: 'dome' },
  { curve: 0, w: 4, scab: '#4a3020', grip: '#2a1a14', hilt: '#b8bec8', guard: 'gauntlet', pommel: 'ring' },
  { curve: 0, w: 3, scab: '#1f3a2a', grip: '#2a1a14', hilt: GOLD, guard: 'cross', pommel: 'dome' },
  { curve: 1, w: 3.6, scab: '#1c2a52', grip: '#1a1a24', hilt: '#d8dde6', guard: 'knuckle', pommel: 'disk' },
  { curve: 1, w: 3.6, scab: '#7a1420', grip: '#2a1a14', hilt: GOLD, guard: 'knuckle', pommel: 'disk', gem: '#e0203a' },
  { curve: 1, w: 3.6, scab: '#14302a', grip: '#2a1a14', hilt: '#5fb39a', guard: 'knuckle', pommel: 'disk', gem: '#9ff0d0' },
  { curve: 2, w: 3.2, scab: '#141018', grip: '#3a2a20', hilt: '#efe6d0', guard: 'cross', pommel: 'dome' },
  { curve: 0, w: 5, scab: '#2a1a22', grip: '#3a2a20', hilt: GOLD, guard: 'basket', pommel: 'dome', tassel: '#c8203a' },
  { curve: 1.2, w: 3.8, scab: '#3a1a5a', grip: '#2a1a14', hilt: GOLD, guard: 'knuckle', pommel: 'disk', gem: '#3a7aff', tassel: GOLD },
];
/** The sword in its scabbard, hilt forward, drawn round the belt point. */
function sword(i: number) {
  const s = SWORDS[i] ?? SWORDS[0];
  const cx = 9.5 + 5 * s.curve, cy = 14.5 - 4 * s.curve;
  return (
    <>
      <path d={`M-3 -1 Q${cx} ${cy} 22 30`} stroke={s.scab} strokeWidth={s.w} strokeLinecap="round" fill="none" />
      <path d={`M-2 -2.2 Q${cx + 0.6} ${cy - 1.4} 22.2 28.6`} stroke="#fff" strokeOpacity="0.2" strokeWidth="0.7" fill="none" />
      {i === 9 && <path d="M2 5 l2 -1.6 M9 13 l2 -1.6 M15 20.6 l2 -1.6" stroke={GOLD} strokeWidth="1.6" />}
      <circle cx="22" cy="30" r={s.curve === 0 ? s.w * 0.75 : s.w * 0.6} fill={GOLD} />
      <circle cx="-2.6" cy="-0.6" r={s.w * 0.62} fill={GOLD_D} />
      <path d="M-3.4 -1.6 L-10 -8.4" stroke={s.grip} strokeWidth="2.6" strokeLinecap="round" />
      {s.guard === 'gauntlet' && <path d="M-0.6 1.4 C-5.6 5 -14.4 -1.4 -14.2 -9 C-10.4 -12.6 -4 -8.4 -0.6 -3 Z" fill={s.hilt} />}
      {s.guard === 'basket' && <path d="M-6.4 2.4 Q-9.4 -5 -12.4 -9.4 L-9.6 -11.2 Q-4.4 -6.4 0.4 -5 Z" fill={s.hilt} opacity="0.9" />}
      {s.guard !== 'gauntlet' && <path d="M-6 1.6 L-0.4 -4.4" stroke={s.hilt} strokeWidth="2" strokeLinecap="round" />}
      {s.guard === 'knuckle' && <path d="M-1.4 -3.2 Q-3 -11 -10.6 -9.6" stroke={s.hilt} strokeWidth="1" fill="none" />}
      {s.pommel === 'disk' && <><ellipse cx="-11" cy="-9.4" rx="3" ry="1.4" transform="rotate(-45 -11 -9.4)" fill={s.hilt} /><path d="M-12 -10.4 L-13.4 -11.8" stroke={s.hilt} strokeWidth="1" /></>}
      {s.pommel === 'dome' && <circle cx="-11" cy="-9.4" r="2.1" fill={s.hilt} />}
      {s.pommel === 'ring' && <circle cx="-11.6" cy="-10" r="1.8" fill="none" stroke={s.hilt} strokeWidth="1" />}
      {s.gem && <circle cx="-11" cy="-9.4" r="1" fill={s.gem} />}
      {s.tassel && <><path d="M-11 -9.4 Q-13.6 -4 -12.4 1" stroke={s.tassel} strokeWidth="1.2" fill="none" /><path d="M-13.4 0 L-12.4 4.4 L-11.2 0 Z" fill={s.tassel} /></>}
    </>
  );
}

/** Small repeating motifs for Vikram's robe (1 to 9; 4 is a border only). */
function robePatterns(u: string) {
  const p = (id: number, w: number, h: number, body: ReactNode) => <pattern key={id} id={`${u}rp${id}`} width={w} height={h} patternUnits="userSpaceOnUse">{body}</pattern>;
  return [
    p(1, 5, 5, <rect width="1.4" height="5" fill={GOLD} opacity="0.55" />),
    p(2, 6, 6, <><rect x="3" y="3" width="3" height="3" fill="#000" opacity="0.14" /><path d="M0 0 H6 M0 0 V6" stroke={GOLD} strokeWidth="0.7" opacity="0.5" /></>),
    p(3, 7, 7, <><circle cx="2" cy="2" r="0.8" fill="#f4ead2" opacity="0.7" /><path d="M5 3.6 C6.4 4.4 6.2 6.4 5 6.6 C4 6.6 3.8 5.4 4.6 5 C5.2 4.6 5.2 4 5 3.6 Z" fill={GOLD} opacity="0.6" /></>),
    p(4, 6, 3.2, <path d="M0 3.2 L3 0 L6 3.2 Z" fill={GOLD} />),
    p(5, 6, 4, <path d="M0 3 L3 1 L6 3" stroke={GOLD} strokeWidth="0.7" fill="none" opacity="0.65" />),
    p(6, 7, 7, <path d={starPath(3.5, 3.5, 1.5, 4)} fill="#fff3c0" opacity="0.7" />),
    p(7, 8, 8, <><ellipse cx="2" cy="2" rx="1.8" ry="0.8" transform="rotate(45 2 2)" fill="#9fd08a" opacity="0.5" /><ellipse cx="6" cy="6" rx="1.8" ry="0.8" transform="rotate(-45 6 6)" fill="#9fd08a" opacity="0.5" /></>),
    p(8, 8, 4, <path d="M0 2 Q2 0 4 2 T8 2" stroke="#cfe6ff" strokeWidth="0.6" fill="none" opacity="0.55" />),
    p(9, 8, 8, <><path d="M4 1 L7 4 L4 7 L1 4 Z" fill="none" stroke={GOLD} strokeWidth="0.6" opacity="0.85" /><circle cx="4" cy="4" r="1" fill={GOLD} opacity="0.85" /><circle cx="0" cy="0" r="0.6" fill={GOLD} opacity="0.7" /></>),
  ];
}

// =========================================================
// King Vikram (drawn facing left, feet at 0, 0)
// =========================================================
const CAPE = 'M-8 0 Q4 -4 14 1 C22 22 30 44 32 64 Q18 70 2 66 C4 44 0 22 -8 0 Z';
const ROBE = 'M-12 -93 C-16 -84 -15 -72 -12 -62 C-14 -52 -16 -40 -18 -28 Q2 -24 22 -28 C20 -38 16 -50 12 -62 C13 -72 14 -84 13 -94 Q0 -99 -12 -93 Z';
const HEAD = 'M-9 -110 C-9.5 -118 -3 -121.5 3 -120 C9 -118.5 10.5 -111 8.5 -103.5 C7.5 -99.5 3.5 -97 -1 -97 C-5 -97 -8 -99 -9 -102 L-11.2 -104.4 L-9.2 -106.4 Z';
const SLEEVE_UP = 'M-3.6 -1 Q0 -3 3.6 -1 L2.6 16 L-3.4 16.5 Z';
const SLEEVE_LOW = 'M-3.4 15 L2.6 15.5 L-9 27.6 L-13.4 24.4 Z';

interface CharOpts { u: string; look: SceneLook; mood: SceneMood; calm: boolean; reading: boolean; picked: boolean }

function vikram(o: CharOpts, rider: ReactNode) {
  const { u, look, mood, calm } = o;
  const robe = look.robe ?? '#8c1d2c', cape = look.cape ?? '#2c1a46', lamp = look.lantern ?? '#ffcf6b';
  const pat = Math.floor(look.robePattern ?? 0);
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
        {/* baked contact shadow, darkest right under the feet */}
        <ellipse cx="3" cy="0" rx="30" ry="5.5" fill={`url(#${u}ao)`} />
        <ellipse cx="3" cy="0" rx="13" ry="2.2" fill="#000" opacity="0.35" />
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
          {/* the robe (angarkha): rim light on the moon side, base, pattern, shading bands, gold trim */}
          <path d={ROBE} fill={RIM} opacity="0.55" transform="translate(-0.9 -0.3)" />
          <path d={ROBE} fill={robe} />
          {pat > 0 && pat !== 4 && <path d={ROBE} fill={`url(#${u}rp${pat})`} />}
          <path d="M-12 -93 C-16 -84 -15 -72 -12 -62 C-14 -52 -16 -40 -18 -28 L-14 -27.5 C-12 -40 -10 -52 -9 -62 C-11 -72 -12 -84 -9 -94 Z" fill="#fff" opacity="0.12" />
          <path d="M6 -95 Q10 -94 13 -94 C14 -84 13 -72 12 -62 C16 -50 20 -38 22 -28 Q16 -26 12 -26 C12 -40 9 -52 7 -62 C8 -74 8 -86 6 -95 Z" fill="#000" opacity="0.24" />
          {(pat === 4 || pat === 9) && <path d="M-17.6 -31.2 Q2 -27.4 21.6 -31.2 L22 -28 Q2 -24 -18 -28 Z" fill={pat === 4 ? `url(#${u}rp4)` : GOLD} />}
          <path d="M-18 -28 Q2 -24 22 -28" stroke={GOLD} strokeWidth="2.2" fill="none" />
          <path d="M-5 -96 C-8 -82 -8 -72 -6 -66" stroke={GOLD} strokeWidth="1.2" fill="none" />
          {/* lantern light falling on the robe front */}
          <ellipse cx="-14" cy="-44" rx="14" ry="18" fill={`url(#${u}lamp)`} opacity="0.55" />
          {/* sash (patka) */}
          <path d="M-13.4 -66 Q0 -62 13 -66 L13.2 -60 Q0 -56 -13.6 -60 Z" fill={GOLD} />
          <path d="M6 -64.5 Q10 -65 13 -66 L13.2 -60 Q10 -59 6 -58.6 Z" fill={GOLD_D} />
          <path d="M-9 -59 L-12 -42 L-7.5 -41 L-5.6 -58.5 Z" fill={GOLD} />
          <path d="M-9.6 -50 L-6.6 -49.6" stroke="#8c1d2c" strokeWidth="1" />
          {/* sword at his side, swinging a little as he walks */}
          <g transform="translate(-1 -62)"><g style={st(walk('bt-sword'))}>{sword(Math.floor(look.sword ?? 0))}</g></g>
          {/* neck, hair, head */}
          <path d="M-4 -100 L4 -100 L4 -93 L-4 -93 Z" fill={SKIN_D} />
          <path d="M-1 -120.5 C8 -122 12.5 -114 11.5 -104 C12 -97 11 -92 7.5 -88 C7.5 -94 6 -99 3.5 -101 C5.5 -106 5 -113 -1 -116 Z" fill="#1a1013" />
          <path d="M3 -119 C9 -117 11 -110 10 -103" stroke="#5a4a60" strokeWidth="0.8" fill="none" opacity="0.6" />
          <path d="M-6 -96 Q0 -93 6 -96" stroke={GOLD} strokeWidth="1.4" fill="none" />
          <g fill="#f4ecd8"><circle cx="-5" cy="-91.5" r="0.9" /><circle cx="-3.5" cy="-89.6" r="0.9" /><circle cx="-1.2" cy="-88.8" r="0.9" /><circle cx="1.2" cy="-89.4" r="0.9" /><circle cx="3.4" cy="-91" r="0.9" /></g>
          <path d={HEAD} fill={RIM} opacity="0.7" transform="translate(-0.9 -0.4)" />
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
          {crown(u, Math.floor(look.crown ?? 0))}
          {/* near arm, holding the lantern out in front */}
          <g transform="translate(-7 -90)"><g style={st(walk('bt-armA'))}>
            <path d={SLEEVE_UP} fill={RIM} opacity="0.55" transform="translate(-0.8 -0.3)" />
            <path d={SLEEVE_UP} fill={robe} /><path d={SLEEVE_UP} fill={`url(#${u}shade)`} />
            <path d={SLEEVE_LOW} fill={robe} /><path d={SLEEVE_LOW} fill="#000" opacity="0.12" />
            <path d="M-8.4 27.6 L-13.8 24.2" stroke={GOLD} strokeWidth="2" />
            <circle cx="-13.6" cy="27.4" r="2.8" fill={SKIN} />
            <g transform="translate(-13.6 28)"><g style={st('bt-lamp 1.1s ease-in-out infinite')}>
              <circle cx="0" cy="10" r="20" fill={`url(#${u}lamp)`} />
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

function betaal(u: string, o: { face: number; outfit: number; state: BState; picked: boolean; calm: boolean; hanging?: boolean }) {
  const { face, outfit, state, picked, calm, hanging } = o;
  const laugh = state === 'laugh';
  const foot = state === 'happy' ? 2.6 : 1.7;
  const leg = (x: number, phase: number) => (
    <g transform={`translate(${x} 2)`}>
      <ellipse cx="0" cy="-0.4" rx="3.2" ry="2.6" fill={GHOST} />
      <g style={hanging ? undefined : anim(calm, `bt-foot ${foot}s ease-in-out ${-phase * foot}s infinite`)}>
        <path d="M-1.9 0 L1.9 0 L1.5 18 L-1.3 18 Z" fill={GHOST} />
        <path d="M0.5 0 L1.9 0 L1.5 18 L0.3 18 Z" fill={GHOST_D} />
        <path d="M-1.4 17.4 L1.6 17.4 Q2.8 20.4 0.4 21 L-5.2 21 Q-6.4 19.6 -1.4 18.6 Z" fill={GHOST} />
        {outfit === 8 && <g fill={GOLD}><circle cx="-1.6" cy="16.4" r="0.8" /><circle cx="0.1" cy="17" r="0.8" /><circle cx="1.8" cy="16.4" r="0.8" /></g>}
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
  // garland beads along a curve across his chest
  const beads = Array.from({ length: 9 }, (_, i) => { const t = i / 8, a = (1 - t) * (1 - t), c = t * t; return [a * -5.6 + c * 5, a * -22 + 2 * (1 - t) * t * -6 + c * -22]; });
  return (
    <g>
      {/* glow sprite: his own pale light */}
      <ellipse cx="0" cy="-20" rx="28" ry="34" fill={`url(#${u}ghost)`} style={anim(calm, 'bt-glow 3s ease-in-out infinite')} />
      {outfit === 9 && <>
        <path d="M-8.6 -24 Q0 -28 8.4 -24 L13 6 Q0 10 -13 6 Z" fill="#1d2a5e" />
        <path d="M13 6 Q0 10 -13 6" stroke={GOLD} strokeWidth="0.8" fill="none" />
        {[[-7, -4], [6, -8], [-2, 3], [9, 2], [-9, -14]].map(([x, y]) => <path key={`${x}${y}`} d={starPath(x, y, 1.3)} fill="#ffe9a0" />)}
      </>}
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
      {/* gaunt body: soft glow-through edge (subsurface look), rim light, shading, ribs */}
      <path d={TORSO} fill="none" stroke="#c9fff0" strokeOpacity="0.35" strokeWidth="3" />
      <path d={TORSO} fill={RIM} transform="translate(-1 -0.4)" />
      <path d={TORSO} fill={GHOST} />
      <path d={TORSO} fill={`url(#${u}shade)`} />
      <path d="M-4 -17 Q-1 -15.6 2 -17 M-4.4 -14 Q-1 -12.4 2.4 -14 M-4.4 -11 Q-1 -9.6 2.4 -11" stroke={GHOST_DD} strokeWidth="0.6" fill="none" opacity="0.8" />
      {outfit === 1 && <><path d="M-7 -21.4 Q0 -17 6.6 -21.6 L7.6 -11 Q0 -7 -7.8 -11 Z" fill="#7a2234" /><path d="M-7.8 -11 Q0 -7 7.6 -11" stroke={GOLD} strokeWidth="0.7" fill="none" /></>}
      {/* far arm: a long finger at his chin, or thrown up laughing */}
      <path d={laugh ? 'M4.6 -20 Q10.6 -32 8.6 -52' : 'M4.6 -20 L8.4 -12.4 L4.4 -24.6'} stroke={GHOST_D} strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      {!laugh && <path d="M4.4 -24.6 L3 -28.6" stroke={GHOST_D} strokeWidth="1" strokeLinecap="round" />}
      <path d="M-2.4 -22.6 L1.4 -22.6 L1 -26.4 L-2 -26.4 Z" fill={GHOST_D} />
      {outfit === 6 && <path d="M-3.6 -23.4 Q3 -25.6 8 -22.6 C13 -19.6 17 -13.6 22 -11.6 L20.6 -8.4 C15 -10.6 11 -15.6 7 -18.6 Q1.6 -21 -3.6 -20.6 Z" fill="#2a8a8a" />}
      {outfit === 5 && <><path d="M-4.6 -22.4 Q-0.4 -16 4 -22.4" stroke={GOLD} strokeWidth="0.7" fill="none" /><circle cx="-0.3" cy="-18.6" r="1.2" fill="#3fb5a0" /></>}
      {outfit === 2 && beads.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.3" fill={i % 2 ? '#ffd23f' : '#f39a1e'} />)}
      {/* head */}
      <path d={`${BHEAD} ${EARS}`} fill="none" stroke="#c9fff0" strokeOpacity="0.35" strokeWidth="3.2" />
      <path d={EARS} fill={GHOST_D} />
      <path d={BHEAD} fill={RIM} transform="translate(-1 -0.5)" />
      <path d={BHEAD} fill={GHOST} />
      <path d={BHEAD} fill={`url(#${u}shade)`} />
      <path d="M-6.6 -31.4 Q-5 -28.6 -3.2 -28.4 M5.6 -31.4 Q4 -28.6 2.2 -28.4" stroke={GHOST_DD} strokeWidth="0.7" fill="none" />
      <path d={`M-6.4 ${-38.6 + brow} Q-3.6 ${-40.4 + brow} -1.6 ${-38.4 + brow} M0.6 ${-38.4 + brow} Q2.8 ${-40.4 + brow} 5.4 ${-38.8 + brow}`} stroke={GHOST_DD} strokeWidth="0.9" fill="none" strokeLinecap="round" />
      <g transform="translate(0 -35.4)"><g style={laugh || state === 'happy' ? undefined : anim(calm, 'bt-blink 4.6s ease-in-out infinite')}>{eyes}</g></g>
      <path d="M-0.6 -34 L-1.6 -31 L-0.2 -30.6" stroke={GHOST_DD} strokeWidth="0.7" fill="none" />
      {mouth}
      {face === 5 && <path d="M-5.2 -30.6 Q-3 -32.2 -0.4 -30.8 Q2.2 -32.2 4.6 -30.6 M-5.2 -30.6 Q-6.6 -30.4 -6.4 -31.8 M4.6 -30.6 Q6 -30.4 5.8 -31.8" stroke="#4a5266" strokeWidth="1.2" fill="none" strokeLinecap="round" />}
      {face === 8 && <g fill="#ff9db3" opacity="0.6"><circle cx="-5.6" cy="-30.8" r="1.6" /><circle cx="4.6" cy="-30.8" r="1.6" /></g>}
      {outfit === 4 && <g fill="none" stroke={GOLD} strokeWidth="0.7"><circle cx="-10.6" cy="-31.4" r="1.6" /><circle cx="9.6" cy="-31.4" r="1.6" /></g>}
      {outfit === 3 && <>
        <path d="M-8.8 -40 C-10 -49 -4 -52.6 0 -52.6 C5 -52.6 9.4 -49 8 -40 Q0 -42.6 -8.8 -40 Z" fill="#e2862a" />
        <path d="M-8 -43 Q0 -48 7.6 -43 M-7 -46.6 Q0 -50 6 -46" stroke="#b0601a" strokeWidth="0.7" fill="none" />
        <circle cx="-0.4" cy="-44" r="1.1" fill="#2a8a6a" />
      </>}
      {outfit === 7 && Array.from({ length: 7 }, (_, i) => {
        const a = Math.PI * (1.1 + (i * 0.8) / 6), x = -0.4 + 8 * Math.cos(a), y = -40 + 6.4 * Math.sin(a);
        return <ellipse key={i} cx={x.toFixed(2)} cy={y.toFixed(2)} rx="2.4" ry="1.1" transform={`rotate(${((a * 180) / Math.PI + 90).toFixed(0)} ${x.toFixed(2)} ${y.toFixed(2)})`} fill={i % 2 ? '#4f9a40' : '#6ab854'} />;
      })}
      {face === 9 && <g transform={`translate(-0.4 ${outfit === 3 ? -52 : -45.6})`}><path d="M-5 0 L-5.6 -4.4 L-2.8 -2.4 L-0.4 -6.4 L2 -2.4 L4.8 -4.4 L4.2 0 Z" fill={GOLD} /></g>}
      {/* near arm: resting on his knee, or thrown up laughing */}
      <path d={laugh ? 'M-5.6 -20 Q-11.6 -32 -9.6 -52' : 'M-5.6 -20 Q-9.4 -12 -7.6 -4.4 L-5.6 1.4'} stroke={GHOST} strokeWidth="2.3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      {!laugh && <path d="M-5.6 1.4 L-4.4 4.2 M-5.6 1.4 L-6.4 4.4 M-5.6 1.4 L-3 3" stroke={GHOST_D} strokeWidth="0.7" strokeLinecap="round" />}
    </g>
  );
}

// =========================================================
// Layer 6: the characters, fireflies, sparkles and the speech bubble
// =========================================================
function charLayer(o: CharOpts) {
  const { u, look, mood, calm, reading, picked } = o;
  const face = Math.floor(look.face ?? 0), outfit = Math.floor(look.outfit ?? 0);
  const lamp = look.lantern ?? '#ffcf6b';
  // Betaal leans in while you read, sits back pleased when you're right
  const lean = mood === 'right' ? 'rotate(4deg)' : reading ? 'translate(1px,-2px) rotate(-5deg) scale(1.06)' : picked ? 'rotate(-3deg)' : 'none';
  const rider = mood === 'wrong' ? null : (
    <g transform={`translate(${RIDE.x} ${RIDE.y})`}><g style={anim(calm, `bt-bob ${mood === 'right' ? 2.6 : 1.8}s ease-in-out infinite`)}>
      <g style={{ transform: lean, transition: 'transform .8s ease' }}><g transform={`scale(${BS})`}>
        {betaal(u, { face, outfit, state: mood === 'right' ? 'happy' : 'ride', picked, calm })}
      </g></g>
    </g></g>
  );
  const head = RIDE_HEAD;
  return (
    <svg {...SVG}>
      <defs>
        <radialGradient id={`${u}lamp`}><stop offset="0" stopColor={lamp} stopOpacity="0.75" /><stop offset="0.35" stopColor={lamp} stopOpacity="0.28" /><stop offset="1" stopColor={lamp} stopOpacity="0" /></radialGradient>
        {robePatterns(u)}
      </defs>
      {FIREFLIES.map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y})`}><g style={calm ? { opacity: 0.6 } : { animation: `bt-ff ${2.6 + (i % 4) * 0.7}s ease-in-out ${i * 0.45}s infinite` }}>
          <circle r="7" fill={`url(#${u}ff)`} /><circle r="1.3" fill="#f6ff9a" />
        </g></g>
      ))}
      {mood === 'right' && <circle cx={head.x} cy={head.y + 10} r="38" fill={`url(#${u}warm)`} />}
      {vikram(o, rider)}
      {mood === 'right' && SPARKS.map(([dx, dy], i) => (
        <g key={i} transform={`translate(${head.x + dx} ${head.y + dy})`}>
          <path d="M0 -5 L1.5 -1.5 L5 0 L1.5 1.5 L0 5 L-1.5 1.5 L-5 0 L-1.5 -1.5 Z" fill="#ffe27a" style={calm ? undefined : { transformBox: 'fill-box', transformOrigin: 'center', animation: `bt-spark 1.4s ease-out ${i * 0.17}s infinite` }} />
        </g>
      ))}
    </svg>
  );
}

/** Where Betaal's head sits while he rides on Vikram's shoulder. */
const RIDE_HEAD = { x: VX + RIDE.x - 0.5, y: GY + RIDE.y - 35.4 * BS };

/**
 * Betaal's speech bubble: solid painted paper, up to 3 lines, its tail pointing at him.
 * It is its own layer drawn above the mist, colour grade and grain, so nothing (a sparkle,
 * a firefly, the paper grain) can show through it or cover the words.
 */
function bubbleLayer(text: string, mood: SceneMood, calm: boolean) {
  const lines = bubbleLines(text);
  if (!lines.length) return null;
  const to = mood === 'wrong' ? { x: 252, y: 140 } : { x: RIDE_HEAD.x, y: RIDE_HEAD.y - 18 };
  return <svg {...SVG}>{speechBubble(lines, to, calm, text)}</svg>;
}

function speechBubble(lines: string[], to: { x: number; y: number }, calm: boolean, key: string) {
  const w = Math.min(200, Math.max(64, Math.max(...lines.map((l) => l.length)) * 6.2 + 20));
  const h = lines.length * 13 + 12;
  // sits well above Betaal's head (and the sparkles round it) so it never hides his face
  const x0 = 148, y0 = 86 - h;
  const ax = Math.max(x0 + 14, Math.min(x0 + w - 28, to.x - 8));
  return (
    <g key={key} className="bt-keep" style={anim(calm, 'bt-pop .45s ease-out both')}>
      <rect x={x0 + 2} y={y0 + 2.5} width={w} height={h} rx="9" fill="#000" opacity="0.35" />
      <path d={`M${ax} ${y0 + h - 1} L${to.x} ${to.y} L${ax + 14} ${y0 + h - 1} Z`} fill={PAPER} stroke={PAPER_INK} strokeWidth="1" strokeLinejoin="round" />
      <rect x={x0} y={y0} width={w} height={h} rx="9" fill={PAPER} stroke={PAPER_INK} strokeWidth="1" />
      <path d={`M${ax + 0.8} ${y0 + h - 0.6} L${ax + 13.2} ${y0 + h - 0.6}`} stroke={PAPER} strokeWidth="2.2" />
      <text x={x0 + 10} y={y0 + 17} fontSize="11" fontWeight="600" fill={PAPER_INK}>
        {lines.map((l, i) => <tspan key={i} x={x0 + 10} dy={i ? 13 : 0}>{l}</tspan>)}
      </text>
    </g>
  );
}

/** Betaal laughing his way back to the banyan, drawn in the tree's layer so he hangs right on his branch. */
function hangLayer(o: CharOpts) {
  const { u, look, calm } = o;
  const face = Math.floor(look.face ?? 0), outfit = Math.floor(look.outfit ?? 0);
  const start = { x: VX + RIDE.x, y: GY + RIDE.y };
  const ha = { fontSize: 13, fontWeight: 800, fill: RIM, stroke: '#1a1230', strokeWidth: 2.4, paintOrder: 'stroke' } as const;
  return (
    <svg {...SVG} style={{ overflow: 'visible', willChange: 'transform' }}>
      <g transform={`translate(${start.x} ${start.y})`}>
        <g transform={calm ? `translate(${HANG.dx} ${HANG.dy}) rotate(180)` : undefined} style={anim(calm, 'bt-fly 1.6s ease-in-out forwards')}>
          {/* hanging by his feet: the swing pivots where his feet hook the branch */}
          <g transform={`translate(0 ${FEET * BS})`}><g style={anim(calm, 'bt-swing 2.4s ease-in-out 1.6s infinite')}><g transform={`translate(0 ${-FEET * BS}) scale(${BS})`}>
            {betaal(u, { face, outfit, state: 'laugh', picked: false, calm, hanging: true })}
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
    </svg>
  );
}

// =========================================================
// Colour grade per mood (a cheap overlay) and soft mist bands
// =========================================================
const GRADE: Record<SceneMood, string> = {
  walk: 'linear-gradient(180deg, rgba(40,60,150,.18), rgba(20,30,90,.24))',
  right: 'radial-gradient(70% 60% at 45% 45%, rgba(255,200,90,.24), rgba(255,170,60,.10))',
  wrong: 'linear-gradient(180deg, rgba(110,60,150,.24), rgba(70,140,80,.22))',
};
const MIST = 'radial-gradient(30% 50% at 20% 50%, rgba(210,222,255,.22), rgba(210,222,255,0) 70%), radial-gradient(36% 46% at 60% 55%, rgba(210,222,255,.18), rgba(210,222,255,0) 70%), radial-gradient(26% 50% at 92% 45%, rgba(210,222,255,.2), rgba(210,222,255,0) 70%)';

let sceneCount = 0;

export function BetaalScene({ mood, still = false, look = {}, bubble, reading = false, picked = false, tree, tiltLabel }: {
  mood: SceneMood; still?: boolean; look?: SceneLook;
  /** Words on the iPhone "move with tilt" button. */
  tiltLabel?: string;
  /** Short text Betaal says in his speech bubble (wraps over up to 3 lines); empty hides it. */
  bubble?: string;
  /** True while the player reads the riddle; picked: an answer is chosen (Betaal grins, no hint). */
  reading?: boolean; picked?: boolean;
  /** Betaal's Tree decorations; leave out for a bare banyan. */
  tree?: SceneTree;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [reduceMotion] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  // Round 5: tilt and mouse depth go straight into two CSS variables (--btx, --bty), at most once a
  // frame, so moving the phone never re-renders the scene; nothing moves with reduced motion.
  const [tiltOn, setTiltOn] = useState(() => !motionNeedsPermission());
  // The tilt button is for phones and tablets only: desktop Chrome also has requestPermission.
  const [touchScreen] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches);
  useEffect(() => {
    const el = box.current;
    if (still || reduceMotion || !el) return;
    let raf = 0, x = 0, y = 0;
    const put = (nx: number, ny: number) => {
      x = nx; y = ny;
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; el.style.setProperty('--btx', x.toFixed(3)); el.style.setProperty('--bty', y.toFixed(3)); });
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const r = el.getBoundingClientRect();
      put(((e.clientX - r.left) / r.width - 0.5) * 2, ((e.clientY - r.top) / r.height - 0.5) * 2);
    };
    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return;
      put(Math.max(-1, Math.min(1, e.gamma / 30)), Math.max(-1, Math.min(1, (e.beta - 40) / 30)));
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    if (tiltOn) window.addEventListener('deviceorientation', onTilt);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('pointermove', onMove); window.removeEventListener('deviceorientation', onTilt); };
  }, [still, reduceMotion, tiltOn]);
  // Round 5: animations pause while the scene is off screen or the app is in the background.
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const el = box.current; if (!el) return;
    let onScreen = true;
    const update = () => setPaused(!onScreen || document.visibilityState === 'hidden');
    const io = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; update(); }) : null;
    io?.observe(el);
    document.addEventListener('visibilitychange', update);
    return () => { io?.disconnect(); document.removeEventListener('visibilitychange', update); };
  }, []);
  const layer = (depth: number) => ({ transform: `translate(calc(var(--btx, 0) * ${depth}px), calc(var(--bty, 0) * ${depth * 0.5}px))`, transition: 'transform 0.4s ease-out' });

  // ids for gradients and patterns, unique per scene on the page
  const [u] = useState(() => `bts${++sceneCount}`);
  const calm = still || reduceMotion;
  const lookKey = JSON.stringify(look), treeKey = JSON.stringify(tree ?? null);
  // each layer is drawn once and redrawn only when what it shows changes (never on tilt)
  /* eslint-disable react-hooks/exhaustive-deps */
  const sky = useMemo(() => skyLayer(u, calm), [u, calm]);
  const hills = useMemo(() => hillsLayer(u), [u]);
  const forest = useMemo(() => forestLayer(u), [u]);
  const banyan = useMemo(() => treeLayer(u, tree), [u, treeKey]);
  const hang = useMemo(() => (mood === 'wrong' ? hangLayer({ u, look, mood, calm, reading: false, picked: false }) : null), [u, mood, lookKey, calm]);
  const ground = useMemo(() => groundLayer(u), [u]);
  const chars = useMemo(() => charLayer({ u, look, mood, calm, reading, picked }), [u, mood, lookKey, calm, reading, picked]);
  const said = useMemo(() => (bubble ? bubbleLayer(bubble, mood, calm) : null), [bubble, mood, calm]);
  /* eslint-enable react-hooks/exhaustive-deps */
  const push = reading && !calm;
  const gpu = (depth: number) => ({ ...layer(depth), willChange: 'transform' });
  const camera = { transform: push ? 'scale(1.06)' : 'scale(1)', transformOrigin: '46% 46%', transition: push ? 'transform 9s cubic-bezier(.2,.6,.3,1)' : 'transform 1.4s ease-in-out', willChange: 'transform' } as const;

  return (
    <div ref={box} className={`bt-root relative w-full overflow-hidden rounded-3xl ${still ? 'bt-still' : ''} ${paused ? 'bt-paused' : ''}`} style={{ aspectRatio: '4 / 3', background: '#0b1030' }}
      role="img" aria-label="King Vikram walks a moonlit forest path with Betaal on his shoulder">
      <style>{CSS}</style>
      {/* the camera: a slow push-in while the riddle is read */}
      <div className="absolute inset-0" style={camera}>
        <div className="absolute inset-0" style={gpu(2)}>{sky}</div>
        <div className="absolute inset-0" style={gpu(4)}>{hills}</div>
        <div className="absolute inset-0" style={gpu(7)}>
          {forest}
          <div className="absolute pointer-events-none" style={{ left: '-15%', width: '130%', top: '66%', height: '16%', background: MIST, opacity: 0.8, animation: calm ? undefined : 'bt-mist 30s ease-in-out infinite alternate' }} />
        </div>
        <div className="absolute inset-0" style={gpu(10)}>{banyan}{hang}</div>
        <div className="absolute inset-0" style={gpu(14)}>
          {ground}
          <div className="absolute pointer-events-none" style={{ left: '-15%', width: '130%', top: '74%', height: '14%', background: MIST, animation: calm ? undefined : 'bt-mist 22s ease-in-out -8s infinite alternate-reverse' }} />
        </div>
        <div className="absolute inset-0" style={gpu(18)}>{chars}</div>
        <div className="absolute pointer-events-none" style={{ left: '-15%', width: '130%', top: '88%', height: '16%', background: MIST, opacity: 0.7, animation: calm ? undefined : 'bt-mist 26s ease-in-out -4s infinite alternate' }} />
      </div>
      {/* colour grade per mood: cool blue while asking, warm gold when right, sickly green-violet when wrong */}
      {(['walk', 'right', 'wrong'] as const).map((m) => (
        <div key={m} className="absolute inset-0 pointer-events-none" style={{ background: GRADE[m], opacity: mood === m ? 1 : 0, transition: 'opacity 1.2s ease' }} />
      ))}
      <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(120% 90% at 45% 40%, rgba(5,6,20,0) 55%, rgba(5,6,20,.55) 100%)' }} />
      {/* paper grain over the whole painting (static, never redrawn) */}
      <svg viewBox="0 0 400 300" preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none" style={{ opacity: 0.32 }} aria-hidden="true">
        <filter id={`${u}grain`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" />
          <feColorMatrix type="matrix" values="0 0 0 0 0.16  0 0 0 0 0.12  0 0 0 0 0.08  1.2 0 0 0 -0.45" />
        </filter>
        <rect width="400" height="300" filter={`url(#${u}grain)`} />
      </svg>
      {/* Betaal's words, on top of everything, moving with the camera and with him */}
      {said && (
        <div className="absolute inset-0 pointer-events-none" style={camera}>
          <div className="absolute inset-0" style={gpu(18)}>{said}</div>
        </div>
      )}
      {/* iPhones ask before a page may read the tilt: one tap turns it on */}
      {!tiltOn && touchScreen && !still && !reduceMotion && (
        <button onClick={() => { void askMotionPermission().then(setTiltOn); }} className="absolute bottom-2 right-2 px-2 py-1 rounded-lg bg-black/40 text-white text-[11px]">{tiltLabel ?? 'Move with tilt'}</button>
      )}
    </div>
  );
}
