/**
 * Vikram aur Betaal — painted scene cards for the tales and the opening story.
 * An original Indian storybook look made for adults: flat layered shapes, soft
 * shading bands, gold trim, a moonlit palette by default and a warm one by day.
 * Everything is built from small reusable pieces (backgrounds, people,
 * animals, props) that lib/betaal/taleScenes.ts places for each scene.
 *
 * Movement is gentle and CSS only (breathing, lamp flicker, drifting leaves,
 * water shimmer), off with reduced motion. A rule kept everywhere here: an
 * element that has a CSS animation never also has an SVG transform attribute
 * (the animation's transform would replace it); the position sits on a parent
 * group instead. The only filter (paper grain) sits on a still rectangle.
 */
import { useEffect, useState } from 'react';
import {
  sceneFor, STORY_SCENES, type Bg, type FigKind, type FigOpts, type FigPlace, type Hold, type PropKind, type PropOpts, type SceneRow,
} from '../../lib/betaal/taleScenes';

type El = JSX.Element;

// ---------------------------------------------------------------------------
// Palettes

interface Pal {
  day: boolean;
  skyA: string; skyB: string; skyC: string;
  far: string; farTop: string; near: string; nearTop: string;
  ground: string; groundB: string;
  leaf: string; leafB: string; leafC: string; trunk: string;
  stone: string; stoneB: string; wall: string; wallB: string; wallC: string;
  water: string; waterB: string; path: string; light: string;
}
const NIGHT: Pal = {
  day: false, skyA: '#0a0f30', skyB: '#1f2c66', skyC: '#4a4b88',
  far: '#2a3270', farTop: '#3d478c', near: '#1b2353', nearTop: '#2b3672',
  ground: '#2c2d55', groundB: '#191a3a',
  leaf: '#1a3c36', leafB: '#265247', leafC: '#0f2826', trunk: '#2f2335',
  stone: '#5d5c8c', stoneB: '#45446f', wall: '#3b3468', wallB: '#2a2552', wallC: '#4d4580',
  water: '#1d3170', waterB: '#2f4f92', path: '#6a5c88', light: '#fff1c4',
};
const DAY: Pal = {
  day: true, skyA: '#79b0cc', skyB: '#c6ddd2', skyC: '#f6dcaa',
  far: '#aaa98b', farTop: '#c7c19e', near: '#7c8e5a', nearTop: '#98aa6c',
  ground: '#c9a66b', groundB: '#a3824c',
  leaf: '#3d6d3c', leafB: '#5b8b49', leafC: '#2b522f', trunk: '#6b4a30',
  stone: '#dcc6a2', stoneB: '#b99f7a', wall: '#ecd5ab', wallB: '#d2b386', wallC: '#f5e4c2',
  water: '#4b8db0', waterB: '#80b6cb', path: '#dcc290', light: '#fff8de',
};
const GOLD = '#e3b445';
const INK = '#24160f';

/** Ids for gradients, unique per card so two cards on one page never clash. */
interface Ctx { p: Pal; id: (n: string) => string; url: (n: string) => string; storm?: boolean }

let cardSeq = 0;

// ---------------------------------------------------------------------------
// Small helpers

/** A gently breathing group (the position must be on a parent group). */
function Breathe({ children, delay = 0, kind = 'ta-breathe' }: { children: El | El[]; delay?: number; kind?: string }) {
  return <g className={kind} style={{ animationDelay: `${-delay}s` }}>{children}</g>;
}

/** A lamp flame with a soft glow; drawn around (0,0) as the wick. */
function Flame({ c, size = 1 }: { c: Ctx; size?: number }) {
  return (
    <>
      <circle cx="0" cy={-3 * size} r={11 * size} fill={c.url('lampGlow')} className="ta-glow" />
      <path d={`M0 ${-8 * size} Q${2.6 * size} ${-3 * size} 0 0 Q${-2.6 * size} ${-3 * size} 0 ${-8 * size} Z`} fill="#ffcf4d" className="ta-flicker" />
      <path d={`M0 ${-4.5 * size} Q${1 * size} ${-1.8 * size} 0 ${-0.6 * size} Q${-1 * size} ${-1.8 * size} 0 ${-4.5 * size} Z`} fill="#fff6d6" />
    </>
  );
}

/** A painted tree: trunk and three bands of leaves (dark, mid, lit). */
function Tree({ c, x, y, s = 1 }: { c: Ctx; x: number; y: number; s?: number }) {
  const { p } = c;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-4 0 Q-3 -22 -6 -36 L-1 -34 Q0 -26 2 -36 L6 -35 Q3 -20 4 0 Z" fill={p.trunk} />
      <path d="M1 -4 Q2 -20 4 -34 L6 -35 Q3 -20 4 0 Z" fill="#000" opacity="0.18" />
      <ellipse cx="0" cy="-48" rx="27" ry="20" fill={p.leafC} />
      <ellipse cx="-8" cy="-52" rx="19" ry="15" fill={p.leaf} />
      <ellipse cx="9" cy="-55" rx="16" ry="13" fill={p.leaf} />
      <ellipse cx="-11" cy="-57" rx="10" ry="7" fill={p.leafB} />
      <ellipse cx="4" cy="-62" rx="9" ry="6" fill={p.leafB} />
    </g>
  );
}

