/**
 * Sanatana Dharma round 4: Sanskrit in Devanagari turned into Roman letters
 * (IAST, the standard scholarly transliteration), by rule, with no outside
 * data. Round 6 adds the Telugu, Tamil and Kannada scripts.
 */

const VOWELS: Record<string, string> = {
  'अ': 'a', 'आ': 'ā', 'इ': 'i', 'ई': 'ī', 'उ': 'u', 'ऊ': 'ū', 'ऋ': 'ṛ', 'ॠ': 'ṝ', 'ऌ': 'ḷ', 'ॡ': 'ḹ',
  'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au',
};

const SIGNS: Record<string, string> = {
  'ा': 'ā', 'ि': 'i', 'ी': 'ī', 'ु': 'u', 'ू': 'ū', 'ृ': 'ṛ', 'ॄ': 'ṝ', 'ॢ': 'ḷ', 'ॣ': 'ḹ',
  'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au',
};

const CONSONANTS: Record<string, string> = {
  'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'ṅ',
  'च': 'c', 'छ': 'ch', 'ज': 'j', 'झ': 'jh', 'ञ': 'ñ',
  'ट': 'ṭ', 'ठ': 'ṭh', 'ड': 'ḍ', 'ढ': 'ḍh', 'ण': 'ṇ',
  'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
  'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm',
  'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v', 'ळ': 'ḻ',
  'श': 'ś', 'ष': 'ṣ', 'स': 's', 'ह': 'h',
};

const OTHER: Record<string, string> = {
  'ं': 'ṃ', 'ः': 'ḥ', 'ँ': 'm̐', 'ऽ': '\u2019', 'ॐ': 'oṃ', '।': '|', '॥': '||',
  '०': '0', '१': '1', '२': '2', '३': '3', '४': '4', '५': '5', '६': '6', '७': '7', '८': '8', '९': '9',
};

const VIRAMA = '्';
const NUKTA = '़';

/** Devanagari Sanskrit to IAST ("धर्मक्षेत्रे" → "dharmakṣetre"). Anything else passes through. */
export function toIast(text: string): string {
  let out = '';
  const chars = [...text.normalize('NFC')];
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    if (c === NUKTA) continue;
    const cons = CONSONANTS[c];
    if (cons) {
      let j = i + 1;
      while (chars[j] === NUKTA) j++;
      const next = chars[j];
      if (next === VIRAMA) { out += cons; i = j; }
      else if (next && SIGNS[next]) { out += cons + SIGNS[next]; i = j; }
      else out += `${cons}a`;
      continue;
    }
    if (VOWELS[c]) { out += VOWELS[c]; continue; }
    if (OTHER[c] !== undefined) { out += OTHER[c]; continue; }
    if (SIGNS[c] || c === VIRAMA) continue;
    out += c;
  }
  return out;
}
