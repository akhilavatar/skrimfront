/** Shaadi Plate Stack — the 10 weddings (1,000 plates each), their halls and colours for the pictures. */
export interface Wedding { n: number; name: string; hall: string; floor: string; wall: string; cloth: string; lights: string }
export const WEDDINGS: Wedding[] = [
  { n: 1, name: 'Neighbourhood wedding hall', hall: 'Shubh Mangal Hall', floor: '#e7e5e4', wall: '#fde68a', cloth: '#dc2626', lights: '#fbbf24' },
  { n: 2, name: 'North Indian wedding buffet', hall: 'Rang Mahal Lawns', floor: '#d6d3d1', wall: '#fecaca', cloth: '#b91c1c', lights: '#f59e0b' },
  { n: 3, name: 'Gujarati and Rajasthani wedding', hall: 'Sona Haveli', floor: '#fde68a', wall: '#f97316', cloth: '#db2777', lights: '#facc15' },
  { n: 4, name: 'Bengali wedding', hall: 'Alpona Bhavan', floor: '#f5f5f4', wall: '#fee2e2', cloth: '#dc2626', lights: '#fef08a' },
  { n: 5, name: 'South Indian wedding', hall: 'Kalyana Mandapam', floor: '#fef3c7', wall: '#fde047', cloth: '#16a34a', lights: '#fbbf24' },
  { n: 6, name: 'Kerala sadya', hall: 'Thengu Thottam', floor: '#ecfccb', wall: '#bbf7d0', cloth: '#15803d', lights: '#fde047' },
  { n: 7, name: 'Hyderabadi wedding', hall: 'Moti Mahal Gardens', floor: '#ede9fe', wall: '#c4b5fd', cloth: '#7c3aed', lights: '#fcd34d' },
  { n: 8, name: 'Goan beach wedding', hall: 'Sunset Shack Lawn', floor: '#fde68a', wall: '#67e8f9', cloth: '#0ea5e9', lights: '#fef9c3' },
  { n: 9, name: 'Hill wedding in the cold', hall: 'Deodar Resort', floor: '#e2e8f0', wall: '#bfdbfe', cloth: '#1d4ed8', lights: '#fde68a' },
  { n: 10, name: 'The big destination wedding', hall: 'Raj Vilas Palace', floor: '#fafaf9', wall: '#fbcfe8', cloth: '#be185d', lights: '#fde047' },
];
export const weddingLook = (n: number) => WEDDINGS[Math.min(WEDDINGS.length, Math.max(1, n)) - 1];