/** A few leaves drifting down across the card. */
function Leaves({ c, at }: { c: Ctx; at: [number, number][] }) {
  return (
    <>
      {at.map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y})`}>
          <path d="M0 0 Q3 -3 6 0 Q3 3 0 0 Z" fill={i % 2 ? c.p.leafB : '#b0863a'} className="ta-leaf" style={{ animationDelay: `${-i * 3.1}s` }} />
        </g>
      ))}
    </>
  );
}

const STARS = Array.from({ length: 26 }, (_, i) => ({ x: (i * 89 + 13) % 320, y: (i * 37 + 7) % 78, r: 0.4 + ((i * 7) % 3) * 0.3 }));

/** Sky with moon and stars, or sun and clouds by day. */
function Sky({ c, moon = [250, 34] as [number, number], low = 130 }: { c: Ctx; moon?: [number, number]; low?: number }) {
  const { p } = c;
  return (
    <>
      <rect width="320" height={low} fill={c.url('sky')} />
      {p.day ? (
        <>
          <circle cx={moon[0]} cy={moon[1]} r="30" fill={c.url('sunGlow')} />
          <circle cx={moon[0]} cy={moon[1]} r="11" fill="#fff3cf" />
          <g className="ta-drift">
            <path d="M40 40 Q48 30 60 36 Q70 28 80 38 Q90 38 88 44 L38 44 Q32 42 40 40 Z" fill="#fff8ea" opacity="0.8" />
            <path d="M150 26 Q156 19 165 23 Q173 17 181 25 L148 29 Z" fill="#fff8ea" opacity="0.6" />
          </g>
        </>
      ) : c.storm ? (
        <>
          {/* a stormy night: low clouds hide the moon */}
          <path d="M0 0 H320 V38 Q280 52 240 40 Q200 56 160 42 Q120 58 80 42 Q40 54 0 40 Z" fill="#141a3c" />
          <path d="M0 40 Q40 54 80 42 Q120 58 160 42 Q200 56 240 40 Q280 52 320 38 V44 Q280 58 240 46 Q200 62 160 48 Q120 64 80 48 Q40 60 0 46 Z" fill="#3a4378" opacity="0.6" />
        </>
      ) : (
        <>
          {STARS.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#fff" className={i % 3 ? undefined : 'ta-twinkle'} style={i % 3 ? { opacity: 0.6 } : { animationDelay: `${-i * 0.7}s` }} />)}
          <circle cx={moon[0]} cy={moon[1]} r="34" fill={c.url('moonGlow')} />
          <circle cx={moon[0]} cy={moon[1]} r="12.5" fill="#fff4d2" />
          <circle cx={moon[0] + 4} cy={moon[1] - 3} r="2.6" fill="#efe0b4" opacity="0.7" />
          <circle cx={moon[0] - 4} cy={moon[1] + 4} r="1.8" fill="#efe0b4" opacity="0.6" />
        </>
      )}
    </>
  );
}

/** Two bands of hills with a lit top edge on each. */
function Hills({ c, y = 112 }: { c: Ctx; y?: number }) {
  const { p } = c;
  return (
    <>
      <path d={`M0 ${y} Q40 ${y - 22} 90 ${y - 10} T190 ${y - 14} T320 ${y - 8} V${y + 20} H0 Z`} fill={p.far} />
      <path d={`M0 ${y} Q40 ${y - 22} 90 ${y - 10} T190 ${y - 14} T320 ${y - 8} V${y - 5} Q260 ${y - 14} 190 ${y - 10} T90 ${y - 6} Q40 ${y - 18} 0 ${y + 4} Z`} fill={p.farTop} opacity="0.6" />
      <path d={`M0 ${y + 10} Q70 ${y - 4} 140 ${y + 6} T320 ${y + 2} V${y + 30} H0 Z`} fill={p.near} />
    </>
  );
}

/** The ground from y down, with faint painted stripes. */
function Ground({ c, y = 128 }: { c: Ctx; y?: number }) {
  return (
    <>
      <rect y={y} width="320" height={180 - y} fill={c.url('ground')} />
      {[0, 1, 2].map((i) => <path key={i} d={`M0 ${y + 10 + i * 14} Q160 ${y + 4 + i * 14} 320 ${y + 12 + i * 14}`} stroke="#000" strokeWidth="2.5" opacity="0.05" fill="none" />)}
    </>
  );
}

function Grass({ c, at }: { c: Ctx; at: number[] }) {
  return <>{at.map((x, i) => <path key={i} d={`M${x} 172 q-3 -8 -5 -10 M${x} 172 q0 -9 1 -12 M${x} 172 q3 -7 6 -9`} stroke={c.p.leafB} strokeWidth="1.2" fill="none" opacity="0.8" />)}</>;
}

/** A scalloped Rajput arch opening (for halls and windows). */
function archPath(x: number, y: number, w: number, h: number) {
  const r = w / 2;
  return `M${x} ${y + h} V${y + r} Q${x} ${y + r * 0.2} ${x + r * 0.5} ${y + r * 0.15} Q${x + r * 0.75} ${y - r * 0.1} ${x + r} ${y - r * 0.35} Q${x + r * 1.25} ${y - r * 0.1} ${x + r * 1.5} ${y + r * 0.15} Q${x + w} ${y + r * 0.2} ${x + w} ${y + r} V${y + h} Z`;
}

// ---------------------------------------------------------------------------
// Backgrounds

function Background({ bg, c }: { bg: Bg; c: Ctx }) {
  const { p } = c;
  switch (bg) {
    case 'forest':
      return (
        <>
          <Sky c={c} moon={[160, 30]} />
          <path d="M0 120 Q10 92 26 104 Q36 80 54 98 Q70 84 84 100 Q100 86 118 102 Q134 88 150 104 Q170 86 186 102 Q204 84 222 100 Q240 86 256 102 Q274 84 292 100 Q306 88 320 98 V130 H0 Z" fill={p.leafC} opacity="0.85" />
          <Ground c={c} y={126} />
          <Tree c={c} x={22} y={160} s={1.7} />
          <Tree c={c} x={300} y={162} s={1.9} />
          <Tree c={c} x={250} y={130} s={0.8} />
          <ellipse cx="70" cy="168" rx="30" ry="8" fill={p.leafC} opacity="0.7" />
          <Grass c={c} at={[96, 180, 214, 262]} />
          {!p.day && [[60, 120], [120, 104], [210, 112], [280, 126], [180, 140]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.3" fill="#f3ff9a" className="ta-twinkle" style={{ animationDelay: `${-i * 0.9}s` }} />)}
          <Leaves c={c} at={[[120, 20], [220, 10], [300, 40]]} />
        </>
      );
    case 'banyan':
      return (
        <>
          <Sky c={c} moon={[70, 36]} />
          <Hills c={c} y={118} />
          <Ground c={c} y={136} />
          {/* the old banyan: a wide trunk, a deep crown and hanging roots */}
          <path d="M214 170 Q222 120 212 84 L246 84 Q238 122 256 170 Z" fill={p.trunk} />
          <path d="M236 90 Q236 130 256 170 L244 170 Q232 128 232 90 Z" fill="#000" opacity="0.2" />
          <ellipse cx="236" cy="44" rx="96" ry="38" fill={p.leafC} />
          <ellipse cx="198" cy="40" rx="50" ry="26" fill={p.leaf} />
          <ellipse cx="270" cy="36" rx="54" ry="26" fill={p.leaf} />
          <ellipse cx="226" cy="26" rx="30" ry="12" fill={p.leafB} />
          <ellipse cx="290" cy="24" rx="22" ry="9" fill={p.leafB} />
          <path d="M180 66 Q236 56 300 68" stroke={p.trunk} strokeWidth="6" fill="none" strokeLinecap="round" />
          {[150, 164, 176, 196, 280, 296, 308].map((x, i) => <path key={x} d={`M${x} ${64 + (i % 3) * 3} Q${x + 3} ${100 + i * 4} ${x - 1} ${130 + (i % 2) * 18}`} stroke={p.trunk} strokeWidth="1.5" fill="none" opacity="0.9" />)}
          <Grass c={c} at={[40, 90, 140, 290]} />
          <Leaves c={c} at={[[200, 60], [270, 70], [120, 40]]} />
        </>
      );
    case 'road':
      return (
        <>
          <Sky c={c} moon={[64, 34]} />
          <Hills c={c} y={110} />
          <Ground c={c} y={126} />
          <path d="M120 180 C140 160 190 146 196 128 L206 128 C210 148 190 164 210 180 Z" fill={p.path} opacity="0.9" />
          <path d="M120 180 C140 160 190 146 196 128 L199 128 C196 148 160 164 140 180 Z" fill="#fff" opacity="0.07" />
          {/* a small banyan far down the road, and two milestones */}
          <g transform="translate(276 128) scale(0.55)">
            <path d="M-6 0 Q-3 -22 -8 -36 L8 -36 Q3 -22 6 0 Z" fill={p.trunk} />
            <ellipse cx="0" cy="-46" rx="44" ry="18" fill={p.leafC} />
            <ellipse cx="-12" cy="-50" rx="22" ry="10" fill={p.leaf} />
          </g>
          {[[86, 150], [246, 140]].map(([x, y], i) => <path key={i} d={`M${x - 3} ${y} V${y - 7} Q${x} ${y - 11} ${x + 3} ${y - 7} V${y} Z`} fill={p.stone} />)}
          <Grass c={c} at={[30, 70, 250, 300]} />
          <Leaves c={c} at={[[140, 30], [260, 50]]} />
        </>
      );
    case 'river':
      return (
        <>
          <Sky c={c} moon={[262, 30]} low={120} />
          <Hills c={c} y={102} />
          <rect y="114" width="320" height="40" fill={c.url('water')} />
          <path d="M0 116 Q160 112 320 116 V118 Q160 114 0 120 Z" fill={p.near} opacity="0.7" />
          {[0, 1, 2, 3].map((i) => (
            <g key={i} transform={`translate(${30 + i * 76} ${124 + (i % 2) * 12})`}>
              <path d="M0 0 h24 M8 4 h18" stroke={p.day ? '#e8f6f8' : '#c9d6ff'} strokeWidth="1" opacity="0.6" className="ta-shimmer" style={{ animationDelay: `${-i * 1.3}s` }} />
            </g>
          ))}
          {/* moon or sun on the water */}
          <path d="M256 118 h14 M252 124 h22 M258 130 h10" stroke={p.light} strokeWidth="1.2" opacity="0.5" />
          {/* near bank with ghat steps on the left */}
          <path d="M0 150 Q100 146 200 152 T320 150 V180 H0 Z" fill={p.ground} />
          <path d="M0 150 Q100 146 200 152 T320 150 V154 Q200 156 100 151 T0 155 Z" fill="#000" opacity="0.12" />
          {[0, 1, 2].map((i) => <rect key={i} x={0} y={146 + i * 6} width={46 - i * 10} height="6" fill={i % 2 ? p.stoneB : p.stone} />)}
          {[[96, 148], [290, 150]].map(([x, y], i) => <path key={i} d={`M${x} ${y} q-2 -12 -4 -16 M${x} ${y} q1 -14 2 -18 M${x} ${y} q4 -10 6 -13`} stroke={p.leafB} strokeWidth="1.3" fill="none" />)}
        </>
      );
    case 'sea':
      return (
        <>
          <Sky c={c} moon={[60, 32]} low={104} />
          <rect y="100" width="320" height="80" fill={c.url('water')} />
          <path d="M0 100 H320 V103 H0 Z" fill="#fff" opacity="0.25" />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <g key={i} transform={`translate(${(i * 61) % 300 + 8} ${112 + i * 10})`}>
              <path d="M0 0 q6 -4 12 0 t12 0" stroke="#e9f5f6" strokeWidth="1.2" fill="none" opacity="0.6" className="ta-shimmer" style={{ animationDelay: `${-i * 0.8}s` }} />
            </g>
          ))}
        </>
      );
    case 'sky':
      return (
        <>
          <Sky c={c} moon={[60, 36]} low={180} />
          <rect y="150" width="320" height="30" fill={c.url('water')} />
        </>
      );
    case 'temple':
      return (
        <>
          <Sky c={c} moon={[58, 30]} />
          <Hills c={c} y={112} />
          <Ground c={c} y={130} />
          {/* a stone temple: plinth, pillared porch and a curved tower */}
          <g>
            <rect x="96" y="118" width="128" height="14" fill={p.stoneB} />
            <rect x="104" y="112" width="112" height="7" fill={p.stone} />
            <path d="M180 112 V56 Q196 30 206 12 Q216 30 232 56 V112 Z" fill={p.stone} transform="translate(-46 0)" />
            <path d="M160 12 Q170 30 186 56 V112 H160 Z" fill="#000" opacity="0.12" />
            {[24, 36, 48, 60, 72, 84, 96].map((y) => <path key={y} d={`M${138 + (y < 56 ? (56 - y) * 0.5 : 0)} ${y} H${182 - (y < 56 ? (56 - y) * 0.5 : 0)}`} stroke={p.stoneB} strokeWidth="1" />)}
            <circle cx="160" cy="9" r="3" fill={GOLD} />
            <path d="M160 6 V-4 L172 0 L160 3" fill="#d2502a" stroke="#8a4a2a" strokeWidth="0.6" />
            <rect x="112" y="70" width="96" height="6" fill={p.stoneB} />
            {[116, 136, 184, 204].map((x) => <rect key={x} x={x - 2.5} y="76" width="5" height="36" fill={p.wallC} opacity="0.85" />)}
            <path d={archPath(146, 80, 28, 32)} fill={p.day ? '#5a3b2a' : '#140e22'} />
            {!p.day && <circle cx="160" cy="104" r="12" fill={c.url('lampGlow')} />}
            <path d="M126 76 Q126 72 124 70 M196 76 Q196 72 198 70" stroke={GOLD} strokeWidth="0.8" />
          </g>
          <Tree c={c} x={34} y={150} s={1.3} />
          <Tree c={c} x={292} y={150} s={1.2} />
        </>
      );
    case 'village':
      return (
        <>
          <Sky c={c} moon={[160, 28]} />
          <Hills c={c} y={108} />
          <Ground c={c} y={126} />
          {[[40, 1], [272, 1.1]].map(([x, s], i) => (
            <g key={i} transform={`translate(${x} 136) scale(${s})`}>
              <rect x="-26" y="-28" width="52" height="30" fill={p.day ? '#c98f5e' : '#5a4258'} />
              <rect x="-26" y="-28" width="52" height="5" fill="#000" opacity="0.1" />
              <path d="M-32 -26 L0 -48 L32 -26 Z" fill={p.day ? '#b99547' : '#4b4049'} />
              <path d="M-32 -26 L0 -48 L0 -26 Z" fill="#fff" opacity="0.08" />
              {[-20, -10, 0, 10, 20].map((dx) => <path key={dx} d={`M${dx} -26 L${dx * 0.3} -44`} stroke="#000" opacity="0.12" strokeWidth="0.8" />)}
              <rect x="-6" y="-18" width="12" height="20" rx="5" fill={p.day ? '#5a3a24' : '#f1b65a'} opacity={p.day ? 1 : 0.85} />
              <path d="M-24 0 H24" stroke="#fff" strokeWidth="1.2" strokeDasharray="2 3" opacity="0.5" />
            </g>
          ))}
          <Tree c={c} x={110} y={128} s={0.8} />
          <path d="M150 180 Q170 150 180 126 L188 126 Q186 150 210 180 Z" fill={p.path} opacity="0.6" />
          <Grass c={c} at={[20, 120, 230, 310]} />
        </>
      );
    case 'market':
      return (
        <>
          <Sky c={c} moon={[160, 26]} />
          <Ground c={c} y={124} />
          <path d="M0 40 Q80 50 160 42 T320 44" stroke="#7a4a2a" strokeWidth="0.6" fill="none" />
          {[...Array(12)].map((_, i) => <path key={i} d={`M${i * 27 + 6} ${44 + Math.sin(i) * 2} l4 7 l4 -7 Z`} fill={['#d2502a', GOLD, '#2f7f78', '#8e2453'][i % 4]} />)}
          {[[50, '#b3262e'], [160, '#2f7f78'], [270, '#d08a2a']].map(([x, col], i) => (
            <g key={i} transform={`translate(${x} 130)`}>
              <rect x="-40" y="-40" width="3" height="40" fill="#6b4a30" />
              <rect x="37" y="-40" width="3" height="40" fill="#6b4a30" />
              <path d="M-46 -40 L46 -40 L40 -56 L-40 -56 Z" fill={col as string} />
              {[-36, -20, -4, 12, 28].map((dx) => <path key={dx} d={`M${dx} -56 L${dx - 2} -40 L${dx + 6} -40 L${dx + 6} -56 Z`} fill="#fff" opacity="0.25" />)}
              <path d="M-46 -40 q5 5 10 0 q5 5 10 0 q5 5 10 0 q5 5 10 0 q5 5 10 0 q5 5 10 0 q5 5 10 0 q5 5 10 0 q5 5 10 0 Z" fill={col as string} />
              <rect x="-38" y="-14" width="76" height="14" fill={p.day ? '#a8743e' : '#4b3a4e'} />
              {[-28, -14, 2, 18, 30].map((dx, k) => <ellipse key={dx} cx={dx} cy="-17" rx="5" ry="4" fill={['#c2622f', '#e0b445', '#7a9b4a', '#b3262e', '#d08a2a'][(k + i) % 5]} />)}
              {!p.day && <circle cx="0" cy="-30" r="18" fill={c.url('lampGlow')} />}
            </g>
          ))}
        </>
      );
    case 'field':
      return (
        <>
          <Sky c={c} moon={[240, 30]} />
          <Hills c={c} y={104} />
          <rect y="120" width="320" height="60" fill={p.day ? '#9aa95a' : '#2a3a46'} />
          {[0, 1, 2, 3, 4, 5].map((i) => <path key={i} d={`M0 ${124 + i * i * 2 + i * 4} Q160 ${120 + i * i * 2 + i * 4} 320 ${126 + i * i * 2 + i * 4}`} stroke={i % 2 ? (p.day ? '#c9b25a' : '#3c4a52') : (p.day ? '#6f8a3a' : '#22323c')} strokeWidth={2 + i} fill="none" />)}
          <g transform="translate(40 130)">
            <path d="M-14 0 Q-12 -18 0 -22 Q12 -18 14 0 Z" fill={p.day ? '#d9b45a' : '#5a5050'} />
            <path d="M0 -22 Q12 -18 14 0 L4 0 Z" fill="#000" opacity="0.12" />
          </g>
          <g transform="translate(286 124) scale(0.6)">
            <rect x="-20" y="-20" width="40" height="22" fill={p.day ? '#c98f5e' : '#4b3a50'} />
            <path d="M-26 -18 L0 -36 L26 -18 Z" fill={p.day ? '#b99547' : '#3f3646'} />
          </g>
        </>
      );
    case 'hermitage':
      return (
        <>
          <Sky c={c} moon={[70, 30]} />
          <Hills c={c} y={110} />
          <Ground c={c} y={128} />
          <Tree c={c} x={300} y={150} s={1.5} />
          {/* a leaf-roofed hut, a tulsi platform and garden beds */}
          <g transform="translate(250 136)">
            <rect x="-24" y="-24" width="48" height="26" fill={p.day ? '#b88a5a' : '#4f3d55'} />
            <path d="M-32 -22 Q0 -54 32 -22 Z" fill={p.day ? '#7d8f4a' : '#2f3f3a'} />
            <path d="M-32 -22 Q0 -54 0 -46 Z" fill="#fff" opacity="0.08" />
            <rect x="-6" y="-16" width="12" height="18" fill={p.day ? '#4a3020' : '#f0b45a'} opacity={p.day ? 1 : 0.8} />
          </g>
          <g transform="translate(36 150)">
            <rect x="-10" y="-14" width="20" height="14" fill={p.stone} />
            <rect x="-10" y="-14" width="20" height="3" fill={GOLD} opacity="0.7" />
            <path d="M0 -14 q-6 -6 -4 -12 M0 -14 q5 -7 3 -13 M0 -14 v-14" stroke={p.leafB} strokeWidth="2" fill="none" />
          </g>
          {[90, 130, 170].map((x) => <g key={x}><ellipse cx={x} cy="166" rx="16" ry="3.5" fill="#5a3a24" opacity="0.5" />{[-8, 0, 8].map((d) => <path key={d} d={`M${x + d} 166 q-2 -5 -3 -6 M${x + d} 166 q2 -5 3 -6`} stroke={p.leafB} strokeWidth="1.2" fill="none" />)}</g>)}
          <Leaves c={c} at={[[230, 40], [150, 30]]} />
        </>
      );
    case 'palace':
      return (
        <>
          <Sky c={c} moon={[206, 30]} />
          <Ground c={c} y={138} />
          {/* fort walls with domed towers and a great gate */}
          <rect x="0" y="70" width="320" height="70" fill={p.wall} />
          <rect x="0" y="70" width="320" height="6" fill={p.wallC} />
          {[...Array(20)].map((_, i) => <rect key={i} x={i * 16 + 3} y="64" width="9" height="7" fill={p.wall} />)}
          {[40, 280].map((x) => (
            <g key={x}>
              <rect x={x - 18} y="46" width="36" height="94" fill={p.wallB} />
              <rect x={x - 18} y="46" width="10" height="94" fill="#fff" opacity="0.06" />
              <path d={`M${x - 20} 46 Q${x - 20} 22 ${x} 16 Q${x + 20} 22 ${x + 20} 46 Z`} fill={p.wallC} />
              <path d={`M${x} 16 V8`} stroke={GOLD} strokeWidth="1.4" />
              <path d={archPath(x - 7, 70, 14, 20)} fill={p.day ? '#6b4a30' : '#f0b45a'} opacity={p.day ? 0.8 : 0.7} />
            </g>
          ))}
          <path d={archPath(130, 86, 60, 54)} fill={p.wallB} />
          <path d={archPath(136, 94, 48, 46)} fill={p.day ? '#7a4a2a' : '#1e1630'} />
          <path d="M160 94 V140" stroke="#000" opacity="0.3" strokeWidth="1" />
          {[[148, 108], [172, 108], [148, 124], [172, 124]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.6" fill={GOLD} />)}
          <path d="M0 76 H320" stroke={GOLD} strokeWidth="0.8" opacity="0.7" />
        </>
      );
    case 'hall':
    case 'court':
    case 'chamber': {
      // inside the palace: a painted wall, arches open to the sky, a patterned floor
      const arches = bg === 'chamber' ? [[110, 34, 100, 86]] : [[22, 44, 52, 74], [96, 44, 52, 74], [172, 44, 52, 74], [246, 44, 52, 74]];
      return (
        <>
          <rect width="320" height="180" fill={p.wall} />
          <rect width="320" height="24" fill={p.wallB} />
          <path d="M0 24 H320" stroke={GOLD} strokeWidth="1.2" />
          {[...Array(16)].map((_, i) => <path key={i} d={`M${i * 20 + 10} 24 l4 5 l-4 5 l-4 -5 Z`} fill={GOLD} opacity="0.7" />)}
          {arches.map(([x, y, w, h], i) => (
            <g key={i}>
              <clipPath id={c.id(`arch${i}`)}><path d={archPath(x, y, w, h)} /></clipPath>
              <g clipPath={`url(#${c.id(`arch${i}`)})`}>
                <rect x={x} y={y - w} width={w} height={h + w} fill={c.url('sky')} />
                {i === (bg === 'chamber' ? 0 : 2) && (p.day
                  ? <circle cx={x + w * 0.6} cy={y + 14} r="8" fill="#fff3cf" />
                  : <><circle cx={x + w * 0.6} cy={y + 16} r="16" fill={c.url('moonGlow')} /><circle cx={x + w * 0.6} cy={y + 16} r="7" fill="#fff4d2" /></>)}
                {!p.day && STARS.slice(0, 8).map((s, k) => <circle key={k} cx={x + (s.x % w)} cy={y + (s.y % 40) - 6} r="0.6" fill="#fff" opacity="0.7" />)}
                <path d={`M${x} ${y + h} Q${x + w / 2} ${y + h - 16} ${x + w} ${y + h} Z`} fill={p.leafC} opacity="0.7" />
              </g>
              <path d={archPath(x, y, w, h)} fill="none" stroke={GOLD} strokeWidth="1.4" />
              <path d={archPath(x - 3, y - 3, w + 6, h + 3)} fill="none" stroke={p.wallB} strokeWidth="2" />
            </g>
          ))}
          {bg === 'chamber' && (
            <>
              <path d="M70 26 Q96 80 84 150 L70 150 Z" fill="#8e2453" />
              <path d="M250 26 Q224 80 236 150 L250 150 Z" fill="#8e2453" />
              <path d="M70 26 Q96 80 84 150 L80 150 Q88 80 70 30 Z" fill="#fff" opacity="0.12" />
              <path d="M70 26 H250" stroke={GOLD} strokeWidth="2" />
            </>
          )}
          {bg !== 'chamber' && [10, 85, 161, 235, 310].map((x) => (
            <g key={x}>
              <rect x={x - 4} y="34" width="8" height="114" fill={p.wallC} />
              <rect x={x + 1} y="34" width="3" height="114" fill="#000" opacity="0.1" />
              <rect x={x - 6} y="34" width="12" height="4" fill={GOLD} />
              <rect x={x - 6} y="144" width="12" height="5" fill={p.wallB} />
            </g>
          ))}
          <rect y="148" width="320" height="32" fill={p.day ? '#b78553' : '#2d2448'} />
          <path d="M0 148 H320" stroke={GOLD} strokeWidth="1" />
          {[...Array(9)].map((_, i) => <path key={i} d={`M${i * 40} 180 L${i * 40 + 20} 150 L${i * 40 + 40} 180`} stroke="#000" strokeWidth="1" opacity="0.08" fill="none" />)}
          {bg === 'court' && (
            <g>
              {/* a carpet runner and the throne under a royal parasol */}
              <path d="M126 180 L144 148 H176 L194 180 Z" fill="#8e1f2c" />
              <path d="M130 180 L146 150 H174 L190 180" stroke={GOLD} strokeWidth="1" fill="none" />
              <rect x="134" y="104" width="52" height="40" rx="4" fill="#7a1d2a" />
              <path d="M134 104 Q160 86 186 104" fill={GOLD} />
              <rect x="130" y="140" width="60" height="10" fill={GOLD} />
              <rect x="130" y="140" width="60" height="3" fill="#fff" opacity="0.25" />
              <path d="M160 70 V100" stroke={GOLD} strokeWidth="1.4" />
              <path d="M136 76 Q160 56 184 76 Z" fill="#b3262e" />
              <path d="M136 76 q4 4 8 0 q4 4 8 0 q4 4 8 0 q4 4 8 0 q4 4 8 0 q4 4 8 0" stroke={GOLD} strokeWidth="1" fill="none" />
            </g>
          )}
          {bg !== 'chamber' && [60, 260].map((x, i) => (
            <g key={x} transform={`translate(${x} 40)`}>
              <path d="M0 -16 V-4" stroke={GOLD} strokeWidth="0.7" />
              <path d="M-5 -4 Q0 4 5 -4 Z" fill={GOLD} />
              <g transform="translate(0 -4)"><Flame c={c} size={0.6 + i * 0.02} /></g>
            </g>
          ))}
        </>
      );
    }
  }
}

