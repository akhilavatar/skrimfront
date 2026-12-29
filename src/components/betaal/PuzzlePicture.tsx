/**
 * Vikram aur Betaal — drawn puzzle pictures. Each kind of puzzle is painted in
 * SVG in the game's night style (indigo sky, moonlight, warm lamp colours), so
 * it looks the same on every phone instead of depending on the phone's emoji.
 * The puzzle's `picture` text lines are kept for sharing and for any puzzle
 * without `art`.
 */
import { COLOURS, COURTIERS, DIGIT_STICKS, PEOPLE, hhmm, parseEq, type Art, type Label, type Puzzle } from '../../lib/betaal/puzzles';

type T = (key: string, vars?: Record<string, string | number>) => string;

// ------------------------------------------------------------------ colours
const INK = '#1b2350';
const CREAM = '#f4ead2';
const GOLD = '#ffe27a';
const SKIN = '#e0b07a';
/** Paint for the rangoli colours, in the order of COLOURS. */
export const KOLAM = ['#d9363e', '#f08a24', '#f6d13a', '#3f9e4d', '#2f6fc0', '#8a3fb0', '#f4f1ea', '#8a5a34'];

// ------------------------------------------------------------------ the frame
/** The night panel every picture sits on: sky, a few stars and the moon's glow. */
function Frame({ id, h, label, children }: { id: string; h: number; label: string; children: unknown }) {
  return (
    <svg viewBox={`0 0 320 ${h}`} className="w-full h-auto block rounded-2xl" role="img" aria-label={label}>
      <defs>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#141a44" /><stop offset="1" stopColor="#2c3676" /></linearGradient>
        <radialGradient id={`${id}m`}><stop offset="0" stopColor="#fff6d5" stopOpacity="0.55" /><stop offset="1" stopColor="#fff6d5" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="320" height={h} rx="16" fill={`url(#${id}s)`} />
      <circle cx="292" cy="18" r="34" fill={`url(#${id}m)`} />
      <circle cx="292" cy="18" r="9" fill="#fff6d5" opacity="0.9" />
      {[[18, 12], [60, 22], [120, 8], [170, 18], [230, 10], [262, 30], [40, h - 14], [300, h - 22]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 1.2 : 0.8} fill="#fff" opacity="0.7" />)}
      {children}
    </svg>
  );
}
const Txt = ({ x, y, s = 12, fill = CREAM, w = 700, anchor = 'middle', children }: { x: number; y: number; s?: number; fill?: string; w?: number; anchor?: string; children: unknown }) => (
  <text x={x} y={y} fontSize={s} fontWeight={w} fill={fill} textAnchor={anchor} fontFamily="system-ui, sans-serif">{children}</text>
);

// ------------------------------------------------------------------ fruit (FRUIT order)
/** One drawn fruit (in the order of FRUIT in puzzles.ts), about 2r across, centred on (x, y). */
export function Fruit({ i, x, y, r = 8 }: { i: number; x: number; y: number; r?: number }) {
  const s = r / 8;
  const body = (() => {
    switch (i) {
      case 0: return <><path d="M0 -8 C7 -7 8 3 3 7 C-2 10 -8 5 -7 -1 C-6 -6 -3 -8 0 -8 Z" fill="#f6b333" /><path d="M-2 -2 C1 -4 4 -2 5 2" stroke="#ffd56b" strokeWidth="1.4" fill="none" /><path d="M0 -8 Q4 -12 7 -10 Q3 -8 0 -8" fill="#4e9a3c" /></>; // mango
      case 1: return <><path d="M-8 -3 Q0 10 8 -6 Q6 -1 0 2 Q-5 3 -8 -3 Z" fill="#f4d23c" stroke="#b8961f" strokeWidth="0.8" /><rect x="7" y="-8" width="2" height="3" fill="#6a4a1a" /></>; // banana
      case 2: return <><ellipse cx="0" cy="2" rx="6" ry="7" fill="#e2a52a" /><path d="M-5 -2 L5 6 M-5 4 L3 -4 M-2 8 L5 0 M-5 0 L1 8" stroke="#a8701a" strokeWidth="0.8" /><path d="M0 -5 L-4 -11 L-1 -7 L0 -12 L1 -7 L4 -11 Z" fill="#3f8a3a" /></>; // pineapple
      case 3: return <><path d="M-8 -1 A8 8 0 0 0 8 -1 Z" fill="#2f7a3a" /><path d="M-6.5 -1 A6.5 6.5 0 0 0 6.5 -1 Z" fill="#e5414e" />{[-3, 0, 3].map((dx) => <circle key={dx} cx={dx} cy={2 + Math.abs(dx) / 3} r="0.8" fill="#1b1b1b" />)}</>; // watermelon slice
      case 4: return <><circle r="7" fill="#7a4f2a" /><circle r="7" fill="none" stroke="#5a3a1e" strokeWidth="1" />{[[-2, -2], [2, -2], [0, 1.5]].map(([dx, dy], k) => <circle key={k} cx={dx} cy={dy} r="1" fill="#3a2410" />)}</>; // coconut
      case 5: return <><ellipse rx="7" ry="5.5" fill="#f2e23a" /><path d="M-7 0 L-9 0 M7 0 L9 0" stroke="#d8c71e" strokeWidth="2" strokeLinecap="round" /></>; // lemon
      case 6: return <><path d="M0 -4 C4 -8 9 -4 8 1 C7 7 3 8 0 6 C-3 8 -7 7 -8 1 C-9 -4 -4 -8 0 -4 Z" fill="#d6303b" /><path d="M0 -4 L1 -8" stroke="#5a3a1a" strokeWidth="1.2" /><path d="M1 -7 Q5 -10 6 -6 Q3 -6 1 -7" fill="#4e9a3c" /></>; // apple
      case 7: return <>{[[-3, -4], [0, -4], [3, -4], [-1.5, -1], [1.5, -1], [-3, -1], [3, -1], [0, 2], [-1.5, 5], [1.5, 5]].map(([dx, dy], k) => <circle key={k} cx={dx * 1.1} cy={dy} r="2.2" fill="#7b3fa0" stroke="#4f2470" strokeWidth="0.5" />)}<path d="M0 -6 L1 -9" stroke="#4e9a3c" strokeWidth="1.2" /></>; // grapes
      case 8: return <><circle r="7.5" fill="#e3b36a" stroke="#b07c34" strokeWidth="0.8" />{[[-3, -2], [2, -3], [3, 2], [-2, 3], [0, 0]].map(([dx, dy], k) => <circle key={k} cx={dx} cy={dy} r="1" fill="#9a5f22" opacity="0.8" />)}</>; // roti
      default: return <><path d="M-8 0 Q0 8 8 0 Z" fill="#b5532c" /><path d="M0 -1 C-3 -4 -1 -8 0 -10 C1 -8 3 -4 0 -1 Z" fill="#ffd34d" /><circle cy="-4" r="4.5" fill="#ffd34d" opacity="0.25" /></>; // diya
    }
  })();
  return <g transform={`translate(${x} ${y}) scale(${s})`}>{body}</g>;
}

