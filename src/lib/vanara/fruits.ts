/**
 * Vanara Veer — the fruit Veer collects. Each kingdom has its own fruit
 * (they took the place of kaudi shells, which looked like eggs). The rules
 * still call them "kaudi" inside (engine.ts), so scores, stars, coins and
 * saved progress work exactly as before. Jamun is a different, special fruit:
 * it gives back a heart.
 */
export type FruitId = 'mango' | 'guava' | 'pomegranate' | 'dates' | 'apricot' | 'coconut' | 'banana' | 'orange' | 'starfruit' | 'amla';

export interface FruitDef {
  id: FruitId;
  /** main colour, a second colour (blush, crown, spots), the leaf */
  color: string; accent: string; leaf: string;
}

/** Kingdom 1 to 10, in order. */
export const FRUITS: FruitDef[] = [
  { id: 'mango', color: '#facc15', accent: '#f97316', leaf: '#15803d' },        // Aranya
  { id: 'guava', color: '#bef264', accent: '#fde68a', leaf: '#166534' },        // Gramya
  { id: 'pomegranate', color: '#dc2626', accent: '#7f1d1d', leaf: '#4d7c0f' },  // Rajgarh
  { id: 'dates', color: '#92400e', accent: '#451a03', leaf: '#65a30d' },        // Marubhumi
  { id: 'apricot', color: '#fb923c', accent: '#f87171', leaf: '#16a34a' },      // Himadri
  { id: 'coconut', color: '#78350f', accent: '#3f1d0b', leaf: '#16a34a' },      // Sagarika
  { id: 'banana', color: '#fde047', accent: '#78350f', leaf: '#15803d' },       // Devgarh
  { id: 'orange', color: '#f97316', accent: '#ea580c', leaf: '#15803d' },       // Navabharat
  { id: 'starfruit', color: '#d9f99d', accent: '#a3e635', leaf: '#4d7c0f' },    // Akashlok
  { id: 'amla', color: '#a7f3d0', accent: '#4ade80', leaf: '#166534' },         // Mahayudh
];

/** The fruit of kingdom k (1 to 10). */
export function fruitOf(kingdom: number): FruitDef { return FRUITS[Math.max(0, Math.min(FRUITS.length - 1, kingdom - 1))]; }