// ---------------------------------------------------------------------------
// People: one painted figure builder, dressed by a "look"

type Dress = 'dhoti' | 'sari' | 'robe' | 'kurta' | 'armor';
type Head = 'crown' | 'tiara' | 'veilcrown' | 'turban' | 'topknot' | 'matted' | 'veil' | 'cap' | 'helmet' | 'wrap' | 'short' | 'long' | 'bald';
interface Look {
  skin: string; dress: Dress; main: string; second: string; trim?: string; head: Head;
  hair?: string; headCloth?: string; beard?: 'mustache' | 'short' | 'long'; beardColor?: string;
  cape?: string; jewel?: boolean; mark?: 'tilak' | 'bindi' | 'ash'; thread?: boolean; hold?: Hold; beads?: boolean;
}

const LOOKS: Partial<Record<FigKind, Look>> = {
  vikram: { skin: '#c68a58', dress: 'kurta', main: '#8c1d2c', second: '#efe2c2', head: 'crown', beard: 'mustache', cape: '#262a6b', jewel: true, mark: 'tilak', hold: 'sword' },
  king: { skin: '#c89064', dress: 'kurta', main: '#c46e28', second: '#f1e4c6', head: 'crown', beard: 'short', cape: '#5d1e3c', jewel: true, mark: 'tilak' },
  queen: { skin: '#d29a6c', dress: 'sari', main: '#8e2453', second: '#d9a14a', head: 'veilcrown', headCloth: '#b8507a', jewel: true, mark: 'bindi' },
  princess: { skin: '#d7a273', dress: 'sari', main: '#d0607a', second: '#efc36b', head: 'tiara', jewel: true, mark: 'bindi' },
  prince: { skin: '#c48c5c', dress: 'kurta', main: '#2f6f8f', second: '#f1e4c6', head: 'turban', headCloth: '#e0a33a', jewel: true },
  youngMan: { skin: '#b97a4b', dress: 'dhoti', main: '#efe6d2', second: '#c0612f', head: 'short' },
  youngWoman: { skin: '#c88d5f', dress: 'sari', main: '#2f7f78', second: '#e3b04b', head: 'long', jewel: true, mark: 'bindi' },
  brahmin: { skin: '#c99366', dress: 'dhoti', main: '#f2ead6', second: '#e08a2e', head: 'topknot', mark: 'ash', thread: true },
  sage: { skin: '#b9825a', dress: 'robe', main: '#d9822b', second: '#b5651d', head: 'matted', hair: '#6d625c', beard: 'long', beardColor: '#e6e0d4', mark: 'ash', beads: true, hold: 'staff' },
  magician: { skin: '#a8785a', dress: 'robe', main: '#3c2b5c', second: '#22183a', trim: '#b8902e', head: 'matted', hair: '#2a2228', beard: 'long', beardColor: '#4a4248', mark: 'tilak', beads: true },
  merchant: { skin: '#c18a5e', dress: 'kurta', main: '#d9b24e', second: '#f5ecd8', head: 'turban', headCloth: '#a8322d', beard: 'mustache', jewel: true, mark: 'tilak' },
  thief: { skin: '#a8724c', dress: 'kurta', main: '#3c3442', second: '#2a2430', trim: '#5a4c5e', head: 'wrap', headCloth: '#26202c' },
  washerman: { skin: '#a8724c', dress: 'dhoti', main: '#ebe6da', second: '#5c8fb0', head: 'cap', headCloth: '#f1efe8', beard: 'mustache' },
  farmer: { skin: '#a5703f', dress: 'dhoti', main: '#efe3c8', second: '#7a9b4a', head: 'cap', headCloth: '#f2ede0', beard: 'mustache' },
  soldier: { skin: '#b07a4e', dress: 'armor', main: '#7a2f2a', second: '#c9b98f', head: 'helmet', beard: 'mustache', hold: 'spear' },
  child: { skin: '#c48c5c', dress: 'kurta', main: '#e07a3a', second: '#f3e6c8', head: 'short' },
  girl: { skin: '#c88d5f', dress: 'sari', main: '#e3b04b', second: '#b3262e', head: 'long', mark: 'bindi' },
  oldMan: { skin: '#b5845e', dress: 'kurta', main: '#d8cfbf', second: '#efe8da', head: 'bald', hair: '#e8e4dc', beard: 'short', beardColor: '#e8e4dc', mark: 'tilak' },
  oldWoman: { skin: '#b98a64', dress: 'sari', main: '#b9a688', second: '#7a5f46', head: 'veil', headCloth: '#c9b796', hair: '#d8d4cc', mark: 'bindi' },
  spirit: { skin: '#cfeae4', dress: 'sari', main: '#a9e0d6', second: '#e6fff8', trim: '#f2d77a', head: 'tiara', hair: '#5ea9a6', jewel: true },
};

/** Draw a hand-held thing at the right hand (about 13, -33). */
function Held({ hold, look, c, gold }: { hold: Hold; look: Look; c: Ctx; gold?: boolean }) {
  const wood = '#7a5232';
  switch (hold) {
    case 'sword': return <><path d="M13 -32 L16.5 -6" stroke="#dfe5ee" strokeWidth="1.7" strokeLinecap="round" /><path d="M11.2 -34.2 L15 -32.6" stroke={GOLD} strokeWidth="1.5" /><circle cx="12.6" cy="-35.4" r="1" fill={GOLD} /></>;
    case 'spear': return <><path d="M14 -1 V-78" stroke={wood} strokeWidth="1.3" /><path d="M14 -86 L16 -78 L12 -78 Z" fill="#d7dde6" /></>;
    case 'staff': case 'oar': return <><path d="M14 -1 V-66" stroke={wood} strokeWidth="1.6" strokeLinecap="round" />{hold === 'oar' ? <path d="M12 -2 Q14 6 16 -2 L15 -14 L13 -14 Z" fill={wood} /> : <circle cx="14" cy="-67" r="1.6" fill={GOLD} />}</>;
    case 'hoe': return <><path d="M13 -33 L20 -2" stroke={wood} strokeWidth="1.5" /><path d="M18 -3 L25 -1 L24 2 L17 0 Z" fill="#8a929e" /></>;
    case 'axe': return <><path d="M13 -33 L16 -10" stroke={wood} strokeWidth="1.5" /><path d="M14.5 -14 Q20 -18 21 -10 Q18 -9 15.6 -9 Z" fill={gold ? GOLD : '#8a929e'} /></>;
    case 'basket': return <><ellipse cx="15" cy="-29" rx="6" ry="4.5" fill="#b08a55" /><path d="M9 -29 Q15 -25 21 -29" stroke="#7a5a32" strokeWidth="0.8" fill="none" /><path d="M10 -32 Q15 -35 20 -32" fill="#e8e4f0" /></>;
    case 'sack': return <path d="M3 -53 Q12 -61 18 -51 Q16 -43 7 -45 Z" fill="#b48d56" />;
    case 'scroll': return <><rect x="11.5" y="-38" width="3.4" height="8" fill="#efe2bf" /><rect x="11" y="-39" width="4.4" height="1.4" fill={wood} /><rect x="11" y="-30.6" width="4.4" height="1.4" fill={wood} /></>;
    case 'flute': return <path d="M-6 -52.5 L12 -50" stroke="#c9a35a" strokeWidth="1.3" strokeLinecap="round" />;
    case 'lamp': return <g transform="translate(13 -33)"><path d="M-3 0 Q0 3 3 0 Z" fill="#b5592e" /><Flame c={c} size={0.6} /></g>;
    case 'bow': return <><path d="M-13 -50 Q-21 -30 -13 -8" stroke={wood} strokeWidth="1.5" fill="none" /><path d="M-13 -50 L-13 -8" stroke="#eee" strokeWidth="0.4" /></>;
    case 'herb': return <g transform="translate(13 -33)"><circle r="5" fill="#bff5a0" opacity="0.35" className="ta-glow" /><path d="M0 0 Q1 -4 0 -7 M0 -3 q3 -2 4 -1 M0 -5 q-3 -2 -4 -1" stroke="#4f9a3a" strokeWidth="1" fill="none" /></g>;
    case 'pot': return <g transform="translate(14 -30)"><path d="M-4 3 Q-6 -1 -3 -4 L3 -4 Q6 -1 4 3 Z" fill="#b5592e" /><rect x="-2.5" y="-5.4" width="5" height="1.6" fill={GOLD} /></g>;
    case 'coins': return <g transform="translate(14 -30)"><path d="M-3.5 3 Q-5 -2 -1 -3 L1 -3 Q5 -2 3.5 3 Z" fill="#8a3a2a" /><path d="M-1.5 -3 L0 -5 L1.5 -3" stroke={GOLD} strokeWidth="0.8" fill="none" /><circle cx="5" cy="3" r="1.4" fill={GOLD} /></g>;
    case 'baby': return <g><ellipse cx="0" cy="-38" rx="7" ry="3.6" fill="#f1e8d8" /><circle cx="-5" cy="-39" r="2.4" fill={look.skin} /><path d="M-2 -40 Q2 -36 6 -38" stroke={GOLD} strokeWidth="0.6" fill="none" /></g>;
    case 'bound': return <><path d="M-2 -33 Q0 -31 2 -33" stroke="#b08a55" strokeWidth="1.4" fill="none" /><path d="M0 -32 Q-8 -20 -18 -22" stroke="#b08a55" strokeWidth="0.8" fill="none" /></>;
    default: return null;
  }
}