// ------------------------------------------------------------------ faces
export type Who = 'man' | 'woman' | 'young' | 'grandma' | 'cat' | typeof COURTIERS[number] | 'parrot';
const TRUTH_FACES: Who[] = ['man', 'woman', 'young', 'grandma'];
/** A drawn face, radius about 12 × s, centred on (x, y). */
export function Face({ who, x, y, s = 1 }: { who: Who; x: number; y: number; s?: number }) {
  const eyes = (c = '#2b1d12') => <><circle cx="-4" cy="-1" r="1.3" fill={c} /><circle cx="4" cy="-1" r="1.3" fill={c} /></>;
  const smile = <path d="M-3 5 Q0 7 3 5" stroke="#5a2a1a" strokeWidth="1.1" fill="none" strokeLinecap="round" />;
  const head = (fill = SKIN) => <circle r="10" fill={fill} />;
  const parts = (() => {
    switch (who) {
      case 'man': return <>{head()}<path d="M-10 -2 Q-10 -12 0 -12 Q10 -12 10 -2 Q6 -8 0 -8 Q-6 -8 -10 -2 Z" fill="#2b1d12" />{eyes()}<path d="M-9 2 Q-9 14 0 15 Q9 14 9 2 Q6 8 0 8 Q-6 8 -9 2 Z" fill="#3a2414" /><path d="M-4 4 Q0 2 4 4" stroke="#2b1d12" strokeWidth="1.6" fill="none" /></>;
      case 'woman': return <><path d="M-12 -2 Q-13 -14 0 -14 Q13 -14 12 -2 L12 12 Q8 6 8 0 L-8 0 Q-8 6 -12 12 Z" fill="#1e1410" />{head()}<path d="M-10 -3 Q-6 -11 0 -11 Q6 -11 10 -3 Q4 -8 0 -8 Q-4 -8 -10 -3 Z" fill="#1e1410" /><circle cy="-5" r="1.4" fill="#d6303b" />{eyes()}{smile}<circle cx="-10" cy="4" r="1.6" fill={GOLD} /><circle cx="10" cy="4" r="1.6" fill={GOLD} /></>;
      case 'young': return <>{head()}<path d="M-10 -3 L-8 -11 L-5 -8 L-2 -13 L1 -9 L4 -13 L6 -8 L9 -10 L10 -3 Q4 -7 -10 -3 Z" fill="#3a2a22" />{eyes()}<path d="M-3 4 Q0 8 3 4" stroke="#5a2a1a" strokeWidth="1.2" fill="none" /></>;
      case 'grandma': return <><circle cy="-11" r="4.5" fill="#e8e8ee" />{head('#d9a46e')}<path d="M-10 -1 Q-10 -12 0 -11 Q10 -12 10 -1 Q6 -7 0 -7 Q-6 -7 -10 -1 Z" fill="#e8e8ee" /><circle cx="-4" cy="-1" r="3" fill="none" stroke="#6a5a4a" strokeWidth="1" /><circle cx="4" cy="-1" r="3" fill="none" stroke="#6a5a4a" strokeWidth="1" /><line x1="-1" y1="-1" x2="1" y2="-1" stroke="#6a5a4a" strokeWidth="1" />{eyes()}{smile}</>;
      case 'cat': return <><path d="M-9 -4 L-8 -14 L-2 -8 Z M9 -4 L8 -14 L2 -8 Z" fill="#e8913a" /><circle r="9.5" fill="#e8913a" /><path d="M-3 -9 L-2 -5 M0 -10 L0 -6 M3 -9 L2 -5" stroke="#b8621a" strokeWidth="1.2" /><ellipse cx="-3.5" cy="0" rx="1.4" ry="2" fill="#2b1d12" /><ellipse cx="3.5" cy="0" rx="1.4" ry="2" fill="#2b1d12" /><path d="M-1 3 L1 3 L0 4.5 Z" fill="#d6303b" /><path d="M-2 3 L-10 1 M-2 4 L-10 5 M2 3 L10 1 M2 4 L10 5" stroke="#fff" strokeWidth="0.6" /></>;
      case 'mantri': return <>{head()}<path d="M-11 -3 Q-12 -15 0 -15 Q12 -15 11 -3 Q6 -7 0 -7 Q-6 -7 -11 -3 Z" fill="#e8902c" /><path d="M-10 -8 Q0 -4 10 -8" stroke="#b8621a" strokeWidth="1" fill="none" /><circle cy="-10" r="2" fill="#d6303b" stroke={GOLD} strokeWidth="0.8" />{eyes()}<path d="M-6 3 Q-3 1 0 3 Q3 1 6 3 Q3 5 0 4 Q-3 5 -6 3 Z" fill="#2b1d12" /></>;
      case 'senapati': return <>{head('#c98f5a')}<path d="M-11 -2 Q-11 -14 0 -14 Q11 -14 11 -2 Z" fill="#8a96a8" /><path d="M0 -14 Q5 -20 10 -17" stroke="#d6303b" strokeWidth="3" fill="none" strokeLinecap="round" /><rect x="-11" y="-3" width="22" height="2.5" fill="#5a6678" />{eyes()}<path d="M-8 4 Q-4 1 0 4 Q4 1 8 4 Q4 3 0 6 Q-4 3 -8 4 Z" fill="#1e1410" /></>;
      case 'pandit': return <>{head('#e8bb85')}<path d="M0 -10 Q2 -15 4 -13" stroke="#2b1d12" strokeWidth="1.4" fill="none" /><path d="M-1.5 -8 L-1.5 -3 M1.5 -8 L1.5 -3" stroke="#f4f1ea" strokeWidth="1.2" /><path d="M-1 -5 L1 -5" stroke="#d6303b" strokeWidth="1.4" />{eyes()}{smile}<path d="M-10 10 Q0 6 10 10 L10 14 L-10 14 Z" fill="#f4f1ea" /></>;
      case 'nartaki': return <><circle cx="0" cy="-11" r="5" fill="#1e1410" /><circle cx="-4" cy="-13" r="1.5" fill="#f4f1ea" /><circle cx="0" cy="-15" r="1.5" fill="#f4f1ea" /><circle cx="4" cy="-13" r="1.5" fill="#f4f1ea" />{head()}<path d="M-10 -2 Q-8 -10 0 -10 Q8 -10 10 -2 Q4 -7 0 -7 Q-4 -7 -10 -2 Z" fill="#1e1410" /><circle cy="-4" r="1.2" fill="#d6303b" />{eyes()}<path d="M-3 4 Q0 6 3 4" stroke="#c2185b" strokeWidth="1.6" fill="none" /><path d="M-10 3 L-10 8 M10 3 L10 8" stroke={GOLD} strokeWidth="1.2" /><circle cx="-10" cy="9" r="2" fill={GOLD} /><circle cx="10" cy="9" r="2" fill={GOLD} /></>;
      case 'kavi': return <>{head()}<path d="M-10 -4 Q-10 -12 0 -12 Q10 -12 10 -4 Z" fill="#5a2a7a" /><path d="M8 -10 Q16 -20 14 -8" fill="#f4f1ea" stroke="#c9c2b0" strokeWidth="0.6" />{eyes()}<path d="M-6 6 Q0 13 6 6 Q3 8 0 8 Q-3 8 -6 6 Z" fill="#6a5a4a" />{smile}</>;
      case 'parrot': return <><circle r="10" fill="#3fae4a" /><path d="M-10 0 Q-6 -12 6 -10 Q-2 -6 -10 0 Z" fill="#2f8a3a" /><circle cx="3" cy="-2" r="2.6" fill="#fff" /><circle cx="3.6" cy="-2" r="1.3" fill="#1b1b1b" /><path d="M7 0 Q14 2 9 8 Q8 4 5 4 Z" fill="#d6303b" /><path d="M-6 6 Q0 10 6 8" stroke="#2f8a3a" strokeWidth="2" fill="none" /></>;
    }
  })();
  return <g transform={`translate(${x} ${y}) scale(${s})`}>{parts}</g>;
}

