/**
 * Indus Seal Decoder — the seal pictures, drawn for this game in the style
 * of clay seals (a square seal with a simple carved picture). They are made
 * up: none is copied from a real seal, and they stand for nothing; the real
 * Indus script has not been read by anyone.
 */
import { SEAL_PATHS as PATHS } from '../../lib/indus/glyphs';
export { SEAL_COUNT } from '../../lib/indus/glyphs';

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