function Human({ look, kind, sleep, c }: { look: Look; kind: FigKind; sleep?: boolean; c: Ctx }) {
  const L = look;
  const trim = L.trim ?? GOLD;
  const hair = L.hair ?? '#1c130f';
  const hold = L.hold ?? 'none';
  const bare = L.dress === 'dhoti';
  const long = L.dress === 'sari' || L.dress === 'robe';
  const arm = bare || L.dress === 'sari' ? L.skin : L.main;
  const shade = '#000';
  // the right arm bends forward when the hand holds something; both arms come together for a flute, a baby or bound hands
  const both = hold === 'flute' || hold === 'baby' || hold === 'bound';
  const rArm = hold === 'flute' ? 'M8.5 -46 Q9 -48 6 -51' : hold === 'sack' ? 'M8.5 -46 Q12 -50 10 -53' : both ? 'M8.5 -46 Q9 -36 2 -33'
    : hold !== 'none' ? 'M8.5 -46 Q13.5 -40 13 -33.5' : 'M8.5 -46 Q12.5 -38 12 -28';
  const rHand: [number, number] = hold === 'flute' ? [6, -51] : hold === 'sack' ? [10, -53] : both ? [2, -33] : hold !== 'none' ? [13, -33] : [12, -27.5];
  const lArm = hold === 'flute' ? 'M-8.5 -46 Q-7 -46 -3 -52' : both ? 'M-8.5 -46 Q-9 -36 -2 -33' : hold === 'bow' ? 'M-8.5 -46 Q-13 -38 -13 -30' : 'M-8.5 -46 Q-12.5 -38 -12 -28';
  const lHand: [number, number] = hold === 'flute' ? [-3, -52] : both ? [-2, -33] : hold === 'bow' ? [-13, -29.5] : [-12, -27.5];
  const isWoman = L.dress === 'sari';
  return (
    <>
      {L.cape && <><path d="M-9 -47 Q-16 -22 -17 -2 L17 -2 Q16 -22 9 -47 Z" fill={L.cape} /><path d="M4 -47 L9 -47 Q16 -22 17 -2 L10 -2 Z" fill={shade} opacity="0.2" /></>}
      {(L.head === 'long' || L.head === 'tiara' || isWoman || L.head === 'matted') && <path d="M-5.6 -59 Q-8.4 -50 -7.4 -37 L7.4 -37 Q8.4 -50 5.6 -59 Z" fill={hair} />}
      {/* legs and feet */}
      {!long && <>
        <path d="M-6.4 -30 L-2 -30 L-2.6 -2 L-5.6 -2 Z" fill={bare ? L.skin : L.second} />
        <path d="M2 -30 L6.4 -30 L5.6 -2 L2.6 -2 Z" fill={bare ? L.skin : L.second} />
        <path d="M2 -30 L6.4 -30 L5.6 -2 L4.4 -2 Z" fill={shade} opacity="0.15" />
      </>}
      <ellipse cx="-4.4" cy="-1" rx="3.2" ry="1.5" fill="#3a2418" />
      <ellipse cx="4.4" cy="-1" rx="3.2" ry="1.5" fill="#3a2418" />
      {/* lower garment */}
      {L.dress === 'dhoti' && <>
        <path d="M-9 -33 Q0 -35 9 -33 L8.6 -12 Q5 -10 2 -12 L0 -21 L-2 -12 Q-5 -10 -8.6 -12 Z" fill={L.main} />
        <path d="M-1 -32 L-3 -13 M3 -32 L4 -13" stroke={shade} strokeWidth="0.6" opacity="0.15" />
        <path d="M3 -33.5 L9 -33 L8.6 -12 Q5 -10 3 -11.6 Z" fill={shade} opacity="0.12" />
        <path d="M-8.6 -12 Q-5 -10 -2 -12 M2 -12 Q5 -10 8.6 -12" stroke={trim} strokeWidth="0.9" fill="none" />
      </>}
      {L.dress === 'sari' && <>
        <path d="M-8 -33 Q0 -35 8 -33 L13.4 -1.6 Q0 1.4 -13.4 -1.6 Z" fill={L.main} />
        <path d="M-2 -31 L-4.5 -1 M1 -31 L1 -0.5 M4 -31 L6.5 -1" stroke={shade} strokeWidth="0.6" opacity="0.15" />
        <path d="M3.5 -33.5 L8 -33 L13.4 -1.6 Q10 -0.6 7 -0.6 Z" fill={shade} opacity="0.13" />
        <path d="M-13.1 -4.4 Q0 -1.4 13.1 -4.4 L13.4 -1.6 Q0 1.4 -13.4 -1.6 Z" fill={L.trim ?? L.second} />
      </>}
      {L.dress === 'robe' && <>
        <path d="M-9 -34 L-11.6 -1.6 Q0 0.8 11.6 -1.6 L9 -34 Z" fill={L.main} />
        <path d="M3 -34 L9 -34 L11.6 -1.6 Q8 -0.8 6 -0.8 Z" fill={shade} opacity="0.15" />
        <path d="M-11.4 -3.6 Q0 -1.2 11.4 -3.6" stroke={trim} strokeWidth="1.1" fill="none" />
      </>}
      {(L.dress === 'kurta' || L.dress === 'armor') && <>
        <path d="M-9.4 -34 L-11 -13 Q0 -11 11 -13 L9.4 -34 Z" fill={L.main} />
        <path d="M3 -34 L9.4 -34 L11 -13 Q8 -12 6 -12 Z" fill={shade} opacity="0.15" />
        <path d="M-11 -13.4 Q0 -11.4 11 -13.4" stroke={trim} strokeWidth="1" fill="none" />
        {L.dress === 'armor' && [-6, -2, 2, 6].map((x) => <circle key={x} cx={x} cy="-20" r="0.7" fill={trim} />)}
      </>}
      {/* body */}
      <path d="M-9 -47 Q-10.4 -40 -8.6 -32 L8.6 -32 Q10.4 -40 9 -47 Q0 -50 -9 -47 Z" fill={bare ? L.skin : isWoman ? L.second : L.main} />
      {bare && <path d="M-9 -47.4 L-4.6 -47.8 L9 -35.4 L8.8 -31.6 Z" fill={L.second} />}
      {L.thread && <path d="M-6 -48 L7 -32" stroke="#f4efe2" strokeWidth="0.6" />}
      {isWoman && <><path d="M3 -48.6 L9 -47 L-6 -31.4 L-9.2 -33 Z" fill={L.main} /><path d="M3 -48.6 L-9.2 -33" stroke={L.trim ?? L.second} strokeWidth="0.9" /></>}
      {!bare && !isWoman && <path d="M0 -48.6 L0 -33" stroke={trim} strokeWidth="0.9" />}
      {L.dress === 'armor' && <circle cx="0" cy="-41" r="3.6" fill={trim} stroke="#7a6a3a" strokeWidth="0.5" />}
      <path d="M3 -48.6 Q8 -48.4 9 -47 Q10.4 -40 8.6 -32 L4 -32 Z" fill={shade} opacity="0.13" />
      <rect x="-9" y="-34.6" width="18" height="2.6" rx="1" fill={trim} />
      {/* arms and hands */}
      <path d={lArm} stroke={arm} strokeWidth="4" strokeLinecap="round" fill="none" />
      <path d={rArm} stroke={arm} strokeWidth="4" strokeLinecap="round" fill="none" />
      {isWoman && <><circle cx={lHand[0]} cy={lHand[1] - 2} r="1.9" fill="none" stroke={GOLD} strokeWidth="0.7" /><circle cx={rHand[0]} cy={rHand[1] - 2} r="1.9" fill="none" stroke={GOLD} strokeWidth="0.7" /></>}
      {hold !== 'baby' && <Held hold={hold} look={L} c={c} gold={kind === 'spirit'} />}
      <circle cx={lHand[0]} cy={lHand[1]} r="1.9" fill={L.skin} />
      <circle cx={rHand[0]} cy={rHand[1]} r="1.9" fill={L.skin} />
      {hold === 'baby' && <Held hold={hold} look={L} c={c} />}
      {/* neck, jewels and head */}
      <path d="M-2.2 -51 L2.2 -51 L2.6 -46.6 L-2.6 -46.6 Z" fill={L.skin} />
      {L.jewel && <><path d="M-5 -47.6 Q0 -42.4 5 -47.6" stroke={GOLD} strokeWidth="1.1" fill="none" /><circle cx="0" cy="-44.2" r="0.9" fill="#b3262e" /></>}
      {L.beads && <path d="M-5 -47.6 Q0 -40 5 -47.6" stroke="#6b3a24" strokeWidth="1.2" strokeDasharray="1 0.6" fill="none" />}
      <ellipse cx="-5" cy="-56" rx="1" ry="1.6" fill={L.skin} />
      <ellipse cx="5" cy="-56" rx="1" ry="1.6" fill={L.skin} />
      <ellipse cx="0" cy="-56.5" rx="5" ry="5.9" fill={L.skin} />
      <path d="M1.5 -62.2 Q6 -57 1.5 -50.8 Q5.3 -54 5 -57 Q4.6 -61 1.5 -62.2 Z" fill={shade} opacity="0.12" />
      {isWoman && L.jewel && <><circle cx="-5.2" cy="-53.6" r="0.8" fill={GOLD} /><circle cx="5.2" cy="-53.6" r="0.8" fill={GOLD} /></>}
      {/* face: almond eyes, brows, nose and a calm mouth */}
      {sleep
        ? <path d="M-3.4 -56.2 Q-2.2 -55.4 -1 -56.2 M1 -56.2 Q2.2 -55.4 3.4 -56.2" stroke={INK} strokeWidth="0.7" fill="none" />
        : <><path d="M-3.4 -56.6 Q-2.2 -57.7 -1 -56.6 Q-2.2 -56 -3.4 -56.6 Z M1 -56.6 Q2.2 -57.7 3.4 -56.6 Q2.2 -56 1 -56.6 Z" fill={INK} />
          <circle cx="-2.1" cy="-56.8" r="0.25" fill="#fff" /><circle cx="2.3" cy="-56.8" r="0.25" fill="#fff" /></>}
      <path d="M-3.7 -58.6 Q-2.3 -59.4 -1 -58.8 M1 -58.8 Q2.3 -59.4 3.7 -58.6" stroke={L.head === 'bald' ? hair : '#1c130f'} strokeWidth="0.55" fill="none" />
      <path d="M0 -56 L-0.5 -54 L0.4 -53.8" stroke="#000" strokeWidth="0.45" opacity="0.35" fill="none" />
      <path d="M-1.3 -52.5 Q0 -51.8 1.3 -52.5" stroke="#7a3326" strokeWidth="0.7" fill="none" />
      {L.mark === 'tilak' && <path d="M0 -61 V-58.6" stroke="#c0392b" strokeWidth="0.9" />}
      {L.mark === 'bindi' && <circle cx="0" cy="-59.2" r="0.6" fill="#b3122e" />}
      {L.mark === 'ash' && <><path d="M-2.4 -60.6 H2.4 M-2.4 -59.6 H2.4" stroke="#f4efe6" strokeWidth="0.45" /><circle cx="0" cy="-60.1" r="0.45" fill="#c0392b" /></>}
      {/* beards */}
      {L.beard === 'mustache' && <path d="M-2.6 -53.2 Q0 -54.4 2.6 -53.2 Q1 -53 0 -53.6 Q-1 -53 -2.6 -53.2 Z" fill={L.beardColor ?? hair} />}
      {L.beard === 'short' && <path d="M-4.8 -55 Q-5 -49.4 0 -48.2 Q5 -49.4 4.8 -55 Q2.6 -51.6 0 -51.8 Q-2.6 -51.6 -4.8 -55 Z" fill={L.beardColor ?? hair} />}
      {L.beard === 'long' && <path d="M-4.8 -55 Q-5.6 -46 0 -40 Q5.6 -46 4.8 -55 Q2.6 -51.4 0 -51.8 Q-2.6 -51.4 -4.8 -55 Z" fill={L.beardColor ?? hair} />}
      {(L.beard === 'short' || L.beard === 'long') && <path d="M-2.4 -53.2 Q0 -54.2 2.4 -53.2" stroke={L.beardColor ?? hair} strokeWidth="1" fill="none" />}
      <HeadWear L={L} hair={hair} kind={kind} />
    </>
  );
}