// ------------------------------------------------------------------ small pieces
/** A balance scale centred on (x, y) with pans `w` apart; tilt -1 left down, 0 level, 1 right down. */
function Scale({ x, y, w, tilt, left, right }: { x: number; y: number; w: number; tilt: number; left: unknown; right: unknown }) {
  const dy = tilt * 8;
  return (
    <g>
      <path d={`M${x} ${y} L${x} ${y + 46} M${x - 14} ${y + 48} L${x + 14} ${y + 48}`} stroke="#c9a23a" strokeWidth="3" strokeLinecap="round" />
      <line x1={x - w / 2} y1={y - dy} x2={x + w / 2} y2={y + dy} stroke="#e0c060" strokeWidth="3" strokeLinecap="round" />
      <circle cx={x} cy={y} r="3" fill={GOLD} />
      {[[-1, -dy, left], [1, dy, right]].map(([side, off, content], i) => {
        const px = x + (side as number) * w / 2, py = y + (off as number);
        return (
          <g key={i}>
            <path d={`M${px} ${py} L${px - 26} ${py + 26} M${px} ${py} L${px + 26} ${py + 26}`} stroke="#c9a23a" strokeWidth="0.8" opacity="0.8" />
            <path d={`M${px - 31} ${py + 26} Q${px} ${py + 40} ${px + 31} ${py + 26} Z`} fill="#c9a23a" stroke="#8a6a1a" strokeWidth="1" />
            <g transform={`translate(${px} ${py + 22})`}>{content as never}</g>
          </g>
        );
      })}
    </g>
  );
}
/** Items laid in rows on a pan (bottom row first), each drawn by `draw` at (dx, dy). */
function pile(n: number, draw: (dx: number, dy: number, k: number) => unknown, per = 4, gap = 11, rowGap = 9) {
  return Array.from({ length: n }, (_, k) => {
    const row = Math.floor(k / per), inRow = Math.min(per, n - row * per), col = k % per;
    return draw((col - (inRow - 1) / 2) * gap, -row * rowGap, k);
  });
}
/** A gold coin with its number. */
function Coin({ x, y, n, r = 9, fake }: { x: number; y: number; n: number; r?: number; fake?: boolean }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill={fake ? '#d8b04a' : '#f2c94c'} stroke="#a87a1a" strokeWidth="1.2" />
      <circle cx={x} cy={y} r={r - 2.5} fill="none" stroke="#c9952a" strokeWidth="0.6" />
      <text x={x} y={y + r * 0.42} fontSize={r * 1.1} fontWeight="800" fill="#5a3a0a" textAnchor="middle" fontFamily="system-ui, sans-serif">{n}</text>
    </g>
  );
}
/** One matchstick from (x1, y1) to (x2, y2), with its red head at the second end. */
function Stick({ x1, y1, x2, y2, w = 3.4 }: { x1: number; y1: number; x2: number; y2: number; w?: number }) {
  return (
    <g>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#f0d9a8" strokeWidth={w} strokeLinecap="round" />
      <circle cx={x2} cy={y2} r={w * 0.75} fill="#d6303b" />
    </g>
  );
}
/** A seven-stick digit (bits as in DIGIT_STICKS) at (x, y), `h` tall; dim sticks show the empty places. */
function StickDigit({ mask, x, y, h, ghost = false }: { mask: number; x: number; y: number; h: number; ghost?: boolean }) {
  const w = h * 0.55, m = h / 2, pad = h * 0.06, sw = Math.max(2, h * 0.08);
  const seg: [number, number, number, number][] = [
    [pad, 0, w - pad, 0], [w, pad, w, m - pad], [w, m + pad, w, h - pad], [w - pad, h, pad, h], [0, h - pad, 0, m + pad], [0, m - pad, 0, pad], [pad, m, w - pad, m],
  ];
  return (
    <g transform={`translate(${x} ${y})`}>
      {seg.map(([a, b, c, d], i) => ((mask >> i) & 1
        ? <Stick key={i} x1={a} y1={b} x2={c} y2={d} w={sw} />
        : ghost ? <line key={i} x1={a} y1={b} x2={c} y2={d} stroke="#8c9bff" strokeWidth={sw * 0.5} strokeDasharray="2 2" opacity="0.35" /> : null))}
    </g>
  );
}
/** A speech bubble from a speaker on the left. */
function Bubble({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return <path d={`M${x + 8} ${y} H${x + w - 8} Q${x + w} ${y} ${x + w} ${y + 8} V${y + h - 8} Q${x + w} ${y + h} ${x + w - 8} ${y + h} H${x + 8} Q${x} ${y + h} ${x} ${y + h - 8} V${y + h / 2 + 4} L${x - 7} ${y + h / 2} L${x} ${y + h / 2 - 4} V${y + 8} Q${x} ${y} ${x + 8} ${y} Z`} fill={CREAM} stroke="#c9b48a" strokeWidth="1" />;
}
/** A hanging clay lamp with a number on it, for odd-one-out and the path. */
function Lamp({ x, y, n }: { x: number; y: number; n: number }) {
  return (
    <g>
      <circle cx={x} cy={y - 18} r="18" fill="#ffd34d" opacity="0.18" />
      <path d={`M${x} ${y - 36} C${x - 5} ${y - 30} ${x - 3} ${y - 24} ${x} ${y - 22} C${x + 3} ${y - 24} ${x + 5} ${y - 30} ${x} ${y - 36} Z`} fill="#ffd34d" />
      <path d={`M${x - 26} ${y - 20} Q${x} ${y + 10} ${x + 26} ${y - 20} Z`} fill="#b5532c" stroke="#7a2f14" strokeWidth="1" />
      <text x={x} y={y - 4} fontSize="15" fontWeight="800" fill={CREAM} textAnchor="middle" fontFamily="system-ui, sans-serif">{n}</text>
    </g>
  );
}
/** A small villager standing at (x, y), scaled by s; `ghost` draws an empty seat outline. */
const LittlePerson = ({ x, y, c = '#e8c9a0', s = 1.3, ghost = false }: { x: number; y: number; c?: string; s?: number; ghost?: boolean }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} opacity={ghost ? 0.55 : 1}>
    <circle cx="0" cy="-9" r="3" fill={ghost ? 'none' : SKIN} stroke={ghost ? CREAM : 'none'} strokeWidth="0.8" />
    <path d="M-3.5 0 L-3 -5 Q0 -7 3 -5 L3.5 0 Z" fill={ghost ? 'none' : c} stroke={ghost ? CREAM : 'none'} strokeWidth="0.8" />
  </g>
);

