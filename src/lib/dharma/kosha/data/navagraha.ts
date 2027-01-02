/**
 * Gyana Kosha, volume 7 (and its temples in volume 12): the nine grahas,
 * the nakshatras, the rashis and the Panchanga. Stories and associations
 * are given as tradition holds them, with what astronomy says kept apart.
 * Charts and readings live in Jyotish Mitra, which these entries link to.
 */
import type { KoshaEntry } from '../types';

interface G {
  slug: string; name: string; sa: string; alt: string[]; short: string; story: string;
  day?: string; colour: string; gem: string; grain: string; sky: string; temple: string;
}

const GRAHAS: G[] = [
  { slug: 'surya', name: 'Surya', sa: 'सूर्य', alt: ['Sun', 'Ravi'], short: 'The Sun, first of the grahas, giver of light and life.', story: 'Surya rides across the sky in a chariot of seven horses. He stands at the centre of the Navagraha shrine in temples, with the other eight around him, each facing a different way.', day: 'Sunday (Ravivara)', colour: 'red', gem: 'ruby', grain: 'wheat', sky: 'A star: the Sun, the centre of our solar system.', temple: 'temple.suryanar-kovil' },
  { slug: 'chandra', name: 'Chandra', sa: 'चन्द्र', alt: ['Moon', 'Soma'], short: 'The Moon, lord of the mind, who waxes and wanes.', story: 'Chandra married the 27 daughters of Daksha, the nakshatras, but loved only Rohini. Daksha\'s curse made him waste away, and Shiva\'s grace brought him back, which is why he waxes and wanes. Shiva wears him as the crescent in his hair.', day: 'Monday (Somavara)', colour: 'white', gem: 'pearl', grain: 'rice', sky: 'The Moon, the earth\'s satellite.', temple: 'temple.thingalur' },
  { slug: 'mangala', name: 'Mangala', sa: 'मङ्गल', alt: ['Mars', 'Angaraka', 'Kuja'], short: 'Mars, the red warrior graha, son of the Earth.', story: 'Mangala is said to be the son of Bhudevi, the Earth, and is linked with courage, energy and land. In some tellings he was born from a drop of Shiva\'s sweat.', day: 'Tuesday (Mangalavara)', colour: 'red', gem: 'red coral', grain: 'toor dal', sky: 'The planet Mars.', temple: 'temple.vaitheeswaran-koil' },
  { slug: 'budha', name: 'Budha', sa: 'बुध', alt: ['Mercury'], short: 'Mercury, the graha of intellect, speech and trade.', story: 'Budha is the son of Chandra and Tara. He married Ila, and their son Pururavas began the lunar line of kings.', day: 'Wednesday (Budhavara)', colour: 'green', gem: 'emerald', grain: 'green gram', sky: 'The planet Mercury.', temple: 'temple.thiruvenkadu' },
  { slug: 'guru', name: 'Brihaspati', sa: 'बृहस्पति', alt: ['Jupiter', 'Guru'], short: 'Jupiter, Guru of the devas, the graha of wisdom and growth.', story: 'Brihaspati, son of the sage Angiras, is the teacher and priest of the gods, praised already in the Rigveda as the lord of prayer.', day: 'Thursday (Guruvara)', colour: 'yellow', gem: 'yellow sapphire', grain: 'chana (Bengal gram)', sky: 'The planet Jupiter.', temple: 'temple.alangudi' },
  { slug: 'shukra', name: 'Shukra', sa: 'शुक्र', alt: ['Venus', 'Shukracharya'], short: 'Venus, Guru of the asuras, the graha of beauty and comfort.', story: 'Shukracharya, son of the sage Bhrigu, is the teacher of the asuras and knows the secret of bringing the dead back to life. He is said to have lost an eye trying to stop King Bali giving land to Vamana.', day: 'Friday (Shukravara)', colour: 'white', gem: 'diamond', grain: 'field beans', sky: 'The planet Venus.', temple: 'temple.kanjanur' },
  { slug: 'shani', name: 'Shani', sa: 'शनि', alt: ['Saturn', 'Shanaishchara'], short: 'Saturn, the slow, stern graha of discipline, time and justice.', story: 'Shani is the son of Surya and Chhaya. His name Shanaishchara means "slow mover". Feared for hard times, he is also honoured as the one who gives each person the fruit of their deeds. He rides a crow.', day: 'Saturday (Shanivara)', colour: 'black or dark blue', gem: 'blue sapphire', grain: 'sesame', sky: 'The planet Saturn.', temple: 'temple.thirunallar' },
  { slug: 'rahu', name: 'Rahu', sa: 'राहु', alt: ['North lunar node'], short: 'The head of the asura Svarbhanu, who swallows the sun or moon in an eclipse.', story: 'At the churning of the ocean, the asura Svarbhanu slipped among the devas and drank the nectar. Surya and Chandra warned Vishnu, whose discus cut off his head, but the nectar had already made him immortal. The head became Rahu and the body Ketu, and they chase the sun and moon, causing eclipses.', colour: 'smoky', gem: 'hessonite (gomedha)', grain: 'black gram (urad)', sky: 'Not a body at all: one of the two points where the Moon\'s path crosses the Sun\'s path across the sky (the north lunar node). Eclipses happen when the Sun and Moon are near these points.', temple: 'temple.thirunageswaram' },
  { slug: 'ketu', name: 'Ketu', sa: 'केतु', alt: ['South lunar node'], short: 'The body of the asura Svarbhanu, linked with detachment and liberation.', story: 'Ketu is the headless body left when Vishnu cut off Svarbhanu\'s head. In Jyotisha he is linked with letting go and with moksha.', colour: 'smoky or many-coloured', gem: 'cat\'s eye', grain: 'horse gram', sky: 'Not a body: the other crossing point of the Moon\'s and the Sun\'s paths (the south lunar node), directly opposite Rahu.', temple: 'temple.keezhperumpallam' },
];

