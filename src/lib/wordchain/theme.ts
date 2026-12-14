/**
 * The look of every Word Chain level: a place (changes every 10 levels),
 * its colours and props. Looks never change difficulty. Tough levels glow
 * orange, every 50th level is a night with lights.
 */
export type Place = 'classroom' | 'library' | 'chai' | 'terrace' | 'train' | 'festival';
export interface Theme {
  place: Place; name: string; icon: string;
  top: string; bottom: string; floor: string; floor2: string;
  you: string[]; bot: string[]; fog: string; night: boolean;
}
const P: Record<Place, Omit<Theme, 'place' | 'night'>> = {
  classroom: { name: 'Classroom', icon: '🏫', top: '#1f3d2b', bottom: '#2f5e43', floor: '#8b5a2b', floor2: '#6b4423', you: ['#f59e0b', '#ef4444', '#f97316'], bot: ['#38bdf8', '#6366f1', '#0ea5e9'], fog: '#1f3d2b' },
  library: { name: 'Old library', icon: '📚', top: '#2a1708', bottom: '#5b3416', floor: '#6b3f1d', floor2: '#4a2a12', you: ['#facc15', '#f97316', '#e11d48'], bot: ['#22c55e', '#14b8a6', '#0ea5e9'], fog: '#2a1708' },
  chai: { name: 'Chai stall evening', icon: '☕', top: '#7c2d12', bottom: '#f59e0b', floor: '#57534e', floor2: '#44403c', you: ['#fde047', '#fb923c', '#f43f5e'], bot: ['#a78bfa', '#60a5fa', '#34d399'], fog: '#7c2d12' },
  terrace: { name: 'Rooftop under the stars', icon: '🌙', top: '#0b1026', bottom: '#312e81', floor: '#334155', floor2: '#1e293b', you: ['#f472b6', '#fb7185', '#fbbf24'], bot: ['#22d3ee', '#818cf8', '#a3e635'], fog: '#0b1026' },
  train: { name: 'Train journey', icon: '🚆', top: '#0369a1', bottom: '#7dd3fc', floor: '#1e3a5f', floor2: '#172f4d', you: ['#f97316', '#ef4444', '#eab308'], bot: ['#10b981', '#8b5cf6', '#06b6d4'], fog: '#0369a1' },
  festival: { name: 'Festival night', icon: '🪔', top: '#1e0b3a', bottom: '#6d28d9', floor: '#3b0764', floor2: '#2e1065', you: ['#fbbf24', '#f97316', '#fde047'], bot: ['#ec4899', '#22d3ee', '#a3e635'], fog: '#1e0b3a' },
};
const ORDER: Place[] = ['classroom', 'library', 'chai', 'terrace', 'train', 'festival'];

export function themeFor(level: number): Theme {
  const L = Math.max(1, Math.floor(level));
  let place = ORDER[Math.floor((L - 1) / 10) % ORDER.length];
  if (L % 50 === 0) place = 'festival';
  const night = place === 'terrace' || place === 'festival';
  return { place, night, ...P[place] };
}