// ------------------------------------------------------------------ one drawing per kind
function draw(a: Art, t: T): { h: number; body: unknown } {
  switch (a.type) {
    case 'seq': {
      const n = a.nums.length + 1, gap = Math.min(62, 296 / n), x0 = 160 - (gap * (n - 1)) / 2;
      return {
        h: 96, body: <>
          <path d={`M0 78 Q160 62 320 78 V96 H0 Z`} fill="#1b2350" />
          {[...a.nums, -1].map((v, i) => {
            const x = x0 + i * gap, q = v < 0;
            return (
              <g key={i}>
                {q && <circle cx={x} cy={48} r="26" fill={GOLD} opacity="0.2" />}
                <path d={`M${x - 22} 74 V36 Q${x - 22} 22 ${x} 22 Q${x + 22} 22 ${x + 22} 36 V74 Z`} fill={q ? '#5a4a8a' : '#a9a294'} stroke={q ? GOLD : '#6a645a'} strokeWidth="1.5" />
                <Txt x={x} y={56} s={String(v).length > 3 ? 13 : 17} fill={q ? GOLD : '#2b2620'}>{q ? '?' : v}</Txt>
              </g>
            );
          })}
        </>,
      };
    }
    case 'balance': {
      const rows = a.scales.length + 1, h = 30 + rows * 78;
      const panFruit = (f: number, n: number) => pile(n, (dx, dy, k) => <Fruit key={k} i={f} x={dx} y={dy} r={7} />, 4, 14, 12);
      return {
        h, body: <>
          {a.scales.map(([l, r], i) => <Scale key={i} x={160} y={24 + i * 78} w={150} tilt={0} left={panFruit(l.f, l.n)} right={panFruit(r.f, r.n)} />)}
          {/* the question: one of the first fruit against ? of the last */}
          <g opacity="0.95">
            <Scale x={160} y={24 + a.scales.length * 78} w={150} tilt={0} left={<Fruit i={a.ask[0]} x={0} y={-2} r={8} />} right={<><Txt x={-9} y={4} s={18} fill={GOLD}>?</Txt><Fruit i={a.ask[1]} x={9} y={-2} r={8} /></>} />
          </g>
        </>,
      };
    }
    case 'odd': {
      return { h: 100, body: <>{a.nums.map((n, i) => <g key={i}><line x1={46 + i * 76} y1={0} x2={46 + i * 76} y2={38} stroke="#8a7a5a" strokeWidth="1" /><Lamp x={46 + i * 76} y={78} n={n} /></g>)}</> };
    }
    case 'calendar': {
      const page = (x: number, head: string, big: string, q: boolean) => (
        <g>
          <rect x={x} y={20} width="96" height="96" rx="8" fill={CREAM} stroke="#c9b48a" />
          <rect x={x} y={20} width="96" height="26" rx="8" fill={q ? '#5a4a8a' : '#b8323c'} />
          <rect x={x} y={38} width="96" height="8" fill={q ? '#5a4a8a' : '#b8323c'} />
          {[x + 24, x + 72].map((cx) => <circle key={cx} cx={cx} cy={18} r="4" fill="#5a3a22" />)}
          <Txt x={x + 48} y={38} s={head.length > 9 ? 10 : 12} fill="#fff">{head}</Txt>
          <Txt x={x + 48} y={96} s={40} fill={q ? '#5a4a8a' : '#2b1d12'} w={800}>{big}</Txt>
        </g>
      );
      return { h: 130, body: <>{page(40, t(`day_${a.first}`), '1', false)}<Txt x={160} y={74} s={20} fill={GOLD}>…</Txt>{page(184, '?', String(a.n), true)}</> };
    }
    case 'clock': {
      const hr = Math.floor(a.at / 60) % 12, mn = a.at % 60;
      const ha = ((hr + mn / 60) / 12) * Math.PI * 2, ma = (mn / 60) * Math.PI * 2;
      const cx = 90, cy = 70;
      const lh = Math.floor(a.len / 60), lm = a.len % 60;
      return {
        h: 140, body: <>
          <circle cx={cx} cy={cy} r="52" fill={CREAM} stroke="#c9a23a" strokeWidth="5" />
          {Array.from({ length: 12 }, (_, i) => { const an = (i / 12) * Math.PI * 2; return <line key={i} x1={cx + Math.sin(an) * 42} y1={cy - Math.cos(an) * 42} x2={cx + Math.sin(an) * 47} y2={cy - Math.cos(an) * 47} stroke="#2b1d12" strokeWidth={i % 3 === 0 ? 3 : 1.5} />; })}
          <line x1={cx} y1={cy} x2={cx + Math.sin(ha) * 26} y2={cy - Math.cos(ha) * 26} stroke="#2b1d12" strokeWidth="4.5" strokeLinecap="round" />
          <line x1={cx} y1={cy} x2={cx + Math.sin(ma) * 38} y2={cy - Math.cos(ma) * 38} stroke="#2b1d12" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx={cx} cy={cy} r="3.5" fill="#b8323c" />
          <Txt x={cx} y={136} s={14} fill={GOLD}>{hhmm(a.at)}</Txt>
          {/* the train and the trip time */}
          <g transform="translate(170 56)">
            <rect x="0" y="0" width="70" height="28" rx="6" fill="#2f6f8c" /><rect x="70" y="6" width="24" height="22" rx="8" fill="#245a72" />
            {[8, 26, 44].map((wx) => <rect key={wx} x={wx} y="5" width="12" height="10" rx="2" fill="#ffe9a8" />)}
            {[14, 40, 62, 84].map((wx) => <circle key={wx} cx={wx} cy="30" r="5" fill="#2b1d12" />)}
            <rect x="-8" y="34" width="112" height="3" fill="#8a7a5a" />
          </g>
          <Txt x={222} y={122} s={18} fill={CREAM}>{`+ ${lh}:${String(lm).padStart(2, '0')}`}</Txt>
        </>,
      };
    }
    case 'thali': {
      const ppl = Math.min(a.people, 16);
      return {
        h: 150, body: <>
          <circle cx="80" cy="70" r="50" fill="#c9c2b0" stroke="#8a8478" strokeWidth="3" /><circle cx="80" cy="70" r="40" fill="#dcd6c6" />
          {Array.from({ length: a.per }, (_, i) => { const an = (i / a.per) * Math.PI * 2; const rr = a.per > 1 ? 22 : 0; return <Fruit key={i} i={8} x={80 + Math.cos(an) * rr} y={70 + Math.sin(an) * rr} r={9} />; })}
          <Txt x={150} y={78} s={22} fill={GOLD}>×</Txt>
          {Array.from({ length: ppl }, (_, i) => <LittlePerson key={i} x={180 + (i % 6) * 22} y={46 + Math.floor(i / 6) * 26} s={1.5} c={['#e8902c', '#2f6f8c', '#c2185b', '#3f9e4d'][i % 4]} />)}
          <Txt x={240} y={130} s={14}>{`× ${a.people}`}</Txt>
          {a.extra > 0 && <g>
            <path d="M24 130 Q80 150 136 130 L130 146 Q80 156 30 146 Z" fill="#a8701a" />
            {Array.from({ length: a.extra }, (_, i) => <Fruit key={i} i={8} x={50 + i * 15} y={128} r={7} />)}
            <Txt x={14} y={140} s={16} fill={GOLD}>+</Txt>
          </g>}
        </>,
      };
    }
    case 'truth': {
      const rowH = 40, h = 24 + a.lines.length * rowH;
      return {
        h, body: <>
          {/* the broken pot */}
          <g transform={`translate(272 ${h - 30})`}><path d="M-16 0 Q-18 -18 -6 -22 L6 -22 Q18 -18 16 0 Z" fill="#b5532c" /><path d="M-4 -22 L0 -12 L-6 -4 L2 0" stroke="#2b1d12" strokeWidth="1.4" fill="none" /><path d="M20 2 l8 -4 l2 6 Z" fill="#b5532c" /></g>
          {a.cat && <g><Face who="cat" x={272} y={30} s={1.1} /><Txt x={272} y={56} s={10} fill={CREAM}>?</Txt></g>}
          {a.lines.map((s, i) => {
            const y = 22 + i * rowH;
            return (
              <g key={i}>
                <Face who={TRUTH_FACES[s.by]} x={26} y={y + 14} s={1.2} />
                <Bubble x={52} y={y} w={150} h={30} />
                <text x={82} y={y + 22} fontSize="18" textAnchor="middle">{s.did ? '👉' : '🙅'}</text>
                <Face who={TRUTH_FACES[s.about]} x={128} y={y + 15} s={0.95} />
              </g>
            );
          })}
        </>,
      };
    }
    case 'river': {
      const shown = Math.min(a.n, 24);
      return {
        h: 140, body: <>
          <rect x="0" y="40" width="88" height="100" fill="#2f4a2a" /><rect x="232" y="40" width="88" height="100" fill="#2f4a2a" />
          <rect x="88" y="40" width="144" height="100" fill="#24508a" />
          {[60, 84, 108, 128].map((y, i) => <path key={y} d={`M${92 + (i % 2) * 10} ${y} q10 -5 20 0 t20 0 t20 0 t20 0 t20 0 t20 0`} stroke="#8ac8ff" strokeWidth="1" fill="none" opacity="0.45" />)}
          {Array.from({ length: shown }, (_, i) => <LittlePerson key={i} x={14 + (i % 5) * 16} y={62 + Math.floor(i / 5) * 16} c={['#e8902c', '#c2185b', '#e0b23a', '#3f9e4d'][i % 4]} />)}
          {a.n > shown && <Txt x={44} y={138} s={11}>{`${a.n}`}</Txt>}
          {/* the boat with k seats */}
          <g transform="translate(160 96)">
            <path d="M-40 0 Q0 22 40 0 Z" fill="#8a5a34" stroke="#5a3a1e" strokeWidth="1.5" />
            {/* one empty seat for each person the boat carries */}
            {Array.from({ length: a.k }, (_, i) => <LittlePerson key={i} x={(i - (a.k - 1) / 2) * 15} y={2} ghost />)}
            <line x1="34" y1="-2" x2="46" y2="12" stroke="#c9a23a" strokeWidth="2" />
          </g>
          <Txt x={160} y={30} s={14} fill={GOLD}>{`× ${a.k}`}</Txt>
          <path d="M276 40 V16 L292 22 L276 28" fill="#e8902c" stroke="#c9a23a" strokeWidth="1.5" />
        </>,
      };
    }
    case 'rangoli': {
      const n = a.grid.length, cell = Math.min(38, 240 / n), x0 = 160 - (cell * n) / 2, y0 = 14;
      return {
        h: y0 * 2 + cell * n, body: <>
          {a.grid.map((row, y) => row.map((c, x) => {
            const px = x0 + x * cell, py = y0 + y * cell;
            if (c < 0) return <g key={`${x}-${y}`}><rect x={px + 1} y={py + 1} width={cell - 2} height={cell - 2} rx="4" fill="#2b2f5a" stroke={GOLD} strokeWidth="1.5" /><Txt x={px + cell / 2} y={py + cell * 0.68} s={cell * 0.55} fill={GOLD}>?</Txt></g>;
            return <KolamTile key={`${x}-${y}`} x={px} y={py} size={cell} colour={KOLAM[c]} />;
          }))}
          <line x1={160} y1={y0 - 6} x2={160} y2={y0 + cell * n + 6} stroke={GOLD} strokeWidth="1.5" strokeDasharray="4 3" />
        </>,
      };
    }
    case 'trains': {
      const train = (x: number, flip: boolean, c: string) => (
        <g transform={`translate(${x} 70) scale(${flip ? -1 : 1} 1)`}>
          <rect x="-34" y="-22" width="58" height="22" rx="5" fill={c} /><path d="M24 -22 Q38 -22 38 -6 V0 H24 Z" fill={c} />
          {[-28, -14, 0].map((wx) => <rect key={wx} x={wx} y="-18" width="10" height="8" rx="2" fill="#ffe9a8" />)}
          {[-24, -4, 16].map((wx) => <circle key={wx} cx={wx} cy="2" r="4" fill="#2b1d12" />)}
          <circle cx="38" cy="-8" r="2.5" fill={GOLD} />
        </g>
      );
      return {
        h: 120, body: <>
          <rect x="6" y="74" width="308" height="3" fill="#8a7a5a" />{Array.from({ length: 20 }, (_, i) => <rect key={i} x={10 + i * 16} y="77" width="3" height="5" fill="#5a4a3a" />)}
          {train(48, false, '#2f6f8c')}{train(272, true, '#b8323c')}
          <Txt x={48} y={36} s={12}>{t('pic_kmh', { n: a.v1 })}</Txt><Txt x={272} y={36} s={12}>{t('pic_kmh', { n: a.v2 })}</Txt>
          <path d="M96 100 H224 M96 100 l8 -5 M96 100 l8 5 M224 100 l-8 -5 M224 100 l-8 5" stroke={GOLD} strokeWidth="1.6" fill="none" />
          <Txt x={160} y={114} s={13} fill={GOLD}>{t('pic_km', { n: a.dist })}</Txt>
        </>,
      };
    }
    case 'courtier': {
      const rowH = 46, h = 56 + a.lines.length * rowH;
      const name = (i: number) => t(i === a.n ? 'ct_parrot' : `ct_${COURTIERS[i]}`);
      const said = (s: { by: number; kind: string; about: number; not: boolean }) => {
        if (s.kind === 'liar') return t(s.not ? 'cs_truth' : 'cs_liar', { who: name(s.about) });
        if (s.about === s.by) return t(s.not ? 'cs_nottook_me' : 'cs_took_me');
        return t(s.not ? 'cs_nottook' : 'cs_took', { who: name(s.about) });
      };
      return {
        h, body: <>
          {/* the empty ring cushion and Mitthu the parrot */}
          <g transform="translate(40 24)"><ellipse rx="22" ry="8" fill="#b8323c" /><ellipse cy="-2" rx="18" ry="5" fill="#d6505a" /><circle cy="-6" r="5" fill="none" stroke={GOLD} strokeWidth="1.5" strokeDasharray="2 2" /></g>
          <Txt x={70} y={29} s={14} fill={GOLD} anchor="start">?</Txt>
          <Face who="parrot" x={250} y={26} s={1.1} />
          <Txt x={250} y={50} s={9}>{name(a.n)}</Txt>
          {a.lines.map((s, i) => {
            const y = 58 + i * rowH, text = said(s);
            return (
              <g key={i}>
                <Face who={COURTIERS[s.by]} x={28} y={y + 14} s={1.05} />
                <Txt x={28} y={y + 39} s={8} fill="#c8d0ff">{name(s.by)}</Txt>
                <Bubble x={60} y={y + 2} w={252} h={30} />
                <Txt x={186} y={y + 21} s={text.length > 34 ? 10 : 11.5} fill="#2b1d12" w={600}>{text}</Txt>
              </g>
            );
          })}
        </>,
      };
    }
    case 'coins': {
      if (a.mode === 'count') {
        const shown = Math.min(a.n, 30);
        return {
          h: 140, body: <>
            {Array.from({ length: shown }, (_, i) => <Coin key={i} x={22 + (i % 10) * 20} y={30 + Math.floor(i / 10) * 22} n={i + 1} r={8} />)}
            {a.n > shown && <Txt x={110} y={108} s={12}>{`… ${a.n}`}</Txt>}
            <Scale x={238} y={44} w={66} tilt={0} left={null} right={null} />
            <Txt x={238} y={124} s={18} fill={GOLD}>?</Txt>
          </>,
        };
      }
      const rowH = 86, h = 46 + a.weighings.length * rowH;
      const coinsOn = (xs: number[]) => pile(xs.length, (dx, dy, k) => <Coin key={k} x={dx} y={dy - 3} n={xs[k]} r={7.5} />, 4, 16, 15);
      return {
        h, body: <>
          {Array.from({ length: a.n }, (_, i) => <Coin key={i} x={160 - ((a.n - 1) * 22) / 2 + i * 22} y={22} n={i + 1} r={9.5} />)}
          {a.weighings.map((w, i) => (
            <g key={i}>
              <Txt x={14} y={60 + i * rowH + 30} s={12} fill="#c8d0ff">{i + 1}</Txt>
              <Scale x={160} y={50 + i * rowH} w={170} tilt={w.res} left={coinsOn(w.l)} right={coinsOn(w.r)} />
            </g>
          ))}
        </>,
      };
    }
    case 'maze': {
      if (a.mode === 'paths') {
        const cell = Math.min(44, 260 / Math.max(a.w, a.h * 0.9)), x0 = 160 - (cell * a.w) / 2, y0 = 14;
        return {
          h: y0 * 2 + cell * a.h, body: <>
            {Array.from({ length: a.w * a.h }, (_, c) => {
              const x = c % a.w, y = Math.floor(c / a.w), px = x0 + x * cell, py = y0 + y * cell;
              const isStart = x === a.start[0] && y === a.start[1], isEnd = x === a.end[0] && y === a.end[1];
              return (
                <g key={c}>
                  <rect x={px + 1} y={py + 1} width={cell - 2} height={cell - 2} rx="3" fill={(x + y) % 2 ? '#e8c89a' : '#dcb886'} />
                  {a.blocked.includes(c) && <g><ellipse cx={px + cell / 2} cy={py + cell * 0.8} rx={cell * 0.32} ry={cell * 0.1} fill="#6a5a4a" /><rect x={px + cell * 0.3} y={py + cell * 0.18} width={cell * 0.4} height={cell * 0.62} fill="#9a8a7a" /><rect x={px + cell * 0.24} y={py + cell * 0.12} width={cell * 0.52} height={cell * 0.1} fill="#7a6a5a" /></g>}
                  {isStart && <path d={`M${px + cell * 0.25} ${py + cell * 0.88} V${py + cell * 0.4} Q${px + cell / 2} ${py + cell * 0.12} ${px + cell * 0.75} ${py + cell * 0.4} V${py + cell * 0.88} Z`} fill="#6a2a2a" stroke={GOLD} strokeWidth="1.5" />}
                  {isEnd && <Throne x={px + cell / 2} y={py + cell / 2} s={cell / 40} />}
                </g>
              );
            })}
          </>,
        };
      }
      const cell = Math.min(40, 250 / Math.max(a.w, a.h)), x0 = 160 - (cell * a.w) / 2, y0 = 26;
      const walls: unknown[] = [];
      for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
        const o = a.open[y * a.w + x], px = x0 + x * cell, py = y0 + y * cell;
        // each room draws its north and west walls; the last row and column also their south and east
        if (!(o & 1)) walls.push(<line key={`n${x}-${y}`} x1={px} y1={py} x2={px + cell} y2={py} />);
        if (!(o & 8)) walls.push(<line key={`w${x}-${y}`} x1={px} y1={py} x2={px} y2={py + cell} />);
        if (y === a.h - 1 && !(o & 4)) walls.push(<line key={`s${x}-${y}`} x1={px} y1={py + cell} x2={px + cell} y2={py + cell} />);
        if (x === a.w - 1 && !(o & 2)) walls.push(<line key={`e${x}-${y}`} x1={px + cell} y1={py} x2={px + cell} y2={py + cell} />);
      }
      return {
        h: y0 * 2 + cell * a.h, body: <>
          <rect x={x0} y={y0} width={cell * a.w} height={cell * a.h} fill="#e8c89a" />
          {Array.from({ length: a.w * a.h }, (_, c) => (c % 2 ? <rect key={c} x={x0 + (c % a.w) * cell} y={y0 + Math.floor(c / a.w) * cell} width={cell} height={cell} fill="#dcb886" /> : null))}
          <Throne x={x0 + (a.throne[0] + 0.5) * cell} y={y0 + (a.throne[1] + 0.5) * cell} s={cell / 40} />
          <g stroke="#6a2a2a" strokeWidth="4" strokeLinecap="round">{walls as never}</g>
          {a.doors.map((dr, i) => {
            const cx = x0 + (dr.x + 0.5) * cell, cy = y0 + (dr.y + 0.5) * cell;
            const [dx, dy] = dr.side === 'n' ? [0, -1] : dr.side === 's' ? [0, 1] : dr.side === 'e' ? [1, 0] : [-1, 0];
            const ox = cx + dx * (cell / 2 + 11), oy = cy + dy * (cell / 2 + 11);
            return (
              <g key={i}>
                <line x1={cx + dx * cell / 2} y1={cy + dy * cell / 2} x2={ox} y2={oy} stroke="#e8c89a" strokeWidth={cell * 0.5} />
                <circle cx={ox} cy={oy} r="10" fill="#6a2a2a" stroke={GOLD} strokeWidth="1.5" />
                <Txt x={ox} y={oy + 4.5} s={12} fill={GOLD}>{i + 1}</Txt>
              </g>
            );
          })}
        </>,
      };
    }
    case 'matchstick': {
      if (a.mode === 'move') {
        const e = parseEq(a.eq), dh = 48, dw = dh * 0.55, gap = 12;
        const items: ({ k: 'd'; m: number } | { k: 'op' | 'eq' })[] = [...e.a.map((m) => ({ k: 'd' as const, m })), { k: 'op' as const }, ...e.b.map((m) => ({ k: 'd' as const, m })), { k: 'eq' as const }, ...e.c.map((m) => ({ k: 'd' as const, m }))];
        const width = items.reduce((s, it) => s + (it.k === 'd' ? dw : 26) + gap, -gap);
        let x = 160 - width / 2;
        const out = items.map((it, i) => {
          const at = x; x += (it.k === 'd' ? dw : 26) + gap;
          if (it.k === 'd') return <StickDigit key={i} mask={it.m} x={at} y={20} h={dh} />;
          if (it.k === 'eq') return <g key={i}><Stick x1={at + 2} y1={38} x2={at + 24} y2={38} /><Stick x1={at + 2} y1={50} x2={at + 24} y2={50} /></g>;
          return <g key={i}><Stick x1={at + 2} y1={44} x2={at + 24} y2={44} />{e.plus && <Stick x1={at + 13} y1={33} x2={at + 13} y2={55} />}</g>;
        });
        return { h: 92, body: <><rect x="16" y="10" width="288" height="72" rx="10" fill="#3a2a1e" opacity="0.55" />{out}</> };
      }
      // a heap of loose sticks, and how each digit is made
      const shown = Math.min(a.n, 24);
      return {
        h: 150, body: <>
          {Array.from({ length: shown }, (_, i) => { const x = 160 - (shown - 1) * 6 + i * 12; return <Stick key={i} x1={x} y1={62} x2={x + (i % 3) - 1} y2={24} />; })}
          <Txt x={160} y={84} s={14} fill={GOLD}>{a.n}</Txt>
          {DIGIT_STICKS.map((m, dg) => <g key={dg}><StickDigit mask={m} x={22 + dg * 29} y={96} h={28} /><Txt x={29 + dg * 29} y={142} s={9} fill="#c8d0ff">{dg}</Txt></g>)}
        </>,
      };
    }
  }
}