const grahaEntries: KoshaEntry[] = GRAHAS.map((g) => ({
  id: `graha.${g.slug}`, vol: 7, type: 'graha', name: g.name, sa: g.sa, alt: g.alt, short: g.short,
  body: [g.story],
  list: [
    ...(g.day ? [{ name: 'Day', note: g.day }] : []),
    { name: 'Colour', note: g.colour }, { name: 'Gem', note: g.gem }, { name: 'Grain offered', note: g.grain },
    { name: 'Navagraha temple', note: 'near Kumbakonam, Tamil Nadu', id: g.temple },
  ],
  lenses: [
    { lens: 'tradition', text: 'The colour, gem and grain given here follow common South Indian temple practice; other traditions and texts give different ones.', source: 'Navagraha temple tradition; Brihat Parashara Hora Shastra' },
    { lens: 'academic', text: g.sky, source: 'Astronomy' },
  ],
  sources: ['Brihat Parashara Hora Shastra (the grahas); Bhagavata Purana 8.9 (Rahu and Ketu); Puranas'],
  links: { jyotish: true, ...(g.slug === 'rahu' || g.slug === 'ketu' ? { story: 'satya.kurma' } : {}) },
  rel: [{ id: 'concept.navagraha', how: 'one of' }, ...(g.slug === 'surya' ? [{ id: 'deity.surya', how: 'the god' }] : []), ...(g.slug === 'shani' ? [{ id: 'family.surya', how: 'son of Surya' }] : [])],
}));

/** The nine Navagraha temples around Kumbakonam (the Navagraha Sthalas). */
const STHALAS: [slug: string, name: string, graha: string, deity: string, town: string, state: string][] = [
  ['suryanar-kovil', 'Suryanar Kovil', 'Surya', 'Surya, with Usha and Pratyusha', 'Suryanar Kovil, near Aduthurai', 'Tamil Nadu'],
  ['thingalur', 'Thingalur Kailasanathar Temple', 'Chandra', 'Shiva as Kailasanathar', 'Thingalur, near Thiruvaiyaru', 'Tamil Nadu'],
  ['vaitheeswaran-koil', 'Vaitheeswaran Koil', 'Mangala (Angaraka)', 'Shiva as Vaidyanatha, the healer', 'Vaitheeswaran Koil, near Sirkazhi', 'Tamil Nadu'],
  ['thiruvenkadu', 'Thiruvenkadu Swetharanyeswarar Temple', 'Budha', 'Shiva as Swetharanyeswarar', 'Thiruvenkadu, near Sirkazhi', 'Tamil Nadu'],
  ['alangudi', 'Alangudi Apatsahayesvarar Temple', 'Guru (Brihaspati)', 'Shiva as Apatsahayesvarar, who saved the gods from poison', 'Alangudi, near Needamangalam', 'Tamil Nadu'],
  ['kanjanur', 'Kanjanur Agniswarar Temple', 'Shukra', 'Shiva as Agniswarar', 'Kanjanur, near Kumbakonam', 'Tamil Nadu'],
  ['thirunallar', 'Thirunallar Dharbaranyeswarar Temple', 'Shani', 'Shiva as Dharbaranyeswarar, with a famous Shani shrine', 'Thirunallar, near Karaikal', 'Puducherry'],
  ['thirunageswaram', 'Thirunageswaram Naganathaswamy Temple', 'Rahu', 'Shiva as Naganathaswamy', 'Thirunageswaram, near Kumbakonam', 'Tamil Nadu'],
  ['keezhperumpallam', 'Keezhperumpallam Naganathaswamy Temple', 'Ketu', 'Shiva as Naganathaswamy', 'Keezhperumpallam, near Poompuhar', 'Tamil Nadu'],
];

