/**
 * Gyana Kosha, volume 17: history and archaeology, kept apart from
 * tradition. Only claims we can point to a source for: dated inscriptions,
 * excavations, UNESCO listings and published scholarship. Where scholars
 * disagree, every side is named. Each entry is marked for a historian's check.
 */
import type { KoshaEntry, Relation } from '../types';

const CHECK = 'To be checked by a historian before this draft is final.';
function h(slug: string, name: string, short: string, body: string[], rel: Relation[], extra: Partial<KoshaEntry> = {}): KoshaEntry {
  return { id: `history.${slug}`, vol: 17, type: 'event', name, short, body: [...body, CHECK], rel: [{ id: 'history.reading-dates', how: 'how to read' }, ...rel], ...extra };
}

const entries: KoshaEntry[] = [
  {
    id: 'history.reading-dates', vol: 17, type: 'concept', name: 'Three ways of dating the past', alt: ['Chronology', 'Tradition and history'],
    short: 'Tradition, inscriptions and scholars\' estimates count time differently. This library keeps them apart.',
    body: [
      'Tradition dates events by the yugas: Rama in the Treta Yuga, the Mahabharata war at the end of the Dvapara, about 3102 BCE. Inscriptions and datable objects give firm dates for kings, temples and gifts. Scholars estimate the age of texts from their language, contents and references.',
      'These are answers to different questions, and the library never mixes them into one date. Every entry labels which kind of date it gives.',
    ],
    lenses: [
      { lens: 'tradition', text: 'Sacred time, counted in yugas and kalpas.', source: 'Puranas' },
      { lens: 'history', text: 'Dated inscriptions, coins, manuscripts, excavations and carbon dating.', source: 'Epigraphy and archaeology' },
      { lens: 'academic', text: 'Estimates from language and texts, which change as research goes on.', source: 'Indology' },
    ],
    sources: ['Skrim\'s method for this library'],
    rel: [{ id: 'time.scale', how: 'the traditional count' }],
  },
  h('indus', 'The Indus (Harappan) civilisation', 'Great cities of the Indus and Sarasvati-Ghaggar region, about 3300 to 1300 BCE.', [
    'Cities such as Harappa, Mohenjo-daro, Dholavira and Rakhigarhi had planned streets, drains and great baths. Their script is still not deciphered, so we cannot read what they believed.',
    'Some finds are often linked with later Hindu practice, such as fire altars at Kalibangan and a seated figure on a seal that some call "proto-Shiva". These links are debated.',
  ], [{ id: 'place.sarasvati', how: 'the Ghaggar-Hakra' }], {
    period: 'About 3300 to 1300 BCE; mature phase about 2600 to 1900 BCE (archaeology)',
    lenses: [
      { lens: 'history', text: 'Mohenjo-daro (Pakistan, 1980) and Dholavira (India, 2021) are UNESCO World Heritage Sites.', source: 'UNESCO' },
      { lens: 'disputed', text: 'Whether the "Pashupati" seal shows an early form of Shiva, and how the Indus people relate to the Vedic people, are open questions.', source: 'Kenoyer, Possehl and others' },
    ],
    sources: ['Archaeological Survey of India; Possehl, The Indus Civilization (2002)'],
  }),
  h('indo-aryan', 'Where did the Vedic people come from?', 'The debate over the origins of the Vedic language and its speakers.', [
    'Most linguists and geneticists hold that the Indo-Aryan language came into the subcontinent with people from Central Asia in the second millennium BCE, mixing with those already here. Others argue that Vedic culture arose within India itself.',
  ], [{ id: 'concept.veda', how: 'the Rigveda' }, { id: 'history.indus', how: 'and the Indus cities' }], {
    lenses: [
      { lens: 'academic', text: 'A large 2019 genetic study found ancestry from the Central Asian steppe arriving in South Asia about 2000 to 1500 BCE, and most linguists date the Rigveda soon after.', source: 'Narasimhan et al., Science (2019)' },
      { lens: 'disputed', text: 'Supporters of an indigenous origin point to the Rigveda\'s own geography and to continuity with the Indus culture; the question stays politically charged.', source: 'Indigenist scholarship' },
    ],
    sources: ['Narasimhan et al. (2019); Bryant, The Quest for the Origins of Vedic Culture (2001)'],
  }),
  h('heliodorus', 'The Heliodorus pillar, Vidisha', 'A Garuda pillar set up by a Greek ambassador devoted to Vasudeva, about 113 BCE.', [
    'Heliodorus, envoy of the Indo-Greek king Antialcidas, set up a pillar topped with Garuda and called himself a devotee (bhagavata) of Vasudeva, the god of gods. It is one of the earliest dated records of Vaishnava devotion.',
  ], [{ id: 'deity.garuda', how: 'topped by' }, { id: 'tradition.vaishnava', how: 'early record of' }, { id: 'avatar.krishna', how: 'Vasudeva' }], { period: 'About 113 BCE (inscription)', place: { town: 'Besnagar, near Vidisha', state: 'Madhya Pradesh', country: 'India' }, sources: ['Archaeological Survey of India; Besnagar pillar inscription'] }),
  h('udayagiri', 'Udayagiri caves', 'Gupta-era cave shrines with a great relief of Varaha, about 401 CE.', [
    'Cut under the Gupta king Chandragupta II, the caves hold a huge relief of Varaha raising the Earth goddess, one of the earliest grand images of an avatar.',
  ], [{ id: 'avatar.varaha', how: 'relief of' }], { period: 'About 401 CE (inscription)', place: { town: 'near Vidisha', state: 'Madhya Pradesh', country: 'India' }, sources: ['Archaeological Survey of India; Willis, The Archaeology of Hindu Ritual (2009)'] }),
  h('deogarh', 'Dashavatara temple, Deogarh', 'One of the oldest surviving stone temples, about 500 CE.', [
    'A small Gupta-period Vishnu temple with carved panels of Vishnu on Shesha, Nara-Narayana and Gajendra Moksha. It shows the temple form taking shape.',
  ], [{ id: 'event.gajendra-moksha', how: 'panel of' }, { id: 'avatar.nara-narayana', how: 'panel of' }, { id: 'deity.shesha', how: 'panel of' }], { period: 'About 500 CE (style)', place: { town: 'Deogarh', state: 'Uttar Pradesh', country: 'India' }, sources: ['Archaeological Survey of India'] }),
  h('early-temples', 'Temples of the Chalukyas, Pallavas and Rashtrakutas', 'Aihole, Pattadakal, Mamallapuram and Ellora, 6th to 8th centuries.', [
    'South and central Indian kings built the first great stone temples: Pattadakal (Chalukya), the Shore Temple and rock-cut rathas of Mamallapuram (Pallava), and the Kailasa temple at Ellora, carved from a single hill under the Rashtrakuta king Krishna I.',
  ], [{ id: 'temple.grishneshwar', how: 'Ellora nearby' }, { id: 'event.ganga-avatarana', how: 'Mamallapuram relief' }], { period: '6th to 8th centuries CE (inscriptions)', lenses: [{ lens: 'history', text: 'Mamallapuram (1984), Ellora (1983) and Pattadakal (1987) are UNESCO World Heritage Sites.', source: 'UNESCO' }], sources: ['UNESCO; Archaeological Survey of India; Michell, The Hindu Temple (1977)'] }),
  h('inscriptions', 'Temple inscriptions and copper plates', 'Stone and copper records of gifts, kings and dates: the backbone of Indian history.', [
    'Tens of thousands of inscriptions record who built a temple, what land was given for lamps or festivals, and when. The Brihadeeswarar temple walls, for example, list Rajaraja Chola\'s gifts and the temple\'s staff. The Annamacharya copper plates at Tirumala keep a poet\'s songs.',
  ], [{ id: 'temple.brihadeeswarar', how: 'example' }, { id: 'sage.annamacharya', how: 'copper plates' }], { sources: ['Epigraphia Indica; Archaeological Survey of India, Epigraphy Branch'] }),
  h('bakhshali', 'The Bakhshali manuscript and zero', 'A birch-bark mathematics text using a dot for zero.', [
    'Found in 1881 near Peshawar, it uses a dot as a placeholder zero. Carbon dating by the Bodleian Library in 2017 gave dates between the 3rd and 10th centuries for different leaves, which scholars are still discussing.',
  ], [{ id: 'science.mathematics', how: 'early zero' }], { lenses: [{ lens: 'disputed', text: 'Scholars debate whether the leaves are really of such different ages and how early the zero dot is.', source: 'Bodleian Library (2017); Plofker and others' }], sources: ['Bodleian Library, Oxford (2017)'] }),
  h('dwarka-underwater', 'Underwater finds off Dwarka', 'Stone structures found in the sea off Dwarka, and the debate over what they are.', [
    'In the 1980s and 1990s the National Institute of Oceanography, led by S. R. Rao, recorded stone blocks, anchors and walls under the sea off Dwarka and Bet Dwarka. Some see the remains of Krishna\'s city; others date them to historical times.',
  ], [{ id: 'temple.dwarkadhish', how: 'off' }, { id: 'dynasty.yadava', how: 'Krishna\'s city' }], { lenses: [{ lens: 'disputed', text: 'The age and purpose of the structures are debated; most finds that have been dated belong to historical periods, not to the epic age.', source: 'National Institute of Oceanography; Archaeological Survey of India' }], sources: ['S. R. Rao, The Lost City of Dvaraka (1999)'] }),
  h('epic-dating', 'Dating the Ramayana and the Mahabharata', 'Tradition, astronomy-based claims and scholarship give very different dates.', [
    'Tradition places Rama in the Treta Yuga and the Mahabharata war at about 3102 BCE. Some writers compute dates from the planetary positions described in the epics, reaching dates from about 5000 to 1400 BCE. Most historians date the texts\' composition to roughly the 5th century BCE to the 4th century CE and see their stories as growing over time.',
  ], [{ id: 'scripture.ramayana', how: 'of' }, { id: 'scripture.mahabharata', how: 'of' }, { id: 'event.kurukshetra-war', how: 'the war' }], { lenses: [{ lens: 'disputed', text: 'Astronomical datings disagree with each other, because the texts describe the sky in ways that can be read many ways.', source: 'Published astronomical datings and their critics' }], sources: ['Brockington, The Sanskrit Epics (1998)'] }),
];

export default entries;
