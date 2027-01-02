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

/* ---------------------------------------------------------------------------
 * Round 6: the same Sanskrit in the reader's own script. Telugu and Kannada
 * have a letter for every Devanagari letter (their Unicode blocks line up), so
 * each letter moves across. Tamil has fewer consonants, so the aspirated and
 * voiced ones take the usual superscript numbers (க² kha, க³ ga, க⁴ gha), as in
 * Tamil editions of Sanskrit texts.
 * ------------------------------------------------------------------------- */

export type SanskritScript = 'deva' | 'latn' | 'telu' | 'knda' | 'taml';

export const SCRIPTS: { id: SanskritScript; label: string }[] = [
  { id: 'deva', label: 'देवनागरी' },
  { id: 'telu', label: 'తెలుగు' },
  { id: 'knda', label: 'ಕನ್ನಡ' },
  { id: 'taml', label: 'தமிழ்' },
  { id: 'latn', label: 'Roman' },
];

/** The script that suits a reading language ("te" → Telugu). */
export function scriptForLanguage(lang: string | null | undefined): SanskritScript {
  const l = String(lang || '').toLowerCase();
  if (l.startsWith('te')) return 'telu';
  if (l.startsWith('kn')) return 'knda';
  if (l.startsWith('ta')) return 'taml';
  return 'deva';
}

const SHIFT: Record<'telu' | 'knda', number> = { telu: 0x0c00 - 0x0900, knda: 0x0c80 - 0x0900 };
const OM: Record<'telu' | 'knda' | 'taml', string> = { telu: 'ఓం', knda: 'ಓಂ', taml: 'ஓம்' };

function shiftScript(text: string, to: 'telu' | 'knda'): string {
  let out = '';
  for (const c of text.normalize('NFC')) {
    const cp = c.codePointAt(0)!;
    if (c === 'ॐ') out += OM[to];
    else if (c === NUKTA) continue;
    else if (cp >= 0x0900 && cp <= 0x097f && c !== '।' && c !== '॥') out += String.fromCodePoint(cp + SHIFT[to]);
    else out += c;
  }
  return out;
}

const TA_CONS: Record<string, string> = {
  'क': 'க', 'ख': 'க²', 'ग': 'க³', 'घ': 'க⁴', 'ङ': 'ங',
  'च': 'ச', 'छ': 'ச²', 'ज': 'ஜ', 'झ': 'ஜ²', 'ञ': 'ஞ',
  'ट': 'ட', 'ठ': 'ட²', 'ड': 'ட³', 'ढ': 'ட⁴', 'ण': 'ண',
  'त': 'த', 'थ': 'த²', 'द': 'த³', 'ध': 'த⁴', 'न': 'ந',
  'प': 'ப', 'फ': 'ப²', 'ब': 'ப³', 'भ': 'ப⁴', 'म': 'ம',
  'य': 'ய', 'र': 'ர', 'ल': 'ல', 'व': 'வ', 'ळ': 'ள',
  'श': 'ஶ', 'ष': 'ஷ', 'स': 'ஸ', 'ह': 'ஹ',
};
const TA_VOWELS: Record<string, string> = {
  'अ': 'அ', 'आ': 'ஆ', 'इ': 'இ', 'ई': 'ஈ', 'उ': 'உ', 'ऊ': 'ஊ', 'ऋ': 'ரு', 'ॠ': 'ரூ', 'ऌ': 'லு', 'ॡ': 'லூ',
  'ए': 'ஏ', 'ऐ': 'ஐ', 'ओ': 'ஓ', 'औ': 'ஔ',
};
const TA_SIGNS: Record<string, string> = {
  'ा': 'ா', 'ि': 'ி', 'ी': 'ீ', 'ु': 'ு', 'ू': 'ூ', 'ृ': '்ரு', 'ॄ': '்ரூ', 'ॢ': '்லு', 'ॣ': '்லூ',
  'े': 'ே', 'ै': 'ை', 'ो': 'ோ', 'ौ': 'ௌ',
};
const TA_OTHER: Record<string, string> = { 'ं': 'ம்', 'ः': 'ஃ', 'ँ': 'ம்', 'ऽ': '\u2019', 'ॐ': OM.taml };

function toTamil(text: string): string {
  let out = '';
  const chars = [...text.normalize('NFC')];
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    if (c === NUKTA) continue;
    const cons = TA_CONS[c];
    if (cons) {
      let j = i + 1;
      while (chars[j] === NUKTA) j++;
      const next = chars[j];
      const base = cons[0];
      const mark = cons.slice(1);
      if (next === VIRAMA) { out += `${base}்${mark}`; i = j; }
      else if (next && TA_SIGNS[next]) { out += `${base}${TA_SIGNS[next]}${mark}`; i = j; }
      else out += `${base}${mark}`;
      continue;
    }
    if (TA_VOWELS[c]) { out += TA_VOWELS[c]; continue; }
    if (TA_OTHER[c] !== undefined) { out += TA_OTHER[c]; continue; }
    if (TA_SIGNS[c] || c === VIRAMA) continue;
    out += c;
  }
  return out;
}

/** Devanagari Sanskrit in another script. Devanagari itself passes through. */
export function toScript(text: string, script: SanskritScript): string {
  if (script === 'latn') return toIast(text);
  if (script === 'telu' || script === 'knda') return shiftScript(text, script);
  if (script === 'taml') return toTamil(text);
  return text;
}