function HeadWear({ L, hair, kind }: { L: Look; hair: string; kind: FigKind }) {
  const shortHair = <path d="M-5.2 -57 Q-5.6 -63.6 0 -63.3 Q5.6 -63.6 5.2 -57 Q4 -60.6 0 -60.8 Q-4 -60.6 -5.2 -57 Z" fill={hair} />;
  const partHair = <path d="M-5.3 -55.6 Q-5.9 -63.7 0 -63.4 Q5.9 -63.7 5.3 -55.6 Q4.6 -60.6 0.4 -61.4 L0 -60.2 L-0.4 -61.4 Q-4.6 -60.6 -5.3 -55.6 Z" fill={hair} />;
  switch (L.head) {
    case 'crown':
      return <>{shortHair}<path d="M-5.6 -60 L-6.2 -66 L-3 -63.6 L0 -70 L3 -63.6 L6.2 -66 L5.6 -60 Z" fill={GOLD} /><path d="M-5.6 -60 L5.6 -60" stroke="#a37a1e" strokeWidth="0.8" /><circle cx="0" cy="-63" r="1" fill="#b3262e" />{kind === 'vikram' && <path d="M0 -70 Q2 -74 4 -73" stroke="#f4efe6" strokeWidth="1" fill="none" />}</>;
    case 'tiara':
      return <>{partHair}<path d="M-4.6 -61.6 Q0 -63.2 4.6 -61.6 L3.4 -63.4 L0 -66.2 L-3.4 -63.4 Z" fill={L.trim ?? GOLD} /><path d="M0 -61.4 V-59.6" stroke={GOLD} strokeWidth="0.5" /><circle cx="0" cy="-59.4" r="0.6" fill={GOLD} /></>;
    case 'veilcrown':
      return <><path d="M-6.8 -54 Q-7.6 -65 0 -65.4 Q7.6 -65 6.8 -54 L9 -40 L5.4 -46 Q5.6 -56 5.2 -58 Q4 -61.4 0 -61.6 Q-4 -61.4 -5.2 -58 Q-5.6 -56 -5.4 -46 L-9 -40 Z" fill={L.headCloth} opacity="0.92" />{partHair}<path d="M-4 -62 L-4.4 -66 L-2 -64.4 L0 -68 L2 -64.4 L4.4 -66 L4 -62 Z" fill={GOLD} /></>;
    case 'veil':
      return <>{partHair}<path d="M-6.8 -54 Q-7.6 -65 0 -65.4 Q7.6 -65 6.8 -54 L8.6 -42 L5.2 -47 Q5.6 -56 5.2 -58 Q4 -61.4 0 -61.6 Q-4 -61.4 -5.2 -58 Q-5.6 -56 -5.2 -47 L-8.6 -42 Z" fill={L.headCloth} /><path d="M-6.8 -54 Q-7.6 -65 0 -65.4 Q7.6 -65 6.8 -54" stroke={L.second} strokeWidth="0.7" fill="none" /></>;
    case 'turban':
      return <><path d="M-5.8 -57.4 Q-7.2 -65.6 0 -66.8 Q7.2 -65.6 5.8 -57.4 Q0 -60.6 -5.8 -57.4 Z" fill={L.headCloth} /><path d="M-5.6 -60.4 Q0 -64 5.6 -60.4 M-4.6 -63.2 Q0 -66 4.6 -63.2" stroke="#000" strokeWidth="0.5" opacity="0.2" fill="none" /><circle cx="0" cy="-63.6" r="1" fill={GOLD} /><path d="M0 -64.4 Q1.6 -69 3.6 -69.4" stroke={GOLD} strokeWidth="0.8" fill="none" /></>;
    case 'topknot':
      return <><path d="M-5 -55 Q-5.4 -58 -4.2 -60 M5 -55 Q5.4 -58 4.2 -60" stroke={hair} strokeWidth="1" fill="none" /><circle cx="0" cy="-63.2" r="1.5" fill={hair} /></>;
    case 'matted':
      return <><path d="M-5.2 -57 Q-6 -64 -3 -69.6 Q0 -72.4 3 -69.6 Q6 -64 5.2 -57 Q0 -61.2 -5.2 -57 Z" fill={hair} /><path d="M-3.6 -63 Q0 -64.6 3.6 -63 M-3 -66.4 Q0 -67.6 3 -66.4" stroke="#000" strokeWidth="0.5" opacity="0.3" fill="none" /></>;
    case 'cap':
      return <><path d="M-5.6 -58 Q-6 -64.2 0 -64.8 Q6 -64.2 5.6 -58 Q0 -60.2 -5.6 -58 Z" fill={L.headCloth} /><path d="M5 -60 Q8 -58 8 -54" stroke={L.headCloth} strokeWidth="1.2" fill="none" /><path d="M-5.4 -59.4 Q0 -62 5.4 -59.4" stroke="#000" strokeWidth="0.4" opacity="0.2" fill="none" /></>;
    case 'helmet':
      return <><path d="M-5.9 -58 Q-6.2 -64.4 0 -69.4 Q6.2 -64.4 5.9 -58 Z" fill="#8c95a6" /><path d="M-5.9 -58 L5.9 -58" stroke={GOLD} strokeWidth="1.2" /><path d="M2 -66 Q4 -62 5 -58.6" stroke="#fff" strokeWidth="0.6" opacity="0.4" fill="none" /><circle cx="0" cy="-70" r="0.9" fill={GOLD} /></>;
    case 'wrap':
      return <><path d="M-5.4 -57.4 Q-5.8 -64.4 0 -64.4 Q5.8 -64.4 5.4 -57.4 Z" fill={L.headCloth} /><path d="M-5.1 -55.4 Q0 -54.6 5.1 -55.4 Q5 -50.6 0 -50 Q-5 -50.6 -5.1 -55.4 Z" fill={L.headCloth} /><path d="M5 -60 Q9 -58 9.6 -53 M5 -60 Q8.6 -60 10 -57" stroke={L.headCloth} strokeWidth="1" fill="none" /></>;
    case 'bald':
      return <><path d="M-5 -55 Q-5.6 -59 -4 -61 M5 -55 Q5.6 -59 4 -61" stroke={hair} strokeWidth="1.4" fill="none" /><path d="M-2 -62 Q0 -62.8 2 -62" stroke="#fff" strokeWidth="0.6" opacity="0.3" fill="none" /></>;
    case 'long':
      return partHair;
    default:
      return shortHair;
  }
}

// ---------------------------------------------------------------------------
// Betaal and the spirit

/** Betaal: a pale, thin, sly spirit with wild white hair and big bright eyes.
 *  Floats on a wisp; when hanging, legs hook over the branch at (0,0). */
function Betaal({ hang, c }: { hang?: boolean; c: Ctx }) {
  const pale = '#e4eef2', shadow = '#b8cad6', hair = '#f3f6fa';
  return (
    <>
      <circle cx="0" cy="-30" r="26" fill={c.url('aura')} className="ta-glow" />
      {/* hair: flowing back while floating, falling (drawn upwards here) when hanging upside down */}
      {hang
        ? <path d="M-6 -42 Q-9 -52 -5 -62 Q-2 -54 0 -64 Q2 -54 5 -62 Q9 -52 6 -42 Z" fill={hair} />
        : <path d="M-6 -43 Q-15 -36 -13 -20 Q-10 -26 -8 -24 Q-9 -32 -5 -35 Z M6 -43 Q14 -38 13 -26 Q10 -30 7 -32 Z" fill={hair} />}
      {hang ? (
        <>
          <path d="M-2.4 -19 L-3.4 -6 Q-3.6 -1 -8 -1.6" stroke={pale} strokeWidth="2.6" fill="none" strokeLinecap="round" />
          <path d="M2.4 -19 L3 -6 Q3.2 -1 -1.6 -0.8" stroke={shadow} strokeWidth="2.6" fill="none" strokeLinecap="round" />
        </>
      ) : (
        <>
          <path d="M-6 -24 Q-8 -12 -3 -5 Q0 0 3.4 -3 Q0 -6 3 -10 Q7 -16 6 -24 Z" fill="#cfe0e6" opacity="0.9" />
          <path d="M2 -24 L6 -24 Q7 -16 3 -10 Q1 -8 2 -6 Q-1 -10 2 -24 Z" fill={shadow} opacity="0.6" />
        </>
      )}
      <path d="M-5.6 -31 Q0 -33.6 5.6 -31 L4.8 -19 Q0 -17.4 -4.8 -19 Z" fill={pale} />
      <path d="M1.5 -32.6 Q4.6 -32 5.6 -31 L4.8 -19 L2 -18.4 Z" fill={shadow} opacity="0.7" />
      <path d="M-3 -27 Q0 -26 3 -27 M-3 -24.6 Q0 -23.6 3 -24.6" stroke={shadow} strokeWidth="0.5" fill="none" />
      <path d="M-5.2 -30 Q-10.6 -24 -9 -17" stroke={pale} strokeWidth="2" strokeLinecap="round" fill="none" />
      <path d="M5.2 -30 Q10.6 -33 11.4 -38.4" stroke={pale} strokeWidth="2" strokeLinecap="round" fill="none" />
      <path d="M11.4 -38.6 L12 -41.6" stroke={pale} strokeWidth="1.1" strokeLinecap="round" />
      {/* head: pointed ears, arched brows, big eyes, a wide sly grin */}
      <path d="M-6 -40 L-10.6 -43.6 L-6.2 -36.6 Z M6 -40 L10.6 -43.6 L6.2 -36.6 Z" fill={pale} />
      <ellipse cx="0" cy="-39" rx="6.6" ry="7.2" fill={pale} />
      <path d="M2 -45.6 Q6.6 -43 6.4 -38 Q6 -34 2.4 -32.2 Q5 -36 4.6 -40 Q4 -43.6 2 -45.6 Z" fill={shadow} opacity="0.6" />
      {!hang && <path d="M-6.4 -41 Q-6 -47.6 0 -47.4 Q6 -47.6 6.4 -41 Q4.6 -45 3 -43.4 Q1 -46 -1 -44 Q-3.6 -46 -4.4 -43 Q-5.4 -44 -6.4 -41 Z" fill={hair} />}
      <path d="M-4.6 -42.6 Q-2.8 -44.2 -1 -42.8 M1 -42.8 Q2.8 -44.2 4.6 -42.6" stroke="#2b3a5e" strokeWidth="0.7" fill="none" />
      <ellipse cx="-2.6" cy="-40" rx="1.6" ry="1.9" fill="#1b2350" />
      <ellipse cx="2.6" cy="-40" rx="1.6" ry="1.9" fill="#1b2350" />
      <circle cx="-2.1" cy="-40.6" r="0.55" fill="#bff3ff" />
      <circle cx="3.1" cy="-40.6" r="0.55" fill="#bff3ff" />
      <path d="M-3.8 -35.6 Q0 -32 3.8 -35.6 Q0 -34.2 -3.8 -35.6 Z" fill="#1b2350" />
      <path d="M-2 -35 L-1.6 -34.2 L-1.2 -35 M1.2 -35 L1.6 -34.2 L2 -35" stroke="#fff" strokeWidth="0.4" fill="none" />
    </>
  );
}

// ---------------------------------------------------------------------------
// Animals (drawn facing right, feet on the ground at y 0)

function Legs({ xs, top, len, w, fill, back }: { xs: number[]; top: number; len: number; w: number; fill: string; back?: string }) {
  return <>{xs.map((x, i) => <path key={i} d={`M${x - w / 2} ${top} L${x - w / 2 + 0.4} ${top + len} L${x + w / 2 + 0.4} ${top + len} L${x + w / 2} ${top} Z`} fill={i % 2 && back ? back : fill} />)}</>;
}

