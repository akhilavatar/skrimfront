/**
 * Local Train Rush — the 10 lines (1,000 stations each) of a made-up city,
 * with their colours for the pictures. No real railway's name, logo,
 * station or map is used.
 */
export interface Line { n: number; name: string; time: string; sky: string; platform: string; coach: string; stripe: string; door: string; stations: string[] }
export const LINES: Line[] = [
  { n: 1, name: 'Sapna Nagar Local', time: 'Morning office rush', sky: '#fde68a', platform: '#a8a29e', coach: '#f5f5f4', stripe: '#7c3aed', door: '#cbd5e1', stations: ['Sapna Nagar', 'Chai Chowk', 'Daftar Road', 'Kapda Bazaar', 'Naya Pul'] },
  { n: 2, name: 'Vidya Vihar Line', time: 'Afternoon college crowd', sky: '#bae6fd', platform: '#a8a29e', coach: '#fef3c7', stripe: '#0ea5e9', door: '#d4d4d8', stations: ['Vidya Vihar', 'Canteen Gali', 'Library Nagar', 'Hostel Road', 'Exam Chowk'] },
  { n: 3, name: 'Barsaat Line', time: 'Monsoon line', sky: '#94a3b8', platform: '#78716c', coach: '#e2e8f0', stripe: '#1d4ed8', door: '#cbd5e1', stations: ['Chhatri Nagar', 'Kichad Pada', 'Bhutta Bazaar', 'Naala Road', 'Gili Gali'] },
  { n: 4, name: 'Utsav Line', time: 'Festival crowd', sky: '#fecaca', platform: '#a8a29e', coach: '#fff7ed', stripe: '#ea580c', door: '#fed7aa', stations: ['Diya Nagar', 'Mithai Mandi', 'Rangoli Chowk', 'Phool Bazaar', 'Mela Maidan'] },
  { n: 5, name: 'Stadium Line', time: 'Cricket match day', sky: '#bbf7d0', platform: '#a8a29e', coach: '#f0fdf4', stripe: '#16a34a', door: '#d4d4d8', stations: ['Stadium Road', 'Bat Bazaar', 'Boundary Nagar', 'Pavilion Gali', 'Scoreboard Chowk'] },
  { n: 6, name: 'Thandi AC Local', time: 'AC local (doors close faster)', sky: '#cffafe', platform: '#d6d3d1', coach: '#e0f2fe', stripe: '#0891b2', door: '#bae6fd', stations: ['Glass Tower', 'Cyber Park', 'Mall Road', 'Coffee Chowk', 'Lift Nagar'] },
  { n: 7, name: 'Pahadi Toy Train', time: 'Hill toy train', sky: '#a7f3d0', platform: '#a8a29e', coach: '#fef3c7', stripe: '#b91c1c', door: '#fde68a', stations: ['Deodar Halt', 'Bakri Mod', 'Chai Bagaan', 'Badal Point', 'Seb Nagar'] },
  { n: 8, name: 'Nayi Metro Line', time: 'New metro line', sky: '#e0e7ff', platform: '#e5e7eb', coach: '#f8fafc', stripe: '#4f46e5', door: '#c7d2fe', stations: ['Smart Nagar', 'Token Gate', 'Escalator Chowk', 'Lift Park', 'Card Road'] },
  { n: 9, name: 'Aakhri Local', time: 'Last train at night', sky: '#1e1b4b', platform: '#57534e', coach: '#cbd5e1', stripe: '#facc15', door: '#94a3b8', stations: ['Chandni Nagar', 'Raat Bazaar', 'Taara Road', 'Neend Gali', 'Ghar Chowk'] },
  { n: 10, name: 'The Big Rush', time: 'Everything at once', sky: '#fdba74', platform: '#a8a29e', coach: '#fff7ed', stripe: '#dc2626', door: '#fecaca', stations: ['Jhatpat Junction', 'Bheed Bhavan', 'Dhakka Mukki', 'Jaldi Nagar', 'Last Stop'] },
];
export const lineLook = (n: number) => LINES[Math.min(LINES.length, Math.max(1, n)) - 1];
/**
 * Each line's station names: its 5 hand-picked names first, then made-up
 * names built from words that fit the line (a first word and a place word),
 * 100 in all, so a run of stations shows new name boards instead of the same
 * 5 names again and again.
 */
const FIRST: string[][] = [
  ['Sapna', 'Daftar', 'Tiffin', 'Chai', 'Kapda', 'Naya', 'Subah', 'Paisa', 'Kaam', 'Bhaag'],
  ['Vidya', 'Kitab', 'Canteen', 'Hostel', 'Library', 'Exam', 'Campus', 'Notes', 'Lecture', 'Yaari'],
  ['Chhatri', 'Kichad', 'Bhutta', 'Barsaat', 'Baadal', 'Naala', 'Gili', 'Bijli', 'Jharna', 'Megh'],
  ['Diya', 'Mithai', 'Rangoli', 'Phool', 'Mela', 'Utsav', 'Toran', 'Pandal', 'Dhol', 'Roshni'],
  ['Stadium', 'Bat', 'Boundary', 'Pavilion', 'Wicket', 'Chakka', 'Over', 'Toss', 'Innings', 'Trophy'],
  ['Glass', 'Cyber', 'Mall', 'Coffee', 'Lift', 'Tower', 'Thanda', 'Sheesha', 'Tech', 'Plaza'],
  ['Deodar', 'Bakri', 'Chai', 'Badal', 'Seb', 'Pahadi', 'Jharna', 'Chinar', 'Barf', 'Dhund'],
  ['Smart', 'Token', 'Escalator', 'Card', 'Metro', 'Naya', 'Signal', 'Platform', 'Gate', 'Skyline'],
  ['Chandni', 'Raat', 'Taara', 'Neend', 'Ghar', 'Jugnu', 'Andhera', 'Chaand', 'Lori', 'Sapna'],
  ['Jhatpat', 'Bheed', 'Dhakka', 'Jaldi', 'Shor', 'Rush', 'Fatafat', 'Hulla', 'Bhagam', 'Tez'],
];
const PLACE = ['Nagar', 'Road', 'Chowk', 'Gali', 'Bazaar', 'Pada', 'Wadi', 'Gaon', 'Pur', 'Halt'];
const NAMES: string[][] = LINES.map((l, i) => {
  const out = [...l.stations];
  for (const p of PLACE) for (const f of FIRST[i]) { const nm = `${f} ${p}`; if (!out.includes(nm)) out.push(nm); if (out.length >= 100) return out; }
  return out;
});
/** A made-up station name for a station number. */
export const stationName = (n: number) => { const li = Math.min(LINES.length, Math.max(1, Math.ceil(n / 1000))) - 1; const names = NAMES[li]; return names[(((n - 1) % 1000) + 1000) % names.length]; };
