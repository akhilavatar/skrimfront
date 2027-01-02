/**
 * Gyana Kosha, volume 3: the wider sacred literature. Shruti and Smriti, the
 * two epics and the Gita, the eighteen Mahapuranas, the Agamas and Tantras,
 * the Dharmashastras and the great devotional works. Our own words.
 */
import type { KoshaEntry } from '../types';

type P = [slug: string, name: string, sa: string, short: string, body: string, extra?: Partial<KoshaEntry>];

/** The eighteen Mahapuranas, in the order most lists give them. */
const PURANAS: P[] = [
  ['brahma', 'Brahma Purana', 'ब्रह्म पुराण', 'Also called the Adi ("first") Purana; rich on the holy places of Odisha.', 'Told as a conversation between the sage Lomaharshana and other sages. Much of it praises Puri, Konark and other tirthas of Odisha, and the rivers Godavari and Ganga.'],
  ['padma', 'Padma Purana', 'पद्म पुराण', 'A long Vaishnava Purana in several books, named after the lotus of creation.', 'Its books cover creation, the earth, the heavens and the underworld. It holds the best known Gita Mahatmya (praise of the Gita) and many vrata stories.', { links: { gita: '1.1' } }],
  ['vishnu', 'Vishnu Purana', 'विष्णु पुराण', 'A clear, early Vaishnava Purana that closely follows the five topics of a Purana.', 'Parashara tells his student Maitreya of creation, the lineages of kings, the ages, and Krishna\'s life. The stories of Dhruva and Prahlada are told here.', { links: { story: 'satya.dhruva' } }],
  ['shiva', 'Shiva Purana', 'शिव पुराण', 'Shiva\'s stories and worship; its Koti Rudra Samhita tells of the twelve Jyotirlingas.', 'Arranged in several samhitas (books) on Shiva\'s marriage to Parvati, the births of Ganesha and Kartikeya, and the Jyotirlingas. Some lists count the Vayu Purana in its place.'],
  ['bhagavata', 'Bhagavata Purana', 'भागवत पुराण', 'Twelve books of devotion to Vishnu; the tenth tells Krishna\'s life.', 'About 18,000 verses told by Shuka to King Parikshit in the last seven days of the king\'s life. It is the heart of many Vaishnava traditions, above all for its tenth book on Krishna\'s childhood in Vrindavan.', { links: { story: 'dvapara.krishna-birth' }, lenses: [{ lens: 'disputed', text: 'Shakta traditions hold that the Devi Bhagavata, not this Bhagavata, is the Mahapurana of that name; Vaishnava traditions hold the opposite.', source: 'Devi Bhagavata 1.3; Vaishnava commentators' }] }],
  ['narada', 'Narada Purana', 'नारद पुराण', 'A Vaishnava Purana that also lists what every other Purana contains.', 'Also called the Naradiya. Besides devotion to Vishnu it gives a summary of all eighteen Puranas, which scholars use to compare lists.'],
  ['markandeya', 'Markandeya Purana', 'मार्कण्डेय पुराण', 'Told by the sage Markandeya; holds the Devi Mahatmya.', 'One of the older Puranas. Its chapters 81 to 93 are the Devi Mahatmya, the 700 verses of the goddess\'s victories that are recited in Navaratri.', { links: { story: 'satya.markandeya' }, rel: [{ id: 'scripture.devi-mahatmya', how: 'contains' }] }],
  ['agni', 'Agni Purana', 'अग्नि पुराण', 'An encyclopaedia: told by Agni, it covers temples, grammar, medicine, poetry and more.', 'Agni tells it to the sage Vasishtha. Beyond the avatars and dharma it has chapters on building temples, making images, astrology, grammar, metre and the art of poetry.'],
  ['bhavishya', 'Bhavishya Purana', 'भविष्य पुराण', 'The Purana of "the future", with prophecies and vratas.', 'Much of it is on rites, vows and the worship of Surya. Its prophecy sections differ widely between manuscripts.', { lenses: [{ lens: 'academic', text: 'Scholars regard the prophecy sections as late additions, some of them written in the 18th and 19th centuries.', source: 'Mainstream Puranic scholarship (for example Rocher, The Puranas, 1986)' }] }],
  ['brahmavaivarta', 'Brahmavaivarta Purana', 'ब्रह्मवैवर्त पुराण', 'Krishna as the supreme, with Radha; books on Prakriti and Ganesha.', 'In four books it praises Krishna and Radha, the goddess as Prakriti (nature), and Ganesha. It shaped much later devotion to Radha.'],
  ['linga', 'Linga Purana', 'लिङ्ग पुराण', 'On the linga as the sign of Shiva, and the pillar of fire with no end.', 'It tells how Brahma and Vishnu could find neither the top nor the bottom of a pillar of light, which was Shiva (the Lingodbhava story), and explains worship of the linga.'],
  ['varaha', 'Varaha Purana', 'वराह पुराण', 'Told by Vishnu as the boar Varaha to the Earth goddess.', 'Varaha tells it to Bhudevi after raising her from the waters. It praises Mathura and many tirthas and vratas.', { links: { story: 'satya.varaha' } }],
  ['skanda', 'Skanda Purana', 'स्कन्द पुराण', 'The largest Purana, a guide to the holy places of all India.', 'Named after Skanda (Kartikeya), it is a vast collection of tirtha books: on Kashi, Kedara, Ujjain, Puri, Rameshvaram and more. The Satyanarayana Katha is traditionally placed in its Reva book.', { lenses: [{ lens: 'academic', text: 'Its many books were added over a long time, and editions differ greatly in what they contain.', source: 'Skanda Purana research project, Groningen' }] }],
  ['vamana', 'Vamana Purana', 'वामन पुराण', 'Vishnu as Vamana, with much on Shiva and on Kurukshetra.', 'Besides the story of Vamana and King Bali, it tells of Shiva and Parvati and praises the holy land of Kurukshetra.', { links: { story: 'treta.vamana' } }],
  ['kurma', 'Kurma Purana', 'कूर्म पुराण', 'Told by Vishnu as the tortoise Kurma; holds the Ishvara Gita.', 'Kurma tells it to King Indradyumna. It joins Vaishnava and Shaiva worship, and its Ishvara Gita is Shiva\'s teaching on yoga.', { links: { story: 'satya.kurma' } }],
  ['matsya', 'Matsya Purana', 'मत्स्य पुराण', 'Told by Vishnu as the fish Matsya to Manu; also on temples and images.', 'Matsya tells it to Manu during the great flood. It has lists of royal lineages and detailed chapters on temple building and the making of sacred images.', { links: { story: 'satya.matsya' } }],
  ['garuda', 'Garuda Purana', 'गरुड पुराण', 'Vishnu teaches Garuda; its last part is read in the days after a death.', 'Its first part is an encyclopaedia of worship, medicine and gems. Its Preta Khanda describes what happens after death and the rites for the departed, and families often have it read during mourning.'],
  ['brahmanda', 'Brahmanda Purana', 'ब्रह्माण्ड पुराण', 'On the cosmic egg; holds the Lalita Sahasranama.', 'It describes the universe as an egg of Brahma. Its Lalitopakhyana, on the goddess Lalita, contains the Lalita Sahasranama, and the Adhyatma Ramayana is traditionally placed in it.', { rel: [{ id: 'scripture.lalita-sahasranama', how: 'contains' }] }],
];