function Animal({ kind, tint, howl }: { kind: FigKind; tint?: string; howl?: boolean }) {
  const shade = '#000';
  switch (kind) {
    case 'lion': {
      const b = tint ?? '#c99040', m = '#8a4f1e';
      return <>
        <path d="M-22 -18 Q-32 -22 -30 -33" stroke={b} strokeWidth="2" fill="none" /><circle cx="-30" cy="-33" r="2.4" fill={m} />
        <Legs xs={[-18, -13, 10, 15]} top={-16} len={16} w={5} fill={b} back="#a8742f" />
        <ellipse cx="-2" cy="-19" rx="21" ry="9.5" fill={b} />
        <path d="M-22 -16 Q-2 -6 19 -16 Q17 -10 10 -9.6 L-14 -9.6 Q-21 -10 -22 -16 Z" fill={shade} opacity="0.13" />
        <ellipse cx="15" cy="-27" rx="11" ry="12" fill={m} /><ellipse cx="16.4" cy="-27" rx="8" ry="9" fill="#a8622a" />
        <ellipse cx="20" cy="-27" rx="6" ry="6.4" fill={b} />
        <ellipse cx="24.4" cy="-24.4" rx="3.6" ry="2.6" fill="#ecd1a0" /><path d="M26 -26 L27.6 -25 L26 -24 Z" fill={INK} />
        <path d="M20.6 -29 Q22 -30 23.4 -29" stroke={INK} strokeWidth="0.8" fill="none" /><circle cx="16" cy="-32.6" r="1.8" fill={b} />
      </>;
    }
    case 'tiger': {
      const b = tint ?? '#d9782a';
      return <>
        <path d="M-22 -18 Q-34 -16 -34 -28 Q-34 -32 -31 -33" stroke={b} strokeWidth="2.4" fill="none" />
        <Legs xs={[-18, -13, 10, 15]} top={-16} len={16} w={5} fill={b} back="#b8631f" />
        <ellipse cx="-2" cy="-19" rx="21" ry="9" fill={b} />
        {[-16, -10, -4, 2, 8].map((x) => <path key={x} d={`M${x} -27.6 Q${x + 2} -22 ${x} -15`} stroke={INK} strokeWidth="1.4" fill="none" />)}
        <path d="M-22 -16 Q-2 -7 19 -16 Q17 -10 10 -10 L-14 -10 Q-21 -10.6 -22 -16 Z" fill="#f4e6cc" opacity="0.8" />
        <ellipse cx="20" cy="-25" rx="7" ry="6.6" fill={b} />
        <path d="M15 -24 Q20 -18 27 -22 Q26 -26 22 -25 Z" fill="#f4e6cc" /><path d="M26 -24 L27.8 -23.2 L26 -22.2 Z" fill={INK} />
        <path d="M18 -31 L19 -28 M21 -31.6 L21 -28.4" stroke={INK} strokeWidth="0.9" />
        <path d="M21 -26.6 Q22.4 -27.6 23.8 -26.6" stroke="#2b5a2a" strokeWidth="0.9" fill="none" />
        <circle cx="15.4" cy="-30.4" r="2" fill={b} /><circle cx="15.4" cy="-30.4" r="0.9" fill={INK} />
      </>;
    }
    case 'jackal': case 'dog': {
      const jackal = kind === 'jackal';
      const b = tint ?? (jackal ? '#a8865a' : '#9a6a3e');
      const head = howl ? 'M8 -18 Q10 -28 16 -32 L20 -36 L18 -30 Q15 -24 12 -17 Z' : 'M9 -18 Q12 -26 18 -24 L25 -21 Q22 -18 16 -17 Z';
      return <>
        <path d={jackal ? 'M-12 -14 Q-22 -12 -24 -4 Q-18 -8 -12 -10 Z' : 'M-12 -15 Q-18 -22 -14 -26'} fill={jackal ? b : 'none'} stroke={jackal ? 'none' : b} strokeWidth="2" />
        <Legs xs={[-9, -6, 6, 9]} top={-11} len={11} w={3} fill={b} />
        <ellipse cx="-1" cy="-14" rx="13" ry="5.4" fill={b} />
        <path d="M-13 -12 Q0 -7 11 -12 Q10 -9 4 -8.6 L-8 -8.6 Q-12 -9 -13 -12 Z" fill={shade} opacity="0.15" />
        <path d={head} fill={b} />
        {howl ? <><path d="M13 -26 L12 -33 L16 -29 Z" fill={b} /><circle cx="15" cy="-27" r="0.7" fill={INK} /><path d="M19.6 -35.4 L20 -36" stroke={INK} strokeWidth="1.2" /></>
          : <><path d={jackal ? 'M13 -22 L13 -30 L17 -24 Z' : 'M13 -23 Q11 -22 11.6 -17 Q14 -20 15 -23 Z'} fill={jackal ? b : '#6b4626'} /><circle cx="17" cy="-22.6" r="0.75" fill={INK} /><circle cx="25" cy="-21.2" r="1" fill={INK} /></>}
      </>;
    }
    case 'donkey': {
      const b = tint ?? '#8e8a88';
      return <>
        <path d="M-17 -20 Q-21 -14 -20 -8" stroke={b} strokeWidth="1.6" fill="none" /><circle cx="-20" cy="-7.6" r="1.4" fill="#4a4442" />
        <Legs xs={[-13, -9, 9, 13]} top={-16} len={16} w={3.6} fill={b} back="#747070" />
        <ellipse cx="-2" cy="-21" rx="16" ry="8" fill={b} />
        <path d="M-18 -18 Q-2 -10 14 -18 Q12 -14 6 -13.6 L-12 -13.6 Q-17 -14 -18 -18 Z" fill={shade} opacity="0.12" />
        <path d={howl ? 'M8 -24 Q12 -36 18 -40 L24 -38 Q22 -32 15 -24 Z' : 'M8 -24 Q12 -36 18 -36 L26 -28 Q24 -24 16 -24 Z'} fill={b} />
        <path d={howl ? 'M17 -40 L15 -50 L19 -42 Z M19 -40 L20 -50 L21 -40 Z' : 'M16 -36 L12 -46 L18 -37 Z M18 -36 L19 -46 L20 -35 Z'} fill={b} />
        <path d="M9 -26 Q12 -35 16 -37" stroke="#4a4442" strokeWidth="1.4" fill="none" />
        <circle cx={howl ? 19 : 19} cy={howl ? -36 : -32} r="0.8" fill={INK} />
        {howl ? <path d="M23 -37 L26 -34" stroke={INK} strokeWidth="1" /> : <ellipse cx="24" cy="-27.6" rx="2.6" ry="2" fill="#d8d0cc" />}
      </>;
    }
    case 'cow': {
      const b = tint ?? '#efe8dc';
      return <>
        <path d="M-19 -22 Q-23 -14 -22 -6" stroke={b} strokeWidth="1.4" fill="none" /><circle cx="-22" cy="-6" r="1.6" fill="#5a4a3a" />
        <Legs xs={[-15, -11, 10, 14]} top={-15} len={15} w={4} fill={b} back="#cfc6b6" />
        <ellipse cx="-3" cy="-21" rx="18" ry="9" fill={b} />
        <path d="M6 -29 Q10 -36 14 -29 Z" fill={b} />
        <path d="M-21 -18 Q-3 -10 15 -18 Q13 -13 7 -12.6 L-15 -12.6 Q-20 -13 -21 -18 Z" fill={shade} opacity="0.1" />
        <path d="M13 -18 Q16 -10 18 -18" fill="#e3dacb" />
        <path d="M13 -26 Q16 -30 22 -28 L25 -19 Q22 -17 18 -18 Z" fill={b} />
        <path d="M16 -29 Q13 -35 16 -37 M20 -29 Q23 -35 21 -37" stroke="#8a7458" strokeWidth="1.1" fill="none" />
        <circle cx="20.4" cy="-25" r="0.8" fill={INK} /><ellipse cx="24" cy="-19.6" rx="2" ry="1.6" fill="#c9a898" />
      </>;
    }
    case 'horse': {
      const b = tint ?? '#8a5a34';
      return <>
        <path d="M-17 -30 Q-26 -24 -22 -12" stroke="#3a2418" strokeWidth="3" fill="none" />
        <Legs xs={[-14, -10, 10, 14]} top={-24} len={24} w={3} fill={b} back="#6e4628" />
        <ellipse cx="-2" cy="-28" rx="17" ry="8" fill={b} />
        <path d="M8 -32 Q12 -46 18 -50 L26 -42 Q24 -38 20 -40 Q16 -34 14 -26 Z" fill={b} />
        <path d="M9 -32 Q12 -46 18 -50" stroke="#3a2418" strokeWidth="2.2" fill="none" />
        <circle cx="20" cy="-46" r="0.8" fill={INK} />
        <path d="M-18 -25 Q-2 -18 14 -25 Q12 -21 6 -20.6 L-12 -20.6 Q-17 -21 -18 -25 Z" fill={shade} opacity="0.13" />
      </>;
    }
    case 'elephant': {
      const b = tint ?? '#8d8c96';
      return <>
        <path d="M-27 -34 Q-31 -26 -29 -18" stroke={b} strokeWidth="1.6" fill="none" />
        <Legs xs={[-20, -12, 10, 18]} top={-26} len={26} w={8} fill={b} back="#74737e" />
        <ellipse cx="-4" cy="-34" rx="26" ry="16" fill={b} />
        <path d="M-30 -28 Q-4 -12 22 -28 Q20 -20 10 -19 L-18 -19 Q-28 -20 -30 -28 Z" fill={shade} opacity="0.12" />
        <path d="M-18 -48 Q-4 -40 8 -48 L8 -38 Q-5 -32 -18 -38 Z" fill="#9a2232" />
        <path d="M-18 -38 Q-5 -32 8 -38" stroke={GOLD} strokeWidth="1.2" fill="none" />
        <circle cx="22" cy="-40" r="11" fill={b} />
        <path d="M28 -36 Q34 -26 30 -14 Q29 -8 33 -6" stroke={b} strokeWidth="4.4" fill="none" strokeLinecap="round" />
        <path d="M26 -32 Q30 -30 31 -27" stroke="#f4efe2" strokeWidth="1.6" strokeLinecap="round" fill="none" />
        <path d="M12 -48 Q4 -40 10 -28 Q16 -32 17 -40 Z" fill="#7a7984" />
        <circle cx="24.6" cy="-42" r="0.9" fill={INK} />
      </>;
    }
    case 'snake': {
      const b = tint ?? '#5f7d3a';
      return <>
        <ellipse cx="0" cy="-3" rx="13" ry="3.4" fill={b} />
        <ellipse cx="1" cy="-7" rx="9.6" ry="3" fill="#6f8f46" />
        <ellipse cx="0" cy="-3.6" rx="11" ry="1.6" fill="#000" opacity="0.12" />
        <path d="M2 -9 Q8 -12 6 -18 Q4 -23 6 -26" stroke={b} strokeWidth="3.6" fill="none" strokeLinecap="round" />
        <path d="M6 -24 Q0 -27 1 -33 Q6 -38 11 -33 Q12 -27 6 -24 Z" fill={b} />
        <path d="M6 -26 Q3 -28 3.6 -32 Q6 -35 8.6 -32 Q9 -28 6 -26 Z" fill="#c9c27a" />
        <circle cx="4.8" cy="-34.4" r="0.6" fill={INK} /><circle cx="7.4" cy="-34.4" r="0.6" fill={INK} />
        <path d="M6 -31 v2" stroke={INK} strokeWidth="0.5" />
      </>;
    }
    case 'parrot':
      return <>
        <path d="M-1 -6 L-5 8" stroke="#2f7f3a" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M-4 -4 Q-6 -14 0 -17 Q5 -16 4 -8 Q2 -3 -4 -4 Z" fill="#3fa84a" />
        <path d="M-4 -4 Q-5 -11 -1 -13 Q0 -8 -4 -4 Z" fill="#2a7a36" />
        <circle cx="1" cy="-16" r="3.6" fill="#45b552" />
        <path d="M3.6 -17 Q6.6 -16 5 -12.6 Q4 -14 3 -14 Z" fill="#c8302a" />
        <circle cx="1.8" cy="-16.8" r="0.7" fill={INK} />
        <path d="M-1.6 -13.6 Q1 -12.4 3 -13.6" stroke="#1c3a1c" strokeWidth="0.6" fill="none" />
        <path d="M-1 0 v2 M1 0 v2" stroke="#8a6a4a" strokeWidth="0.7" />
      </>;
    case 'myna':
      return <>
        <path d="M-4 -5 L-8 2" stroke="#2a2220" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M-5 -3 Q-6 -12 0 -14 Q5 -13 4 -6 Q2 -1 -5 -3 Z" fill="#4a3428" />
        <path d="M-4 -6 Q-2 -8 0 -7 Q-2 -5 -4 -6 Z" fill="#f4efe6" />
        <circle cx="1" cy="-13" r="3.2" fill="#1f1a18" />
        <path d="M3.6 -13.4 L6.6 -12.4 L3.6 -11.6 Z" fill="#f0c020" />
        <circle cx="2" cy="-13.6" r="1.1" fill="#f0c020" /><circle cx="2" cy="-13.6" r="0.5" fill={INK} />
        <path d="M-1 0 v2 M1 0 v2" stroke="#f0c020" strokeWidth="0.7" />
      </>;
    case 'eagle':
      return <>
        <path d="M-4 -6 Q-30 -26 -46 -10 Q-36 -14 -32 -6 Q-26 -12 -22 -4 Q-16 -10 -12 -2 Z" fill="#6b4226" />
        <path d="M4 -6 Q30 -26 46 -10 Q36 -14 32 -6 Q26 -12 22 -4 Q16 -10 12 -2 Z" fill="#7a4c2c" />
        <path d="M-4 -6 Q-28 -22 -40 -14 Q-24 -18 -8 -4 Z M4 -6 Q28 -22 40 -14 Q24 -18 8 -4 Z" fill="#a8743e" opacity="0.6" />
        <path d="M-5 2 L0 12 L5 2 Z" fill="#5a3620" />
        <ellipse cx="0" cy="-3" rx="5.4" ry="8" fill="#6b4226" />
        <circle cx="0" cy="-12" r="4.2" fill="#efe6d6" />
        <path d="M1.6 -11 Q4 -10 3 -7.6 Q2 -8.6 0.8 -9 Z" fill="#e0a020" />
        <circle cx="1.2" cy="-13" r="0.7" fill={INK} />
      </>;
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------
// Props (drawn with their base at (0,0))

function Prop({ kind, v, c }: { kind: PropKind; v?: string; c: Ctx }) {
  const { p } = c;
  const wood = '#7a5232';
  switch (kind) {
    case 'pot':
      return <>
        {v === 'magic' && <circle cx="0" cy="-12" r="20" fill={c.url('lampGlow')} className="ta-glow" />}
        <path d="M-7 -1 Q-11 -9 -7 -15 Q-4 -17 -4 -19 L4 -19 Q4 -17 7 -15 Q11 -9 7 -1 Z" fill="#b5592e" />
        <path d="M2 -18 Q4 -16 7 -15 Q11 -9 7 -1 L3 -1 Q7 -9 2 -18 Z" fill="#000" opacity="0.15" />
        <path d="M-8.6 -9 Q0 -6 8.6 -9" stroke={GOLD} strokeWidth="1.2" fill="none" />
        <ellipse cx="0" cy="-19" rx="5" ry="1.4" fill="#8a3e22" />
        {v === 'magic' && <path d="M-4.6 -19 Q-3 -24 0 -24.6 Q3 -24 4.6 -19 Z" fill="#f8f3e6" />}
      </>;
    case 'lamp': {
      const big = v === 'big' ? 1.6 : 1;
      return <g>
        {big > 1 && <circle cx="0" cy={-28 * big} r="70" fill={c.url('lampGlow')} opacity="0.8" />}
        <path d={`M-1.2 -1 V${-15 * big} H1.2 V-1 Z`} fill="#b8902e" />
        <ellipse cx="0" cy="-1" rx="5" ry="1.4" fill="#8a6a1e" />
        <path d={`M-5.4 ${-16 * big} Q0 ${-10.6 * big} 5.4 ${-16 * big} Z`} fill="#b5592e" />
        <g transform={`translate(0 ${-16 * big})`}><Flame c={c} size={big} /></g>
      </g>;
    }
    case 'sword':
      return <><path d="M-16 -1.6 L12 -1.6" stroke="#dfe5ee" strokeWidth="2" strokeLinecap="round" /><path d="M12 -4.4 V1.2" stroke={GOLD} strokeWidth="1.6" /><path d="M12 -1.6 H17" stroke="#6b3a24" strokeWidth="1.8" /></>;
    case 'book':
      return <>{[0, 1, 2, 3].map((i) => <rect key={i} x="-14" y={-3 - i * 2.4} width="28" height="2.4" fill={i % 2 ? '#e6d2a0' : '#d8c08a'} />)}<rect x="-15" y="-13.6" width="30" height="2.4" rx="1" fill={wood} /><rect x="-15" y="-1.4" width="30" height="1.8" rx="1" fill={wood} /><path d="M-6 -14 V0 M6 -14 V0" stroke="#b3262e" strokeWidth="0.7" /></>;
    case 'herb':
      return <>
        <circle cx="0" cy="-10" r="14" fill="#c8ff9a" opacity="0.25" className="ta-glow" />
        <path d="M0 0 Q-1 -10 1 -20" stroke="#3f7f2f" strokeWidth="1.2" fill="none" />
        {[[-4, -7, -30], [4, -10, 30], [-4, -14, -30], [4, -17, 30]].map(([x, y, r], i) => <ellipse key={i} cx={x} cy={y} rx="4" ry="1.8" fill="#5fae45" transform={`rotate(${r} ${x} ${y})`} />)}
        <circle cx="1" cy="-21" r="1.6" fill="#f4e27a" />
      </>;
    case 'crown':
      return <><ellipse cx="0" cy="-2" rx="12" ry="3" fill="#8e1f2c" /><path d="M-8 -4 L-9 -14 L-4 -10 L0 -17 L4 -10 L9 -14 L8 -4 Z" fill={GOLD} /><circle cx="0" cy="-9" r="1.4" fill="#2f7f78" /></>;
    case 'jewels':
      return <>
        <rect x="-12" y="-10" width="24" height="10" fill="#7a3a24" />
        <path d="M-12 -10 Q0 -22 12 -10 Z" fill="#8e4a2a" transform="translate(0 -2) rotate(-12 -12 -10)" />
        <path d="M-10 -10 Q-4 -15 0 -12 Q5 -16 10 -10 Z" fill={GOLD} />
        <circle cx="-5" cy="-12" r="1.4" fill="#b3262e" /><circle cx="3" cy="-13" r="1.4" fill="#2f7f78" /><circle cx="7" cy="-11" r="1.2" fill="#fff" />
        <rect x="-12" y="-6" width="24" height="1.4" fill={GOLD} />
      </>;
    case 'boat':
      return <>
        <path d="M-34 -10 Q-30 2 0 3 Q30 2 34 -10 Q36 -16 40 -16 Q34 -6 30 -6 L-30 -6 Q-34 -6 -40 -16 Q-36 -16 -34 -10 Z" fill="#7a4a2a" />
        <path d="M-32 -6 Q0 -2 32 -6" stroke={GOLD} strokeWidth="1" fill="none" />
        <path d="M-30 -1 Q0 4 30 -1" stroke="#000" strokeWidth="1" opacity="0.2" fill="none" />
        <path d="M-40 4 q8 -4 16 0 t16 0 t16 0 t16 0 t16 0" stroke={p.day ? '#e9f5f6' : '#b9c6ff'} strokeWidth="1" fill="none" opacity="0.6" />
      </>;
    case 'cart':
      return <><rect x="-22" y="-20" width="40" height="6" fill={wood} /><path d="M18 -17 L34 -14" stroke={wood} strokeWidth="2" /><circle cx="-4" cy="-10" r="10" fill="none" stroke="#5a3a20" strokeWidth="2" />{[0, 45, 90, 135].map((a) => <path key={a} d="M-4 -20 V0" stroke="#5a3a20" strokeWidth="0.9" transform={`rotate(${a} -4 -10)`} />)}</>;
    case 'bed':
      return <>
        <rect x="-44" y="-14" width="5" height="14" fill={GOLD} /><rect x="39" y="-14" width="5" height="14" fill={GOLD} />
        <path d="M-46 -30 Q-46 -40 -40 -40 L-40 -14 L-46 -14 Z" fill={GOLD} />
        <rect x="-44" y="-22" width="88" height="9" rx="2" fill="#7a1d2a" />
        <rect x="-44" y="-15" width="88" height="2" fill={GOLD} />
        <rect x="-42" y="-27" width="84" height="6" rx="3" fill="#efe2c8" />
        <ellipse cx="-34" cy="-28" rx="7" ry="3.4" fill="#f6ead2" />
        <path d="M-44 -13 q4 4 8 0 q4 4 8 0 q4 4 8 0 q4 4 8 0 q4 4 8 0 q4 4 8 0 q4 4 8 0 q4 4 8 0 q4 4 8 0 q4 4 8 0 q4 4 8 0" fill="#8e2453" />
      </>;
    case 'mattresses':
      return <>
        <rect x="-36" y="-10" width="6" height="10" fill={GOLD} /><rect x="30" y="-10" width="6" height="10" fill={GOLD} />
        {[...Array(7)].map((_, i) => <rect key={i} x={-36 + (i % 2)} y={-14 - i * 4.4} width="72" height="4.4" rx="2" fill={['#b3262e', '#e3b04b', '#2f7f78', '#8e2453', '#d07a3a', '#3d4f8f', '#efe2c8'][i]} />)}
        <ellipse cx="-26" cy="-46" rx="7" ry="2.6" fill="#f6ead2" />
      </>;
    case 'axe': {
      const metal = v === 'gold' ? GOLD : v === 'silver' ? '#dfe5ee' : '#7f8792';
      return <>{v === 'gold' && <circle cx="0" cy="-16" r="10" fill={c.url('lampGlow')} className="ta-glow" />}<path d="M0 0 L2 -26" stroke={wood} strokeWidth="1.8" /><path d="M1.6 -22 Q9 -27 9 -16 Q5 -16 2 -17 Z" fill={metal} /></>;
    }
    case 'coins':
      return <>{[[-6, 0], [0, 0], [6, 0], [-3, -2.4], [3, -2.4], [0, -4.8]].map(([x, y], i) => <ellipse key={i} cx={x} cy={y - 1.4} rx="3.4" ry="1.6" fill={GOLD} stroke="#a37a1e" strokeWidth="0.5" />)}</>;
    case 'sack':
      return <><path d="M-8 0 Q-11 -10 -5 -17 L5 -17 Q11 -10 8 0 Z" fill="#c09a62" /><path d="M2 -17 L5 -17 Q11 -10 8 0 L3 0 Q7 -10 2 -17 Z" fill="#000" opacity="0.15" /><path d="M-5 -17 Q0 -22 5 -17" fill="#c09a62" /><path d="M-4 -16 Q0 -14 4 -16" stroke="#7a5a32" strokeWidth="1" fill="none" /></>;
    case 'well':
      return <>
        <path d="M-18 0 V-14 Q0 -18 18 -14 V0 Z" fill={p.stone} />
        <path d="M6 -16 Q14 -15.4 18 -14 V0 H6 Z" fill="#000" opacity="0.13" />
        {[-12, -4, 4, 12].map((x) => <path key={x} d={`M${x} -15 V0`} stroke={p.stoneB} strokeWidth="0.8" />)}
        <ellipse cx="0" cy="-15" rx="18" ry="3.6" fill="#1b1a2e" /><ellipse cx="0" cy="-15" rx="18" ry="3.6" fill="none" stroke={p.stoneB} strokeWidth="1.4" />
        <path d="M-16 -14 V-38 M16 -14 V-38 M-18 -38 H18" stroke={wood} strokeWidth="2" />
        <circle cx="0" cy="-36" r="2.4" fill="#5a3a20" /><path d="M0 -34 V-24" stroke="#c9a35a" strokeWidth="0.7" />
        <path d="M-3 -24 H3 L2 -19 H-2 Z" fill="#8a929e" />
      </>;
    case 'tub':
      return <>
        <path d="M-16 0 L-18 -16 H18 L16 0 Z" fill="#7a5232" />
        <path d="M-17.4 -11 H17.4 M-16.6 -5 H16.6" stroke="#4a3020" strokeWidth="1.2" />
        <ellipse cx="0" cy="-16" rx="18" ry="3.4" fill="#2f5fbf" />
        <ellipse cx="-4" cy="-16.6" rx="6" ry="1.2" fill="#8fb6ff" opacity="0.6" className="ta-shimmer" />
        <path d="M10 -13 q1 4 0 6" stroke="#2f5fbf" strokeWidth="1.4" />
      </>;
    case 'fire':
      return <>
        <circle cx="0" cy="-14" r="30" fill={c.url('lampGlow')} className="ta-glow" />
        <path d="M-14 0 L-12 -8 H12 L14 0 Z" fill="#9a4a2a" />
        <path d="M-12 -8 H12" stroke={GOLD} strokeWidth="1" />
        {[...Array(6)].map((_, i) => <path key={i} d={`M${-12 + i * 5} -8 V0`} stroke="#000" opacity="0.15" strokeWidth="0.7" />)}
        <g transform="translate(-4 -8)"><path d="M0 -14 Q5 -6 0 0 Q-5 -6 0 -14 Z" fill="#f07a2a" className="ta-flicker" /></g>
        <g transform="translate(4 -8)"><path d="M0 -10 Q4 -4 0 0 Q-4 -4 0 -10 Z" fill="#ffc94d" className="ta-flicker" style={{ animationDelay: '-0.6s' }} /></g>
        <g transform="translate(0 -8)"><path d="M0 -7 Q2.4 -3 0 0 Q-2.4 -3 0 -7 Z" fill="#fff3c6" /></g>
      </>;
    case 'bones':
      return <>{[[-14, -2, 10], [-2, -3, -15], [10, -1.6, 5], [-8, -6, 70], [4, -6, -60], [16, -4, 30]].map(([x, y, r], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${r})`}><rect x="-5" y="-0.8" width="10" height="1.6" fill="#ece6d6" /><circle cx="-5" cy="-0.8" r="1" fill="#ece6d6" /><circle cx="-5" cy="0.8" r="1" fill="#ece6d6" /><circle cx="5" cy="-0.8" r="1" fill="#ece6d6" /><circle cx="5" cy="0.8" r="1" fill="#ece6d6" /></g>
      ))}<ellipse cx="0" cy="0" rx="22" ry="2" fill="#000" opacity="0.15" /></>;
    case 'mortar':
      return <><path d="M-7 0 L-6 -10 H6 L7 0 Z" fill="#7a5232" /><ellipse cx="0" cy="-10" rx="6" ry="1.6" fill="#3a2418" /><path d="M4 -8 L-6 -34" stroke="#9a7048" strokeWidth="2.2" strokeLinecap="round" /></>;
    case 'cloth':
      return <><path d="M-14 0 V-30 M14 0 V-30 M-16 -30 H16" stroke={wood} strokeWidth="2" /><path d="M-12 -30 Q-14 -16 -10 -4 Q0 -2 10 -4 Q14 -16 12 -30 Z" fill="#f2e7ff" opacity="0.85" /><path d="M-6 -30 Q-8 -16 -5 -4 M2 -30 Q0 -16 3 -4" stroke="#c9b6e8" strokeWidth="0.6" fill="none" /><circle cx="0" cy="-16" r="2.6" fill="none" stroke={GOLD} strokeWidth="1" /></>;
    case 'painting':
      return <><path d="M-12 0 L-6 -34 M12 0 L6 -34 M0 0 V-30" stroke={wood} strokeWidth="1.6" /><rect x="-14" y="-40" width="28" height="22" fill="#f4ead2" stroke={GOLD} strokeWidth="1.6" /><path d="M-10 -24 Q0 -34 10 -24 Z" fill="#7a9b4a" /><path d="M-2 -32 q3 -3 6 0 q-3 2 -6 0 Z" fill="#2f7f78" /><circle cx="6" cy="-35" r="2" fill="#e0a020" /></>;
    case 'bow':
      return <><path d="M-4 0 Q-14 -18 -4 -36" stroke={wood} strokeWidth="1.8" fill="none" /><path d="M-4 0 V-36" stroke="#eee" strokeWidth="0.5" /><path d="M4 0 L6 -32" stroke={wood} strokeWidth="1" /><path d="M6 -32 L4.6 -35 L7.6 -33 Z" fill="#8a929e" /></>;
    case 'rice':
      return <><path d="M-10 -8 Q0 4 10 -8 Z" fill="#b8902e" /><path d="M-9 -8 Q0 -14 9 -8 Z" fill="#f8f3e6" /><path d="M-10 -8 H10" stroke={GOLD} strokeWidth="0.8" />{[-4, 0, 4].map((x, i) => <g key={x} transform={`translate(${x} -14)`}><path d="M0 0 q-2 -3 0 -6 q2 -3 0 -6" stroke="#fff" strokeWidth="0.7" fill="none" opacity="0.5" className="ta-twinkle" style={{ animationDelay: `${-i}s` }} /></g>)}</>;
    case 'lotus':
      return <>{[-50, -25, 0, 25, 50].map((r) => <ellipse key={r} cx="0" cy="-6" rx="2.6" ry="6" fill={r === 0 ? '#f6b6c8' : '#e88aa6'} transform={`rotate(${r} 0 0)`} />)}<circle cx="0" cy="-1" r="1.6" fill={GOLD} /></>;
    case 'cage':
      return <>
        <path d="M-16 0 V-26 Q-16 -40 0 -42 Q16 -40 16 -26 V0" fill="none" stroke={GOLD} strokeWidth="1.4" />
        {[-10, -5, 0, 5, 10].map((x) => <path key={x} d={`M${x} 0 V-30 Q${x * 0.6} -40 0 -42`} stroke={GOLD} strokeWidth="0.7" fill="none" />)}
        <path d="M-12 -14 H12" stroke={wood} strokeWidth="1.4" />
        <rect x="-18" y="-1" width="36" height="3" fill={GOLD} />
        <circle cx="0" cy="-45" r="3" fill="none" stroke={GOLD} strokeWidth="1.2" />
        <path d="M0 -48 V-200" stroke={GOLD} strokeWidth="0.8" strokeDasharray="2 1" />
      </>;
    case 'footprints':
      return <>{[[-14, 0, 1.4], [-6, -4, 1.4], [6, 0, 0.9], [12, -4, 0.9], [-20, -8, 1.4], [18, -8, 0.9]].map(([x, y, s], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${s})`}><ellipse cx="0" cy="0" rx="2" ry="3.4" fill="#000" opacity="0.3" />{[-1.4, 0, 1.4].map((d) => <circle key={d} cx={d} cy="-4.2" r="0.6" fill="#000" opacity="0.3" />)}</g>
      ))}</>;
    case 'baby':
      return <><ellipse cx="0" cy="-4" rx="8" ry="4" fill="#f1e8d8" /><circle cx="-6" cy="-5" r="2.8" fill="#c88d5f" /><path d="M-2 -6 Q3 -1 8 -4" stroke={GOLD} strokeWidth="0.7" fill="none" /></>;
    case 'straw':
      return <><path d="M-24 0 Q-20 -20 0 -24 Q20 -20 24 0 Z" fill="#d9b45a" /><path d="M0 -24 Q20 -20 24 0 L8 0 Q14 -14 0 -24 Z" fill="#000" opacity="0.1" />{[-16, -8, 0, 8, 16].map((x) => <path key={x} d={`M${x} 0 Q${x * 0.8} -12 ${x * 0.5} -20`} stroke="#b8902e" strokeWidth="0.6" fill="none" />)}</>;
    case 'cotton':
      return <><path d="M-30 -62 H30" stroke={wood} strokeWidth="2" />{[-22, -8, 8, 22].map((x, i) => <g key={x}><path d={`M${x} -62 V${-50 + (i % 2) * 6}`} stroke="#9a8a6a" strokeWidth="0.5" /><circle cx={x} cy={-44 + (i % 2) * 6} r="6.4" fill="#f6f2ea" /><circle cx={x + 3} cy={-46 + (i % 2) * 6} r="4" fill="#fff" /></g>)}</>;
    case 'rock':
      return <>
        <path d="M-44 0 Q-46 -18 -30 -28 L24 -30 Q44 -20 44 0 Z" fill={p.day ? '#8c7f72' : '#4b4766'} />
        <path d="M-30 -28 L24 -30 Q30 -27 32 -24 L-36 -22 Z" fill="#fff" opacity="0.12" />
        <path d="M10 -29 Q40 -20 44 0 L20 0 Q26 -16 10 -29 Z" fill="#000" opacity="0.15" />
        <path d="M-50 2 q8 -4 16 0 t16 0 t16 0 t16 0 t16 0 t16 0" stroke="#e9f5f6" strokeWidth="1.2" fill="none" opacity="0.6" />
      </>;
    case 'rain':
      return <g opacity="0.55">{[...Array(22)].map((_, i) => <path key={i} d={`M${(i * 53) % 330} ${(i * 29) % 40 - 10} l-14 200`} stroke="#c9d6ff" strokeWidth="0.7" strokeDasharray="7 13" className="ta-rain" style={{ animationDelay: `${-(i % 5) * 0.1}s` }} />)}</g>;
    case 'sparkle':
      return <>
        <circle cx="0" cy="0" r="18" fill={c.url('lampGlow')} className="ta-glow" />
        {[[0, 0, 1], [-12, 6, 0.6], [11, -6, 0.7], [8, 10, 0.5], [-9, -9, 0.5]].map(([x, y, s], i) => (
          <g key={i} transform={`translate(${x} ${y}) scale(${s})`}><path d="M0 -6 L1.6 -1.6 L6 0 L1.6 1.6 L0 6 L-1.6 1.6 L-6 0 L-1.6 -1.6 Z" fill="#fff2b0" className="ta-twinkle" style={{ animationDelay: `${-i * 0.4}s` }} /></g>
        ))}
      </>;
    case 'bubble':
      return <><path d="M-11 -12 Q-11 -22 0 -22 Q11 -22 11 -12 Q11 -3 0 -3 L-5 2 L-4 -3.6 Q-11 -5 -11 -12 Z" fill="#f8f2e2" stroke={GOLD} strokeWidth="0.9" /><text x="0" y="-8" textAnchor="middle" fontSize="12" fontWeight="700" fill="#3b2a6a" fontFamily="serif">?</text></>;
    case 'tree':
      return <Tree c={c} x={0} y={0} s={1.4} />;
    case 'scales':
      return <><path d="M0 0 V-30 M-14 -28 H14" stroke={GOLD} strokeWidth="1.4" /><path d="M-6 0 H6" stroke={GOLD} strokeWidth="2" /><path d="M-14 -28 L-18 -18 H-10 Z M14 -28 L10 -18 H18 Z" fill="none" stroke={GOLD} strokeWidth="0.6" /><path d="M-19 -18 Q-14 -14 -9 -18 Z M9 -18 Q14 -14 19 -18 Z" fill={GOLD} /></>;
    case 'basket':
      return <><path d="M-10 0 L-12 -10 H12 L10 0 Z" fill="#b08a55" /><path d="M-11 -5 H11" stroke="#7a5a32" strokeWidth="0.8" /><path d="M-10 -10 Q-4 -16 0 -11 Q5 -17 10 -10 Z" fill="#e8e4f0" /><path d="M-4 -12 Q0 -14 4 -12" stroke="#5c8fb0" strokeWidth="1.4" fill="none" /></>;
  }
}

