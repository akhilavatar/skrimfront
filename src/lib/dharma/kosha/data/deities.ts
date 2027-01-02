/**
 * Gyana Kosha, volume 4: gods, goddesses, divine families, attendants and
 * vehicles. Written in our own words. Stories differ between texts and
 * regions; where they do, we say so instead of choosing one.
 */
import type { KoshaEntry, Relation } from '../types';

/** A deity entry, compactly. */
function d(slug: string, name: string, sa: string, short: string, body: string[], rel: Relation[] = [], extra: Partial<KoshaEntry> = {}): KoshaEntry {
  return { id: `deity.${slug}`, vol: 4, type: 'deity', name, sa, short, body, rel, ...extra };
}

const entries: KoshaEntry[] = [
  {
    id: 'concept.trimurti', vol: 4, type: 'concept', name: 'Trimurti', sa: 'त्रिमूर्ति',
    short: 'Brahma creates, Vishnu preserves and Shiva dissolves: three faces of one work.',
    body: ['The idea of three gods sharing creation, preservation and dissolution is found in the Puranas and later texts. Each major tradition also sees its own deity as the one supreme reality behind all three: Vaishnavas see Vishnu, Shaivas see Shiva.'],
    list: [{ name: 'Brahma, creation', id: 'deity.brahma' }, { name: 'Vishnu, preservation', id: 'deity.vishnu' }, { name: 'Shiva, dissolution', id: 'deity.shiva' }],
    lenses: [{ lens: 'academic', text: 'The three-fold scheme appears in texts from roughly the Gupta period on; Vedic religion centred on other gods such as Indra and Agni.', source: 'Mainstream Indology' }],
    sources: ['Vishnu Purana 1.2; Kurma Purana; Kalidasa, Kumarasambhava'],
    rel: [{ id: 'concept.tridevi', how: 'their consorts' }, { id: 'concept.panchayatana', how: 'see also' }],
  },
  {
    id: 'concept.tridevi', vol: 4, type: 'concept', name: 'Tridevi', sa: 'त्रिदेवी',
    short: 'Saraswati, Lakshmi and Parvati: knowledge, fortune and power.',
    body: ['The three goddesses are the consorts of the Trimurti. In the Devi Mahatmya and Shakta tradition they are three forms of one Great Goddess, Mahasarasvati, Mahalakshmi and Mahakali, honoured over the three sets of three nights in Navaratri.'],
    list: [{ name: 'Saraswati', id: 'deity.saraswati' }, { name: 'Lakshmi', id: 'deity.lakshmi' }, { name: 'Parvati (and as Durga and Kali)', id: 'deity.parvati' }],
    sources: ['Devi Mahatmya, with its Pradhanika Rahasya (Markandeya Purana)'],
    rel: [{ id: 'concept.trimurti', how: 'consorts of' }],
  },
  {
    id: 'concept.panchayatana', vol: 4, type: 'concept', name: 'Panchayatana puja', sa: 'पञ्चायतन', alt: ['Five deities', 'Shanmata'],
    short: 'Worship of five deities together: Shiva, Vishnu, the Devi, Surya and Ganesha.',
    body: ['In the Smarta tradition, linked with Adi Shankaracharya, a household worships five deities together, placing the one they feel closest to in the centre. Adding Kartikeya makes six, the Shanmata ("six paths").'],
    list: [{ name: 'Shiva', id: 'deity.shiva' }, { name: 'Vishnu', id: 'deity.vishnu' }, { name: 'The Devi', id: 'deity.durga' }, { name: 'Surya', id: 'deity.surya' }, { name: 'Ganesha', id: 'deity.ganesha' }, { name: 'Kartikeya (in the Shanmata)', id: 'deity.kartikeya' }],
    sources: ['Smarta tradition'],
  },
  d('brahma', 'Brahma', 'ब्रह्मा', 'The creator, with four faces, born on a lotus.', [
    'Brahma creates the worlds at the start of each cycle. He is shown with four faces, one for each Veda and direction, seated on a lotus that grows from Vishnu\'s navel. His consort is Saraswati and his vehicle the swan (hamsa).',
    'Unlike Vishnu and Shiva, Brahma has very few temples. Puranic stories give different reasons for this. The best known Brahma temple is at Pushkar in Rajasthan.',
  ], [{ id: 'deity.saraswati', how: 'consort' }, { id: 'family.brahma', how: 'family' }, { id: 'concept.trimurti', how: 'one of' }], { place: { town: 'Pushkar (best known temple)', state: 'Rajasthan', country: 'India' } }),
  d('vishnu', 'Vishnu', 'विष्णु', 'The preserver, who comes down as an avatar whenever dharma fails.', [
    'Vishnu keeps the worlds in order. Between cycles he rests on the serpent Shesha in the cosmic ocean. He holds a conch (Panchajanya), a discus (Sudarshana), a mace (Kaumodaki) and a lotus. His consorts are Lakshmi and Bhudevi and his vehicle is Garuda.',
    'In the Rigveda he takes three great strides across the worlds. In the Gita, Krishna says he comes age after age to protect the good and restore dharma. Those who worship him as supreme are Vaishnavas.',
  ], [{ id: 'deity.lakshmi', how: 'consort' }, { id: 'family.vishnu', how: 'family' }, { id: 'concept.dashavatara', how: 'avatars' }, { id: 'concept.trimurti', how: 'one of' }], { links: { gita: '4.8' }, sources: ['Rigveda 1.154 (the three strides); Bhagavad Gita 4.7 to 4.8; Vishnu Purana'] }),
  d('shiva', 'Shiva', 'शिव', 'The auspicious one: yogi on Kailasa, lord of dance, destroyer of ignorance.', [
    'Shiva dissolves the worlds so they can begin again, and is the great yogi meditating on Mount Kailasa. He wears the crescent moon and the river Ganga in his hair, has a third eye, carries the trident and the damaru drum, and his throat is blue from holding the poison that rose at the churning of the ocean. His consort is Parvati, his vehicle the bull Nandi.',
    'He is worshipped above all as the linga. Those who worship him as supreme are Shaivas. The Vedic Rudra is his early form.',
  ], [{ id: 'deity.parvati', how: 'consort' }, { id: 'family.shiva', how: 'family' }, { id: 'concept.shiva-forms', how: 'forms' }, { id: 'concept.trimurti', how: 'one of' }, { id: 'scripture.shiva-purana', how: 'Purana' }], { sources: ['Shvetashvatara Upanishad; Shiva Purana; Linga Purana'] }),
  d('saraswati', 'Saraswati', 'सरस्वती', 'Goddess of knowledge, speech, music and the arts.', [
    'Dressed in white and seated on a lotus or a swan, she plays the veena and holds a book and prayer beads. Students honour her before study, and Vasant Panchami is her festival.',
    'In the Rigveda, Sarasvati is first a great river and its goddess, and later becomes the goddess of speech (Vak).',
  ], [{ id: 'deity.brahma', how: 'consort' }, { id: 'concept.tridevi', how: 'one of' }], { sources: ['Rigveda 2.41.16, 6.61; Puranas'] }),
  d('lakshmi', 'Lakshmi', 'लक्ष्मी', 'Goddess of fortune, wealth and well-being, who rose from the churned ocean.', [
    'Lakshmi appeared seated on a lotus when the devas and asuras churned the ocean, and chose Vishnu. She comes with him in each avatar: as Sita with Rama and as Rukmini with Krishna. She is worshipped above all on Diwali, and in eight forms as the Ashta Lakshmi.',
  ], [{ id: 'deity.vishnu', how: 'consort' }, { id: 'deity.sita', how: 'as' }, { id: 'deity.rukmini', how: 'as' }, { id: 'concept.ashta-lakshmi', how: 'forms' }, { id: 'concept.tridevi', how: 'one of' }], { alt: ['Shri', 'Mahalakshmi'], sources: ['Shri Sukta (appendix to the Rigveda); Vishnu Purana 1.9'] }),
  d('parvati', 'Parvati', 'पार्वती', 'Daughter of the mountain, Shiva\'s consort, mother of Ganesha and Kartikeya.', [
    'Parvati is the daughter of Himavan, king of the Himalaya, and Mena, and is the rebirth of Sati. By long penance she won Shiva as her husband. Gentle as Gauri and fierce as Durga and Kali, she is in Shakta belief the Great Goddess herself.',
  ], [{ id: 'deity.shiva', how: 'consort' }, { id: 'deity.sati', how: 'earlier birth' }, { id: 'deity.durga', how: 'as' }, { id: 'family.shiva', how: 'family' }], { alt: ['Uma', 'Gauri', 'Shakti'], sources: ['Kalidasa, Kumarasambhava; Shiva Purana, Rudra Samhita'] }),
  d('sati', 'Sati', 'सती', 'Daksha\'s daughter and Shiva\'s first wife, remembered at the Shakti Peethas.', [
    'Sati married Shiva against her father Daksha\'s wishes. When Daksha insulted Shiva at his great sacrifice, Sati gave up her body in the fire. Shiva\'s grief shook the worlds; the places where parts of her body fell are honoured as the Shakti Peethas. She was reborn as Parvati.',
  ], [{ id: 'deity.parvati', how: 'reborn as' }, { id: 'deity.shiva', how: 'consort' }, { id: 'deity.virabhadra', how: 'avenged by' }], { lenses: [{ lens: 'disputed', text: 'Lists of the Shakti Peethas differ (4, 18, 51 or 108), and so do the places named.', source: 'Devi Bhagavata, Kalika Purana, Tantra texts' }], sources: ['Shiva Purana; Devi Bhagavata'] }),
  d('durga', 'Durga', 'दुर्गा', 'The invincible Goddess on a lion, who defeated Mahishasura.', [
    'When the buffalo demon Mahishasura could not be beaten by any god, the gods\' combined radiance took form as Durga. Riding a lion and holding their weapons in her many arms, she fought and killed him after nine days. Navaratri and Durga Puja celebrate her victory.',
  ], [{ id: 'deity.parvati', how: 'form of' }, { id: 'deity.kali', how: 'from her' }, { id: 'concept.navadurga', how: 'nine forms' }, { id: 'scripture.devi-mahatmya', how: 'told in' }], { links: { story: 'satya.durga' }, alt: ['Mahishasuramardini', 'Devi', 'Amba'], lenses: [{ lens: 'history', text: 'Durga Puja in Kolkata is on UNESCO\'s Representative List of Intangible Cultural Heritage (2021).', source: 'UNESCO' }], sources: ['Devi Mahatmya, chapters 2 to 4'] }),
  d('kali', 'Kali', 'काली', 'The dark, fierce Goddess who destroys evil and time itself.', [
    'In the Devi Mahatmya Kali springs from Durga\'s brow to destroy the demons Chanda and Munda, which gives her the name Chamunda, and drinks the blood of Raktabija so that no new demon can grow from it. Fierce to look at, she is loved as a mother, above all in Bengal.',
  ], [{ id: 'deity.durga', how: 'from' }, { id: 'concept.mahavidya', how: 'first of' }], { links: { story: 'satya.durga' }, sources: ['Devi Mahatmya, chapters 7 to 8'] }),
  d('ganesha', 'Ganesha', 'गणेश', 'The elephant-headed remover of obstacles, worshipped first.', [
    'Son of Shiva and Parvati, Ganesha is prayed to before any new beginning. He rides a mouse, loves modakas, and is said to have written down the Mahabharata as Vyasa spoke it, breaking off a tusk to use as a pen. The stories of how he got his elephant head differ between the Puranas.',
    'Ganesha Chaturthi is his festival. Those who worship him as supreme are Ganapatyas.',
  ], [{ id: 'deity.shiva', how: 'father' }, { id: 'deity.parvati', how: 'mother' }, { id: 'deity.kartikeya', how: 'brother' }, { id: 'family.shiva', how: 'family' }, { id: 'concept.ganesha-forms', how: 'forms' }], { alt: ['Ganapati', 'Vinayaka', 'Vighneshvara'], sources: ['Shiva Purana, Rudra Samhita; Ganesha Purana; Mudgala Purana'] }),
  d('kartikeya', 'Kartikeya', 'कार्तिकेय', 'The six-faced warrior god: Skanda, Murugan, Subrahmanya.', [
    'Born to destroy the demon Taraka, whom only a son of Shiva could kill, he was raised by the six Krittika stars and so has six faces. He rides a peacock and carries the vel (spear). In Tamil Nadu he is loved as Murugan, with his consorts Valli and Devasena, and his six abodes (the Arupadai Veedu).',
  ], [{ id: 'deity.shiva', how: 'father' }, { id: 'deity.parvati', how: 'mother' }, { id: 'deity.ganesha', how: 'brother' }, { id: 'family.shiva', how: 'family' }, { id: 'scripture.skanda-purana', how: 'Purana' }], { alt: ['Skanda', 'Murugan', 'Subrahmanya', 'Shanmukha'], sources: ['Kalidasa, Kumarasambhava; Skanda Purana; Tirumurukarruppatai'] }),
  d('hanuman', 'Hanuman', 'हनुमान', 'Rama\'s devoted servant, son of the wind, strong, wise and humble.', [
    'Son of Anjana and the wind god Vayu, Hanuman met Rama in the forest and became his most devoted servant. He leapt across the ocean to find Sita in Lanka, burned the city with his tail and carried a whole mountain to bring the herb that saved Lakshmana. He is one of the chiranjivis, said to live as long as Rama\'s story is told.',
  ], [{ id: 'deity.vayu', how: 'father' }, { id: 'avatar.rama', how: 'devotee of' }, { id: 'scripture.ramayana', how: 'told in' }], { links: { story: 'treta.hanuman' }, alt: ['Anjaneya', 'Maruti', 'Bajrang Bali'], sources: ['Valmiki Ramayana, Sundara Kanda'] }),
  d('surya', 'Surya', 'सूर्य', 'The Sun god, in a chariot of seven horses.', [
    'Surya crosses the sky each day in a chariot of seven horses driven by Aruna, the dawn\'s red charioteer. His children include Yama, Yamuna, Shani, the Manu of this age and the Ashvins. Makar Sankranti and Chhath honour him. He is also the first of the nine grahas.',
  ], [{ id: 'family.surya', how: 'family' }, { id: 'deity.yama', how: 'son' }, { id: 'deity.yamuna', how: 'daughter' }], { alt: ['Aditya', 'Savitr', 'Ravi'], lenses: [{ lens: 'history', text: 'The Sun Temple at Konark, Odisha, built in the 13th century as Surya\'s chariot in stone, is a UNESCO World Heritage Site (1984).', source: 'UNESCO' }], sources: ['Rigveda 1.50; Markandeya Purana; Bhavishya Purana'] }),
  d('indra', 'Indra', 'इन्द्र', 'King of the devas, wielder of the thunderbolt, slayer of Vritra.', [
    'Indra is the most praised god of the Rigveda, with about a quarter of its hymns. He kills the serpent Vritra to free the waters, rides the white elephant Airavata and rules Svarga from his city Amaravati. In the Puranas he is often proud and humbled, as when Krishna lifts Govardhan hill.',
  ], [{ id: 'concept.dikpala', how: 'guardian of the east' }, { id: 'concept.thirtythree', how: 'among' }], { links: { story: 'dvapara.govardhan' }, alt: ['Shakra', 'Devendra', 'Purandara'], sources: ['Rigveda 1.32 (Vritra); Bhagavata Purana 10.24 to 10.25'] }),
  d('agni', 'Agni', 'अग्नि', 'Fire, the messenger who carries offerings to the gods.', [
    'Agni is the first word of the Rigveda and its second most praised god. As the sacred fire he carries offerings to the gods; as the household fire he witnesses marriages. He rides a ram.',
  ], [{ id: 'scripture.rigveda', how: 'first hymn' }, { id: 'concept.dikpala', how: 'guardian of the south-east' }], { sources: ['Rigveda 1.1'] }),
  d('vayu', 'Vayu', 'वायु', 'The wind and the breath of life, father of Hanuman and Bhima.', [
    'Vayu is the wind and, inside us, prana, the breath. He is the father of Hanuman and of the Pandava Bhima.',
  ], [{ id: 'deity.hanuman', how: 'son' }, { id: 'concept.dikpala', how: 'guardian of the north-west' }], { alt: ['Pavana', 'Marut'], sources: ['Rigveda; Mahabharata, Adi Parva'] }),
  d('varuna', 'Varuna', 'वरुण', 'Keeper of cosmic order (rita), later lord of the waters.', [
    'In the Rigveda Varuna watches over rita, the order of the universe, and sees every wrong. Later he becomes lord of the oceans and rides the makara, a sea creature.',
  ], [{ id: 'concept.dikpala', how: 'guardian of the west' }], { sources: ['Rigveda 7.86 to 7.89'] }),
  d('yama', 'Yama', 'यम', 'Lord of death and of dharma, who judges the departed.', [
    'In the Rigveda Yama is the first mortal to die, who found the path for all who follow. He rules the realm of the dead, rides a buffalo, and keeps account with his scribe Chitragupta. He teaches Nachiketa in the Katha Upanishad and is won over by Savitri in the Mahabharata. His twin sister is Yami, the river Yamuna.',
  ], [{ id: 'family.surya', how: 'son of Surya' }, { id: 'deity.yamuna', how: 'twin sister' }, { id: 'scripture.katha-upanishad', how: 'teaches in' }, { id: 'concept.dikpala', how: 'guardian of the south' }], { alt: ['Dharmaraja', 'Yamaraja'], sources: ['Rigveda 10.14; Katha Upanishad; Mahabharata, Vana Parva (Savitri)'] }),
  d('kubera', 'Kubera', 'कुबेर', 'Treasurer of the gods and king of the yakshas.', [
    'Kubera guards the riches of the earth from his city Alaka in the Himalaya. He once owned the flying chariot Pushpaka, which his half-brother Ravana took from him.',
  ], [{ id: 'concept.dikpala', how: 'guardian of the north' }], { alt: ['Vaishravana'], sources: ['Valmiki Ramayana, Uttara Kanda'] }),
  d('vishvakarma', 'Vishvakarma', 'विश्वकर्मा', 'The divine architect and craftsman.', [
    'He built the cities of the gods, Dwarka for Krishna and, in many tellings, golden Lanka. Craftspeople and workers honour him on Vishvakarma Puja.',
  ], [], { sources: ['Rigveda 10.81 to 10.82; Puranas'] }),
  d('kamadeva', 'Kamadeva', 'कामदेव', 'The god of love, with a sugarcane bow and arrows of flowers.', [
    'Sent to stir Shiva from meditation so he would marry Parvati, Kama was burned to ashes by Shiva\'s third eye, and lives on without a body (Ananga). His consort is Rati.',
  ], [{ id: 'deity.shiva', how: 'burned by' }], { alt: ['Manmatha', 'Madana', 'Ananga'], sources: ['Kalidasa, Kumarasambhava 3; Shiva Purana'] }),
  d('ganga', 'Ganga', 'गङ्गा', 'The holy river goddess, brought down from heaven by Bhagiratha.', [
    'King Bhagiratha\'s penance brought Ganga down from heaven to purify his ancestors\' ashes. Shiva caught her in his hair so her fall would not break the earth. In the Mahabharata she is the mother of Bhishma. She rides the makara.',
  ], [{ id: 'deity.shiva', how: 'held by' }], { links: { story: 'treta.ganga' }, alt: ['Bhagirathi', 'Jahnavi'], sources: ['Valmiki Ramayana, Bala Kanda (the descent of Ganga); Mahabharata, Adi Parva'] }),
  d('yamuna', 'Yamuna', 'यमुना', 'River goddess, Surya\'s daughter and Yama\'s sister, Krishna\'s river.', [
    'As Yami she is Yama\'s twin; the festival of Bhai Dooj (Yama Dwitiya) remembers her welcoming her brother. Krishna grew up on her banks and subdued the serpent Kaliya in her waters.',
  ], [{ id: 'family.surya', how: 'daughter of Surya' }, { id: 'deity.yama', how: 'twin brother' }], { links: { story: 'dvapara.kaliya' }, alt: ['Yami', 'Kalindi'], sources: ['Rigveda 10.10; Bhagavata Purana 10.16'] }),
  d('radha', 'Radha', 'राधा', 'Krishna\'s beloved in Vrindavan, the ideal of devotion.', [
    'Radha is the cowherd girl whose love for Krishna stands for the soul\'s longing for God. In the Gaudiya and other traditions she is Krishna\'s own divine energy. Radhashtami is her birthday; Barsana is her village.',
  ], [{ id: 'avatar.krishna', how: 'beloved of' }, { id: 'scripture.gita-govinda', how: 'sung in' }, { id: 'scripture.brahmavaivarta-purana', how: 'in' }], { lenses: [{ lens: 'academic', text: 'The Bhagavata Purana does not name her; she comes to the centre in later works such as the Gita Govinda and the Brahmavaivarta Purana. Traditions read her as present in the Bhagavata by implication.', source: 'Mainstream scholarship; Gaudiya Vaishnava commentators' }], sources: ['Gita Govinda; Brahmavaivarta Purana'] }),
  d('sita', 'Sita', 'सीता', 'Rama\'s wife, found in a furrow of the earth, a form of Lakshmi.', [
    'King Janaka found her as a baby in a ploughed furrow, so she is called the earth\'s daughter. She married Rama when he broke Shiva\'s bow, followed him into exile, stayed firm through captivity in Lanka, and at the end returned to the earth.',
  ], [{ id: 'avatar.rama', how: 'husband' }, { id: 'deity.lakshmi', how: 'form of' }, { id: 'deity.bhudevi', how: 'daughter of' }], { links: { story: 'treta.sita-swayamvara' }, alt: ['Janaki', 'Vaidehi', 'Maithili'], sources: ['Valmiki Ramayana'] }),
  d('rukmini', 'Rukmini', 'रुक्मिणी', 'Krishna\'s chief queen, princess of Vidarbha, a form of Lakshmi.', [
    'Rukmini wrote to Krishna asking him to save her from a marriage she did not want, and he carried her away. At Pandharpur she is worshipped as Rakhumai beside Vitthala.',
  ], [{ id: 'avatar.krishna', how: 'husband' }, { id: 'deity.lakshmi', how: 'form of' }, { id: 'deity.vitthala', how: 'as Rakhumai with' }], { sources: ['Bhagavata Purana 10.52 to 10.54'] }),
  d('bhudevi', 'Bhudevi', 'भूदेवी', 'The Earth goddess, raised from the waters by Varaha.', [
    'When the demon Hiranyaksha dragged the earth beneath the ocean, Vishnu as the boar Varaha lifted her out on his tusks. She is worshipped with Sridevi (Lakshmi) on either side of Vishnu in many South Indian temples.',
  ], [{ id: 'avatar.varaha', how: 'raised by' }, { id: 'deity.vishnu', how: 'consort' }, { id: 'deity.sita', how: 'mother of' }], { links: { story: 'satya.varaha' }, alt: ['Bhumi', 'Prithvi'], sources: ['Atharvaveda 12.1 (hymn to the Earth); Varaha Purana'] }),
  d('annapurna', 'Annapurna', 'अन्नपूर्णा', 'The Goddess who gives food, queen of Kashi.', [
    'A form of Parvati holding a pot of rice and a ladle. In a Kashi story, Shiva himself comes to her with a begging bowl. Her temple stands near Kashi Vishvanath in Varanasi.',
  ], [{ id: 'deity.parvati', how: 'form of' }], { place: { town: 'Varanasi', state: 'Uttar Pradesh', country: 'India', lat: 25.31, lng: 83.01 }, sources: ['Shankaracharya (attributed), Annapurna Stotram; Kashi tradition'] }),
  d('lalita', 'Lalita Tripurasundari', 'ललिता त्रिपुरसुन्दरी', 'The Goddess as supreme beauty, heart of Shri Vidya.', [
    'Lalita rose from a fire to defeat the demon Bhandasura. She is worshipped through the Shri Chakra (Shri Yantra) and the Lalita Sahasranama.',
  ], [{ id: 'scripture.lalita-sahasranama', how: 'thousand names' }, { id: 'concept.mahavidya', how: 'among' }], { alt: ['Shodashi', 'Kameshvari'], sources: ['Brahmanda Purana, Lalitopakhyana'] }),
  d('ayyappa', 'Ayyappa', 'अय्यप्प', 'The forest god of Sabarimala, son of Shiva and Mohini.', [
    'Born of Shiva and Vishnu as Mohini, and so called Hariharaputra, he was raised as Manikandan, prince of Pandalam, and killed the demoness Mahishi. Millions climb to his shrine at Sabarimala in Kerala each season after a 41-day vow of simple living.',
  ], [{ id: 'deity.shiva', how: 'father' }, { id: 'avatar.mohini', how: 'mother' }], {
    alt: ['Dharma Shasta', 'Manikandan', 'Hariharaputra'],
    place: { town: 'Sabarimala', state: 'Kerala', country: 'India' },
    lenses: [{ lens: 'history', text: 'Rules on the entry of women of menstruating age have been the subject of a long case in the Supreme Court of India (2018 judgment, referred to a larger bench in 2019).', source: 'Indian Young Lawyers Association v. State of Kerala, Supreme Court of India' }],
    sources: ['Kerala tradition; Bhutanatha Upakhyana'],
  }),
  d('garuda', 'Garuda', 'गरुड', 'The great eagle, Vishnu\'s vehicle, enemy of serpents.', [
    'Son of the sage Kashyapa and Vinata, Garuda stole the nectar of immortality from the gods to free his mother from slavery, and won Vishnu\'s friendship on the way. He is honoured beyond India too: Garuda is Indonesia\'s national emblem and Thailand\'s royal emblem.',
  ], [{ id: 'deity.vishnu', how: 'carries' }, { id: 'scripture.garuda-purana', how: 'Purana' }], { sources: ['Mahabharata, Adi Parva (Astika Parva)'] }),
  d('nandi', 'Nandi', 'नन्दी', 'Shiva\'s bull, gatekeeper of Kailasa.', [
    'Nandi is Shiva\'s vehicle and the chief of his attendants. In Shiva temples his image faces the shrine, gazing at the Lord. Devotees often whisper their wishes in his ear.',
  ], [{ id: 'deity.shiva', how: 'carries' }, { id: 'family.shiva', how: 'family' }], { alt: ['Nandikeshvara'], sources: ['Shiva Purana; temple tradition'] }),
  d('shesha', 'Shesha', 'शेष', 'The thousand-headed serpent on whom Vishnu rests.', [
    'Also called Ananta, "endless", Shesha holds the worlds on his hoods and is Vishnu\'s bed in the cosmic ocean. Lakshmana and Balarama are seen as his incarnations.',
  ], [{ id: 'deity.vishnu', how: 'bed of' }, { id: 'avatar.balarama', how: 'as' }], { alt: ['Adishesha', 'Ananta'], sources: ['Vishnu Purana 2.5; Mahabharata, Adi Parva'] }),
  d('ashvins', 'The Ashvins', 'अश्विनौ', 'Twin horsemen of the dawn and physicians of the gods.', [
    'They heal the sick and rescue people in trouble in many Rigveda hymns. In the Mahabharata they are the fathers of the Pandava twins Nakula and Sahadeva.',
  ], [{ id: 'family.surya', how: 'sons of Surya' }], { alt: ['Nasatyas'], sources: ['Rigveda; Mahabharata, Adi Parva'] }),
  d('ushas', 'Ushas', 'उषस्', 'The Dawn, praised in some of the Rigveda\'s most beautiful hymns.', [
    'Ushas opens the gates of the sky each morning and wakes every living thing. About twenty Rigveda hymns are hers.',
  ], [{ id: 'scripture.rigveda', how: 'hymns in' }], { sources: ['Rigveda 1.113'] }),
  {
    id: 'concept.vahana', vol: 4, type: 'concept', name: 'Vahanas, the divine vehicles', sa: 'वाहन',
    short: 'The animals and birds that carry each deity.',
    list: [
      { name: 'Garuda, the eagle', note: 'Vishnu', id: 'deity.garuda' }, { name: 'Nandi, the bull', note: 'Shiva', id: 'deity.nandi' },
      { name: 'Hamsa, the swan', note: 'Brahma and Saraswati' }, { name: 'Lion or tiger', note: 'Durga' },
      { name: 'Mouse (Mushika)', note: 'Ganesha' }, { name: 'Peacock (Paravani)', note: 'Kartikeya' },
      { name: 'Owl, or elephants', note: 'Lakshmi, by region' }, { name: 'Airavata, the white elephant', note: 'Indra' },
      { name: 'Buffalo', note: 'Yama' }, { name: 'Ram', note: 'Agni' }, { name: 'Makara', note: 'Ganga and Varuna' },
      { name: 'Seven horses', note: 'Surya' }, { name: 'Crow', note: 'Shani' },
    ],
    sources: ['Puranas and temple iconography; regional practice varies'],
  },
  {
    id: 'concept.dikpala', vol: 4, type: 'concept', name: 'The eight Dikpalas', sa: 'दिक्पाल', alt: ['Guardians of the directions', 'Ashta Dikpala'],
    short: 'Eight deities who guard the eight directions.',
    list: [
      { name: 'Indra, east', id: 'deity.indra' }, { name: 'Agni, south-east', id: 'deity.agni' },
      { name: 'Yama, south', id: 'deity.yama' }, { name: 'Nirriti, south-west' },
      { name: 'Varuna, west', id: 'deity.varuna' }, { name: 'Vayu, north-west', id: 'deity.vayu' },
      { name: 'Kubera, north', id: 'deity.kubera' }, { name: 'Ishana (Shiva), north-east', id: 'deity.shiva' },
    ],
    body: ['Temples often carve them on their ceilings or walls, and Vastu uses them to think about directions in a home.'],
    sources: ['Puranas; Vastu and Shilpa texts'],
  },
  {
    id: 'concept.thirtythree', vol: 4, type: 'concept', name: 'The thirty-three devas', sa: 'त्रयस्त्रिंशत् देवाः',
    short: 'Twelve Adityas, eleven Rudras, eight Vasus and two more.',
    body: ['Asked how many gods there are, the sage Yajnavalkya counts down from thousands to thirty-three and finally to one, Brahman. The thirty-three are the twelve Adityas (sun gods), eleven Rudras, eight Vasus (elements) and Indra and Prajapati. Later the phrase "33 koti devatas" grew into the popular idea of 330 million gods, though koti can also mean "kind".'],
    sources: ['Brihadaranyaka Upanishad 3.9.1 to 3.9.2'],
    rel: [{ id: 'scripture.brihadaranyaka-upanishad', how: 'counted in' }, { id: 'deity.indra', how: 'includes' }],
  },
  {
    id: 'family.shiva', vol: 4, type: 'concept', name: 'Shiva\'s family', alt: ['Shiva Parivar'],
    short: 'Shiva, Parvati, Ganesha, Kartikeya and Nandi on Mount Kailasa.',
    list: [
      { name: 'Shiva', id: 'deity.shiva' }, { name: 'Parvati, his consort', id: 'deity.parvati' },
      { name: 'Ganesha, their son', note: 'with Riddhi and Siddhi in some traditions', id: 'deity.ganesha' },
      { name: 'Kartikeya, their son', note: 'with Valli and Devasena', id: 'deity.kartikeya' },
      { name: 'Nandi, the bull and chief attendant', id: 'deity.nandi' },
      { name: 'Sati, Shiva\'s first wife, reborn as Parvati', id: 'deity.sati' },
    ],
    sources: ['Shiva Purana; Skanda Purana'],
  },
  {
    id: 'family.vishnu', vol: 4, type: 'concept', name: 'Vishnu\'s family', alt: ['Vaikuntha'],
    short: 'Vishnu with Lakshmi and Bhudevi, Garuda and Shesha, in Vaikuntha.',
    list: [
      { name: 'Vishnu', id: 'deity.vishnu' }, { name: 'Lakshmi (Sridevi), his consort', id: 'deity.lakshmi' },
      { name: 'Bhudevi, his consort', id: 'deity.bhudevi' }, { name: 'Brahma, born on the lotus from his navel', id: 'deity.brahma' },
      { name: 'Garuda, his vehicle', id: 'deity.garuda' }, { name: 'Shesha, his serpent bed', id: 'deity.shesha' },
    ],
    sources: ['Vishnu Purana; Pancharatra tradition'],
  },
  {
    id: 'family.brahma', vol: 4, type: 'concept', name: 'Brahma\'s family',
    short: 'Brahma, Saraswati, and the sages born from his mind.',
    body: ['Brahma\'s "mind-born sons" (manasaputras) include the Saptarishis, the sage Narada, Daksha, and the four child sages Sanaka, Sanandana, Sanatana and Sanatkumara. Lists differ between Puranas.'],
    list: [{ name: 'Brahma', id: 'deity.brahma' }, { name: 'Saraswati, his consort', id: 'deity.saraswati' }, { name: 'Narada' }, { name: 'Daksha, father of Sati' }, { name: 'The four Kumaras' }],
    sources: ['Vishnu Purana 1.7; Bhagavata Purana 3.12'],
  },
  {
    id: 'family.surya', vol: 4, type: 'concept', name: 'Surya\'s family',
    short: 'The Sun, his wives Saranyu and Chhaya, and their children.',
    body: ['Saranyu (Sanjna), daughter of Vishvakarma, could not bear Surya\'s brightness and left her shadow, Chhaya, in her place. The stories differ in detail.'],
    list: [
      { name: 'Surya', id: 'deity.surya' }, { name: 'Yama, son of Saranyu', id: 'deity.yama' },
      { name: 'Yamuna (Yami), daughter of Saranyu', id: 'deity.yamuna' }, { name: 'Vaivasvata Manu, the Manu of our age' },
      { name: 'The Ashvins', id: 'deity.ashvins' }, { name: 'Shani, son of Chhaya' },
      { name: 'Karna, son of Kunti by Surya (Mahabharata)' }, { name: 'Sugriva, the vanara king (Ramayana)' },
    ],
    sources: ['Markandeya Purana and Harivamsha (the story of Saranyu)'],
  },
];

export default entries;
