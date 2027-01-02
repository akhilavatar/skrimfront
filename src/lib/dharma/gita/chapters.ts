/**
 * Sanatana Dharma round 4: the eighteen chapters of the Bhagavad Gita.
 * Traditional chapter names; summaries in our own words.
 */
import type { GitaChapter } from './types';

export const GITA_CHAPTERS: GitaChapter[] = [
  { n: 1, name: 'Arjuna\u2019s sorrow', sanskrit: 'अर्जुनविषादयोग', verses: 47, summary: 'The two armies face each other, and Arjuna, seeing his family on both sides, puts down his bow.' },
  { n: 2, name: 'The way of knowledge', sanskrit: 'साङ्ख्ययोग', verses: 72, summary: 'The soul never dies. Do your duty without clinging to results, and the signs of a steady mind.' },
  { n: 3, name: 'The way of action', sanskrit: 'कर्मयोग', verses: 43, summary: 'No one can live without acting, so act as an offering, for the good of the world.' },
  { n: 4, name: 'Knowledge and action', sanskrit: 'ज्ञानकर्मसंन्यासयोग', verses: 42, summary: 'Why the divine comes age after age, and how knowledge burns away the bonds of action.' },
  { n: 5, name: 'Letting go of action', sanskrit: 'कर्मसंन्यासयोग', verses: 29, summary: 'Renunciation and action lead to the same goal; the wise act like a lotus leaf untouched by water.' },
  { n: 6, name: 'Meditation', sanskrit: 'ध्यानयोग', verses: 47, summary: 'How to sit and steady the mind, like a lamp in a windless place, and what happens to one who tries.' },
  { n: 7, name: 'Knowledge and wisdom', sanskrit: 'ज्ञानविज्ञानयोग', verses: 30, summary: 'The divine is the taste in water and the light in the sun; everything is strung on it like pearls.' },
  { n: 8, name: 'The imperishable', sanskrit: 'अक्षरब्रह्मयोग', verses: 28, summary: 'What we remember at the end, the days and nights of Brahma, and the two paths.' },
  { n: 9, name: 'The royal secret', sanskrit: 'राजविद्याराजगुह्ययोग', verses: 34, summary: 'A leaf, a flower, a fruit or water offered with love is enough.' },
  { n: 10, name: 'Divine glories', sanskrit: 'विभूतियोग', verses: 42, summary: 'Krishna names where the divine shines brightest: among rivers the Ganga, among trees the sacred fig.' },
  { n: 11, name: 'The universal form', sanskrit: 'विश्वरूपदर्शनयोग', verses: 55, summary: 'Arjuna is given divine sight and sees the whole universe in Krishna, brighter than a thousand suns.' },
  { n: 12, name: 'Devotion', sanskrit: 'भक्तियोग', verses: 20, summary: 'The qualities of the devotee who is dear to the divine.' },
  { n: 13, name: 'The field and its knower', sanskrit: 'क्षेत्रक्षेत्रज्ञविभागयोग', verses: 35, summary: 'The body is the field and the self is its knower. Some editions leave out the opening verse, so their numbers here are one lower.' },
  { n: 14, name: 'The three qualities', sanskrit: 'गुणत्रयविभागयोग', verses: 27, summary: 'Goodness, passion and darkness, how they bind, and how to go beyond them.' },
  { n: 15, name: 'The supreme person', sanskrit: 'पुरुषोत्तमयोग', verses: 20, summary: 'The upside-down tree of the world, and the supreme self beyond the perishable and the imperishable.' },
  { n: 16, name: 'The divine and the demonic', sanskrit: 'दैवासुरसम्पद्विभागयोग', verses: 24, summary: 'Qualities that lead to freedom and those that bind; desire, anger and greed are the three gates to avoid.' },
  { n: 17, name: 'Three kinds of faith', sanskrit: 'श्रद्धात्रयविभागयोग', verses: 28, summary: 'Faith, food, sacrifice, discipline and giving, each in goodness, passion and darkness, and Om Tat Sat.' },
  { n: 18, name: 'Freedom through letting go', sanskrit: 'मोक्षसंन्यासयोग', verses: 78, summary: 'The whole teaching gathered up, the final word of surrender, and Arjuna picks up his bow.' },
];

export const GITA_TOTAL_VERSES = GITA_CHAPTERS.reduce((n, c) => n + c.verses, 0);

export const gitaItemId = (chapter: number, verse: number) => `gita:${chapter}.${verse}`;
