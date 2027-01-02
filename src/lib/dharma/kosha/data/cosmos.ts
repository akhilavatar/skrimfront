/**
 * Gyana Kosha, volume 6: creation, dissolution, the lokas and the count of
 * time from a yuga to Brahma's life. This is the cosmology the texts give,
 * labelled as tradition; where science says something different, a
 * separate note says so.
 */
import type { KoshaEntry } from '../types';

const TRAD_TIME = { lens: 'tradition' as const, text: 'These are the Puranas\' numbers. Traditions read them as sacred time, not as a measurement.', source: 'Vishnu Purana 1.3; Bhagavata Purana 3.11' };

function loka(slug: string, name: string, sa: string, short: string, body: string, extra: Partial<KoshaEntry> = {}): KoshaEntry {
  return { id: `loka.${slug}`, vol: 6, type: 'loka', name, sa, short, body: [body], sources: ['Vishnu Purana 2.7; Bhagavata Purana 5.24 to 5.26'], rel: [{ id: 'loka.fourteen', how: 'one of' }], ...extra };
}

const entries: KoshaEntry[] = [
  {
    id: 'time.scale', vol: 6, type: 'time', name: 'Cosmic time: from a yuga to Brahma\'s life', alt: ['Time scale', 'Kalachakra'],
    short: 'Explore the nested cycles of Puranic time, and where we are in them.',
    body: [
      'The Puranas measure time in cycles inside cycles. Four yugas make a mahayuga; 71 mahayugas make the age of one Manu; a thousand mahayugas make one day of Brahma, a kalpa, followed by a night of the same length; and Brahma lives a hundred years of such days and nights. Then everything rests, and begins again.',
    ],
    lenses: [
      TRAD_TIME,
      { lens: 'history', text: 'The traditional start of the Kali Yuga, 3102 BCE, is the date Indian astronomers worked back to; Aryabhata wrote in 499 CE that 3,600 years of the Kali Yuga had passed when he was 23.', source: 'Aryabhatiya, Kalakriya 10' },
      { lens: 'academic', text: 'Science has its own measures: the Earth is about 4.54 billion years old and the universe about 13.8 billion. A day of Brahma (4.32 billion years) is of a similar size, but the texts and science are measuring different things.', source: 'USGS; Planck Collaboration (2018)' },
    ],
    sources: ['Vishnu Purana 1.3; Bhagavata Purana 3.11; Surya Siddhanta 1.15 to 1.23; the sankalpa said before a puja'],
    links: { gita: '8.17' },
    rel: [{ id: 'time.mahayuga', how: 'see' }, { id: 'time.manvantara', how: 'see' }, { id: 'time.kalpa', how: 'see' }, { id: 'time.brahma-life', how: 'see' }, { id: 'time.units', how: 'smaller units' }],
  },
  {
    id: 'time.units', vol: 6, type: 'time', name: 'Units of time', alt: ['Muhurta', 'Nimesha', 'Kala'],
    short: 'From the blink of an eye to a year, and a year of the gods.',
    list: [
      { name: 'Nimesha', note: 'the blink of an eye' }, { name: 'Kashtha', note: '15 nimeshas' },
      { name: 'Kala', note: '30 kashthas' }, { name: 'Muhurta', note: '30 kalas, about 48 minutes' },
      { name: 'Day and night (ahoratra)', note: '30 muhurtas' }, { name: 'Paksha', note: 'a fortnight, waxing or waning' },
      { name: 'Masa', note: 'a month, two pakshas' }, { name: 'Ayana', note: 'six months, the sun moving north or south' },
      { name: 'Year', note: 'two ayanas; one day and night of the gods' }, { name: 'Year of the gods', note: '360 human years' },
    ],
    sources: ['Vishnu Purana 1.3; Manusmriti 1.64 to 1.67'],
    rel: [{ id: 'time.scale', how: 'part of' }],
  },
  {
    id: 'time.mahayuga', vol: 6, type: 'time', name: 'Mahayuga', sa: 'महायुग', alt: ['Chaturyuga', 'Divya Yuga'],
    short: 'The four yugas together: 43,20,000 years, in the ratio 4 : 3 : 2 : 1.',
    body: ['Each yuga has a dawn and a dusk. Counted in years of the gods, Satya has 4,800, Treta 3,600, Dvapara 2,400 and Kali 1,200, making 12,000; times 360 that is 43,20,000 human years. As the ages turn, dharma stands on four legs, then three, two and one.'],
    list: [
      { name: 'Satya Yuga, 17,28,000 years', id: 'time.satya-yuga' }, { name: 'Treta Yuga, 12,96,000 years', id: 'time.treta-yuga' },
      { name: 'Dvapara Yuga, 8,64,000 years', id: 'time.dvapara-yuga' }, { name: 'Kali Yuga, 4,32,000 years', id: 'time.kali-yuga' },
    ],
    lenses: [
      TRAD_TIME,
      { lens: 'disputed', text: 'Some modern teachers, such as Sri Yukteswar in The Holy Science (1894), proposed a far shorter cycle of 24,000 years; most traditional scholars keep the Puranic count.', source: 'Sri Yukteswar, The Holy Science (1894)' },
    ],
    sources: ['Manusmriti 1.69 to 1.71; Vishnu Purana 1.3; Surya Siddhanta 1.15 to 1.17'],
    rel: [{ id: 'time.scale', how: 'part of' }],
  },
  {
    id: 'time.satya-yuga', vol: 6, type: 'time', name: 'Satya Yuga', sa: 'सत्ययुग', alt: ['Krita Yuga'],
    short: 'The age of truth: dharma on four legs, the way of meditation.',
    period: '17,28,000 years, in the Puranic count', links: { yuga: 'satya', story: 'satya.matsya' },
    sources: ['Vishnu Purana 6.2; Bhagavata Purana 12.3'], rel: [{ id: 'time.mahayuga', how: 'first of' }, { id: 'avatar.narasimha', how: 'avatar of this age' }],
  },
  {
    id: 'time.treta-yuga', vol: 6, type: 'time', name: 'Treta Yuga', sa: 'त्रेतायुग',
    short: 'The age of the sacred fire: dharma on three legs, the way of yajna.',
    period: '12,96,000 years, in the Puranic count', links: { yuga: 'treta', story: 'treta.rama-birth' },
    sources: ['Vishnu Purana 6.2; Bhagavata Purana 12.3'], rel: [{ id: 'time.mahayuga', how: 'second of' }, { id: 'avatar.rama', how: 'avatar of this age' }],
  },
  {
    id: 'time.dvapara-yuga', vol: 6, type: 'time', name: 'Dvapara Yuga', sa: 'द्वापरयुग',
    short: 'The age of doubt: dharma on two legs, the way of worship.',
    period: '8,64,000 years, in the Puranic count', links: { yuga: 'dvapara', story: 'dvapara.krishna-birth' },
    sources: ['Vishnu Purana 6.2; Bhagavata Purana 12.3'], rel: [{ id: 'time.mahayuga', how: 'third of' }, { id: 'avatar.krishna', how: 'avatar of this age' }],
  },
  {
    id: 'time.kali-yuga', vol: 6, type: 'time', name: 'Kali Yuga', sa: 'कलियुग',
    short: 'Our age: dharma on one leg, and the way of singing the divine name.',
    body: ['Tradition says it began when Krishna left the world, in 3102 BCE in the usual count, and that at its end Kalki will come.'],
    period: '4,32,000 years, in the Puranic count', links: { yuga: 'kali', story: 'kali.parikshit' },
    sources: ['Vishnu Purana 6.2; Bhagavata Purana 12.2 to 12.3'], rel: [{ id: 'time.mahayuga', how: 'last of' }, { id: 'avatar.kalki', how: 'ends with' }, { id: 'time.scale', how: 'where we are' }],
  },
  {
    id: 'time.manvantara', vol: 6, type: 'time', name: 'Manvantara and the fourteen Manus', sa: 'मन्वन्तर',
    short: 'The age of one Manu, 71 mahayugas; fourteen Manus make a day of Brahma.',
    body: ['Each manvantara has its own Manu, the father of humankind, its own Indra and its own seven sages. We live in the seventh, the age of Vaivasvata Manu, son of Surya, whom Matsya saved from the flood. The Saptarishis of this age are Kashyapa, Atri, Vasishtha, Vishvamitra, Gautama, Jamadagni and Bharadvaja.'],
    list: [
      { name: 'Svayambhuva' }, { name: 'Svarochisha' }, { name: 'Uttama' }, { name: 'Tamasa' }, { name: 'Raivata' }, { name: 'Chakshusha' },
      { name: 'Vaivasvata', note: 'ours, the seventh', id: 'avatar.matsya' },
      { name: 'Savarni and six more to come', note: 'the names of the future Manus differ between Puranas' },
    ],
    sources: ['Vishnu Purana 3.1 to 3.2; Bhagavata Purana 8.1 and 8.13'],
    rel: [{ id: 'time.scale', how: 'part of' }, { id: 'family.surya', how: 'Vaivasvata, son of Surya' }],
  },
  {
    id: 'time.kalpa', vol: 6, type: 'time', name: 'Kalpa, a day of Brahma', sa: 'कल्प',
    short: 'A thousand mahayugas, 4.32 billion years, followed by a night as long.',
    body: ['In the Gita Krishna says that those who know Brahma\'s day lasts a thousand yugas, and his night as long, truly know day and night. Each kalpa has a name: the present one is the Shveta Varaha Kalpa, the kalpa of the white boar; the one before was the Padma Kalpa.'],
    lenses: [TRAD_TIME],
    sources: ['Bhagavad Gita 8.17; Bhagavata Purana 3.11.35 to 3.11.37'],
    links: { gita: '8.17' },
    rel: [{ id: 'time.scale', how: 'part of' }, { id: 'time.pralaya', how: 'each night ends in' }],
  },
  {
    id: 'time.brahma-life', vol: 6, type: 'time', name: 'Brahma\'s lifetime', alt: ['Parardha', 'Mahakalpa'],
    short: 'A hundred years of Brahma: about 311 trillion human years.',
    body: ['Brahma lives a hundred years, each of 360 days and 360 nights. The two halves of his life are called parardhas. The sankalpa said at a puja places us in the second half, in his 51st year. When his life ends, all the worlds return into the unmanifest, and a new Brahma begins.'],
    lenses: [TRAD_TIME],
    sources: ['Vishnu Purana 1.3; Bhagavata Purana 3.11'],
    rel: [{ id: 'time.scale', how: 'part of' }, { id: 'deity.brahma', how: 'life of' }],
  },
  {
    id: 'time.pralaya', vol: 6, type: 'time', name: 'Pralaya, dissolution', sa: 'प्रलय',
    short: 'Four kinds of dissolution, from daily sleep to final liberation.',
    list: [
      { name: 'Nitya', note: 'constant: the passing of beings every moment, or deep sleep' },
      { name: 'Naimittika', note: 'occasional: at the end of each day of Brahma, when the three lower worlds dissolve' },
      { name: 'Prakritika', note: 'of nature: at the end of Brahma\'s life, when everything returns to the unmanifest' },
      { name: 'Atyantika', note: 'final: liberation (moksha) of a soul, which never returns' },
    ],
    sources: ['Bhagavata Purana 12.4; Vishnu Purana 6.3 to 6.5'],
    rel: [{ id: 'time.kalpa', how: 'see' }, { id: 'concept.srishti', how: 'opposite' }],
  },
  {
    id: 'concept.srishti', vol: 6, type: 'concept', name: 'Srishti, creation', sa: 'सृष्टि', alt: ['Creation', 'Sarga'],
    short: 'How the worlds begin, told in many ways.',
    body: [
      'The Rigveda already gives several accounts: the questioning Nasadiya hymn, the golden embryo (Hiranyagarbha) from which all arises, and the cosmic person of the Purusha Sukta. In the Puranas, Vishnu rests on the ocean and Brahma appears on a lotus from his navel to create. In Samkhya philosophy, the world unfolds from nature (prakriti) in stages: intellect, ego, mind, senses and elements.',
      'These accounts sit side by side; traditions do not insist on only one.',
    ],
    sources: ['Rigveda 10.121 (Hiranyagarbha), 10.129, 10.90; Vishnu Purana 1.2; Samkhya Karika'],
    rel: [{ id: 'concept.nasadiya', how: 'hymn' }, { id: 'concept.purusha-sukta', how: 'hymn' }, { id: 'concept.brahmanda', how: 'the cosmic egg' }, { id: 'time.pralaya', how: 'opposite' }],
  },
  {
    id: 'concept.brahmanda', vol: 6, type: 'concept', name: 'Brahmanda, the cosmic egg', sa: 'ब्रह्माण्ड',
    short: 'The universe as an egg of Brahma, one of countless universes.',
    body: ['The Puranas describe our universe as an egg wrapped in layers of the elements. In the Bhagavata, Brahma says that countless such universes move through the Lord like specks of dust through a window.'],
    sources: ['Brahmanda Purana; Vishnu Purana 1.2; Bhagavata Purana 10.14.11'],
    rel: [{ id: 'scripture.brahmanda-purana', how: 'Purana' }, { id: 'concept.srishti', how: 'see' }],
  },
  {
    id: 'concept.kala', vol: 6, type: 'concept', name: 'Kala, Time itself', sa: 'काल',
    short: 'Time as the power that brings all things forth and takes them away.',
    body: ['Showing Arjuna his universal form, Krishna says: "I am Time, grown mighty, destroyer of the worlds." Elsewhere in the Gita he says that of all who count, he is Time.'],
    sources: ['Bhagavad Gita 10.30, 11.32'],
    links: { gita: '11.32' },
    rel: [{ id: 'time.scale', how: 'see' }],
  },
  {
    id: 'loka.fourteen', vol: 6, type: 'loka', name: 'The fourteen lokas', sa: 'चतुर्दश भुवन', alt: ['Lokas', 'Fourteen worlds'],
    short: 'Seven worlds above and seven below.',
    list: [
      { name: 'Satyaloka (Brahmaloka)', id: 'loka.satyaloka' }, { name: 'Tapoloka', id: 'loka.tapoloka' }, { name: 'Janaloka', id: 'loka.janaloka' },
      { name: 'Maharloka', id: 'loka.maharloka' }, { name: 'Svarloka (Svarga)', id: 'loka.svarga' }, { name: 'Bhuvarloka', id: 'loka.bhuvarloka' },
      { name: 'Bhuloka, our world', id: 'loka.bhuloka' },
      { name: 'Atala' }, { name: 'Vitala' }, { name: 'Sutala' }, { name: 'Talatala' }, { name: 'Mahatala' }, { name: 'Rasatala' }, { name: 'Patala', id: 'loka.patala' },
    ],
    body: ['The first three words of the Gayatri, bhur, bhuvah, svah, name the three nearest worlds. Beyond all fourteen, traditions place the abodes of God: Vaikuntha, Kailasa, Goloka and Manidvipa.'],
    lenses: [{ lens: 'disputed', text: 'The Vishnu Purana and the Bhagavata give the lower worlds different names and order.', source: 'Vishnu Purana 2.5; Bhagavata Purana 5.24' }],
    sources: ['Vishnu Purana 2.5 and 2.7; Bhagavata Purana 5.24'],
    rel: [{ id: 'loka.vaikuntha', how: 'beyond' }, { id: 'loka.kailasa', how: 'beyond' }, { id: 'loka.goloka', how: 'beyond' }, { id: 'loka.manidvipa', how: 'beyond' }],
  },
  loka('satyaloka', 'Satyaloka', 'सत्यलोक', 'The highest world, where Brahma lives.', 'Also called Brahmaloka. Those who reach it are said to be freed together with Brahma at the end of his life.'),
  loka('tapoloka', 'Tapoloka', 'तपोलोक', 'The world of austerity, home of great ascetics.', 'It is said to be the home of the Vairajas and sages of great penance.'),
  loka('janaloka', 'Janaloka', 'जनलोक', 'The world of Brahma\'s sons, the Kumaras.', 'The sages Sanaka and his brothers are said to live here.'),
  loka('maharloka', 'Maharloka', 'महर्लोक', 'A world of sages, beyond the reach of the daily dissolution.', 'When the three lower worlds dissolve at night\'s end, its sages move up to Janaloka.'),
  loka('svarga', 'Svarga', 'स्वर्ग', 'Indra\'s heaven, where the devas and the virtuous enjoy the fruits of good deeds.', 'Indra rules it from Amaravati, with the wish-granting tree and the gardens of Nandana. A stay in Svarga is not forever: when the merit is used up, the soul returns to birth, as the Gita says.', { alt: ['Svarloka', 'Indraloka'], links: { gita: '9.21' }, rel: [{ id: 'loka.fourteen', how: 'one of' }, { id: 'deity.indra', how: 'ruled by' }] }),
  loka('bhuvarloka', 'Bhuvarloka', 'भुवर्लोक', 'The space between earth and heaven.', 'The realm of the air, between the earth and the sun, where the siddhas and other beings move.'),
  loka('bhuloka', 'Bhuloka', 'भूलोक', 'Our world, the earth, where actions are done and karma is made.', 'It is called karmabhumi, the land of action: only here are new deeds done that bear fruit later.'),
  loka('patala', 'Patala and the lower worlds', 'पाताल', 'The seven worlds below the earth, of the nagas, daityas and danavas.', 'They are described as more beautiful than heaven, lit by the gems on the serpents\' hoods. King Bali rules Sutala by Vamana\'s blessing, and the nagas live in Patala.', { links: { story: 'treta.vamana' }, rel: [{ id: 'loka.fourteen', how: 'part of' }, { id: 'avatar.vamana', how: 'Bali sent by' }] }),
  {
    id: 'loka.naraka', vol: 6, type: 'loka', name: 'Naraka', sa: 'नरक', alt: ['Hells'],
    short: 'Places of punishment that burn off wrong deeds; no one stays forever.',
    body: ['The Bhagavata names 28 narakas, each for a kind of wrong. Yama judges the departed, and after the stay the soul is born again. Naraka is not eternal damnation.'],
    sources: ['Bhagavata Purana 5.26; Garuda Purana, Preta Khanda'],
    rel: [{ id: 'deity.yama', how: 'judged by' }, { id: 'scripture.garuda-purana', how: 'told in' }],
  },
  {
    id: 'loka.pitriloka', vol: 6, type: 'loka', name: 'Pitriloka', sa: 'पितृलोक', alt: ['World of the ancestors'],
    short: 'The world of the ancestors, remembered in shraddha and Pitru Paksha.',
    body: ['Families offer water, sesame and rice balls to their ancestors in the shraddha rites, above all in the fortnight of Pitru Paksha.'],
    sources: ['Garuda Purana; Dharmashastra on shraddha'],
    rel: [{ id: 'deity.yama', how: 'ruled by' }],
  },
  loka('vaikuntha', 'Vaikuntha', 'वैकुण्ठ', 'Vishnu\'s eternal abode, beyond the fourteen worlds.', 'A world without sorrow where Vishnu lives with Lakshmi. Its gatekeepers, Jaya and Vijaya, were cursed to be born three times as Vishnu\'s enemies, among them Hiranyakashipu and Ravana. Vaikuntha Ekadashi celebrates the opening of its gates.', { sources: ['Bhagavata Purana 3.15 to 3.16'], rel: [{ id: 'deity.vishnu', how: 'abode of' }, { id: 'family.vishnu', how: 'family' }] }),
  loka('kailasa', 'Kailasa', 'कैलास', 'Shiva\'s mountain home, and a real mountain in Tibet.', 'Shiva and Parvati live on Kailasa with their sons and attendants. The mountain of that name in Tibet, with Lake Manasarovar at its foot, is holy to Hindus, Buddhists, Jains and followers of Bon, and pilgrims walk around it.', { place: { town: 'Mount Kailash, Ngari', country: 'Tibet (China)' }, lenses: [{ lens: 'history', text: 'Out of respect for its holiness there is no recorded ascent of Mount Kailash.', source: 'Mountaineering records' }], sources: ['Shiva Purana; Kailash Manasarovar Yatra (Ministry of External Affairs, India)'], rel: [{ id: 'deity.shiva', how: 'abode of' }, { id: 'family.shiva', how: 'family' }] }),
  loka('goloka', 'Goloka', 'गोलोक', 'Krishna\'s highest abode, in Vaishnava devotion.', 'In the Brahmavaivarta Purana and the Gaudiya tradition, Goloka is Krishna\'s eternal world of cowherds and cows, above even Vaikuntha, where he plays with Radha.', { sources: ['Brahmavaivarta Purana; Brahma Samhita 5'], rel: [{ id: 'avatar.krishna', how: 'abode of' }, { id: 'deity.radha', how: 'with' }] }),
  loka('manidvipa', 'Manidvipa', 'मणिद्वीप', 'The jewel island of the Goddess, beyond all worlds.', 'In the Devi Bhagavata, the Great Goddess lives on an island of jewels in an ocean of nectar, beyond even the abodes of Vishnu and Shiva.', { sources: ['Devi Bhagavata, book 12'], rel: [{ id: 'deity.lalita', how: 'abode of' }] }),
  {
    id: 'concept.jambudvipa', vol: 6, type: 'concept', name: 'Jambudvipa and the seven continents', sa: 'जम्बूद्वीप', alt: ['Saptadvipa', 'Bharatavarsha'],
    short: 'The Puranic map of the earth: seven ring continents and seven oceans around Mount Meru.',
    body: [
      'The Puranas picture the earth as seven ring-shaped continents, each surrounded by an ocean: of salt water, sugarcane juice, wine, ghee, curd, milk and sweet water. At the centre is Jambudvipa, with golden Mount Meru in its middle, and Bharatavarsha, our land, lies to its south. The sankalpa still places us "in Jambudvipa, in Bharatavarsha".',
    ],
    list: [{ name: 'Jambu' }, { name: 'Plaksha' }, { name: 'Shalmali' }, { name: 'Kusha' }, { name: 'Krauncha' }, { name: 'Shaka' }, { name: 'Pushkara' }],
    lenses: [{ lens: 'academic', text: 'Scholars read this as a sacred cosmography, a map of meaning rather than a survey of the physical earth.', source: 'Mainstream scholarship' }],
    sources: ['Vishnu Purana 2.2 to 2.4; Bhagavata Purana 5.16 to 5.20'],
    rel: [{ id: 'place.meru', how: 'centre' }],
  },
  {
    id: 'place.meru', vol: 6, type: 'place', name: 'Mount Meru', sa: 'मेरु', alt: ['Sumeru'],
    short: 'The golden mountain at the centre of the universe.',
    body: ['The sun, moon and stars circle Meru, and the cities of the gods stand on its summit. Temple towers (shikharas) are often said to stand for Meru, and it is central to Buddhist and Jain cosmology too.'],
    sources: ['Vishnu Purana 2.2; Bhagavata Purana 5.16'],
    rel: [{ id: 'concept.jambudvipa', how: 'centre of' }],
  },
];

export default entries;