// ---------------------------------------------------------------------------
// Placing figures and props

/** Natural sizes next to a grown person (about 66 tall). */
const BASE_SIZE: Partial<Record<FigKind, number>> = { child: 0.64, girl: 0.66, elephant: 1.6, horse: 1.3, cow: 1.1, lion: 1.15, tiger: 1.1, donkey: 1.1, jackal: 0.9, dog: 0.85, parrot: 1.25, myna: 1.25 };

const ANIMALS = new Set<FigKind>(['lion', 'tiger', 'snake', 'parrot', 'myna', 'horse', 'elephant', 'dog', 'cow', 'jackal', 'eagle', 'donkey']);

function Figure({ kind, x, o, i, c }: { kind: FigKind; x: number; o: FigOpts; i: number; c: Ctx }) {
  const y = o.y ?? 158;
  const s = (o.s ?? 1) * (BASE_SIZE[kind] ?? 1);
  const flip = o.flip ? -1 : 1;
  const turn = o.pose === 'lie' ? -90 : o.pose === 'bow' ? 12 : o.pose === 'hang' ? 180 : 0;
  const animal = ANIMALS.has(kind);
  const flying = kind === 'eagle' || kind === 'betaal';
  const onGround = !flying && o.pose !== 'lie' && o.pose !== 'hang';
  let body: El | null;
  if (kind === 'betaal') body = <Betaal hang={o.pose === 'hang'} c={c} />;
  else if (animal) body = <Animal kind={kind} tint={o.tint} howl={o.pose === 'howl'} />;
  else {
    const base = LOOKS[kind] ?? LOOKS.youngMan!;
    const look: Look = { ...base, main: o.tint ?? base.main, hold: o.hold ?? base.hold };
    body = <>
      {kind === 'spirit' && <circle cx="0" cy="-42" r="30" fill={c.url('aura')} className="ta-glow" />}
      <Human look={look} kind={kind} sleep={o.sleep} c={c} />
    </>;
  }
  // position, size and turn sit on the outer groups; the breathing or bobbing on the inner one
  const shadowW = kind === 'elephant' ? 34 : animal ? 22 : 14;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {onGround && <ellipse cx="0" cy="0" rx={shadowW} ry="2.8" fill="#000" opacity="0.3" />}
      <g transform={`scale(${flip} 1)${turn ? ` rotate(${turn})` : ''}`}>
        <Breathe delay={i * 1.3} kind={flying ? 'ta-bob' : kind === 'snake' ? 'ta-sway' : 'ta-breathe'}>{body as El}</Breathe>
      </g>
    </g>
  );
}

