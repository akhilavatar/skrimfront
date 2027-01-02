/** The 17 volumes of the Gyana Kosha, as the owner's blueprint lays them out. */
import type { Volume } from './types';

export const VOLUMES: Volume[] = [
  { n: 1, name: 'Vedas and Vedic knowledge', sanskrit: 'वेद', blurb: 'The four Vedas, their layers, the Upanishads and the rishis who heard them.', icon: '🔥' },
  { n: 2, name: 'Vedangas and Upavedas', sanskrit: 'वेदाङ्ग', blurb: 'The six limbs of the Veda and the four applied Vedas.', icon: '📐' },
  { n: 3, name: 'Scriptures and sacred literature', sanskrit: 'शास्त्र', blurb: 'Shruti and Smriti, the epics, the eighteen Puranas, Agamas, Sutras and devotional works.', icon: '📜' },
  { n: 4, name: 'Gods, goddesses and divine families', sanskrit: 'देवता', blurb: 'The Trimurti and Tridevi, the devas, their families, attendants and vehicles.', icon: '🪷' },
  { n: 5, name: 'Avatars and manifestations', sanskrit: 'अवतार', blurb: 'The Dashavatara and the forms of Shiva, the Devi, Ganesha and Kartikeya.', icon: '🐚' },
  { n: 6, name: 'Cosmology, creation and the yugas', sanskrit: 'सृष्टि', blurb: 'Creation and dissolution, the lokas, and the count from kalpa to yuga, as the texts give it.', icon: '🌌' },
  { n: 7, name: 'Navagraha and Jyotisha', sanskrit: 'नवग्रह', blurb: 'The nine grahas: their stories, forms, days and temples. Charts live in Jyotish Mitra.', icon: '🪐' },
  { n: 8, name: 'Rishis, sages, gurus and lineages', sanskrit: 'ऋषि', blurb: 'The Saptarishis, women seers, acharyas and the gotras traced to them.', icon: '🧘' },
  { n: 9, name: 'Kings, dynasties and genealogies', sanskrit: 'वंश', blurb: 'The solar and lunar lines, the Yadavas, the Kurus and their families.', icon: '👑' },
  { n: 10, name: 'Asuras and other beings', sanskrit: 'भूत', blurb: 'Asuras, rakshasas, nagas, yakshas, gandharvas, apsaras, vanaras and more.', icon: '🐍' },
  { n: 11, name: 'Sacred worlds and geography', sanskrit: 'तीर्थ', blurb: 'The heavenly worlds, and the rivers, mountains and tirthas of the land.', icon: '🏔️' },
  { n: 12, name: 'Temples and heritage sites', sanskrit: 'मन्दिर', blurb: 'Temple circuits: Jyotirlingas, Char Dham, Divya Desams and more.', icon: '🛕' },
  { n: 13, name: 'Divine events and epics', sanskrit: 'इतिहास', blurb: 'The great events of the Puranas and epics, linked to the Yuga Yatra stories.', icon: '⚔️' },
  { n: 14, name: 'Philosophy, darshanas and practice', sanskrit: 'दर्शन', blurb: 'The six darshanas, the Vedanta schools, the traditions, and the paths of yoga.', icon: '☸️' },
  { n: 15, name: 'Traditional sciences and arts', sanskrit: 'विद्या', blurb: 'Ayurveda, Vastu, Natya, music, mathematics and astronomy.', icon: '🎶' },
  { n: 16, name: 'Worship, festivals and rituals', sanskrit: 'पूजा', blurb: 'Puja, yajna, the samskaras, vratas and the great festivals.', icon: '🪔' },
  { n: 17, name: 'History, archaeology and index', sanskrit: 'पुरातत्त्व', blurb: 'Dated inscriptions, heritage status and what scholars say, kept apart from tradition.', icon: '🏺' },
];

export const VOLUME_BY_N: Record<number, Volume> = Object.fromEntries(VOLUMES.map((v) => [v.n, v]));
