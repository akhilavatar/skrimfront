/**
 * Vanara Veer — a small drawing of the kingdom's fruit for the score bar,
 * the result card and the level card (it matches the fruit in the game).
 */
import { fruitOf, type FruitDef } from '../../lib/vanara/fruits';

function Shape({ f }: { f: FruitDef }) {
  switch (f.id) {
    case 'banana':
      return <><path d="M4 6c1 7 6 11 13 10" stroke={f.color} strokeWidth="4" strokeLinecap="round" fill="none" /><path d="M3.5 4.5l1 2" stroke={f.accent} strokeWidth="2" strokeLinecap="round" /></>;
    case 'dates':
      return <>{[[7, 12, -20], [13, 12, 20], [10, 8, 0]].map(([x, y, r]) => <ellipse key={`${x}${y}`} cx={x} cy={y} rx="3" ry="5" fill={f.color} transform={`rotate(${r} ${x} ${y})`} />)}<path d="M10 3v3" stroke="#ca8a04" strokeWidth="1.5" /></>;
    case 'starfruit':
      return <path d="M10 1.5l2.4 5.2 5.6.6-4.2 3.8 1.2 5.6L10 13.9l-5 2.8 1.2-5.6L2 7.3l5.6-.6z" fill={f.color} stroke={f.accent} strokeWidth="1" strokeLinejoin="round" />;
    case 'pomegranate':
      return <><circle cx="10" cy="11" r="7" fill={f.color} /><path d="M7.5 4.5l1 1.5 1.5-2 1.5 2 1-1.5" stroke={f.accent} strokeWidth="1.5" fill="none" strokeLinejoin="round" /></>;
    case 'coconut':
      return <><circle cx="10" cy="10.5" r="7.5" fill={f.color} /><circle cx="8" cy="9" r="1.1" fill={f.accent} /><circle cx="12" cy="9" r="1.1" fill={f.accent} /><circle cx="10" cy="12.5" r="1.1" fill={f.accent} /></>;
    case 'mango':
      return <><ellipse cx="10" cy="11.5" rx="6.5" ry="5.5" transform="rotate(-25 10 11.5)" fill={f.color} /><circle cx="12.5" cy="10" r="2.6" fill={f.accent} opacity="0.7" /><path d="M7 5.5c1.5-2 4-2.5 5.5-1.5-1.5 1.5-3.5 2-5.5 1.5z" fill={f.leaf} /></>;
    default:
      return <><circle cx="10" cy="11" r="6.8" fill={f.color} />{f.id === 'apricot' || f.id === 'guava' ? <circle cx="12.5" cy="9.5" r="2.4" fill={f.accent} opacity="0.7" /> : null}{f.id === 'amla' ? <path d="M10 4.5v13M6 5.5c-1.5 3.5-1.5 8 0 11M14 5.5c1.5 3.5 1.5 8 0 11" stroke={f.accent} strokeWidth="0.8" fill="none" /> : null}<path d="M10.5 4.5c1.5-1.8 3.8-2 5-1.2-1.4 1.4-3.2 1.8-5 1.2z" fill={f.leaf} /></>;
  }
}

/** The fruit of kingdom `kingdom` as a small picture (decorative; the number beside it says the count). */
export function FruitIcon({ kingdom, size = 16, className = '' }: { kingdom: number; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true" className={`inline-block align-[-3px] ${className}`}>
      <Shape f={fruitOf(kingdom)} />
    </svg>
  );
}
