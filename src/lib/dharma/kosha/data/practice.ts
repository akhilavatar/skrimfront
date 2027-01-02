/**
 * Gyana Kosha, volumes 14, 15 and 16: philosophy and its schools, the
 * traditions, the paths of practice, the arts and sciences, and worship,
 * samskaras and festivals. Our own words. Practices that belong to initiated
 * lineages are described, never taught; no guru-given mantras are included.
 */
import type { KoshaEntry, Relation } from '../types';

function c(id: string, vol: number, type: KoshaEntry['type'], name: string, sa: string, short: string, body: string[], rel: Relation[] = [], extra: Partial<KoshaEntry> = {}): KoshaEntry {
  return { id, vol, type, name, sa, short, body, rel, ...extra };
}
const DARSH = { id: 'concept.darshana', how: 'one of the six' };

const entries: KoshaEntry[] = [
  // ---- Volume 14: philosophy
  {
    id: 'concept.darshana', vol: 14, type: 'concept', name: 'The six darshanas', sa: 'षड्दर्शन', alt: ['Schools of philosophy', 'Astika schools'],
    short: 'Six classical ways of "seeing": schools that accept the authority of the Veda.',
    body: ['They are usually taken in three pairs. Other schools that did not accept the Veda, such as the Charvaka materialists, the Buddhists and the Jains, argued with them for centuries and sharpened their ideas.'],
    list: [
      { name: 'Nyaya, logic', id: 'darshana.nyaya' }, { name: 'Vaisheshika, atoms and categories', id: 'darshana.vaisheshika' },
      { name: 'Samkhya, spirit and nature', id: 'darshana.samkhya' }, { name: 'Yoga, the discipline of the mind', id: 'darshana.yoga' },
      { name: 'Mimamsa, the meaning of Vedic ritual', id: 'darshana.mimamsa' }, { name: 'Vedanta, the teaching of the Upanishads', id: 'darshana.vedanta' },
    ],
    sources: ['Madhava, Sarvadarshanasangraha (14th century)'],
    rel: [{ id: 'concept.veda', how: 'accept the authority of' }],
  },
  c('darshana.nyaya', 14, 'darshana', 'Nyaya', 'न्याय', 'The school of logic and valid knowledge.', ['Founded on Gautama\'s (Akshapada\'s) Nyaya Sutra, it sets out how we know things truly (by perception, inference, comparison and reliable testimony) and the rules of sound argument. Later Navya-Nyaya in Bengal became a precise logical language used across Indian learning.'], [DARSH, { id: 'darshana.vaisheshika', how: 'paired with' }], { sources: ['Nyaya Sutra'] }),
  c('darshana.vaisheshika', 14, 'darshana', 'Vaisheshika', 'वैशेषिक', 'The school of categories, which held the world is made of atoms.', ['Kanada\'s Vaisheshika Sutra sorts everything into categories such as substance, quality and action, and says matter is made of eternal, indivisible atoms (paramanu).'], [DARSH, { id: 'darshana.nyaya', how: 'paired with' }], { sources: ['Vaisheshika Sutra'] }),
  c('darshana.samkhya', 14, 'darshana', 'Samkhya', 'सांख्य', 'The school of two realities: pure awareness (purusha) and nature (prakriti).', ['Nature, made of three qualities (gunas: sattva, rajas, tamas), unfolds into mind, senses and elements; liberation comes when awareness knows it is not nature. Its ideas run all through the Gita and the Puranas.'], [DARSH, { id: 'darshana.yoga', how: 'paired with' }, { id: 'avatar.kapila', how: 'founded by, in tradition' }, { id: 'concept.srishti', how: 'its account of creation' }], { links: { gita: '14.5' }, sources: ['Ishvarakrishna, Samkhya Karika'] }),
  c('darshana.yoga', 14, 'darshana', 'Yoga (the darshana)', 'योग', 'The school of disciplined practice, set out in Patanjali\'s Yoga Sutra.', ['Yoga is defined as the stilling of the mind\'s movements. Its eight limbs run from ethics (yama, niyama) through posture, breath and the withdrawal of the senses to concentration, meditation and samadhi.'], [DARSH, { id: 'sage.patanjali', how: 'Yoga Sutra' }, { id: 'darshana.samkhya', how: 'paired with' }, { id: 'science.yoga', how: 'practice today' }], { list: ['Yama, restraints such as non-violence and truth', 'Niyama, observances such as contentment and study', 'Asana, posture', 'Pranayama, breath', 'Pratyahara, drawing in the senses', 'Dharana, concentration', 'Dhyana, meditation', 'Samadhi, absorption'].map((name) => ({ name })), sources: ['Yoga Sutra 1.2, 2.29'] }),
  c('darshana.mimamsa', 14, 'darshana', 'Mimamsa', 'मीमांसा', 'The school of interpreting the Veda, above all its rituals and duties.', ['Jaimini\'s Mimamsa Sutra asks how to read the Vedic commands. Its careful rules of interpretation were later used in Hindu law.'], [DARSH, { id: 'darshana.vedanta', how: 'paired with' }], { alt: ['Purva Mimamsa'], sources: ['Mimamsa Sutra'] }),
  {
    id: 'darshana.vedanta', vol: 14, type: 'darshana', name: 'Vedanta', sa: 'वेदान्त', alt: ['Uttara Mimamsa', 'Advaita', 'Vishishtadvaita', 'Dvaita'],
    short: 'The teaching of the Upanishads, read by several schools in different ways.',
    body: ['All Vedanta schools comment on the Upanishads, the Gita and the Brahma Sutra. They differ on how the individual self, the world and Brahman are related.'],
    list: [
      { name: 'Advaita, non-dual', note: 'Adi Shankaracharya: the Self is Brahman; the world\'s separateness is maya', id: 'sage.shankara' },
      { name: 'Vishishtadvaita, qualified non-dual', note: 'Ramanuja: souls and world are real, the body of God', id: 'sage.ramanuja' },
      { name: 'Dvaita, dual', note: 'Madhva: God, souls and world are eternally distinct', id: 'sage.madhva' },
      { name: 'Dvaitadvaita, dual and non-dual', note: 'Nimbarka' },
      { name: 'Shuddhadvaita, pure non-dual', note: 'Vallabha', id: 'sage.vallabha' },
      { name: 'Achintya Bhedabheda, inconceivable oneness and difference', note: 'Chaitanya\'s followers', id: 'sage.chaitanya' },
    ],
    sources: ['The commentaries of each acharya on the Brahma Sutra'],
    rel: [DARSH, { id: 'concept.prasthanatrayi', how: 'based on' }, { id: 'sage.vivekananda', how: 'taught worldwide' }],
  },
  {
    id: 'concept.traditions', vol: 14, type: 'concept', name: 'The main traditions', alt: ['Sampradayas', 'Vaishnavism', 'Shaivism', 'Shaktism', 'Smartism'],
    short: 'Vaishnava, Shaiva, Shakta and Smarta: different ways of worshipping the one reality.',
    list: [
      { name: 'Vaishnava', note: 'Vishnu and his avatars as supreme; Sri Vaishnava, Madhva, Gaudiya, Pushti Marga, Varkari and more', id: 'tradition.vaishnava' },
      { name: 'Shaiva', note: 'Shiva as supreme; Shaiva Siddhanta, Kashmir Shaivism, Pashupata, Nath and more', id: 'tradition.shaiva' },
      { name: 'Shakta', note: 'the Goddess as supreme', id: 'tradition.shakta' },
      { name: 'Smarta', note: 'worship of five deities, with Advaita philosophy', id: 'concept.panchayatana' },
      { name: 'Ganapatya and Saura', note: 'Ganesha or Surya as supreme; smaller today' },
    ],
    body: ['Most Hindus also honour deities beyond their own tradition, and families often follow a family deity (kuladevata) as well.'],
    sources: ['Flood, An Introduction to Hinduism (1996)'],
  },
  c('tradition.vaishnava', 14, 'tradition', 'Vaishnavism', 'वैष्णव', 'Devotion to Vishnu, Krishna and Rama as the supreme God.', ['The Bhagavata Purana and the Alvars\' hymns are at its heart. Its schools follow Ramanuja, Madhva, Nimbarka, Vallabha or Chaitanya, and its saints sang in every language of India.'], [{ id: 'deity.vishnu', how: 'worships' }, { id: 'concept.traditions', how: 'one of' }, { id: 'circuit.divya-desam', how: 'holy places' }]),
  c('tradition.shaiva', 14, 'tradition', 'Shaivism', 'शैव', 'Devotion to Shiva as the supreme God.', ['Shaiva Siddhanta, strong in Tamil Nadu, follows the Agamas and the Tamil Tirumurai. Kashmir Shaivism taught that all is the play of Shiva\'s consciousness. The Nayanars sang its devotion.'], [{ id: 'deity.shiva', how: 'worships' }, { id: 'concept.traditions', how: 'one of' }, { id: 'scripture.tevaram', how: 'hymns' }, { id: 'circuit.jyotirlinga', how: 'holy places' }]),
  c('tradition.shakta', 14, 'tradition', 'Shaktism', 'शाक्त', 'Devotion to the Goddess, Shakti, as the supreme power.', ['The Devi Mahatmya and the Devi Bhagavata are central. Shri Vidya worships Lalita through the Shri Chakra; Bengal and Assam are great centres of Goddess worship.'], [{ id: 'deity.durga', how: 'worships' }, { id: 'concept.traditions', how: 'one of' }, { id: 'circuit.shakti-peetha', how: 'holy places' }]),
  c('concept.dharma', 14, 'concept', 'Dharma', 'धर्म', 'What holds things together: right order, duty, and the right way to live.', ['Dharma covers the order of the universe, the duties that come with one\'s stage of life and role, and plain goodness: truth, non-violence, kindness. The Gita\'s first word is dharma, and it says one\'s own dharma, done imperfectly, is better than another\'s done well.'], [{ id: 'concept.purusharthas', how: 'first aim of life' }], { links: { gita: '3.35' }, sources: ['Bhagavad Gita 1.1, 3.35; Manusmriti 6.92'] }),
  c('concept.karma', 14, 'concept', 'Karma', 'कर्म', 'Action, and the fruits it brings back, in this life or another.', ['Every action leaves an effect that returns to the one who did it. The Gita teaches acting without clinging to the fruit, so that action no longer binds.'], [{ id: 'concept.samsara', how: 'keeps us in' }, { id: 'concept.yoga-paths', how: 'karma yoga' }], { links: { gita: '2.47' }, sources: ['Brihadaranyaka Upanishad 4.4.5; Bhagavad Gita 2.47'] }),
  c('concept.samsara', 14, 'concept', 'Samsara and rebirth', 'संसार', 'The wheel of birth, death and rebirth.', ['As a person puts on new clothes and throws away old ones, says the Gita, so the self takes on new bodies. Karma carries it from life to life until liberation.'], [{ id: 'concept.moksha', how: 'freedom from' }, { id: 'concept.karma', how: 'driven by' }], { links: { gita: '2.22' }, sources: ['Bhagavad Gita 2.22; Katha Upanishad'] }),
  c('concept.moksha', 14, 'concept', 'Moksha', 'मोक्ष', 'Liberation: freedom from the cycle of rebirth.', ['The highest aim of life. Schools describe it differently: as knowing the Self is Brahman, or as eternal loving service of God.'], [{ id: 'concept.purusharthas', how: 'fourth aim of life' }, { id: 'darshana.vedanta', how: 'described by' }, { id: 'time.pralaya', how: 'final dissolution' }], { alt: ['Mukti', 'Liberation'] }),
  c('concept.atman-brahman', 14, 'concept', 'Atman and Brahman', 'आत्मन् ब्रह्मन्', 'The Self within and the reality behind everything.', ['Atman is the true self, pure awareness, beyond body and mind. Brahman is the one infinite reality. The Upanishads teach that the two are one; the schools read that oneness in different ways.'], [{ id: 'concept.mahavakyas', how: 'said in' }, { id: 'concept.upanishads', how: 'taught in' }], { links: { gita: '2.20' } }),
  {
    id: 'concept.purusharthas', vol: 14, type: 'concept', name: 'The four aims of life', sa: 'पुरुषार्थ', alt: ['Purusharthas'],
    short: 'Dharma, artha, kama and moksha: goodness, prosperity, pleasure and liberation.',
    list: [{ name: 'Dharma, right living', id: 'concept.dharma' }, { name: 'Artha, wealth and security' }, { name: 'Kama, love and enjoyment' }, { name: 'Moksha, liberation', id: 'concept.moksha' }],
    body: ['Prosperity and pleasure are good when pursued within dharma; moksha is the final aim.'],
    sources: ['Mahabharata, Shanti Parva; Dharmashastras'],
    rel: [{ id: 'concept.ashramas', how: 'see also' }],
  },
  {
    id: 'concept.ashramas', vol: 14, type: 'concept', name: 'The four stages of life', sa: 'आश्रम', alt: ['Ashramas'],
    short: 'Student, householder, forest-dweller and renunciant.',
    list: [{ name: 'Brahmacharya', note: 'the student' }, { name: 'Grihastha', note: 'the householder, who supports all the others' }, { name: 'Vanaprastha', note: 'stepping back, in the forest or at home' }, { name: 'Sannyasa', note: 'renunciation' }],
    lenses: [{ lens: 'academic', text: 'An ideal set out in the Dharmashastras; few people ever followed all four stages in order.', source: 'Olivelle, The Ashrama System (1993)' }],
    sources: ['Dharma Sutras; Manusmriti 6'],
    rel: [{ id: 'concept.purusharthas', how: 'see also' }],
  },
  {
    id: 'concept.yoga-paths', vol: 14, type: 'concept', name: 'The paths of yoga in the Gita', alt: ['Karma yoga', 'Jnana yoga', 'Bhakti yoga', 'Raja yoga'],
    short: 'Action, knowledge, devotion and meditation: ways to the same goal.',
    list: [
      { name: 'Karma yoga, selfless action', note: 'Gita chapter 3', id: 'concept.karma' }, { name: 'Jnana yoga, knowledge', note: 'Gita chapters 4 and 13' },
      { name: 'Bhakti yoga, devotion', note: 'Gita chapter 12' }, { name: 'Dhyana (raja) yoga, meditation', note: 'Gita chapter 6', id: 'darshana.yoga' },
    ],
    links: { gita: '12.8' },
    sources: ['Bhagavad Gita; Swami Vivekananda\'s four yogas'],
    rel: [{ id: 'scripture.bhagavad-gita', how: 'taught in' }],
  },
  c('concept.varna', 14, 'concept', 'Varna and jati', 'वर्ण', 'The old ideal of four social orders, and the caste system that grew around it.', ['The texts describe four varnas by work and nature: priests and teachers, rulers and warriors, traders and farmers, and workers. Society grew into thousands of birth-based jatis (castes), with ideas of purity that excluded many people, above all those treated as "untouchable". In the Gita, Krishna speaks of varna by quality and action.'], [{ id: 'concept.purusha-sukta', how: 'named in' }, { id: 'scripture.dharmashastra', how: 'rules in' }], { links: { gita: '4.13' }, lenses: [
    { lens: 'history', text: 'The Constitution of India abolished untouchability (Article 17) and forbids discrimination by caste (Article 15).', source: 'Constitution of India' },
    { lens: 'disputed', text: 'Whether varna was meant to be by birth or by quality is argued within Hinduism; many saints, from the Bhakti poets to modern reformers, rejected caste discrimination.', source: 'Bhakti movement; modern reformers' },
  ] }),

  // ---- Volume 15: arts and sciences
  c('science.natya', 15, 'science', 'Natyashastra', 'नाट्यशास्त्र', 'Bharata\'s great treatise on drama, dance and music.', ['It describes theatre, dance, music, costume and the theory of rasa, the flavours of feeling an audience tastes. It calls drama a fifth Veda, open to all.'], [{ id: 'science.gandharvaveda', how: 'text of' }, { id: 'science.dance', how: 'root of' }], { lenses: [{ lens: 'history', text: 'Manuscripts of the Natyashastra and the Bhagavad Gita were added to UNESCO\'s Memory of the World Register in 2025.', source: 'UNESCO Memory of the World' }], sources: ['Bharata, Natyashastra'] }),
  {
    id: 'science.dance', vol: 15, type: 'science', name: 'Classical dances of India', alt: ['Bharatanatyam', 'Kathak', 'Odissi', 'Kuchipudi'],
    short: 'Dance forms rooted in temple and court, telling the stories of the gods.',
    list: [
      { name: 'Bharatanatyam', note: 'Tamil Nadu' }, { name: 'Kathak', note: 'North India' }, { name: 'Kathakali', note: 'Kerala' },
      { name: 'Kuchipudi', note: 'Andhra Pradesh' }, { name: 'Odissi', note: 'Odisha', id: 'scripture.gita-govinda' }, { name: 'Manipuri', note: 'Manipur' },
      { name: 'Mohiniyattam', note: 'Kerala' }, { name: 'Sattriya', note: 'Assam' },
    ],
    body: ['These eight are recognised as classical by the Sangeet Natak Akademi. Nataraja is the lord of dance.'],
    sources: ['Sangeet Natak Akademi'],
    rel: [{ id: 'deity.nataraja', how: 'lord of' }, { id: 'science.natya', how: 'rooted in' }],
  },
  c('science.music', 15, 'science', 'Carnatic and Hindustani music', 'संगीत', 'The two classical music traditions, built on raga and tala.', ['A raga is a melodic framework with its own mood; a tala is a rhythmic cycle. Carnatic music, in the south, is almost wholly devotional, with composers such as Thyagaraja and Purandara Dasa. Hindustani music, in the north, grew in temples and courts alike.'], [{ id: 'science.gandharvaveda', how: 'from' }, { id: 'sage.thyagaraja', how: 'composer' }, { id: 'sage.purandara-dasa', how: 'composer' }, { id: 'scripture.samaveda', how: 'roots in' }]),
  c('science.mathematics', 15, 'science', 'Mathematics in India', 'गणित', 'Zero as a number, the place-value decimal system, and early infinite series.', ['The decimal place-value system with a zero, now used by the whole world, was developed in India. Aryabhata (499 CE) wrote on astronomy and arithmetic; Brahmagupta (628 CE) gave rules for calculating with zero and negative numbers; Madhava of Sangamagrama (14th century, Kerala) found infinite series for pi and sine centuries before Europe.'], [{ id: 'science.chandas', how: 'Pingala' }, { id: 'science.kalpa', how: 'altar geometry' }, { id: 'science.astronomy', how: 'see also' }], { sources: ['Plofker, Mathematics in India (2009); Aryabhatiya; Brahmasphutasiddhanta'] }),
  c('science.astronomy', 15, 'science', 'Astronomy (Jyotisha)', 'ज्योतिष', 'The study of the sky: calendars, eclipses and the motions of the planets.', ['From the Vedanga Jyotisha grew the siddhanta astronomy of Aryabhata, Varahamihira and Bhaskara II. Aryabhata taught that the earth turns on its axis and explained eclipses by shadows. Jantar Mantar observatories were built in the 18th century.'], [{ id: 'science.vedanga-jyotisha', how: 'grew from' }, { id: 'concept.navagraha', how: 'see also' }, { id: 'concept.panchanga', how: 'calendar' }], { lenses: [{ lens: 'history', text: 'The Jantar Mantar in Jaipur, built by Sawai Jai Singh II, is a UNESCO World Heritage Site (2010).', source: 'UNESCO' }], sources: ['Aryabhatiya; Pancha Siddhantika; Siddhanta Shiromani'] }),
  c('science.yoga', 15, 'science', 'Yoga today', 'योग', 'Postures, breath and meditation practised across the world.', ['Modern yoga grew from the Yoga Sutra and from Hatha Yoga texts such as the Hatha Yoga Pradipika, and spread worldwide in the 20th century.'], [{ id: 'darshana.yoga', how: 'rooted in' }], { lenses: [
    { lens: 'history', text: 'The United Nations declared 21 June the International Day of Yoga in 2014; it was first marked in 2015.', source: 'UN General Assembly resolution 69/131' },
    { lens: 'history', text: 'Yoga is on UNESCO\'s Representative List of Intangible Cultural Heritage (2016).', source: 'UNESCO' },
  ], sources: ['Hatha Yoga Pradipika'] }),
  c('science.arthashastra', 15, 'science', 'Arthashastra', 'अर्थशास्त्र', 'Kautilya\'s treatise on statecraft, economics and law.', ['It covers how to run a kingdom: taxes, trade, law, spies, diplomacy and war. Lost for centuries, it was found and published by R. Shamasastry from a palm-leaf manuscript in Mysore in the early 1900s.'], [{ id: 'concept.upaveda', how: 'sometimes counted as' }], { lenses: [{ lens: 'academic', text: 'Tradition links Kautilya with Chanakya, minister to Chandragupta Maurya; scholars date the text as we have it to roughly the 2nd century BCE to the 3rd century CE.', source: 'Olivelle, King, Governance and Law in Ancient India (2013)' }] }),
  c('science.sanskrit', 15, 'science', 'Sanskrit', 'संस्कृतम्', 'The language of the Vedas, the epics and classical Indian learning.', ['Vedic Sanskrit is the language of the Veda; Classical Sanskrit, fixed by Panini\'s grammar, was used for poetry, philosophy and science across South and South-East Asia. It belongs to the Indo-European family, with Latin and Greek.'], [{ id: 'science.vyakarana', how: 'grammar' }], { lenses: [{ lens: 'history', text: 'One of the 22 languages in the Eighth Schedule of the Constitution of India, and a classical language of India.', source: 'Constitution of India; Government of India' }] }),

  // ---- Volume 16: worship, samskaras and festivals
  c('ritual.puja', 16, 'ritual', 'Puja', 'पूजा', 'Worship: welcoming God as an honoured guest.', ['A full puja offers the deity sixteen services (shodashopachara): an invitation, a seat, water for the feet and hands, bathing, clothes, sandal paste, flowers, incense, a lamp, food, and so on, ending with arti and a prayer. At home it can be as simple as a lamp, a flower and a moment of attention.'], [{ id: 'ritual.arti', how: 'ends with' }, { id: 'scripture.agamas', how: 'temple rules in' }]),
  c('ritual.arti', 16, 'ritual', 'Arti', 'आरती', 'Waving lamps before the deity, with song.', ['A lamp of ghee or camphor is circled before the deity while a hymn is sung and a bell rung; devotees pass their hands over the flame and touch their eyes.'], [{ id: 'ritual.puja', how: 'part of' }], { alt: ['Aarti', 'Aarati'] }),
  c('ritual.yajna', 16, 'ritual', 'Yajna and homa', 'यज्ञ', 'Offerings into the sacred fire.', ['The oldest form of Vedic worship: ghee, grains and herbs are offered into Agni with Vedic verses. Homas are still done at weddings, house-warmings and many ceremonies.'], [{ id: 'deity.agni', how: 'offered to' }, { id: 'scripture.yajurveda', how: 'Veda of' }], { links: { gita: '3.14' } }),
  {
    id: 'ritual.samskaras', vol: 16, type: 'ritual', name: 'The sixteen samskaras', sa: 'षोडश संस्कार', alt: ['Samskaras', 'Rites of passage'],
    short: 'Rites that mark a life from before birth to after death.',
    list: [
      { name: 'Garbhadhana', note: 'conception' }, { name: 'Pumsavana', note: 'blessing the unborn child' }, { name: 'Simantonnayana', note: 'for the mother in pregnancy' },
      { name: 'Jatakarma', note: 'birth' }, { name: 'Namakarana', note: 'naming' }, { name: 'Nishkramana', note: 'the first outing' },
      { name: 'Annaprashana', note: 'the first solid food' }, { name: 'Chudakarana (mundan)', note: 'the first haircut' }, { name: 'Karnavedha', note: 'ear-piercing' },
      { name: 'Vidyarambha', note: 'beginning to learn letters' }, { name: 'Upanayana', note: 'the sacred thread, starting study' }, { name: 'Vedarambha', note: 'beginning the Veda' },
      { name: 'Keshanta', note: 'the first shave' }, { name: 'Samavartana', note: 'finishing study' }, { name: 'Vivaha', note: 'marriage', id: 'ritual.vivaha' }, { name: 'Antyeshti', note: 'the last rites', id: 'ritual.antyeshti' },
    ],
    lenses: [{ lens: 'disputed', text: 'Texts list from 12 to more than 40 samskaras; sixteen is the most common count, and families today keep only some of them.', source: 'Grihya Sutras; Dharmashastras' }],
    sources: ['Grihya Sutras'],
    rel: [{ id: 'science.kalpa', how: 'set out in' }],
  },
  c('ritual.vivaha', 16, 'ritual', 'Vivaha, the Hindu wedding', 'विवाह', 'Marriage before the sacred fire, sealed with seven steps.', ['Customs differ widely by region, but at the heart of many weddings the couple walk around the fire and take seven steps together (saptapadi), each a promise. The bride may be shown the star Arundhati as the model of faithfulness.'], [{ id: 'ritual.samskaras', how: 'one of' }, { id: 'deity.agni', how: 'witness' }, { id: 'sage.vasishtha', how: 'Arundhati, his wife' }], { lenses: [{ lens: 'history', text: 'Under the Hindu Marriage Act, 1955, a wedding with saptapadi is complete when the seventh step is taken.', source: 'Hindu Marriage Act 1955, Section 7' }] }),
  c('ritual.antyeshti', 16, 'ritual', 'Antyeshti, the last rites', 'अन्त्येष्टि', 'Cremation and the rites that follow, for the peace of the departed.', ['The body is usually cremated, often by the eldest son, and the ashes given to a holy river. Rites over the following days, and shraddha each year, honour the departed.'], [{ id: 'ritual.samskaras', how: 'last of' }, { id: 'loka.pitriloka', how: 'ancestors' }, { id: 'scripture.garuda-purana', how: 'read in mourning' }]),
  c('ritual.vrata', 16, 'ritual', 'Vrata and Ekadashi', 'व्रत', 'Vows of fasting and prayer on holy days.', ['A vrata is a vow kept for a deity, often with fasting and a story read aloud. Ekadashi, the eleventh day of each lunar fortnight, is a fast day for many Vaishnavas. How strictly one fasts is a personal choice; anyone unwell or pregnant is not expected to fast.'], [{ id: 'concept.panchanga', how: 'dates from' }], { links: { jyotish: true } }),
  {
    id: 'festival.list', vol: 16, type: 'festival', name: 'The great festivals', alt: ['Hindu festivals', 'Utsavas'],
    short: 'Festivals through the year; the dates move with the lunar calendar.',
    list: [
      { name: 'Makar Sankranti, Pongal', note: 'the sun turns north, harvest (January)' }, { name: 'Vasant Panchami', note: 'Saraswati (January or February)', id: 'deity.saraswati' },
      { name: 'Maha Shivaratri', note: 'Shiva\'s great night (February or March)', id: 'deity.shiva' }, { name: 'Holi', note: 'colours, Prahlada and Holika (March)', id: 'avatar.narasimha' },
      { name: 'Ugadi, Gudi Padwa', note: 'new year in the Deccan (March or April)' }, { name: 'Ram Navami', note: 'Rama\'s birth', id: 'avatar.rama' },
      { name: 'Rath Yatra', note: 'Jagannath\'s chariots (June or July)', id: 'deity.jagannath' }, { name: 'Raksha Bandhan', note: 'sisters and brothers (August)' },
      { name: 'Janmashtami', note: 'Krishna\'s birth (August or September)', id: 'avatar.krishna' }, { name: 'Onam', note: 'Kerala, Bali\'s return (August or September)', id: 'avatar.vamana' },
      { name: 'Ganesha Chaturthi', note: 'Ganesha (August or September)', id: 'deity.ganesha' }, { name: 'Navaratri, Durga Puja, Dussehra', note: 'the Goddess and Rama\'s victory (September or October)', id: 'festival.navaratri' },
      { name: 'Diwali', note: 'lamps, Lakshmi and Rama\'s return (October or November)', id: 'festival.diwali' }, { name: 'Chhath', note: 'Surya (after Diwali)', id: 'deity.surya' },
      { name: 'Karthigai Deepam', note: 'the flame on Arunachala (November or December)', id: 'temple.arunachaleswarar' },
    ],
    body: ['Most festivals follow the lunar calendar, so their dates change each year; today\'s Panchang is in Jyotish Mitra. Many are kept differently, or under other names, in different regions.'],
    links: { jyotish: true },
    rel: [{ id: 'concept.panchanga', how: 'dates from' }],
  },
  c('festival.diwali', 16, 'festival', 'Diwali', 'दीपावली', 'The festival of lamps: light over darkness.', ['In the north it recalls Rama\'s return to Ayodhya; in the south, Krishna\'s victory over Narakasura; across India, Lakshmi is worshipped on the new-moon night. Homes are cleaned, lamps lit and sweets shared over several days, from Dhanteras to Bhai Dooj.'], [{ id: 'deity.lakshmi', how: 'worship of' }, { id: 'place.ayodhya', how: 'Rama\'s return' }, { id: 'avatar.dhanvantari', how: 'Dhanteras' }, { id: 'deity.yamuna', how: 'Bhai Dooj' }], { alt: ['Deepavali'], links: { story: 'treta.return', jyotish: true } }),
  c('festival.navaratri', 16, 'festival', 'Navaratri and Dussehra', 'नवरात्रि', 'Nine nights of the Goddess, and the tenth day of victory.', ['The nine forms of Durga are honoured night by night, with Garba and Dandiya dances in Gujarat, Durga Puja in Bengal and dolls (golu) displayed in the south. The tenth day, Vijayadashami or Dussehra, celebrates Durga\'s victory over Mahishasura and Rama\'s over Ravana.'], [{ id: 'concept.navadurga', how: 'nine forms' }, { id: 'deity.durga', how: 'of' }, { id: 'event.rama-ravana-war', how: 'Dussehra' }, { id: 'scripture.devi-mahatmya', how: 'recited' }], { links: { story: 'satya.durga', jyotish: true }, lenses: [{ lens: 'history', text: 'Garba of Gujarat is on UNESCO\'s Representative List of Intangible Cultural Heritage (2023), as is Durga Puja in Kolkata (2021).', source: 'UNESCO' }] }),
];

export default entries;
