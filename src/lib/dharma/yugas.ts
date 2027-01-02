/**
 * Sanatana Dharma world (Jan 2027): the four yugas. Lengths, the bull of
 * dharma and the ways to the divine follow the Vishnu Purana (Book 1,
 * chapter 3; Book 6, chapter 2) and the Bhagavata Purana (Book 12,
 * chapters 2 and 3). Written in our own words.
 */
import type { Yuga, YugaId } from './types';

export const YUGAS: Yuga[] = [
  {
    id: 'satya',
    name: 'Satya Yuga',
    sanskrit: 'सत्ययुग',
    metal: 'Gold',
    colors: ['#F5B700', '#FFE08A'],
    years: 1_728_000,
    legs: 4,
    path: 'Meditation (dhyana)',
    tagline: 'The age of truth',
    intro: [
      'Satya Yuga, also called Krita Yuga, is the first and longest age. The Puranas say dharma stood firmly on all four legs, like a bull standing tall: truth, kindness, purity and self-control.',
      'People lived long, spoke the truth and needed few rules. The way to the divine was quiet meditation.',
      'In this age Vishnu came as Matsya the fish, Kurma the turtle, Varaha the boar and Narasimha, the man-lion, and devotees like Prahlada and Dhruva showed what steady faith looks like.',
    ],
  },
  {
    id: 'treta',
    name: 'Treta Yuga',
    sanskrit: 'त्रेतायुग',
    metal: 'Silver',
    colors: ['#B8C4D6', '#EEF2F8'],
    years: 1_296_000,
    legs: 3,
    path: 'Sacred fire rituals (yajna)',
    tagline: 'The age of the sacred fire',
    intro: [
      'In Treta Yuga dharma stood on three legs. Truth was still strong, but greed and pride had begun to appear.',
      'Kings and sages kept the world in balance through yajna, the sacred fire ritual, and through keeping their word.',
      'This is the age of Vamana the dwarf, of Parashurama with his axe, of Bhagiratha bringing the Ganga to earth, and of Rama, the prince who lived dharma even when it cost him everything.',
    ],
  },
  {
    id: 'dvapara',
    name: 'Dvapara Yuga',
    sanskrit: 'द्वापरयुग',
    metal: 'Copper',
    colors: ['#C8733A', '#F2B183'],
    years: 864_000,
    legs: 2,
    path: 'Worship (archana)',
    tagline: 'The age of doubt',
    intro: [
      'In Dvapara Yuga dharma stood on only two legs. Good and bad were mixed in equal measure, and people began to doubt.',
      'Vyasa divided the one Veda into four so that people of this age could still learn it, and composed the Mahabharata. The way to the divine was loving worship.',
      'This is the age of Krishna: the child of Vrindavan, the friend of the Pandavas, and the teacher who sang the Bhagavad Gita to Arjuna on the field of Kurukshetra.',
    ],
  },
  {
    id: 'kali',
    name: 'Kali Yuga',
    sanskrit: 'कलियुग',
    metal: 'Iron',
    colors: ['#5A6470', '#9AA5B1'],
    years: 432_000,
    legs: 1,
    path: 'Singing the divine name (nama-sankirtana)',
    tagline: 'Our age',
    intro: [
      'Kali Yuga is the age we live in. Tradition says it began when Krishna left the world, and dharma now stands on a single leg: truth.',
      'The Bhagavata Purana gives this age one gift. What once took years of meditation or great rituals can be reached by simply, sincerely singing and remembering the divine name.',
      'Saints and poets of this age, from Adi Shankara to Meera and Thyagaraja, kept that lamp burning, and the Puranas say Kalki will come at its end to begin a new Satya Yuga.',
    ],
  },
];

export const YUGA_BY_ID: Record<YugaId, Yuga> = YUGAS.reduce((acc, y) => ({ ...acc, [y.id]: y }), {} as Record<YugaId, Yuga>);

/** "1,728,000" in Indian grouping ("17,28,000"). */
export function yugaYears(n: number): string {
  return n.toLocaleString('en-IN');
}

/** The four yugas together make one Maha Yuga of 43,20,000 years. */
export const MAHA_YUGA_YEARS = 4_320_000;
