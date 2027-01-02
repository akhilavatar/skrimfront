/**
 * Gyana Kosha, volumes 1 and 2: the Vedas, their layers, the principal
 * Upanishads, the Vedangas and the Upavedas. Written in our own words.
 * Academic dates are scholars' estimates and are labelled as such; the
 * tradition holds the Vedas to be apaurusheya (not composed by any person).
 */
import type { KoshaEntry } from '../types';

const TRAD_SHRUTI = { lens: 'tradition' as const, text: 'Held to be shruti, "what was heard": not written by any person but seen or heard by the rishis and passed down by mouth, teacher to student.', source: 'Mimamsa and Vedanta traditions' };

const entries: KoshaEntry[] = [
  {
    id: 'concept.veda', vol: 1, type: 'concept', name: 'The Veda', sa: 'वेद', alt: ['Vedas', 'Shruti'],
    short: 'The oldest scriptures of Sanatana Dharma, in four collections.',
    body: [
      'Veda means "knowledge". There are four Vedas: the Rigveda, the Samaveda, the Yajurveda and the Atharvaveda. Each grew in layers: the Samhita (the hymns or formulas), the Brahmanas (explaining the rites), the Aranyakas (forest texts) and the Upanishads (the philosophy).',
      'For most of their history they were not written at all. Families of reciters learned them by heart with exact rules of sound and rhythm, and UNESCO named this Vedic chanting a Masterpiece of the Oral and Intangible Heritage of Humanity in 2003 (now on its Representative List).',
    ],
    lenses: [
      TRAD_SHRUTI,
      { lens: 'tradition', text: 'The sage Vyasa is remembered as the one who arranged the one Veda into four, which is how he got the name Veda Vyasa.', source: 'Vishnu Purana 3.4; Bhagavata Purana 1.4' },
      { lens: 'academic', text: 'Most scholars date the oldest Rigveda hymns to roughly 1500 to 1200 BCE and the principal Upanishads to roughly 800 to 300 BCE, with wide disagreement at the edges.', source: 'Mainstream Indology (for example Witzel; Jamison and Brereton)' },
      { lens: 'history', text: 'Vedic chanting is on UNESCO\'s Representative List of the Intangible Cultural Heritage of Humanity (proclaimed 2003, inscribed 2008).', source: 'UNESCO' },
    ],
    list: [
      { name: 'Rigveda', id: 'scripture.rigveda' },
      { name: 'Samaveda', id: 'scripture.samaveda' },
      { name: 'Yajurveda', id: 'scripture.yajurveda' },
      { name: 'Atharvaveda', id: 'scripture.atharvaveda' },
    ],
    rel: [{ id: 'concept.veda-layers', how: 'layers' }, { id: 'concept.shruti-smriti', how: 'see' }, { id: 'concept.vedanga', how: 'limbs' }],
  },
  {
    id: 'concept.veda-layers', vol: 1, type: 'concept', name: 'The four layers of each Veda', alt: ['Samhita', 'Brahmana', 'Aranyaka', 'Upanishad'],
    short: 'Hymns, ritual explanations, forest texts and philosophy.',
    list: [
      { name: 'Samhita', note: 'the collection of hymns, chants or ritual formulas' },
      { name: 'Brahmana', note: 'prose explaining the rites and their meaning (Aitareya, Shatapatha and others)' },
      { name: 'Aranyaka', note: '"forest" texts, on the inner meaning of the rites' },
      { name: 'Upanishad', note: 'the philosophy of Atman and Brahman, also called Vedanta, "the end of the Veda"', id: 'concept.upanishads' },
    ],
    body: ['The line between the layers is not always sharp: some Upanishads sit inside a Brahmana or an Aranyaka, and the Isha Upanishad is the last chapter of a Samhita.'],
    sources: ['The Vedic texts themselves; standard descriptions in Vedanta and Indology'],
    rel: [{ id: 'concept.veda', how: 'part of' }],
  },
  {
    id: 'scripture.rigveda', vol: 1, type: 'scripture', name: 'Rigveda', sa: 'ऋग्वेद', alt: ['Rig Veda', 'Ṛgveda'],
    short: 'The oldest Veda: about 1,028 hymns in ten books (mandalas).',
    body: [
      'The Rigveda is a collection of hymns of praise to Agni (fire), Indra, Soma, Varuna, the Ashvins, Ushas (the dawn) and many others. It has ten books called mandalas, about 1,028 hymns (suktas) and about 10,600 verses. Books 2 to 7 are called the "family books", each kept by one family of rishis.',
      'Its best known hymns include the Nasadiya Sukta on the beginning of all things and the Purusha Sukta on the cosmic person. Its Brahmanas are the Aitareya and the Kaushitaki, and the Aitareya Upanishad belongs to it.',
    ],
    lenses: [
      TRAD_SHRUTI,
      { lens: 'academic', text: 'The oldest layer is usually dated to about 1500 to 1200 BCE, composed in the north-west of the subcontinent; mandalas 1 and 10 are generally taken to be the latest.', source: 'Jamison and Brereton, The Rigveda (2014), introduction' },
      { lens: 'history', text: 'Rigveda manuscripts kept at the Bhandarkar Oriental Research Institute, Pune, are on UNESCO\'s Memory of the World Register (2007).', source: 'UNESCO Memory of the World' },
    ],
    sources: ['Rigveda Samhita, Shakala recension (the one that survives)'],
    rel: [{ id: 'concept.veda', how: 'one of' }, { id: 'concept.nasadiya', how: 'hymn' }, { id: 'concept.purusha-sukta', how: 'hymn' }, { id: 'scripture.aitareya-upanishad', how: 'Upanishad' }],
  },
  {
    id: 'scripture.samaveda', vol: 1, type: 'scripture', name: 'Samaveda', sa: 'सामवेद', alt: ['Sama Veda'],
    short: 'The Veda of melodies: verses set to be sung at the rites.',
    body: [
      'Almost all of the Samaveda\'s roughly 1,875 verses also appear in the Rigveda. What the Samaveda adds is the music: the verses are arranged for singing by the udgatri priests, with their own melodies (samans). It is often called a root of Indian classical music.',
      'In the Gita, Krishna says that among the Vedas he is the Samaveda. The Chandogya and Kena Upanishads belong to it.',
    ],
    lenses: [
      TRAD_SHRUTI,
      { lens: 'scripture', text: 'Krishna: "Of the Vedas I am the Samaveda."', source: 'Bhagavad Gita 10.22' },
    ],
    sources: ['Samaveda Samhita; three recensions survive: Kauthuma, Ranayaniya and Jaiminiya'],
    links: { gita: '10.22' },
    rel: [{ id: 'concept.veda', how: 'one of' }, { id: 'scripture.chandogya-upanishad', how: 'Upanishad' }, { id: 'scripture.kena-upanishad', how: 'Upanishad' }, { id: 'science.gandharvaveda', how: 'Upaveda' }],
  },
  {
    id: 'scripture.yajurveda', vol: 1, type: 'scripture', name: 'Yajurveda', sa: 'यजुर्वेद', alt: ['Yajur Veda', 'Shukla Yajurveda', 'Krishna Yajurveda'],
    short: 'The Veda of the sacrifice: the formulas the priest says while performing the rite.',
    body: [
      'The Yajurveda holds the prose and verse formulas (yajus) said by the adhvaryu priest, who does the actual work of the fire ritual. It has two branches. The Shukla ("white") Yajurveda keeps its formulas apart from their explanation, in the Vajasaneyi Samhita. The Krishna ("black") Yajurveda mixes formulas and explanation, in the Taittiriya, Maitrayani and Kathaka Samhitas.',
      'Its Shatapatha Brahmana is one of the largest Vedic prose texts. The Isha, Brihadaranyaka, Katha, Taittiriya and Shvetashvatara Upanishads belong to the Yajurveda.',
    ],
    lenses: [TRAD_SHRUTI],
    sources: ['Vajasaneyi Samhita (Madhyandina and Kanva recensions); Taittiriya Samhita'],
    rel: [{ id: 'concept.veda', how: 'one of' }, { id: 'scripture.isha-upanishad', how: 'Upanishad' }, { id: 'scripture.brihadaranyaka-upanishad', how: 'Upanishad' }, { id: 'scripture.katha-upanishad', how: 'Upanishad' }, { id: 'scripture.taittiriya-upanishad', how: 'Upanishad' }, { id: 'science.dhanurveda', how: 'Upaveda' }],
  },
  {
    id: 'scripture.atharvaveda', vol: 1, type: 'scripture', name: 'Atharvaveda', sa: 'अथर्ववेद', alt: ['Atharva Veda'],
    short: 'The Veda of daily life: healing, protection, home, kingship and deep questions.',
    body: [
      'The Atharvaveda has about 730 hymns in 20 books. Many are for everyday needs: healing illness, protecting a home, a good harvest, a happy marriage. Others are hymns to the Earth (the Bhumi Sukta), to time, and to the highest principle.',
      'It was counted as a Veda later than the other three in some old lists. The Mundaka, Prashna and Mandukya Upanishads belong to it.',
    ],
    lenses: [
      TRAD_SHRUTI,
      { lens: 'academic', text: 'Its collection is usually dated a little after the Rigveda\'s; it is a key source on early Indian medicine and domestic life.', source: 'Mainstream Indology' },
    ],
    sources: ['Atharvaveda Samhita, Shaunaka and Paippalada recensions'],
    rel: [{ id: 'concept.veda', how: 'one of' }, { id: 'scripture.mundaka-upanishad', how: 'Upanishad' }, { id: 'scripture.prashna-upanishad', how: 'Upanishad' }, { id: 'scripture.mandukya-upanishad', how: 'Upanishad' }, { id: 'science.ayurveda', how: 'Upaveda' }],
  },
  {
    id: 'concept.nasadiya', vol: 1, type: 'concept', name: 'Nasadiya Sukta', sa: 'नासदीय सूक्त', alt: ['Hymn of Creation'],
    short: 'A Rigveda hymn that asks how everything began, and admits no one may know.',
    body: ['It opens with a time when there was neither being nor non-being, and ends by wondering whether even the one who watches from the highest heaven knows how creation came about. It is often quoted for its openness to doubt.'],
    sources: ['Rigveda 10.129'],
    rel: [{ id: 'scripture.rigveda', how: 'in' }],
  },
  {
    id: 'concept.purusha-sukta', vol: 1, type: 'concept', name: 'Purusha Sukta', sa: 'पुरुष सूक्त',
    short: 'A Rigveda hymn describing the universe as one cosmic person.',
    body: ['The hymn pictures the cosmos as a vast person with a thousand heads, eyes and feet, from whose sacrifice the world, its beings and the seasons arise. It is recited in temple worship to this day. One verse about the four varnas is much discussed; scholars debate its age and meaning.'],
    lenses: [{ lens: 'academic', text: 'Many scholars take the hymn to belong to the later tenth book.', source: 'Mainstream Indology' }],
    sources: ['Rigveda 10.90'],
    rel: [{ id: 'scripture.rigveda', how: 'in' }],
  },
  {
    id: 'concept.upanishads', vol: 1, type: 'concept', name: 'The Upanishads', sa: 'उपनिषद्', alt: ['Vedanta', 'Mukhya Upanishads', 'Principal Upanishads'],
    short: 'The philosophical close of the Veda: on Atman, Brahman and liberation.',
    body: [
      'Upanishad is often explained as "sitting down near" a teacher. Over 200 texts carry the name, but tradition counts 108 in the Muktika canon, and Adi Shankaracharya wrote commentaries on about ten, which are called the principal (mukhya) Upanishads.',
      'Their central teaching is that the Self within (Atman) is one with the reality behind everything (Brahman). With the Bhagavad Gita and the Brahma Sutra they make up the three foundations of Vedanta.',
    ],
    lenses: [
      TRAD_SHRUTI,
      { lens: 'tradition', text: 'Vedanta schools read them differently: as strict oneness (Advaita), qualified oneness (Vishishtadvaita) or difference between the soul and God (Dvaita).', source: 'Shankara, Ramanuja and Madhva' },
    ],
    list: [
      { name: 'Isha', id: 'scripture.isha-upanishad' }, { name: 'Kena', id: 'scripture.kena-upanishad' },
      { name: 'Katha', id: 'scripture.katha-upanishad' }, { name: 'Prashna', id: 'scripture.prashna-upanishad' },
      { name: 'Mundaka', id: 'scripture.mundaka-upanishad' }, { name: 'Mandukya', id: 'scripture.mandukya-upanishad' },
      { name: 'Taittiriya', id: 'scripture.taittiriya-upanishad' }, { name: 'Aitareya', id: 'scripture.aitareya-upanishad' },
      { name: 'Chandogya', id: 'scripture.chandogya-upanishad' }, { name: 'Brihadaranyaka', id: 'scripture.brihadaranyaka-upanishad' },
      { name: 'Shvetashvatara', id: 'scripture.shvetashvatara-upanishad' },
    ],
    sources: ['Muktika Upanishad (list of 108)', 'Shankara\'s commentaries'],
    rel: [{ id: 'concept.mahavakyas', how: 'great sayings' }, { id: 'concept.prasthanatrayi', how: 'part of' }],
  },
  {
    id: 'concept.mahavakyas', vol: 1, type: 'concept', name: 'The four Mahavakyas', sa: 'महावाक्य', alt: ['Great Sayings'],
    short: 'Four short sentences, one from each Veda, that sum up the Upanishads.',
    list: [
      { name: 'Prajnanam Brahma, "Consciousness is Brahman"', note: 'Aitareya Upanishad 3.3, Rigveda', id: 'scripture.aitareya-upanishad' },
      { name: 'Aham Brahmasmi, "I am Brahman"', note: 'Brihadaranyaka Upanishad 1.4.10, Yajurveda', id: 'scripture.brihadaranyaka-upanishad' },
      { name: 'Tat Tvam Asi, "You are That"', note: 'Chandogya Upanishad 6.8.7, Samaveda', id: 'scripture.chandogya-upanishad' },
      { name: 'Ayam Atma Brahma, "This Self is Brahman"', note: 'Mandukya Upanishad 2, Atharvaveda', id: 'scripture.mandukya-upanishad' },
    ],
    lenses: [{ lens: 'tradition', text: 'In the Advaita tradition each of the four mathas set up by Adi Shankaracharya is linked with one of these sayings.', source: 'Advaita Vedanta tradition' }],
    rel: [{ id: 'concept.upanishads', how: 'from' }],
  },
  {
    id: 'scripture.isha-upanishad', vol: 1, type: 'scripture', name: 'Isha Upanishad', sa: 'ईशोपनिषद्', alt: ['Ishavasya'],
    short: 'Eighteen verses: everything is filled with the Lord, so enjoy by letting go.',
    body: ['Short enough to learn by heart, it opens by saying that all of this is pervaded by the Lord, and asks us to enjoy the world without grasping. It joins action and knowledge instead of choosing one.'],
    sources: ['Shukla Yajurveda, Vajasaneyi Samhita, chapter 40'],
    rel: [{ id: 'scripture.yajurveda', how: 'Veda' }, { id: 'concept.upanishads', how: 'one of' }],
  },
  {
    id: 'scripture.kena-upanishad', vol: 1, type: 'scripture', name: 'Kena Upanishad', sa: 'केनोपनिषद्',
    short: '"By whom?": who moves the mind, the eye and the breath?',
    body: ['It asks what power lies behind the senses and the mind. In its story the gods Agni, Vayu and Indra fail to know a mysterious being, until the goddess Uma Haimavati reveals that it was Brahman.'],
    sources: ['Samaveda, Jaiminiya Upanishad Brahmana'],
    rel: [{ id: 'scripture.samaveda', how: 'Veda' }, { id: 'concept.upanishads', how: 'one of' }],
  },
  {
    id: 'scripture.katha-upanishad', vol: 1, type: 'scripture', name: 'Katha Upanishad', sa: 'कठोपनिषद्', alt: ['Kathopanishad'],
    short: 'The boy Nachiketa asks Yama, the lord of death, what happens after death.',
    body: [
      'Nachiketa refuses every gift Yama offers in place of an answer. Yama then teaches him that the Self is never born and never dies, and gives the image of the chariot: the body is the chariot, the senses its horses, the mind the reins and the intellect the driver.',
      'Several of its verses are echoed in the Bhagavad Gita.',
    ],
    sources: ['Krishna Yajurveda, Katha school'],
    links: { gita: '2.20' },
    rel: [{ id: 'scripture.yajurveda', how: 'Veda' }, { id: 'concept.upanishads', how: 'one of' }],
  },
  {
    id: 'scripture.prashna-upanishad', vol: 1, type: 'scripture', name: 'Prashna Upanishad', sa: 'प्रश्नोपनिषद्',
    short: 'Six seekers bring six questions to the sage Pippalada.',
    body: ['The questions run from where living beings come from, to the powers that keep the body alive, to the meaning of meditating on Om.'],
    sources: ['Atharvaveda'],
    rel: [{ id: 'scripture.atharvaveda', how: 'Veda' }, { id: 'concept.upanishads', how: 'one of' }],
  },
  {
    id: 'scripture.mundaka-upanishad', vol: 1, type: 'scripture', name: 'Mundaka Upanishad', sa: 'मुण्डकोपनिषद्',
    short: 'Two kinds of knowledge, and the two birds on one tree.',
    body: [
      'It separates lower knowledge (the Vedas, grammar, ritual and the sciences) from the higher knowledge by which the imperishable is known. Its image of two birds on one tree, one eating the fruit and one only watching, stands for the individual self and the supreme Self.',
      'India\'s national motto, Satyameva Jayate, "Truth alone wins", comes from it.',
    ],
    lenses: [{ lens: 'history', text: '"Satyameva Jayate" was adopted as the national motto of India and is written under the state emblem.', source: 'State Emblem of India (Prohibition of Improper Use) Act, 2005' }],
    sources: ['Atharvaveda; Mundaka Upanishad 3.1.1 (the two birds), 3.1.6 (Satyameva Jayate)'],
    rel: [{ id: 'scripture.atharvaveda', how: 'Veda' }, { id: 'concept.upanishads', how: 'one of' }],
  },
  {
    id: 'scripture.mandukya-upanishad', vol: 1, type: 'scripture', name: 'Mandukya Upanishad', sa: 'माण्डूक्योपनिषद्',
    short: 'Twelve verses on Om and the four states of awareness.',
    body: ['The shortest of the principal Upanishads explains Om as waking, dreaming and deep sleep, and a fourth state (turiya) beyond all three. Gaudapada\'s verses on it (the Mandukya Karika) are a founding text of Advaita Vedanta.'],
    sources: ['Atharvaveda; Gaudapada, Mandukya Karika'],
    rel: [{ id: 'scripture.atharvaveda', how: 'Veda' }, { id: 'concept.upanishads', how: 'one of' }, { id: 'concept.mahavakyas', how: 'Ayam Atma Brahma' }],
  },
  {
    id: 'scripture.taittiriya-upanishad', vol: 1, type: 'scripture', name: 'Taittiriya Upanishad', sa: 'तैत्तिरीयोपनिषद्',
    short: 'The five sheaths of a person, and a teacher\'s parting advice.',
    body: ['It describes a person as five sheaths (koshas), from food and breath through mind and understanding to bliss. It also keeps the advice a teacher gives students leaving the school: speak the truth, follow dharma, treat mother, father, teacher and guest as divine.'],
    sources: ['Krishna Yajurveda, Taittiriya Aranyaka 7 to 9'],
    rel: [{ id: 'scripture.yajurveda', how: 'Veda' }, { id: 'concept.upanishads', how: 'one of' }],
  },
  {
    id: 'scripture.aitareya-upanishad', vol: 1, type: 'scripture', name: 'Aitareya Upanishad', sa: 'ऐतरेयोपनिषद्',
    short: 'How the Self brought forth the worlds, and "Consciousness is Brahman".',
    sources: ['Rigveda, Aitareya Aranyaka 2.4 to 2.6'],
    rel: [{ id: 'scripture.rigveda', how: 'Veda' }, { id: 'concept.upanishads', how: 'one of' }, { id: 'concept.mahavakyas', how: 'Prajnanam Brahma' }],
  },
  {
    id: 'scripture.chandogya-upanishad', vol: 1, type: 'scripture', name: 'Chandogya Upanishad', sa: 'छान्दोग्योपनिषद्',
    short: 'Uddalaka teaches his son Shvetaketu: "You are That."',
    body: ['One of the two largest Upanishads. Its best known part is the father Uddalaka teaching his son with everyday examples, such as salt dissolved in water: unseen, yet in every drop. Each lesson ends with "Tat Tvam Asi", "You are That". It also tells of Satyakama, accepted as a student because he told the truth about not knowing his father.'],
    sources: ['Samaveda, Chandogya Brahmana; Chandogya Upanishad 4.4 (Satyakama), 6.8 to 6.16 (Uddalaka)'],
    rel: [{ id: 'scripture.samaveda', how: 'Veda' }, { id: 'concept.upanishads', how: 'one of' }, { id: 'concept.mahavakyas', how: 'Tat Tvam Asi' }],
  },
  {
    id: 'scripture.brihadaranyaka-upanishad', vol: 1, type: 'scripture', name: 'Brihadaranyaka Upanishad', sa: 'बृहदारण्यकोपनिषद्',
    short: 'The "great forest" Upanishad: Yajnavalkya, Maitreyi, Gargi and "I am Brahman".',
    body: ['The largest of the principal Upanishads. The sage Yajnavalkya debates at King Janaka\'s court, where the woman philosopher Gargi questions him closely, and he teaches his wife Maitreyi that we love others for the sake of the Self. It holds the prayer "lead me from the unreal to the real, from darkness to light, from death to immortality".'],
    sources: ['Shukla Yajurveda, the last part of the Shatapatha Brahmana; 1.3.28 (the prayer), 1.4.10, 2.4, 3.6 and 3.8 (Gargi)'],
    rel: [{ id: 'scripture.yajurveda', how: 'Veda' }, { id: 'concept.upanishads', how: 'one of' }, { id: 'concept.mahavakyas', how: 'Aham Brahmasmi' }],
  },
  {
    id: 'scripture.shvetashvatara-upanishad', vol: 1, type: 'scripture', name: 'Shvetashvatara Upanishad', sa: 'श्वेताश्वतरोपनिषद्',
    short: 'The one God, called Rudra, known through meditation and devotion.',
    body: ['It speaks of one God, named Rudra and Shiva, who is both within beings and beyond them. It draws on early Samkhya and yoga ideas and is among the first texts to speak of devotion (bhakti) to God and to one\'s teacher.'],
    sources: ['Krishna Yajurveda; Shvetashvatara Upanishad 6.23'],
    rel: [{ id: 'scripture.yajurveda', how: 'Veda' }, { id: 'concept.upanishads', how: 'one of' }],
  },

  // ---- Volume 2: Vedangas and Upavedas
  {
    id: 'concept.vedanga', vol: 2, type: 'concept', name: 'The six Vedangas', sa: 'वेदाङ्ग', alt: ['Limbs of the Veda'],
    short: 'Six studies needed to recite, understand and use the Veda correctly.',
    body: ['The Vedangas grew up to protect the Veda: to say it exactly right, to understand its words, and to perform its rites at the right time. An old verse pictures them as the Veda\'s body: metre its feet, ritual its hands, astronomy its eyes, etymology its ears, phonetics its nose and grammar its mouth.'],
    list: [
      { name: 'Shiksha, phonetics', id: 'science.shiksha' }, { name: 'Chandas, metre', id: 'science.chandas' },
      { name: 'Vyakarana, grammar', id: 'science.vyakarana' }, { name: 'Nirukta, etymology', id: 'science.nirukta' },
      { name: 'Kalpa, ritual', id: 'science.kalpa' }, { name: 'Jyotisha, time-keeping', id: 'science.vedanga-jyotisha' },
    ],
    sources: ['Paniniya Shiksha, closing verses (the Veda as a body)'],
    rel: [{ id: 'concept.veda', how: 'supports' }, { id: 'concept.upaveda', how: 'see also' }],
  },
  {
    id: 'science.shiksha', vol: 2, type: 'science', name: 'Shiksha', sa: 'शिक्षा', alt: ['Phonetics'],
    short: 'How each sound is made: pitch, length, stress and breath.',
    body: ['Shiksha teaches where in the mouth each sound is made, how long it lasts and at what pitch (udatta, anudatta, svarita). Each Vedic school also has its own detailed sound manual, the Pratishakhya.'],
    sources: ['Paniniya Shiksha; Rigveda Pratishakhya'],
    rel: [{ id: 'concept.vedanga', how: 'one of' }],
  },
  {
    id: 'science.chandas', vol: 2, type: 'science', name: 'Chandas', sa: 'छन्दस्', alt: ['Metre', 'Prosody'],
    short: 'The study of metre: Gayatri, Anushtubh, Trishtubh and more.',
    body: ['Vedic metres count syllables: Gayatri has three lines of eight, Anushtubh four lines of eight (the shloka of the epics and the Gita), Trishtubh four lines of eleven. Pingala\'s Chandahshastra works out all the long and short patterns in a way that anticipates binary numbers and what is now called Pascal\'s triangle.'],
    lenses: [{ lens: 'academic', text: 'Historians of mathematics discuss Pingala\'s method as an early binary-like enumeration; his dates are uncertain (often put in the last centuries BCE).', source: 'History of Indian mathematics (for example Kim Plofker, Mathematics in India, 2009)' }],
    sources: ['Pingala, Chandahshastra'],
    rel: [{ id: 'concept.vedanga', how: 'one of' }],
  },
  {
    id: 'science.vyakarana', vol: 2, type: 'science', name: 'Vyakarana', sa: 'व्याकरण', alt: ['Grammar', 'Ashtadhyayi', 'Panini'],
    short: 'Sanskrit grammar, above all Panini\'s Ashtadhyayi.',
    body: ['Panini\'s Ashtadhyayi ("eight chapters") describes the whole Sanskrit language in about 4,000 short rules, using a compact system of markers and cross references. Katyayana\'s notes and Patanjali\'s Great Commentary (Mahabhashya) complete the classical tradition.'],
    lenses: [{ lens: 'academic', text: 'Panini is usually dated to about the 5th or 4th century BCE; linguists still study his system as a landmark of linguistic description.', source: 'Mainstream linguistics and Indology' }],
    sources: ['Panini, Ashtadhyayi; Patanjali, Mahabhashya'],
    rel: [{ id: 'concept.vedanga', how: 'one of' }],
  },
  {
    id: 'science.nirukta', vol: 2, type: 'science', name: 'Nirukta', sa: 'निरुक्त', alt: ['Etymology', 'Yaska'],
    short: 'Explaining hard Vedic words by where they come from.',
    body: ['Yaska\'s Nirukta explains the rare and old words of the Veda, working from an older word list, the Nighantu. It is one of the oldest works on the meaning of words anywhere.'],
    sources: ['Yaska, Nirukta'],
    rel: [{ id: 'concept.vedanga', how: 'one of' }],
  },
  {
    id: 'science.kalpa', vol: 2, type: 'science', name: 'Kalpa', sa: 'कल्प', alt: ['Kalpa Sutras', 'Shulba Sutras'],
    short: 'Manuals of ritual: the great rites, home rites, dharma and altar geometry.',
    list: [
      { name: 'Shrauta Sutras', note: 'the great public fire rites' },
      { name: 'Grihya Sutras', note: 'rites of the home: the samskaras from birth to death' },
      { name: 'Dharma Sutras', note: 'conduct and law', id: 'scripture.dharmashastra' },
      { name: 'Shulba Sutras', note: 'measuring and building the fire altars, with early geometry' },
    ],
    lenses: [{ lens: 'academic', text: 'The Baudhayana Shulba Sutra states the relation between the sides of a right-angled triangle (now called Pythagoras\' theorem) for building altars.', source: 'Baudhayana Shulba Sutra; Plofker, Mathematics in India (2009)' }],
    sources: ['Apastamba, Baudhayana and Katyayana Kalpa Sutras'],
    rel: [{ id: 'concept.vedanga', how: 'one of' }],
  },
  {
    id: 'science.vedanga-jyotisha', vol: 2, type: 'science', name: 'Vedanga Jyotisha', sa: 'वेदाङ्ग ज्योतिष', alt: ['Jyotisha (Vedanga)'],
    short: 'Keeping time for the rites: the sun, the moon and the calendar.',
    body: ['The oldest Jyotisha text is a short manual, credited to Lagadha, for fixing the days of the rites from the movements of the sun and moon in a five-year cycle. Later Indian astronomy and astrology grew from it; the nine grahas have their own volume.'],
    sources: ['Lagadha, Vedanga Jyotisha (Rigveda and Yajurveda versions)'],
    rel: [{ id: 'concept.vedanga', how: 'one of' }],
  },
  {
    id: 'concept.upaveda', vol: 2, type: 'concept', name: 'The four Upavedas', sa: 'उपवेद', alt: ['Applied Vedas'],
    short: 'Practical sciences linked to each Veda. The lists vary.',
    list: [
      { name: 'Ayurveda, medicine', note: 'usually with the Atharvaveda (some say the Rigveda)', id: 'science.ayurveda' },
      { name: 'Dhanurveda, archery and warfare', note: 'with the Yajurveda', id: 'science.dhanurveda' },
      { name: 'Gandharvaveda, music and dance', note: 'with the Samaveda', id: 'science.gandharvaveda' },
      { name: 'Sthapatyaveda or Arthashastra', note: 'architecture or statecraft, with the Atharvaveda; texts differ on which', id: 'science.sthapatyaveda' },
    ],
    sources: ['Lists in the Charanavyuha and later works; they differ'],
    rel: [{ id: 'concept.vedanga', how: 'see also' }],
  },
  {
    id: 'science.ayurveda', vol: 2, type: 'science', name: 'Ayurveda', sa: 'आयुर्वेद', alt: ['Charaka', 'Sushruta'],
    short: 'The knowledge of long life: the traditional medicine of India.',
    body: ['Ayurveda looks at health as a balance of three doshas (vata, pitta, kapha) and of diet, sleep and conduct. Its classic texts are the Charaka Samhita on medicine, the Sushruta Samhita, famous for surgery, and Vagbhata\'s Ashtanga Hridaya. Dhanvantari is honoured as its divine teacher.'],
    lenses: [
      { lens: 'history', text: 'Ayurveda is a recognised system of medicine in India under the Ministry of AYUSH.', source: 'Government of India, Ministry of AYUSH' },
      { lens: 'academic', text: 'Read it as a tradition, not medical advice: please see a qualified doctor for any illness.', source: 'Skrim' },
    ],
    sources: ['Charaka Samhita; Sushruta Samhita; Ashtanga Hridaya'],
    rel: [{ id: 'concept.upaveda', how: 'one of' }, { id: 'scripture.atharvaveda', how: 'linked Veda' }],
  },
  {
    id: 'science.dhanurveda', vol: 2, type: 'science', name: 'Dhanurveda', sa: 'धनुर्वेद', alt: ['Archery'],
    short: 'The science of the bow, and of war more widely.',
    body: ['In the epics, Drona teaches it to the Kuru princes and Arjuna masters it. Only later manuals survive; much of the old knowledge is lost.'],
    sources: ['Mahabharata, Adi Parva (Drona\'s school); later manuals such as the Dhanurveda Samhita'],
    rel: [{ id: 'concept.upaveda', how: 'one of' }, { id: 'scripture.yajurveda', how: 'linked Veda' }],
  },
  {
    id: 'science.gandharvaveda', vol: 2, type: 'science', name: 'Gandharvaveda', sa: 'गान्धर्ववेद', alt: ['Music'],
    short: 'Music, dance and the performing arts, linked to the Samaveda.',
    body: ['Named after the gandharvas, the singers of the heavens. Bharata\'s Natyashastra is its great surviving text; Indian classical music traces its roots to the chanting of the Samaveda.'],
    sources: ['Bharata, Natyashastra'],
    rel: [{ id: 'concept.upaveda', how: 'one of' }, { id: 'scripture.samaveda', how: 'linked Veda' }],
  },
  {
    id: 'science.sthapatyaveda', vol: 2, type: 'science', name: 'Sthapatyaveda', sa: 'स्थापत्यवेद', alt: ['Architecture', 'Vastu Shastra', 'Shilpa Shastra'],
    short: 'Architecture, sculpture and the planning of temples, homes and towns.',
    body: ['Its ideas survive in Vastu and Shilpa texts such as the Mayamata and Manasara, which set out measures for temples and images. Some lists name the Arthashastra, the science of statecraft, as the fourth Upaveda instead.'],
    sources: ['Mayamata; Manasara; Brihat Samhita (chapters on architecture)'],
    rel: [{ id: 'concept.upaveda', how: 'one of' }],
  },
];

export default entries;
