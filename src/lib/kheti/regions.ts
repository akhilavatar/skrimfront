/**
 * Kheti Duniya — the ten regions of India the world knows (brought over from
 * the Mitti game): name, a line about its farming, and the colours of its land.
 * Your home region sets the rain and the crops on the well's board; the bus
 * stand takes you to visit the others (rounds 8 and 9).
 */
export interface RegionTheme {
  region: number;
  name: string;
  line: string;
  emoji: string;
  sky: [string, string];
  /** soil colour: dry and wet */
  soilDry: string; soilWet: string;
  grass: string; path: string; tree: string; leaf: string;
}

export const REGIONS: RegionTheme[] = [
  { region: 1, name: 'Deccan dryland', line: 'Red soil, millets and pulses. Every drop of water counts.', emoji: '🌾', sky: ['#7dd3fc', '#fde68a'], soilDry: '#b45309', soilWet: '#6b2f12', grass: '#84cc16', path: '#d6b98c', tree: '#5b3a1e', leaf: '#3f6212' },
  { region: 2, name: 'Godavari delta', line: 'Paddy, black gram and coconut by the big river.', emoji: '🌴', sky: ['#93c5fd', '#e0f2fe'], soilDry: '#57534e', soilWet: '#292524', grass: '#22c55e', path: '#d6c7a1', tree: '#6b4423', leaf: '#15803d' },
  { region: 3, name: 'Gangetic plain', line: 'Wheat, mustard and rice on wide flat fields.', emoji: '🌻', sky: ['#bae6fd', '#fef9c3'], soilDry: '#a16207', soilWet: '#713f12', grass: '#65a30d', path: '#e7d9b0', tree: '#5b3a1e', leaf: '#4d7c0f' },
  { region: 4, name: 'Kerala coast', line: 'Coconut, pepper and banana in the heavy monsoon.', emoji: '🥥', sky: ['#a5f3fc', '#d1fae5'], soilDry: '#9a3412', soilWet: '#7c2d12', grass: '#16a34a', path: '#e5d3b3', tree: '#78350f', leaf: '#166534' },
  { region: 5, name: 'Thar desert', line: 'Bajra and khejri trees. Catch every bit of rain.', emoji: '🐪', sky: ['#fde68a', '#fed7aa'], soilDry: '#d6a35c', soilWet: '#a16207', grass: '#a3a33a', path: '#f5deb3', tree: '#8b5a2b', leaf: '#6b8e23' },
  { region: 6, name: 'Himalayan hills', line: 'Terraces, apples and rajma in the cold.', emoji: '🍎', sky: ['#bfdbfe', '#f1f5f9'], soilDry: '#78716c', soilWet: '#44403c', grass: '#4ade80', path: '#d6d3d1', tree: '#57534e', leaf: '#14532d' },
  { region: 7, name: 'Northeast hills', line: 'Terrace rice, bamboo and ginger in the green hills.', emoji: '🎋', sky: ['#a7f3d0', '#ecfccb'], soilDry: '#92400e', soilWet: '#78350f', grass: '#22c55e', path: '#d9c8a9', tree: '#4d7c0f', leaf: '#166534' },
  { region: 8, name: 'Western Ghats', line: 'Rice, cashew and mango on wet slopes.', emoji: '🥭', sky: ['#99f6e4', '#d9f99d'], soilDry: '#b91c1c', soilWet: '#7f1d1d', grass: '#15803d', path: '#e7cfa5', tree: '#6b4423', leaf: '#14532d' },
  { region: 9, name: 'Central India forest farms', line: 'Kodo, kutki and mahua where farm meets forest.', emoji: '🌳', sky: ['#bef264', '#fef08a'], soilDry: '#7c2d12', soilWet: '#431407', grass: '#4d7c0f', path: '#d6b98c', tree: '#422006', leaf: '#365314' },
  { region: 10, name: 'Punjab plains', line: 'Wheat and rice. Bring tired soil back to life.', emoji: '🚜', sky: ['#e0f2fe', '#fef3c7'], soilDry: '#a8a29e', soilWet: '#57534e', grass: '#a3e635', path: '#e7e5e4', tree: '#57534e', leaf: '#3f6212' },
];

export const regionTheme = (r: number) => REGIONS[Math.max(0, Math.min(REGIONS.length - 1, r - 1))];
