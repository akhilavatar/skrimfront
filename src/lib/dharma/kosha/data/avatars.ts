/**
 * Gyana Kosha, volume 5: avatars and manifestations. The Dashavatara and
 * Vishnu's other avatars, and the forms of Shiva, the Devi and Ganesha.
 * Our own words; lists that differ between texts are shown as differing.
 */
import type { KoshaEntry, Relation } from '../types';

function a(slug: string, name: string, sa: string, short: string, body: string[], rel: Relation[] = [], extra: Partial<KoshaEntry> = {}): KoshaEntry {
  return { id: `avatar.${slug}`, vol: 5, type: 'avatar', name, sa, short, body, rel: [{ id: 'deity.vishnu', how: 'avatar of' }, ...rel], ...extra };
}
function f(slug: string, name: string, sa: string, short: string, body: string[], rel: Relation[] = [], extra: Partial<KoshaEntry> = {}): KoshaEntry {
  return { id: `deity.${slug}`, vol: 5, type: 'deity', name, sa, short, body, rel, ...extra };
}
const DASHA: Relation = { id: 'concept.dashavatara', how: 'one of' };

const entries: KoshaEntry[] = [
  {
    id: 'concept.dashavatara', vol: 5, type: 'concept', name: 'Dashavatara', sa: 'दशावतार', alt: ['Ten avatars of Vishnu'],
    short: 'The ten best-known avatars of Vishnu, from the fish to Kalki.',
    body: [
      'An avatar is a "descent": God taking a form in the world to protect dharma. The ten most often listed run from water creatures to a human hero, a teacher, and Kalki, still to come at the end of this age.',
      'The Bhagavata Purana itself lists 22 avatars and says they are countless. Which ten make the Dashavatara differs between texts and regions.',
    ],
    list: [
      { name: 'Matsya, the fish', id: 'avatar.matsya' }, { name: 'Kurma, the tortoise', id: 'avatar.kurma' },
      { name: 'Varaha, the boar', id: 'avatar.varaha' }, { name: 'Narasimha, the man-lion', id: 'avatar.narasimha' },
      { name: 'Vamana, the dwarf', id: 'avatar.vamana' }, { name: 'Parashurama, Rama with the axe', id: 'avatar.parashurama' },
      { name: 'Rama, prince of Ayodhya', id: 'avatar.rama' }, { name: 'Krishna', id: 'avatar.krishna', note: 'or Balarama' },
      { name: 'Buddha', id: 'avatar.buddha', note: 'or Balarama, by tradition' }, { name: 'Kalki, still to come', id: 'avatar.kalki' },
    ],
    lenses: [
      { lens: 'disputed', text: 'Some lists put Balarama in place of Krishna (seeing Krishna as the source of all avatars) or in place of the Buddha. Jayadeva\'s Gita Govinda names Balarama and the Buddha both.', source: 'Garuda Purana; Gita Govinda, first song; South Indian temple lists' },
      { lens: 'scripture', text: 'Krishna: "To protect the good, to end evil and to set dharma firm, I come into being age after age."', source: 'Bhagavad Gita 4.8' },
    ],
    links: { gita: '4.8' },
    sources: ['Bhagavata Purana 1.3; Garuda Purana; Gita Govinda'],
    rel: [{ id: 'concept.bhagavata-avatars', how: 'the longer list' }, { id: 'deity.vishnu', how: 'avatars of' }],
  },
  a('matsya', 'Matsya', 'मत्स्य', 'Vishnu as a fish, who saved Manu and the seeds of life from the great flood.', [
    'A tiny fish asked King Manu to protect it, and kept growing until only the ocean could hold it. It warned him of a coming flood, told him to build a boat with the seven sages and the seeds of all life, and towed the boat to safety. In the Bhagavata it also rescues the Vedas.',
  ], [DASHA, { id: 'scripture.matsya-purana', how: 'Purana' }], { links: { story: 'satya.matsya' }, period: 'Satya Yuga, in the Puranic count', sources: ['Shatapatha Brahmana 1.8.1 (the oldest telling); Bhagavata Purana 8.24; Matsya Purana'] }),
  a('kurma', 'Kurma', 'कूर्म', 'Vishnu as a tortoise, holding up the mountain when the ocean was churned.', [
    'The devas and asuras used Mount Mandara as a churning rod and the serpent Vasuki as the rope to churn the ocean for the nectar of immortality. When the mountain began to sink, Vishnu became a vast tortoise and carried it on his back. Lakshmi, the poison halahala, Dhanvantari and the nectar all rose from the ocean.',
  ], [DASHA, { id: 'scripture.kurma-purana', how: 'Purana' }, { id: 'avatar.mohini', how: 'same story' }, { id: 'avatar.dhanvantari', how: 'same story' }], { links: { story: 'satya.kurma' }, period: 'Satya Yuga, in the Puranic count', sources: ['Bhagavata Purana 8.5 to 8.8; Vishnu Purana 1.9'] }),
  a('varaha', 'Varaha', 'वराह', 'Vishnu as a boar, lifting the Earth from the ocean on his tusks.', [
    'The demon Hiranyaksha dragged the Earth down into the cosmic ocean. Vishnu took the form of a great boar, dived in, killed the demon and raised the Earth goddess on his tusks.',
  ], [DASHA, { id: 'deity.bhudevi', how: 'raised' }, { id: 'scripture.varaha-purana', how: 'Purana' }], { links: { story: 'satya.varaha' }, period: 'Satya Yuga, in the Puranic count', sources: ['Bhagavata Purana 3.13 to 3.19'] }),
  a('narasimha', 'Narasimha', 'नरसिंह', 'Vishnu as half man, half lion, protecting the child Prahlada.', [
    'Hiranyakashipu won a boon that he could not be killed by man or beast, by day or night, inside or outside, on the ground or in the sky, by any weapon. When he tried to kill his son Prahlada for his devotion to Vishnu, Narasimha burst from a pillar at dusk, on the threshold, and killed him on his lap with his claws: every condition of the boon kept.',
  ], [DASHA], { links: { story: 'satya.prahlada' }, period: 'Satya Yuga, in the Puranic count', sources: ['Bhagavata Purana 7.1 to 7.10; Vishnu Purana 1.16 to 1.20'] }),
  a('vamana', 'Vamana', 'वामन', 'Vishnu as a dwarf boy who covered the worlds in three steps.', [
    'The generous asura king Bali had conquered the three worlds. Vamana, a small brahmin boy, asked him for just three steps of land, then grew to cover earth and heaven in two steps. Bali offered his own head for the third and was sent to rule the underworld, with Vishnu\'s blessing. In Kerala, Onam welcomes Bali back each year.',
  ], [DASHA, { id: 'scripture.vamana-purana', how: 'Purana' }], { links: { story: 'treta.vamana' }, alt: ['Trivikrama', 'Upendra'], period: 'Treta Yuga, in the Puranic count', sources: ['Rigveda 1.154 (Vishnu\'s three strides); Bhagavata Purana 8.15 to 8.23'] }),
  a('parashurama', 'Parashurama', 'परशुराम', 'Rama with the axe: a brahmin warrior who humbled tyrant kings.', [
    'Son of the sage Jamadagni and Renuka, he received his axe from Shiva. When King Kartavirya Arjuna killed his father, he fought the warrior class again and again. He later taught arms to Bhishma, Drona and Karna, and is one of the chiranjivis. Tradition says he won back the coast of Kerala and Konkan from the sea.',
  ], [DASHA], { links: { story: 'treta.parashurama' }, period: 'Treta Yuga, in the Puranic count', sources: ['Mahabharata, Vana and Shanti Parvas; Bhagavata Purana 9.15 to 9.16'] }),
  a('rama', 'Rama', 'राम', 'The prince of Ayodhya: the ideal of dharma, duty and truth.', [
    'Eldest son of King Dasharatha of the solar line, Rama went into fourteen years of exile to keep his father\'s word. With Sita and Lakshmana he lived in the forest until Ravana carried Sita off; with Hanuman and the vanaras he crossed to Lanka and won her back. He is called Maryada Purushottama, the best of people who keep to what is right. Ram Navami marks his birth.',
  ], [DASHA, { id: 'deity.sita', how: 'wife' }, { id: 'deity.hanuman', how: 'devotee' }, { id: 'scripture.ramayana', how: 'told in' }], { links: { story: 'treta.rama-birth' }, alt: ['Ramachandra', 'Raghava', 'Maryada Purushottama'], period: 'Treta Yuga, in the Puranic count', sources: ['Valmiki Ramayana'] }),
  a('krishna', 'Krishna', 'कृष्ण', 'The cowherd of Vrindavan, king of Dwarka and teacher of the Gita.', [
    'Born in a Mathura prison to Devaki and Vasudeva, he was carried across the Yamuna and raised by Yashoda and Nanda in Gokul. As a child he stole butter, lifted Govardhan hill and danced with the gopis; as a man he founded Dwarka, was the Pandavas\' friend, and taught Arjuna the Bhagavad Gita. Janmashtami marks his birth.',
    'Many traditions worship him not only as an avatar but as God himself.',
  ], [DASHA, { id: 'deity.radha', how: 'beloved' }, { id: 'deity.rukmini', how: 'queen' }, { id: 'avatar.balarama', how: 'brother' }, { id: 'scripture.bhagavad-gita', how: 'taught' }, { id: 'scripture.bhagavata-purana', how: 'told in' }], {
    links: { story: 'dvapara.krishna-birth', gita: '1.1' }, alt: ['Govinda', 'Gopala', 'Vasudeva', 'Madhava'], period: 'Dvapara Yuga, in the Puranic count',
    lenses: [{ lens: 'scripture', text: 'After listing the avatars: "but Krishna is the Lord himself."', source: 'Bhagavata Purana 1.3.28' }],
    sources: ['Mahabharata; Harivamsha; Bhagavata Purana, book 10'],
  }),
  a('balarama', 'Balarama', 'बलराम', 'Krishna\'s elder brother, the strong one with the plough.', [
    'Son of Vasudeva and Rohini, he grew up with Krishna in Gokul. He carries a plough and a club, taught Bhima and Duryodhana to fight with the mace, and is seen as an incarnation of Shesha. In some lists of the ten avatars he takes the Buddha\'s or Krishna\'s place.',
  ], [DASHA, { id: 'avatar.krishna', how: 'brother' }, { id: 'deity.shesha', how: 'incarnation of' }], { alt: ['Baladeva', 'Haladhara', 'Sankarshana'], sources: ['Bhagavata Purana 10; Mahabharata'] }),
  a('buddha', 'The Buddha as avatar', 'बुद्ध', 'Some Puranas count the Buddha among Vishnu\'s avatars.', [
    'The Bhagavata and several other Puranas name the Buddha as an avatar, and Jayadeva praises him for his compassion and for ending animal sacrifice. Others list Balarama in this place instead.',
  ], [DASHA], { lenses: [{ lens: 'disputed', text: 'Buddhists do not accept the Buddha as an avatar of Vishnu, and Hindu lists themselves differ. Scholars see his inclusion as coming from around the Gupta period.', source: 'Bhagavata Purana 1.3.24; Gita Govinda, first song; mainstream scholarship' }], sources: ['Bhagavata Purana 1.3.24'] }),
  a('kalki', 'Kalki', 'कल्कि', 'The avatar still to come, who ends the Kali Yuga and begins a new Satya Yuga.', [
    'The Puranas say that when the Kali Yuga reaches its darkest, Vishnu will be born as Kalki in the village of Shambhala, ride out on a white horse with a shining sword, end the rule of wrong and open a new Satya Yuga.',
  ], [DASHA], { links: { story: 'kali.kalki' }, period: 'The end of the Kali Yuga, as the Puranas tell', sources: ['Bhagavata Purana 12.2; Vishnu Purana 4.24; Kalki Purana'] }),
  {
    id: 'concept.bhagavata-avatars', vol: 5, type: 'concept', name: 'The 22 avatars of the Bhagavata', alt: ['Avatars of Vishnu'],
    short: 'The Bhagavata Purana\'s longer list, which adds sages, a king and a healer.',
    list: [
      { name: 'The four Kumaras' }, { name: 'Varaha', id: 'avatar.varaha' }, { name: 'Narada' }, { name: 'Nara and Narayana', id: 'avatar.nara-narayana' },
      { name: 'Kapila', id: 'avatar.kapila' }, { name: 'Dattatreya', id: 'avatar.dattatreya' }, { name: 'Yajna' }, { name: 'Rishabha' },
      { name: 'Prithu' }, { name: 'Matsya', id: 'avatar.matsya' }, { name: 'Kurma', id: 'avatar.kurma' }, { name: 'Dhanvantari', id: 'avatar.dhanvantari' },
      { name: 'Mohini', id: 'avatar.mohini' }, { name: 'Narasimha', id: 'avatar.narasimha' }, { name: 'Vamana', id: 'avatar.vamana' },
      { name: 'Parashurama', id: 'avatar.parashurama' }, { name: 'Vyasa' }, { name: 'Rama', id: 'avatar.rama' },
      { name: 'Balarama', id: 'avatar.balarama' }, { name: 'Krishna', id: 'avatar.krishna' }, { name: 'Buddha', id: 'avatar.buddha' }, { name: 'Kalki', id: 'avatar.kalki' },
    ],
    body: ['Right after the list it says the avatars are as countless as streams flowing from an endless lake. Hayagriva is another avatar told of elsewhere.'],
    sources: ['Bhagavata Purana 1.3.6 to 1.3.26'],
    rel: [{ id: 'concept.dashavatara', how: 'the ten' }, { id: 'avatar.hayagriva', how: 'also' }],
  },
  a('mohini', 'Mohini', 'मोहिनी', 'Vishnu as an enchantress who kept the nectar from the asuras.', [
    'When the asuras seized the pot of nectar after the churning, Vishnu appeared as Mohini, so lovely that they let her share it out, and she gave it to the devas. In popular tellings she also tricks the demon Bhasmasura, and from Shiva and Mohini Ayyappa is born.',
  ], [{ id: 'avatar.kurma', how: 'same story' }, { id: 'deity.ayyappa', how: 'son' }], { sources: ['Bhagavata Purana 8.9; Kerala tradition (Ayyappa)'] }),
  a('hayagriva', 'Hayagriva', 'हयग्रीव', 'Vishnu with a horse\'s head, who won back the stolen Vedas.', [
    'When the demons Madhu and Kaitabha stole the Vedas from Brahma, Vishnu took a horse-headed form, went down to the underworld and brought them back. He is honoured as the god of learning, above all in Sri Vaishnava tradition.',
  ], [], { sources: ['Mahabharata, Shanti Parva (the Narayaniya)'] }),
  a('dhanvantari', 'Dhanvantari', 'धन्वन्तरि', 'Physician of the gods, who rose from the ocean with the nectar.', [
    'Dhanvantari came out of the churned ocean carrying the pot of nectar. He is the god of Ayurveda, remembered on Dhanteras, two days before Diwali.',
  ], [{ id: 'science.ayurveda', how: 'teacher of' }, { id: 'avatar.kurma', how: 'same story' }], { lenses: [{ lens: 'history', text: 'Since 2016 the Government of India has marked Dhanteras as National Ayurveda Day.', source: 'Ministry of AYUSH' }], sources: ['Bhagavata Purana 8.8'] }),
  a('kapila', 'Kapila', 'कपिल', 'The sage who taught Samkhya, remembered as an avatar.', [
    'In the Bhagavata, Kapila teaches his mother Devahuti how the self is different from nature, and the way of devotion. He is remembered as the founder of the Samkhya school. In the Gita, Krishna says that among the perfected he is the sage Kapila.',
  ], [], { links: { gita: '10.26' }, sources: ['Bhagavata Purana 3.25 to 3.33; Bhagavad Gita 10.26'] }),
  a('dattatreya', 'Dattatreya', 'दत्तात्रेय', 'The great teacher, son of Atri and Anasuya, seen as the three gods in one.', [
    'Many traditions see in him Brahma, Vishnu and Shiva together, and show him with three heads, a cow and four dogs. In the Bhagavata he tells of the 24 teachers he learned from, among them the earth, the ocean, a bee and a child. Girnar and Ganagapur are among his holy places.',
  ], [{ id: 'concept.trimurti', how: 'seen as' }], { alt: ['Datta', 'Guru Dattatreya'], sources: ['Bhagavata Purana 11.7 to 11.9; Markandeya Purana'] }),
  a('nara-narayana', 'Nara and Narayana', 'नरनारायण', 'Twin sages doing penance at Badrinath, born again as Arjuna and Krishna.', [
    'The two sages meditate in the Himalaya at Badari. The Mahabharata says they were born again as Arjuna and Krishna, which is why the two are inseparable.',
  ], [{ id: 'avatar.krishna', how: 'born again as' }], { place: { town: 'Badrinath', state: 'Uttarakhand', country: 'India' }, sources: ['Bhagavata Purana 1.3; Mahabharata, Udyoga Parva'] }),

  // ---- Forms of Shiva
  {
    id: 'concept.shiva-forms', vol: 5, type: 'concept', name: 'Forms of Shiva', alt: ['Murtis of Shiva'],
    short: 'The dancer, the silent teacher, half woman, the fierce guardian and more.',
    list: [
      { name: 'Nataraja, lord of dance', id: 'deity.nataraja' }, { name: 'Dakshinamurti, the silent teacher', id: 'deity.dakshinamurti' },
      { name: 'Ardhanarishvara, half Shiva, half Parvati', id: 'deity.ardhanarishvara' }, { name: 'Bhairava, the fierce guardian', id: 'deity.bhairava' },
      { name: 'Virabhadra, born of Shiva\'s anger', id: 'deity.virabhadra' }, { name: 'Harihara, half Shiva, half Vishnu', id: 'deity.harihara' },
      { name: 'Lingodbhava, the endless pillar of light', id: 'scripture.linga-purana' }, { name: 'Pashupati, lord of all beings' },
    ],
    body: ['Shaiva Agamas describe many more forms (murtis) of Shiva, often counted as 25 or 64.'],
    sources: ['Shaiva Agamas; Shiva Purana; temple iconography'],
    rel: [{ id: 'deity.shiva', how: 'forms of' }],
  },
  f('nataraja', 'Nataraja', 'नटराज', 'Shiva as lord of dance, whose dance creates and ends the worlds.', [
    'Inside a ring of fire, he dances the ananda tandava, the dance of bliss, with his drum of creation, the flame of dissolution, a hand raised in blessing and a foot on the dwarf of ignorance (Apasmara). His home is the temple of Chidambaram; the Chola bronzes of him are among India\'s greatest art.',
  ], [{ id: 'concept.shiva-forms', how: 'one of' }, { id: 'deity.shiva', how: 'form of' }], { place: { town: 'Chidambaram', state: 'Tamil Nadu', country: 'India', lat: 11.4, lng: 79.69 }, lenses: [{ lens: 'history', text: 'A statue of Nataraja, a gift from India, has stood at CERN, the physics laboratory near Geneva, since 2004.', source: 'CERN' }], sources: ['Chidambaram temple tradition; Tirumantiram'] }),
  f('dakshinamurti', 'Dakshinamurti', 'दक्षिणामूर्ति', 'Shiva as the teacher facing south, who teaches in silence.', [
    'Seated under a banyan tree, young, he teaches four aged sages, and their doubts fall away in his silence. In South Indian temples his image faces south on the outer wall of the shrine. Adi Shankaracharya\'s Dakshinamurti Stotram praises him.',
  ], [{ id: 'concept.shiva-forms', how: 'one of' }, { id: 'deity.shiva', how: 'form of' }], { sources: ['Shankaracharya, Dakshinamurti Stotram; temple iconography'] }),
  f('ardhanarishvara', 'Ardhanarishvara', 'अर्धनारीश्वर', 'The Lord who is half woman: Shiva and Parvati in one body.', [
    'The right half is Shiva and the left half Parvati, showing that the masculine and feminine, consciousness and energy, cannot be apart.',
  ], [{ id: 'concept.shiva-forms', how: 'one of' }, { id: 'deity.shiva', how: 'form of' }, { id: 'deity.parvati', how: 'with' }], { lenses: [{ lens: 'history', text: 'One of the best known carvings of this form is in the Elephanta Caves near Mumbai, a UNESCO World Heritage Site (1987).', source: 'UNESCO' }], sources: ['Shiva Purana; temple iconography'] }),
  f('bhairava', 'Bhairava', 'भैरव', 'Shiva\'s fierce form, guardian of Kashi, who rides a dog.', [
    'When Brahma spoke with pride, Bhairava sprang from Shiva and cut off one of his five heads, then wandered until the head fell from his hand at Kashi. As Kala Bhairava he is the city\'s guardian, and devotees visit him before leaving.',
  ], [{ id: 'concept.shiva-forms', how: 'one of' }, { id: 'deity.shiva', how: 'form of' }], { alt: ['Kala Bhairava'], sources: ['Shiva Purana; Kashi Khanda of the Skanda Purana'] }),
  f('virabhadra', 'Virabhadra', 'वीरभद्र', 'The warrior born from Shiva\'s anger, who broke up Daksha\'s sacrifice.', [
    'When Sati died at her father Daksha\'s sacrifice, Shiva tore a lock of his hair and from it rose Virabhadra, who destroyed the sacrifice. The temple at Lepakshi in Andhra Pradesh is dedicated to him.',
  ], [{ id: 'concept.shiva-forms', how: 'one of' }, { id: 'deity.sati', how: 'avenged' }], { sources: ['Shiva Purana, Rudra Samhita; Bhagavata Purana 4.5'] }),
  f('harihara', 'Harihara', 'हरिहर', 'Half Vishnu and half Shiva: one God in two forms.', [
    'The right side is Shiva with matted hair and trident, the left Vishnu with crown and conch. The image teaches that the two great traditions worship one reality.',
  ], [{ id: 'concept.shiva-forms', how: 'one of' }, { id: 'deity.vishnu', how: 'with' }, { id: 'deity.shiva', how: 'with' }], { alt: ['Shankaranarayana'], sources: ['Vamana Purana; temple iconography (for example Badami and Harihar)'] }),

  // ---- Forms of the Devi
  {
    id: 'concept.navadurga', vol: 5, type: 'concept', name: 'Navadurga', sa: 'नवदुर्गा', alt: ['Nine forms of Durga'],
    short: 'The nine forms of Durga, one worshipped on each night of Navaratri.',
    list: [
      { name: 'Shailaputri', note: 'daughter of the mountain' }, { name: 'Brahmacharini', note: 'in penance' },
      { name: 'Chandraghanta', note: 'with the half-moon bell' }, { name: 'Kushmanda', note: 'who smiled the cosmos into being' },
      { name: 'Skandamata', note: 'mother of Skanda' }, { name: 'Katyayani', note: 'born to the sage Katyayana, slayer of Mahishasura' },
      { name: 'Kalaratri', note: 'dark as night, fearless' }, { name: 'Mahagauri', note: 'shining white' },
      { name: 'Siddhidatri', note: 'giver of perfection' },
    ],
    sources: ['The Devi Kavacha, recited before the Devi Mahatmya'],
    rel: [{ id: 'deity.durga', how: 'forms of' }],
  },
  {
    id: 'concept.mahavidya', vol: 5, type: 'concept', name: 'The ten Mahavidyas', sa: 'दशमहाविद्या', alt: ['Dasha Mahavidya'],
    short: 'Ten wisdom goddesses of the Shakta tradition, from Kali to Kamala.',
    body: ['One story tells that Sati showed Shiva these ten forms when he tried to stop her going to her father\'s sacrifice. Their worship belongs to initiated Tantric lineages; this library describes them and gives no practices.'],
    list: [
      { name: 'Kali', id: 'deity.kali' }, { name: 'Tara' }, { name: 'Tripurasundari (Shodashi)', id: 'deity.lalita' },
      { name: 'Bhuvaneshvari' }, { name: 'Bhairavi' }, { name: 'Chhinnamasta' }, { name: 'Dhumavati' },
      { name: 'Bagalamukhi' }, { name: 'Matangi' }, { name: 'Kamala' },
    ],
    lenses: [{ lens: 'disputed', text: 'The order and some names differ between Tantras.', source: 'Todala Tantra; Mahabhagavata Purana' }],
    rel: [{ id: 'deity.sati', how: 'shown by' }],
  },
  {
    id: 'concept.ashta-lakshmi', vol: 5, type: 'concept', name: 'Ashta Lakshmi', sa: 'अष्टलक्ष्मी', alt: ['Eight forms of Lakshmi'],
    short: 'Eight forms of Lakshmi, each for a kind of wealth.',
    list: [
      { name: 'Adi Lakshmi', note: 'the first' }, { name: 'Dhana Lakshmi', note: 'money' }, { name: 'Dhanya Lakshmi', note: 'grain and food' },
      { name: 'Gaja Lakshmi', note: 'with elephants, royal power' }, { name: 'Santana Lakshmi', note: 'children' }, { name: 'Dhairya (Veera) Lakshmi', note: 'courage' },
      { name: 'Vijaya Lakshmi', note: 'victory' }, { name: 'Vidya Lakshmi', note: 'learning' },
    ],
    lenses: [{ lens: 'devotional', text: 'A later devotional grouping, well known from the Ashta Lakshmi Stotram; names and order vary.', source: 'Devotional tradition' }],
    rel: [{ id: 'deity.lakshmi', how: 'forms of' }],
  },
  {
    id: 'concept.saptamatrika', vol: 5, type: 'concept', name: 'Saptamatrika', sa: 'सप्तमातृका', alt: ['Seven Mothers'],
    short: 'Seven mother goddesses, the powers of the gods, who fought beside the Devi.',
    list: [
      { name: 'Brahmani', note: 'of Brahma' }, { name: 'Vaishnavi', note: 'of Vishnu' }, { name: 'Maheshvari', note: 'of Shiva' },
      { name: 'Kaumari', note: 'of Kartikeya' }, { name: 'Varahi', note: 'of Varaha' }, { name: 'Indrani', note: 'of Indra' },
      { name: 'Chamunda', note: 'of the Devi herself', id: 'deity.kali' },
    ],
    sources: ['Devi Mahatmya, chapter 8'],
    rel: [{ id: 'scripture.devi-mahatmya', how: 'told in' }],
  },
  {
    id: 'concept.ganesha-forms', vol: 5, type: 'concept', name: 'Forms of Ganesha', alt: ['Ashtavinayaka avatars'],
    short: 'The eight avatars of Ganesha in the Mudgala Purana, each defeating an inner demon.',
    list: [
      { name: 'Vakratunda', note: 'over jealousy' }, { name: 'Ekadanta', note: 'over arrogance' }, { name: 'Mahodara', note: 'over delusion' },
      { name: 'Gajanana', note: 'over greed' }, { name: 'Lambodara', note: 'over anger' }, { name: 'Vikata', note: 'over desire' },
      { name: 'Vighnaraja', note: 'over possessiveness' }, { name: 'Dhumravarna', note: 'over pride' },
    ],
    body: ['A later work, the Sritattvanidhi, describes 32 forms of Ganesha for images.'],
    sources: ['Mudgala Purana; Sritattvanidhi'],
    rel: [{ id: 'deity.ganesha', how: 'forms of' }],
  },

  // ---- Temple forms of Vishnu and Krishna
  f('venkateshvara', 'Venkateshvara', 'वेङ्कटेश्वर', 'Vishnu as the Lord of the Venkata hill at Tirumala.', [
    'Also loved as Balaji and Srinivasa, he is worshipped on the seven hills of Tirumala, one of the most visited holy places in the world. Devotees often give their hair as an offering.',
  ], [{ id: 'deity.vishnu', how: 'form of' }, { id: 'deity.lakshmi', how: 'with' }], { alt: ['Balaji', 'Srinivasa', 'Govinda'], place: { town: 'Tirumala', state: 'Andhra Pradesh', country: 'India', lat: 13.68, lng: 79.35 }, sources: ['Venkatachala Mahatmya (Skanda and other Puranas); Tirumala temple tradition'] }),
  f('jagannath', 'Jagannath', 'जगन्नाथ', 'Lord of the Universe at Puri, with Balabhadra and Subhadra.', [
    'Worshipped in wooden images with large round eyes, Jagannath (Krishna) sits with his brother Balabhadra and sister Subhadra. Each summer the three ride out in huge chariots in the Rath Yatra. The wooden images are renewed in the Nabakalebara ceremony.',
  ], [{ id: 'avatar.krishna', how: 'form of' }, { id: 'avatar.balarama', how: 'with (as Balabhadra)' }, { id: 'scripture.gita-govinda', how: 'sung to' }], { place: { town: 'Puri', state: 'Odisha', country: 'India', lat: 19.8, lng: 85.82 }, sources: ['Brahma Purana; Skanda Purana (Purushottama Kshetra Mahatmya)'] }),
  f('vitthala', 'Vitthala', 'विठ्ठल', 'Krishna standing on a brick at Pandharpur, waiting for his devotees.', [
    'Vithoba stands with hands on his hips on a brick thrown to him by his devotee Pundalika, who was busy caring for his parents. He is the heart of the Varkari tradition of Maharashtra and of the saints Dnyaneshwar, Namdev and Tukaram. Each year hundreds of thousands walk to Pandharpur in the Wari.',
  ], [{ id: 'avatar.krishna', how: 'form of' }, { id: 'deity.rukmini', how: 'with (as Rakhumai)' }], { alt: ['Vithoba', 'Panduranga'], place: { town: 'Pandharpur', state: 'Maharashtra', country: 'India', lat: 17.68, lng: 75.33 }, sources: ['Varkari tradition; Pandurang Mahatmya'] }),
  f('ranganatha', 'Ranganatha', 'रङ्गनाथ', 'Vishnu reclining on Shesha at Srirangam.', [
    'Srirangam, on an island in the Kaveri, is the first of the 108 Divya Desams and among the largest working temples in the world. Ramanujacharya lived and taught there.',
  ], [{ id: 'deity.vishnu', how: 'form of' }, { id: 'deity.shesha', how: 'resting on' }, { id: 'scripture.divya-prabandham', how: 'sung in' }], { place: { town: 'Srirangam', state: 'Tamil Nadu', country: 'India', lat: 10.86, lng: 78.69 }, links: { story: 'kali.ramanuja' }, sources: ['Sri Vaishnava tradition; Koil Olugu (temple chronicle)'] }),
  f('padmanabha', 'Padmanabha', 'पद्मनाभ', 'Vishnu reclining, with the lotus from his navel, at Thiruvananthapuram.', [
    'The city of Thiruvananthapuram is named after him ("the city of Ananta"). His image is so long that it is seen through three doors.',
  ], [{ id: 'deity.vishnu', how: 'form of' }, { id: 'deity.shesha', how: 'resting on' }], { place: { town: 'Thiruvananthapuram', state: 'Kerala', country: 'India', lat: 8.48, lng: 76.94 }, sources: ['Temple tradition; Divya Prabandham (Nammalvar)'] }),
];

export default entries;