/** A kolam tile: a coloured square with a white dot-and-loop pattern. */
function KolamTile({ x, y, size, colour }: { x: number; y: number; size: number; colour: string }) {
  const c = size / 2, r = size * 0.28, light = colour === KOLAM[6];
  const line = light ? '#b8a88a' : '#fff';
  return (
    <g>
      <rect x={x + 1} y={y + 1} width={size - 2} height={size - 2} rx="4" fill={colour} />
      <path d={`M${x + c} ${y + c - r} Q${x + c + r} ${y + c - r} ${x + c + r} ${y + c} Q${x + c + r} ${y + c + r} ${x + c} ${y + c + r} Q${x + c - r} ${y + c + r} ${x + c - r} ${y + c} Q${x + c - r} ${y + c - r} ${x + c} ${y + c - r} Z`} fill="none" stroke={line} strokeWidth="1.2" opacity="0.85" transform={`rotate(45 ${x + c} ${y + c})`} />
      <circle cx={x + c} cy={y + c} r={size * 0.06} fill={line} />
      {[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([dx, dy], i) => <circle key={i} cx={x + c + dx * r} cy={y + c + dy * r} r={size * 0.035} fill={line} opacity="0.85" />)}
    </g>
  );
}
/** The throne room's seat, with a crown above it. */
function Throne({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <circle r="18" fill={GOLD} opacity="0.3" />
      <path d="M-10 12 V-4 Q-10 -10 -4 -10 H4 Q10 -10 10 -4 V12 Z" fill="#b8323c" stroke="#c9a23a" strokeWidth="2" />
      <path d="M-9 -12 L-7 -20 L-3 -15 L0 -22 L3 -15 L7 -20 L9 -12 Z" fill={GOLD} />
    </g>
  );
}

