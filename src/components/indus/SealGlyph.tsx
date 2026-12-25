/**
 * Indus Seal Decoder — the seal pictures, drawn for this game in the style
 * of clay seals (a square seal with a simple carved picture). They are made
 * up: none is copied from a real seal, and they stand for nothing; the real
 * Indus script has not been read by anyone.
 */
const PATHS: string[] = [
  // 0 bull
  'M18 62 Q22 40 44 40 L70 40 Q82 40 84 30 M84 30 L92 22 M84 30 L94 34 M24 62 L24 80 M36 62 L36 80 M64 58 L64 80 M76 56 L76 80 M18 62 Q40 66 76 56',
  // 1 fish
  'M16 50 Q40 26 70 50 Q40 74 16 50 Z M70 50 L88 36 L88 64 Z M30 48 A3 3 0 1 0 30.1 48',
  // 2 jar
  'M38 22 L62 22 M42 22 Q34 30 34 44 Q30 76 50 82 Q70 76 66 44 Q66 30 58 22 M38 50 L62 50',
  // 3 water
  'M14 34 Q26 24 38 34 T62 34 T86 34 M14 52 Q26 42 38 52 T62 52 T86 52 M14 70 Q26 60 38 70 T62 70 T86 70',
  // 4 leaf
  'M50 14 Q80 34 66 64 Q58 80 50 88 Q42 80 34 64 Q20 34 50 14 Z M50 24 L50 86 M50 44 L62 36 M50 44 L38 36 M50 60 L62 52 M50 60 L38 52',
  // 5 sun
  'M50 36 A14 14 0 1 0 50.1 36 M50 14 L50 26 M50 74 L50 86 M14 50 L26 50 M74 50 L86 50 M24 24 L32 32 M68 68 L76 76 M76 24 L68 32 M24 76 L32 68',
  // 6 comb
  'M18 30 L82 30 L82 42 L18 42 Z M24 42 L24 78 M34 42 L34 78 M44 42 L44 78 M54 42 L54 78 M64 42 L64 78 M74 42 L74 78',
  // 7 tree
  'M50 88 L50 46 M50 60 L30 40 M50 54 L70 34 M30 40 L22 30 M30 40 L34 26 M70 34 L80 28 M70 34 L68 20 M50 46 L46 22 M50 46 L58 24',
  // 8 boat
  'M12 58 L88 58 Q78 78 50 78 Q22 78 12 58 Z M50 58 L50 16 M50 18 L76 48 L50 48',
  // 9 beads
  'M20 50 A8 8 0 1 0 20.1 50 M40 50 A8 8 0 1 0 40.1 50 M60 50 A8 8 0 1 0 60.1 50 M80 50 A8 8 0 1 0 80.1 50 M12 50 L88 50',
  // 10 star
  'M50 14 L58 40 L86 40 L63 56 L72 84 L50 67 L28 84 L37 56 L14 40 L42 40 Z',
  // 11 steps
  'M14 84 L14 68 L32 68 L32 52 L50 52 L50 36 L68 36 L68 20 L86 20 L86 84 Z',
];
export const SEAL_COUNT = PATHS.length;

export function SealGlyph({ id, size = 40, tone = 'clay', dim = false }: { id: number; size?: number; tone?: 'clay' | 'dark' | 'gold'; dim?: boolean }) {
  const bg = tone === 'gold' ? '#fde68a' : tone === 'dark' ? '#57534e' : '#d6a06a';
  const edge = tone === 'gold' ? '#b45309' : tone === 'dark' ? '#292524' : '#8b5a2b';
  const ink = tone === 'dark' ? '#e7e5e4' : '#5b3415';
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" style={{ opacity: dim ? 0.45 : 1 }} aria-hidden="true">
      <rect x="4" y="4" width="92" height="92" rx="14" fill={bg} stroke={edge} strokeWidth="6" />
      <path d={PATHS[id % PATHS.length]} fill="none" stroke={ink} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