const puranaEntries: KoshaEntry[] = PURANAS.map(([slug, name, sa, short, body, extra]) => ({
  id: `scripture.${slug}-purana`, vol: 3, type: 'scripture', name, sa, short, body: [body],
  sources: [name, 'Lists of the 18 in the Vishnu, Bhagavata and Matsya Puranas'],
  ...extra,
  rel: [{ id: 'concept.puranas', how: 'one of' }, ...(extra?.rel ?? [])],
}));

const entries: KoshaEntry[] = [
  {
    id: 'concept.shruti-smriti', vol: 3, type: 'concept', name: 'Shruti and Smriti', sa: 'श्रुति स्मृति',
    short: '"What was heard" and "what is remembered": the two kinds of scripture.',
    body: [
      'Shruti is the Veda: the Samhitas, Brahmanas, Aranyakas and Upanishads, held to be revealed. Smriti is everything built on it and remembered by people: the epics, the Puranas, the Dharmashastras, the Vedangas and more.',
      'Where the two seem to disagree, the tradition gives Shruti the final word. Some traditions also count their own works, such as the Agamas or the Tamil hymns, as revealed.',
    ],
    sources: ['Mimamsa Sutra 1.3; Manusmriti 2.10'],
    rel: [{ id: 'concept.veda', how: 'shruti' }, { id: 'concept.puranas', how: 'smriti' }, { id: 'scripture.ramayana', how: 'smriti' }, { id: 'scripture.mahabharata', how: 'smriti' }],
  },
  {
    id: 'scripture.ramayana', vol: 3, type: 'scripture', name: 'Ramayana', sa: 'रामायण', alt: ['Valmiki Ramayana', 'Adi Kavya'],
    short: 'Valmiki\'s epic of Rama, Sita, Lakshmana and Hanuman, in seven books.',
    body: [
      'About 24,000 verses in seven kandas: Bala, Ayodhya, Aranya, Kishkindha, Sundara, Yuddha and Uttara. It tells of Rama\'s exile, Sita taken by Ravana, Hanuman\'s leap to Lanka, the war and the return to Ayodhya.',
      'It is called the Adi Kavya, the first poem, and Valmiki the first poet. Hundreds of retellings followed in every Indian language and across South-East Asia.',
    ],
    lenses: [
      { lens: 'tradition', text: 'Set in the Treta Yuga; Valmiki is said to have composed it in Rama\'s own time, and taught it to Rama\'s sons Lava and Kusha.', source: 'Valmiki Ramayana, Bala Kanda' },
      { lens: 'academic', text: 'Most scholars see it as composed in layers, with the core books dated roughly between the 5th century BCE and the 1st century CE and the first and last books added later.', source: 'Goldman (ed.), The Ramayana of Valmiki (Princeton); Brockington' },
    ],
    period: 'Treta Yuga, in the Puranic count',
    sources: ['Valmiki Ramayana, Critical Edition (Oriental Institute, Baroda, 1960 to 1975)'],
    links: { story: 'treta.rama-birth' },
    rel: [{ id: 'concept.shruti-smriti', how: 'smriti' }, { id: 'scripture.ramcharitmanas', how: 'retold in' }, { id: 'scripture.kamba-ramayanam', how: 'retold in' }],
  },
  {
    id: 'scripture.mahabharata', vol: 3, type: 'scripture', name: 'Mahabharata', sa: 'महाभारत', alt: ['Jaya', 'Fifth Veda'],
    short: 'Vyasa\'s epic of the Pandavas and Kauravas, in eighteen books; the Gita is inside it.',
    body: [
      'In eighteen parvas it tells of the rivalry between the Pandava and Kaurava cousins, the dice game, thirteen years of exile, the eighteen-day war at Kurukshetra and what came after. Around that story it gathers teachings on dharma, statecraft and liberation, including the Bhagavad Gita and Bhishma\'s long teachings in the Shanti and Anushasana Parvas.',
      'It says of itself: what is here may be found elsewhere, but what is not here is nowhere.',
    ],
    lenses: [
      { lens: 'tradition', text: 'Composed by Vyasa, who also appears in it, and dictated to Ganesha; tradition gives it 100,000 verses and calls it the fifth Veda.', source: 'Mahabharata, Adi Parva 1' },
      { lens: 'academic', text: 'Usually seen as growing over centuries, roughly from the 4th century BCE to the 4th century CE. The Critical Edition keeps about 75,000 verses.', source: 'Critical Edition, Bhandarkar Oriental Research Institute, Pune (1919 to 1966); Hiltebeitel; Fitzgerald' },
    ],
    period: 'End of the Dvapara Yuga, in the Puranic count',
    sources: ['Mahabharata, Critical Edition (BORI, Pune); Adi Parva 56.33 (what is here...)'],
    links: { story: 'dvapara.pandavas' },
    rel: [{ id: 'scripture.bhagavad-gita', how: 'contains' }, { id: 'scripture.harivamsha', how: 'appendix' }, { id: 'scripture.vishnu-sahasranama', how: 'contains' }],
  },
  {
    id: 'scripture.bhagavad-gita', vol: 3, type: 'scripture', name: 'Bhagavad Gita', sa: 'भगवद्गीता', alt: ['Gita', 'Gitopanishad'],
    short: 'Krishna\'s teaching to Arjuna at Kurukshetra: 18 chapters, 700 verses.',
    body: [
      'Before the war begins, Arjuna cannot bring himself to fight his own family. Krishna, his charioteer, teaches him of the undying Self, of acting without clinging to results, of knowledge, meditation and devotion, and shows him his universal form.',
      'It sits in the Bhishma Parva of the Mahabharata. You can read, hear and keep all 700 verses in the Gita in this World.',
    ],
    lenses: [
      { lens: 'tradition', text: 'Counted with the Upanishads and the Brahma Sutra as one of the three foundations of Vedanta, and commented on by the founders of every major Vedanta school.', source: 'Shankara, Ramanuja and Madhva' },
      { lens: 'academic', text: 'Commonly dated between about the 2nd century BCE and the 2nd century CE.', source: 'Mainstream Indology' },
    ],
    sources: ['Mahabharata, Bhishma Parva (chapters 23 to 40 in the Critical Edition)'],
    links: { gita: '1.1', story: 'dvapara.gita' },
    rel: [{ id: 'scripture.mahabharata', how: 'part of' }, { id: 'concept.prasthanatrayi', how: 'part of' }],
  },
  {
    id: 'scripture.harivamsha', vol: 3, type: 'scripture', name: 'Harivamsha', sa: 'हरिवंश',
    short: 'The appendix to the Mahabharata: Krishna\'s lineage and early life.',
    body: ['It tells of the Yadava line and of Krishna\'s birth, childhood and deeds, which the Mahabharata itself leaves out.'],
    sources: ['Harivamsha, Critical Edition (BORI, Pune)'],
    links: { story: 'dvapara.krishna-birth' },
    rel: [{ id: 'scripture.mahabharata', how: 'appendix to' }],
  },
  {
    id: 'concept.puranas', vol: 3, type: 'concept', name: 'The eighteen Mahapuranas', sa: 'महापुराण', alt: ['Puranas'],
    short: 'The "ancient stories": creation, the gods, the avatars, the kings and the holy places.',
    body: [
      'Purana means "old". A Purana is said to cover five topics: creation, re-creation after dissolution, the lineages of gods and sages, the ages of the Manus, and the histories of the royal lines. In practice they also hold much on worship, vows, holy places and devotion.',
      'Every traditional list has eighteen Mahapuranas, but the lists do not quite agree, and there are also eighteen or more Upapuranas ("lesser Puranas").',
    ],
    lenses: [
      { lens: 'tradition', text: 'Vyasa is said to have composed them, and Lomaharshana (the suta) to have told them to the sages at the Naimisha forest.', source: 'Vishnu Purana 3.6' },
      { lens: 'disputed', text: 'Lists differ: some count the Vayu Purana in place of the Shiva Purana, and the Devi Bhagavata in place of the Bhagavata.', source: 'Compare Vishnu Purana 3.6, Bhagavata Purana 12.7 and Matsya Purana 53' },
      { lens: 'academic', text: 'Scholars date their present forms from about the 4th to the 16th century CE, each with older and newer layers.', source: 'Rocher, The Puranas (1986)' },
    ],
    list: PURANAS.map(([slug, name]) => ({ name, id: `scripture.${slug}-purana` })),
    rel: [{ id: 'concept.upapuranas', how: 'see also' }, { id: 'concept.shruti-smriti', how: 'smriti' }],
  },
  ...puranaEntries,
  {
    id: 'concept.upapuranas', vol: 3, type: 'concept', name: 'Upapuranas', sa: 'उपपुराण', alt: ['Minor Puranas'],
    short: 'Lesser Puranas, often important to one tradition or region.',
    body: ['The lists of Upapuranas vary even more than those of the Mahapuranas. Well known ones include the Ganesha and Mudgala Puranas for Ganapatya worship, the Narasimha Purana, the Kalika Purana of Assam and the Devi Bhagavata, which Shakta traditions count as a Mahapurana.'],
    sources: ['Lists in the Kurma Purana and other texts; Hazra, Studies in the Upapuranas'],
    rel: [{ id: 'concept.puranas', how: 'see also' }],
  },
  {
    id: 'scripture.agamas', vol: 3, type: 'scripture', name: 'Agamas and Tantras', sa: 'आगम', alt: ['Shaiva Agamas', 'Pancharatra', 'Vaikhanasa', 'Tantra'],
    short: 'Scriptures of temple worship, consecration and practice, for Shiva, Vishnu and the Devi.',
    body: [
      'The Agamas guide how temples are built, how images are consecrated and how daily worship is done, along with philosophy and yoga. Many South Indian temples still follow a particular Agama in their rituals.',
      'Shaiva Siddhanta counts 28 Agamas, such as the Kamika. Vaishnava temples follow either the Pancharatra Samhitas or the Vaikhanasa texts. Shakta traditions follow the Tantras. Each tradition regards its own Agamas as revealed.',
    ],
    lenses: [{ lens: 'academic', text: 'Most surviving Agama and Tantra texts are dated from about the 6th century CE on.', source: 'Sanderson, "The Shaiva Age" (2009)' }],
    sources: ['Kamika Agama; Pancharatra Samhitas (for example Jayakhya); Vaikhanasa texts'],
    rel: [{ id: 'concept.shruti-smriti', how: 'see' }],
  },
  {
    id: 'scripture.dharmashastra', vol: 3, type: 'scripture', name: 'Dharmashastra', sa: 'धर्मशास्त्र', alt: ['Dharma Sutras', 'Manusmriti', 'Yajnavalkya Smriti'],
    short: 'Texts on dharma: duties, conduct, law and penance.',
    body: [
      'The oldest are the Dharma Sutras of Apastamba, Gautama, Baudhayana and Vasishtha. Verse works followed, the best known being the Manusmriti and the Yajnavalkya Smriti. Vijnaneshvara\'s Mitakshara commentary on Yajnavalkya became the basis of Hindu family law in much of India under British rule.',
      'Their rules reflect the society of their time. Several of them, on caste and on women, are rejected by many Hindus today, and the texts themselves allow custom and conscience as sources of dharma.',
    ],
    lenses: [
      { lens: 'academic', text: 'The Manusmriti is commonly dated to about the 2nd century BCE to the 3rd century CE.', source: 'Olivelle, Manu\'s Code of Law (2005)' },
      { lens: 'disputed', text: 'The authority and fairness of these codes are debated within Hinduism itself; reformers from the 19th century on challenged many of their rules.', source: 'Modern Hindu reform movements' },
    ],
    sources: ['Olivelle, Dharmasutras (1999) and Manu\'s Code of Law (2005); Manusmriti 2.6 (sources of dharma)'],
    rel: [{ id: 'science.kalpa', how: 'grew from' }],
  },
  {
    id: 'scripture.brahma-sutra', vol: 3, type: 'scripture', name: 'Brahma Sutra', sa: 'ब्रह्मसूत्र', alt: ['Vedanta Sutra', 'Badarayana'],
    short: 'Badarayana\'s 555 short aphorisms that organise the teaching of the Upanishads.',
    body: ['It opens "Now, therefore, the inquiry into Brahman". Its aphorisms are so brief that they cannot be read without a commentary, and each Vedanta school wrote its own: Shankara\'s, Ramanuja\'s Shri Bhashya and Madhva\'s are the best known.'],
    lenses: [{ lens: 'tradition', text: 'Badarayana is often identified with Vyasa.', source: 'Vedanta tradition' }],
    sources: ['Brahma Sutra 1.1.1'],
    rel: [{ id: 'concept.prasthanatrayi', how: 'part of' }, { id: 'concept.upanishads', how: 'sums up' }],
  },
  {
    id: 'concept.prasthanatrayi', vol: 3, type: 'concept', name: 'Prasthanatrayi', sa: 'प्रस्थानत्रयी', alt: ['Three foundations of Vedanta'],
    short: 'The Upanishads, the Bhagavad Gita and the Brahma Sutra together.',
    body: ['A teacher who founds a Vedanta school is expected to comment on all three. They are called the foundations of revelation (the Upanishads), of remembered tradition (the Gita) and of reasoning (the Brahma Sutra).'],
    list: [
      { name: 'The Upanishads', id: 'concept.upanishads' },
      { name: 'The Bhagavad Gita', id: 'scripture.bhagavad-gita' },
      { name: 'The Brahma Sutra', id: 'scripture.brahma-sutra' },
    ],
    sources: ['Vedanta tradition'],
  },
  {
    id: 'scripture.devi-mahatmya', vol: 3, type: 'scripture', name: 'Devi Mahatmya', sa: 'देवीमाहात्म्य', alt: ['Durga Saptashati', 'Chandi Path'],
    short: '700 verses on the Goddess defeating Madhu-Kaitabha, Mahishasura and Shumbha-Nishumbha.',
    body: ['Told by the sage Medhas to a king and a merchant who have lost everything, it is recited above all during Navaratri. It is the earliest full text to praise the Goddess as the supreme power.'],
    sources: ['Markandeya Purana, chapters 81 to 93'],
    links: { story: 'satya.durga' },
    rel: [{ id: 'scripture.markandeya-purana', how: 'part of' }],
  },
  {
    id: 'scripture.vishnu-sahasranama', vol: 3, type: 'scripture', name: 'Vishnu Sahasranama', sa: 'विष्णुसहस्रनाम',
    short: 'The thousand names of Vishnu, taught by Bhishma on his bed of arrows.',
    body: ['Yudhishthira asks the dying Bhishma which single deity all should worship, and Bhishma answers with a thousand names of Vishnu. Adi Shankaracharya wrote a commentary on it, and it is recited daily in many homes.'],
    sources: ['Mahabharata, Anushasana Parva'],
    rel: [{ id: 'scripture.mahabharata', how: 'part of' }],
  },
  {
    id: 'scripture.lalita-sahasranama', vol: 3, type: 'scripture', name: 'Lalita Sahasranama', sa: 'ललितासहस्रनाम',
    short: 'The thousand names of the goddess Lalita Tripurasundari.',
    body: ['Hayagriva teaches it to the sage Agastya. It is central to Shri Vidya worship and recited widely by devotees of the Goddess.'],
    sources: ['Brahmanda Purana, Lalitopakhyana'],
    rel: [{ id: 'scripture.brahmanda-purana', how: 'part of' }],
  },
  {
    id: 'scripture.tevaram', vol: 3, type: 'scripture', name: 'Tevaram', sa: 'தேவாரம்', alt: ['Tirumurai'],
    short: 'Tamil hymns to Shiva by Appar, Sambandar and Sundarar.',
    body: ['The three Nayanar saints sang these hymns travelling from temple to temple across Tamil country; the temples they sang of are called the Padal Petra Sthalams. The Tevaram forms the first seven books of the Tirumurai, the Tamil Shaiva canon, which also holds Manikkavachakar\'s Tiruvachakam.'],
    lenses: [{ lens: 'academic', text: 'The three poets are dated to about the 6th to 8th century CE.', source: 'Peterson, Poems to Shiva (1989)' }],
    sources: ['Tirumurai, books 1 to 7 (Tevaram) and 8 (Tiruvachakam)'],
    rel: [{ id: 'scripture.divya-prabandham', how: 'Vaishnava counterpart' }],
  },
  {
    id: 'scripture.divya-prabandham', vol: 3, type: 'scripture', name: 'Nalayira Divya Prabandham', sa: 'நாலாயிர திவ்விய பிரபந்தம்', alt: ['Divya Prabandham', 'Alvars'],
    short: 'Four thousand Tamil verses to Vishnu by the twelve Alvars.',
    body: ['The twelve Alvar saints, among them Nammalvar and the woman poet Andal, sang of Vishnu at the temples now called the 108 Divya Desams. Nathamuni gathered their verses into this collection, which Sri Vaishnavas honour as the "Tamil Veda".'],
    lenses: [{ lens: 'academic', text: 'The Alvars are dated to about the 6th to 9th century CE; Nathamuni to about the 10th.', source: 'Mainstream scholarship' }],
    sources: ['Nalayira Divya Prabandham'],
    rel: [{ id: 'scripture.tevaram', how: 'Shaiva counterpart' }],
  },
  {
    id: 'scripture.ramcharitmanas', vol: 3, type: 'scripture', name: 'Ramcharitmanas', sa: 'रामचरितमानस', alt: ['Tulsi Ramayan'],
    short: 'Tulsidas\'s telling of the Ramayana in Awadhi, loved across North India.',
    body: ['Tulsidas began it in Ayodhya in 1574. Told in seven kandas with devotion at its heart, it is read aloud in homes and performed in the Ramlila each autumn. The Hanuman Chalisa is also credited to Tulsidas.'],
    lenses: [{ lens: 'history', text: 'The Ramlila, the performance of the Ramayana based largely on the Ramcharitmanas, is on UNESCO\'s Representative List of Intangible Cultural Heritage (proclaimed 2005, inscribed 2008).', source: 'UNESCO' }],
    sources: ['Ramcharitmanas, Bala Kanda (the date of starting)'],
    links: { story: 'treta.rama-birth' },
    rel: [{ id: 'scripture.ramayana', how: 'retelling of' }],
  },
  {
    id: 'scripture.kamba-ramayanam', vol: 3, type: 'scripture', name: 'Kamba Ramayanam', sa: 'கம்பராமாயணம்', alt: ['Ramavataram'],
    short: 'Kambar\'s great Tamil retelling of the Ramayana.',
    body: ['Kambar\'s Ramavataram is counted among the finest works of Tamil poetry, and changes some episodes from Valmiki\'s telling.'],
    lenses: [{ lens: 'academic', text: 'Usually dated to the 12th century CE.', source: 'Mainstream scholarship' }],
    sources: ['Kambar, Ramavataram'],
    rel: [{ id: 'scripture.ramayana', how: 'retelling of' }],
  },
  {
    id: 'scripture.gita-govinda', vol: 3, type: 'scripture', name: 'Gita Govinda', sa: 'गीतगोविन्द',
    short: 'Jayadeva\'s song-poem of Krishna and Radha.',
    body: ['Written in 12th-century Odisha, it is sung at the Jagannath temple in Puri and shaped Odissi dance and many traditions of devotional music.'],
    sources: ['Jayadeva, Gita Govinda'],
    rel: [{ id: 'scripture.brahmavaivarta-purana', how: 'see also' }],
  },
];

export default entries;