function PlacedProp({ kind, x, o, c }: { kind: PropKind; x: number; o: PropOpts; c: Ctx }) {
  if (kind === 'rain') return <Prop kind="rain" c={c} />;
  const y = o.y ?? 160;
  return (
    <g transform={`translate(${x} ${y}) scale(${(o.flip ? -1 : 1) * (o.s ?? 1)} ${o.s ?? 1})${o.r ? ` rotate(${o.r})` : ''}`}>
      <Prop kind={kind} v={o.v} c={c} />
    </g>
  );
}

// ---------------------------------------------------------------------------
// The card

const STYLE = `
.ta-art .ta-breathe { transform-box: fill-box; transform-origin: 50% 100%; animation: ta-breathe 4.4s ease-in-out infinite }
.ta-art .ta-sway { transform-box: fill-box; transform-origin: 50% 100%; animation: ta-sway 3.2s ease-in-out infinite }
.ta-art .ta-bob { animation: ta-bob 3s ease-in-out infinite }
.ta-art .ta-flicker { transform-box: fill-box; transform-origin: 50% 100%; animation: ta-flicker 1.4s ease-in-out infinite alternate }
.ta-art .ta-glow { animation: ta-glow 3.6s ease-in-out infinite }
.ta-art .ta-twinkle { animation: ta-twinkle 3s ease-in-out infinite }
.ta-art .ta-leaf { transform-box: fill-box; transform-origin: center; animation: ta-leaf 11s linear infinite }
.ta-art .ta-shimmer { animation: ta-shimmer 5s ease-in-out infinite alternate }
.ta-art .ta-drift { animation: ta-drift 30s ease-in-out infinite alternate }
.ta-art .ta-rain { animation: ta-rain 0.6s linear infinite }
@keyframes ta-breathe { 0%,100% { transform: rotate(-0.7deg) scaleY(1) } 50% { transform: rotate(0.7deg) scaleY(1.014) } }
@keyframes ta-sway { 0%,100% { transform: rotate(-3deg) } 50% { transform: rotate(3deg) } }
@keyframes ta-bob { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-3px) } }
@keyframes ta-flicker { 0% { transform: scale(1,1); opacity: .9 } 45% { transform: scale(.88,1.14); opacity: 1 } 100% { transform: scale(1.06,.9); opacity: .82 } }
@keyframes ta-glow { 0%,100% { opacity: .75 } 50% { opacity: 1 } }
@keyframes ta-twinkle { 0%,100% { opacity: .25 } 50% { opacity: 1 } }
@keyframes ta-leaf { 0% { transform: translate(0,0) rotate(0); opacity: 0 } 10% { opacity: .9 } 90% { opacity: .9 } 100% { transform: translate(-110px,150px) rotate(320deg); opacity: 0 } }
@keyframes ta-shimmer { 0% { transform: translateX(-5px); opacity: .35 } 100% { transform: translateX(5px); opacity: .8 } }
@keyframes ta-drift { 0% { transform: translateX(-10px) } 100% { transform: translateX(14px) } }
@keyframes ta-rain { to { stroke-dashoffset: -40 } }
.ta-art.ta-still * { animation: none !important }
@media (prefers-reduced-motion: reduce) { .ta-art * { animation: none !important } }
`;

function useReducedMotion(): boolean {
  const [reduce, setReduce] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const m = typeof window !== 'undefined' ? window.matchMedia?.('(prefers-reduced-motion: reduce)') : undefined;
    if (!m) return;
    const on = () => setReduce(m.matches);
    m.addEventListener?.('change', on);
    return () => m.removeEventListener?.('change', on);
  }, []);
  return reduce;
}

/** Draw one scene row as a 16:9 painted card. */
export function SceneCard({ row, label, still }: { row: SceneRow; label?: string; still?: boolean }) {
  const [uid] = useState(() => `ta${++cardSeq}`);
  const reduce = useReducedMotion();
  const p = row.day ? DAY : NIGHT;
  const storm = (row.props ?? []).some(([k]) => k === 'rain');
  const c: Ctx = { p, id: (n) => `${uid}-${n}`, url: (n) => `url(#${uid}-${n})`, storm };
  const back = (row.props ?? []).filter(([, , o]) => !o?.front);
  const front = (row.props ?? []).filter(([, , o]) => o?.front);
  return (
    <div className="relative w-full overflow-hidden rounded-2xl shadow-inner" style={{ aspectRatio: '16 / 9' }}>
      <svg viewBox="0 0 320 180" className={`ta-art absolute inset-0 w-full h-full ${still || reduce ? 'ta-still' : ''}`}
        role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} preserveAspectRatio="xMidYMid slice">
        <style>{STYLE}</style>
        <defs>
          <linearGradient id={c.id('sky')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={p.skyA} /><stop offset="0.6" stopColor={p.skyB} /><stop offset="1" stopColor={p.skyC} /></linearGradient>
          <linearGradient id={c.id('ground')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={p.ground} /><stop offset="1" stopColor={p.groundB} /></linearGradient>
          <linearGradient id={c.id('water')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={p.waterB} /><stop offset="1" stopColor={p.water} /></linearGradient>
          <radialGradient id={c.id('moonGlow')}><stop offset="0" stopColor="#fff6d8" stopOpacity="0.7" /><stop offset="1" stopColor="#fff6d8" stopOpacity="0" /></radialGradient>
          <radialGradient id={c.id('sunGlow')}><stop offset="0" stopColor="#fff2c0" stopOpacity="0.9" /><stop offset="1" stopColor="#ffd890" stopOpacity="0" /></radialGradient>
          <radialGradient id={c.id('lampGlow')}><stop offset="0" stopColor="#ffd98a" stopOpacity="0.55" /><stop offset="1" stopColor="#ffb84a" stopOpacity="0" /></radialGradient>
          <radialGradient id={c.id('aura')}><stop offset="0" stopColor="#d8f4ff" stopOpacity="0.5" /><stop offset="1" stopColor="#9fd8ff" stopOpacity="0" /></radialGradient>
          <linearGradient id={c.id('dusk')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0a0e30" stopOpacity="0" /><stop offset="1" stopColor="#0a0e30" stopOpacity={p.day ? 0 : 0.3} /></linearGradient>
          <radialGradient id={c.id('vignette')} cx="0.5" cy="0.5" r="0.75"><stop offset="0.6" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor={p.day ? '#5a3010' : '#000'} stopOpacity={p.day ? 0.26 : 0.38} /></radialGradient>
          <filter id={c.id('grain')} x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" />
            <feColorMatrix values="0 0 0 0 0.45  0 0 0 0 0.35  0 0 0 0 0.22  0 0 0 0.9 0" />
          </filter>
        </defs>
        <Background bg={row.bg} c={c} />
        {back.map(([k, x, o], i) => <PlacedProp key={`b${i}`} kind={k} x={x} o={o ?? {}} c={c} />)}
        {row.figs.map(([k, x, o], i) => <Figure key={`f${i}`} kind={k} x={x} o={o ?? {}} i={i} c={c} />)}
        {front.map(([k, x, o], i) => <PlacedProp key={`p${i}`} kind={k} x={x} o={o ?? {}} c={c} />)}
        {/* moonlight dims the lower card; a warm tint by day; a soft vignette, paper grain and the gold frame */}
        <rect width="320" height="180" fill={c.url('dusk')} />
        {p.day && <rect width="320" height="180" fill="#ffb060" opacity="0.07" />}
        <rect width="320" height="180" fill={c.url('vignette')} />
        <rect width="320" height="180" filter={c.url('grain')} opacity="0.08" />
        <Frame />
      </svg>
    </div>
  );
}

/** The gold trim: a double line with small lotus buds in the corners. */
function Frame() {
  const corners: [number, number, number][] = [[10, 10, 0], [310, 10, 90], [310, 170, 180], [10, 170, 270]];
  return (
    <g pointerEvents="none">
      <rect x="3.5" y="3.5" width="313" height="173" rx="11" fill="none" stroke={GOLD} strokeWidth="2" />
      <rect x="7" y="7" width="306" height="166" rx="8" fill="none" stroke={GOLD} strokeWidth="0.6" opacity="0.7" />
      {corners.map(([x, y, r]) => (
        <g key={r} transform={`translate(${x} ${y}) rotate(${r})`}>
          <path d="M0 0 Q6 -1 9 2 Q6 3 0 0 Z M0 0 Q-1 6 2 9 Q3 6 0 0 Z" fill={GOLD} />
          <circle cx="2.4" cy="2.4" r="1.2" fill="#b3262e" />
        </g>
      ))}
    </g>
  );
}

/** A tale scene as a painted card: the hand-written row for it, else one made from the emoji cast. */
export function TaleArt({ taleId, scene, cast }: { taleId: number; scene: number; cast: string[] }) {
  return <SceneCard row={sceneFor(taleId, scene, cast)} />;
}

/** One of the four opening-story pictures (0 to 3). */
export function StoryArt({ index }: { index: number }) {
  return <SceneCard row={STORY_SCENES[Math.max(0, Math.min(3, index))]} />;
}