// ------------------------------------------------------------------ the parts the play view uses
/** The puzzle's picture: drawn when it has art, else its text lines as before. */
export function PuzzlePicture({ p, t }: { p: Puzzle; t: T }) {
  if (!p.art) {
    return (
      <div className="rounded-2xl bg-white/60 py-3 px-2 text-center">
        {p.picture.map((line, i) => <p key={i} className={`${p.kind === 'rangoli' ? 'text-2xl leading-tight tracking-[0.15em]' : 'text-xl'} font-bold`}>{line}</p>)}
      </div>
    );
  }
  const { h, body } = draw(p.art, t);
  return <Frame id={`pp${p.level}`} h={h} label={p.picture.join(' · ')}>{body}</Frame>;
}

/** A drawn stand-in for a choice where it helps (faces, courtiers, rangoli colours), or null for plain text. */
export function ChoiceArt({ c, size = 34 }: { c: Label; size?: number }) {
  let who: Who | null = null;
  if (typeof c === 'string') {
    const pi = PEOPLE.indexOf(c);
    if (pi >= 0) who = TRUTH_FACES[pi];
    else if (c === '🐈') who = 'cat';
    else {
      const ci = COLOURS.indexOf(c);
      if (ci >= 0) return <svg viewBox="0 0 34 34" width={size} height={size} aria-hidden="true"><KolamTile x={0} y={0} size={34} colour={KOLAM[ci]} /></svg>;
    }
  } else if (c.k.startsWith('ct_')) {
    who = c.k === 'ct_parrot' ? 'parrot' : (c.k.slice(3) as Who);
  }
  if (!who) return null;
  return <svg viewBox="-17 -19 34 36" width={size} height={size} aria-hidden="true"><Face who={who} x={0} y={0} s={1.2} /></svg>;
}
/** True when ChoiceArt draws this choice. */
export function hasChoiceArt(c: Label): boolean {
  return typeof c === 'string' ? PEOPLE.includes(c) || c === '🐈' || COLOURS.includes(c) : c.k.startsWith('ct_');
}
/** Names a choice for screen readers and the button text when the choice is drawn. */
export function choiceName(c: Label, t: T): string | null {
  if (typeof c !== 'string') return null;
  const pi = PEOPLE.indexOf(c);
  if (pi >= 0) return t(`who_${TRUTH_FACES[pi]}`);
  if (c === '🐈') return t('who_cat');
  const ci = COLOURS.indexOf(c);
  if (ci >= 0) return t(`colour_${ci}`);
  return null;
}
/** Betaal's head, for the speech bubble that asks the puzzle. */
export function BetaalHead({ size = 44 }: { size?: number }) {
  return (
    <svg viewBox="-16 -20 32 40" width={size} height={size * 1.25} aria-hidden="true">
      <circle r="15" fill="#e8f0ff" opacity="0.18" />
      <path d="M-12 0 C-14 -22 14 -22 12 0 C12 10 8 18 4 24 L0 18 L-4 24 C-8 18 -12 10 -12 0 Z" fill="#e8f0ff" />
      <circle cx="-5" cy="-6" r="3.4" fill={INK} /><circle cx="5" cy="-6" r="3.4" fill={INK} />
      <circle cx="-4" cy="-7" r="1" fill="#fff" /><circle cx="6" cy="-7" r="1" fill="#fff" />
      <path d="M-6 2 Q0 9 6 2 Z" fill={INK} />
    </svg>
  );
}