const sthalaEntries: KoshaEntry[] = STHALAS.map(([slug, name, graha, deity, town, state]) => ({
  id: `temple.${slug}`, vol: 12, type: 'temple', name,
  short: `The Navagraha temple of ${graha}.`,
  body: [`Here the main deity is ${deity}, and pilgrims come above all to honour ${graha}. It is one of the nine Navagraha temples in the Kaveri delta that many visit together in one journey.`],
  place: { town, state, country: 'India' },
  sources: ['Tamil Nadu temple tradition; Hindu Religious and Charitable Endowments Department, Tamil Nadu'],
  rel: [{ id: 'circuit.navagraha-sthalas', how: 'one of' }],
}));

const entries: KoshaEntry[] = [
  {
    id: 'concept.navagraha', vol: 7, type: 'concept', name: 'Navagraha, the nine grahas', sa: 'नवग्रह', alt: ['Nine planets', 'Grahas'],
    short: 'The Sun, the Moon, five planets and the two lunar nodes.',
    body: [
      'Graha means "one who seizes": a power that grips our lives, not quite a "planet". The nine are the Sun, the Moon, Mars, Mercury, Jupiter, Venus, Saturn, and Rahu and Ketu. Most temples have a Navagraha shrine where the nine stand together, each facing a different direction, and devotees walk around them.',
      'Your own chart, dashas and Panchang are in Jyotish Mitra.',
    ],
    list: GRAHAS.map((g) => ({ name: g.name, note: g.alt[0], id: `graha.${g.slug}` })),
    lenses: [
      { lens: 'academic', text: 'Astronomy can say exactly where each graha is. The claim that they shape a person\'s life is a matter of faith; scientific studies have not found evidence for it.', source: 'Astronomy; scientific studies of astrology' },
      { lens: 'academic', text: 'Naming the seven weekdays after the seven visible grahas is usually traced to contact with Hellenistic astronomy in the early centuries CE.', source: 'Pingree, Jyotihshastra (1981)' },
    ],
    sources: ['Brihat Parashara Hora Shastra; Brihat Samhita of Varahamihira'],
    links: { jyotish: true },
    rel: [{ id: 'circuit.navagraha-sthalas', how: 'temples' }, { id: 'concept.nakshatra', how: 'see also' }, { id: 'concept.rashi', how: 'see also' }, { id: 'science.vedanga-jyotisha', how: 'grew from' }],
  },
  ...grahaEntries,
  {
    id: 'concept.nakshatra', vol: 7, type: 'concept', name: 'The 27 nakshatras', sa: 'नक्षत्र', alt: ['Lunar mansions', 'Birth stars'],
    short: 'Twenty-seven star groups the Moon passes through, one each day.',
    body: ['The Moon takes about 27 days to go round the sky, resting in one nakshatra each night. In the Puranas they are Daksha\'s daughters, married to Chandra. Your birth star (janma nakshatra) is the one the Moon was in when you were born; Jyotish Mitra shows yours.'],
    list: ['Ashvini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu', 'Pushya', 'Ashlesha', 'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Svati', 'Vishakha', 'Anuradha', 'Jyeshtha', 'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishtha', 'Shatabhisha', 'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati'].map((name) => ({ name })),
    lenses: [{ lens: 'scripture', text: 'Lists of nakshatras already appear in the Taittiriya Samhita and the Atharvaveda; Abhijit is sometimes counted as a 28th.', source: 'Taittiriya Samhita 4.4.10; Atharvaveda 19.7' }],
    links: { jyotish: true },
    rel: [{ id: 'graha.chandra', how: 'wives of' }, { id: 'concept.navagraha', how: 'see also' }],
  },
  {
    id: 'concept.rashi', vol: 7, type: 'concept', name: 'The twelve rashis', sa: 'राशि', alt: ['Zodiac signs'],
    short: 'The twelve signs of the zodiac, each ruled by a graha.',
    list: [
      { name: 'Mesha (Aries)', note: 'Mangala' }, { name: 'Vrishabha (Taurus)', note: 'Shukra' }, { name: 'Mithuna (Gemini)', note: 'Budha' },
      { name: 'Karka (Cancer)', note: 'Chandra' }, { name: 'Simha (Leo)', note: 'Surya' }, { name: 'Kanya (Virgo)', note: 'Budha' },
      { name: 'Tula (Libra)', note: 'Shukra' }, { name: 'Vrishchika (Scorpio)', note: 'Mangala' }, { name: 'Dhanu (Sagittarius)', note: 'Guru' },
      { name: 'Makara (Capricorn)', note: 'Shani' }, { name: 'Kumbha (Aquarius)', note: 'Shani' }, { name: 'Meena (Pisces)', note: 'Guru' },
    ],
    body: ['Indian astrology measures the signs against the fixed stars (sidereal), so they sit about 24 degrees away from the Western signs of the same name. That is why your Indian sun sign is usually one sign earlier than your Western one.'],
    lenses: [{ lens: 'academic', text: 'The twelve signs came into Indian astronomy from Hellenistic sources in the early centuries CE; the nakshatras are older.', source: 'Pingree, Jyotihshastra (1981)' }],
    links: { jyotish: true },
    rel: [{ id: 'concept.navagraha', how: 'ruled by' }],
  },
  {
    id: 'concept.panchanga', vol: 7, type: 'concept', name: 'Panchanga', sa: 'पञ्चाङ्ग', alt: ['Panchang', 'Hindu almanac'],
    short: 'The five limbs of the Hindu calendar: tithi, vara, nakshatra, yoga and karana.',
    list: [
      { name: 'Tithi', note: 'the lunar day: each 12 degrees the Moon moves away from the Sun' },
      { name: 'Vara', note: 'the weekday' }, { name: 'Nakshatra', note: 'the Moon\'s star', id: 'concept.nakshatra' },
      { name: 'Yoga', note: 'the Sun and Moon\'s longitudes added together, in 27 parts' },
      { name: 'Karana', note: 'half a tithi' },
    ],
    body: ['Festivals, fasts and good times for ceremonies are fixed from the Panchanga. Today\'s Panchang, for your place, is in Jyotish Mitra.'],
    sources: ['Surya Siddhanta; regional Panchangas'],
    links: { jyotish: true },
    rel: [{ id: 'science.vedanga-jyotisha', how: 'grew from' }],
  },
  {
    id: 'circuit.navagraha-sthalas', vol: 12, type: 'circuit', name: 'Navagraha Sthalas', alt: ['Nine graha temples', 'Navagraha temples of Tamil Nadu'],
    short: 'Nine temples in the Kaveri delta, one for each graha, near Kumbakonam.',
    body: ['Most are Shiva temples where one graha has a special shrine or story; Suryanar Kovil is dedicated to Surya himself. They lie within about 60 km of Kumbakonam, and many pilgrims visit all nine over two or three days.'],
    list: STHALAS.map(([slug, name, graha]) => ({ name, note: graha, id: `temple.${slug}` })),
    lenses: [{ lens: 'devotional', text: 'Timings, dress rules and rituals change; check with each temple or the Tamil Nadu HR&CE department before you travel.', source: 'Skrim' }],
    place: { town: 'Kumbakonam (centre of the circuit)', state: 'Tamil Nadu', country: 'India', lat: 10.96, lng: 79.38 },
    sources: ['Tamil Nadu temple tradition'],
    links: { jyotish: true },
    rel: [{ id: 'concept.navagraha', how: 'for' }],
  },
  ...sthalaEntries,
];

export default entries;
