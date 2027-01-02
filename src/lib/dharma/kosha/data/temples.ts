/**
 * Gyana Kosha, volume 12: temple circuits and major temples. No timings, fees
 * or dress rules (they change; check with the temple). Map points only where
 * we are confident, at town level, and always labelled approximate; the map
 * button searches the temple's name otherwise. Official links are left out
 * until someone has checked them.
 */
import type { KoshaEntry, LensNote, Place } from '../types';

function t(slug: string, name: string, short: string, body: string, place: Place, extra: Partial<KoshaEntry> = {}): KoshaEntry {
  return { id: `temple.${slug}`, vol: 12, type: 'temple', name, short, body: [body], place: { country: 'India', ...place }, sources: ['Temple tradition'], ...extra };
}
const unesco = (text: string): LensNote => ({ lens: 'history', text, source: 'UNESCO World Heritage List' });
const JYOTI = { id: 'circuit.jyotirlinga', how: 'one of the 12 Jyotirlingas' };

const entries: KoshaEntry[] = [
  {
    id: 'circuit.jyotirlinga', vol: 12, type: 'circuit', name: 'The twelve Jyotirlingas', sa: 'द्वादश ज्योतिर्लिङ्ग', alt: ['Jyotirlinga'],
    short: 'Twelve shrines where Shiva is worshipped as a linga of light.',
    body: ['A Jyotirlinga ("linga of light") recalls the pillar of fire whose ends Brahma and Vishnu could not find. The Shiva Purana and the short hymn of the twelve Jyotirlingas name these twelve, from Somnath in the west to Rameshwaram in the south.'],
    list: [
      { name: 'Somnath', note: 'Gujarat', id: 'temple.somnath' }, { name: 'Mallikarjuna', note: 'Srisailam, Andhra Pradesh', id: 'temple.mallikarjuna' },
      { name: 'Mahakaleshwar', note: 'Ujjain, Madhya Pradesh', id: 'temple.mahakaleshwar' }, { name: 'Omkareshwar', note: 'Madhya Pradesh', id: 'temple.omkareshwar' },
      { name: 'Kedarnath', note: 'Uttarakhand', id: 'temple.kedarnath' }, { name: 'Bhimashankar', note: 'Maharashtra', id: 'temple.bhimashankar' },
      { name: 'Kashi Vishwanath', note: 'Varanasi, Uttar Pradesh', id: 'temple.kashi-vishwanath' }, { name: 'Trimbakeshwar', note: 'near Nashik, Maharashtra', id: 'temple.trimbakeshwar' },
      { name: 'Vaidyanath', note: 'Deoghar, Jharkhand', id: 'temple.vaidyanath' }, { name: 'Nageshwar', note: 'near Dwarka, Gujarat', id: 'temple.nageshwar' },
      { name: 'Rameshwaram', note: 'Tamil Nadu', id: 'temple.rameshwaram' }, { name: 'Grishneshwar', note: 'near Ellora, Maharashtra', id: 'temple.grishneshwar' },
    ],
    lenses: [{ lens: 'disputed', text: 'Three places are claimed by more than one temple: Vaidyanath (Deoghar, or Parli in Maharashtra), Nageshwar (near Dwarka, Aundha in Maharashtra, or Jageshwar in Uttarakhand) and Bhimashankar (in Maharashtra, or in Assam).', source: 'Regional traditions' }],
    sources: ['Shiva Purana, Koti Rudra Samhita; Dvadasha Jyotirlinga Stotram'],
    rel: [{ id: 'scripture.linga-purana', how: 'the pillar of light' }, { id: 'deity.shiva', how: 'of' }],
  },
  t('somnath', 'Somnath', 'The first Jyotirlinga, on the sea shore of Gujarat.', 'Tradition says Chandra, the Moon, first built it after Shiva freed him from Daksha\'s curse. Destroyed and rebuilt many times, it stands today where the Arabian Sea meets the shore at Prabhas Patan.', { town: 'Prabhas Patan, Veraval', state: 'Gujarat', lat: 20.89, lng: 70.4 }, { rel: [JYOTI, { id: 'graha.chandra', how: 'built by, in tradition' }], lenses: [{ lens: 'history', text: 'It was raided by Mahmud of Ghazni in 1026 and attacked again in later centuries. The present temple was rebuilt after Independence and opened in 1951 by President Rajendra Prasad.', source: 'Historical record; Shree Somnath Trust' }] }),
  t('mallikarjuna', 'Mallikarjuna, Srisailam', 'A Jyotirlinga and a Shakti Peetha together, in the Nallamala hills.', 'Shiva as Mallikarjuna and the Goddess as Bhramaramba are worshipped here on a hill above the Krishna river.', { town: 'Srisailam', state: 'Andhra Pradesh', lat: 16.07, lng: 78.87 }, { rel: [JYOTI] }),
  t('mahakaleshwar', 'Mahakaleshwar, Ujjain', 'Shiva as the lord of time, in the ancient city of Ujjain.', 'The linga here faces south (dakshinamukhi), and the early-morning bhasma arti is famous. Ujjain is one of the seven holy cities and hosts the Kumbh Mela.', { town: 'Ujjain', state: 'Madhya Pradesh', lat: 23.18, lng: 75.77 }, { rel: [JYOTI, { id: 'circuit.sapta-puri', how: 'in' }, { id: 'circuit.kumbh', how: 'Kumbh city' }] }),
  t('omkareshwar', 'Omkareshwar', 'A Jyotirlinga on an island shaped like Om in the Narmada.', 'The island of Mandhata in the Narmada river is said to be shaped like the sacred syllable Om.', { town: 'Omkareshwar', state: 'Madhya Pradesh', lat: 22.25, lng: 76.15 }, { rel: [JYOTI] }),
  t('kedarnath', 'Kedarnath', 'The highest Jyotirlinga, in the Garhwal Himalaya.', 'Tradition says the Pandavas sought Shiva here after the war. It opens only in the warmer months; in winter the deity is worshipped at Ukhimath. It is also one of the Chota Char Dham.', { town: 'Kedarnath', state: 'Uttarakhand', lat: 30.73, lng: 79.07 }, { rel: [JYOTI, { id: 'circuit.chota-char-dham', how: 'one of' }], lenses: [{ lens: 'history', text: 'The temple stood through the floods of June 2013, which destroyed much of the town around it.', source: 'News record; Government of Uttarakhand' }] }),
  t('bhimashankar', 'Bhimashankar', 'A Jyotirlinga in the forests of the Sahyadri hills.', 'The Bhima river rises nearby. Tradition links the shrine with Shiva\'s victory over the demon Bhima.', { town: 'Bhimashankar', state: 'Maharashtra', lat: 19.07, lng: 73.54 }, { rel: [JYOTI] }),
  t('kashi-vishwanath', 'Kashi Vishwanath', 'Shiva as lord of the universe, in Varanasi, the oldest holy city.', 'Kashi is held to be Shiva\'s own city, where dying brings liberation. The Vishwanath temple stands near the Ganga, with the goddess Annapurna close by and Kala Bhairava as guardian of the city.', { town: 'Varanasi', state: 'Uttar Pradesh', lat: 25.31, lng: 83.01 }, { rel: [JYOTI, { id: 'deity.annapurna', how: 'nearby' }, { id: 'deity.bhairava', how: 'guardian' }, { id: 'circuit.sapta-puri', how: 'in' }], lenses: [{ lens: 'history', text: 'The present temple was built by Queen Ahilyabai Holkar in 1780 after the earlier one was destroyed; Maharaja Ranjit Singh later gave gold for its spire.', source: 'Historical record' }] }),
  t('trimbakeshwar', 'Trimbakeshwar', 'A Jyotirlinga near the source of the Godavari.', 'The linga here has three faces, for Brahma, Vishnu and Shiva. Nearby Nashik hosts the Kumbh Mela.', { town: 'Trimbak, near Nashik', state: 'Maharashtra', lat: 19.93, lng: 73.53 }, { rel: [JYOTI, { id: 'circuit.kumbh', how: 'near' }] }),
  t('vaidyanath', 'Vaidyanath, Deoghar', 'Shiva as the divine healer.', 'Tradition says Ravana carried a linga from Kailasa and was tricked into setting it down here. In the month of Shravan, pilgrims (kanwariyas) carry Ganga water here on foot.', { town: 'Deoghar', state: 'Jharkhand', lat: 24.49, lng: 86.7 }, { alt: ['Baidyanath'], rel: [JYOTI] }),
  t('nageshwar', 'Nageshwar', 'Shiva as lord of serpents, near Dwarka.', 'The Shiva Purana tells of a devotee, Supriya, whom Shiva saved from a demon here.', { town: 'near Dwarka', state: 'Gujarat', lat: 22.34, lng: 69.09 }, { rel: [JYOTI] }),
  t('rameshwaram', 'Rameshwaram', 'Where Rama worshipped Shiva before crossing to Lanka; a Jyotirlinga and a Char Dham.', 'Tradition says Rama, with Sita, worshipped a linga of sand here. The temple is known for its long pillared corridors and its 22 holy wells.', { town: 'Rameswaram', state: 'Tamil Nadu', lat: 9.29, lng: 79.32 }, { links: { story: 'treta.setu' }, rel: [JYOTI, { id: 'circuit.char-dham', how: 'one of' }, { id: 'avatar.rama', how: 'worshipped here' }] }),
  t('grishneshwar', 'Grishneshwar', 'The last of the Jyotirlingas, beside the Ellora caves.', 'The Shiva Purana tells of the devotee Ghushma, whose son Shiva brought back to life here.', { town: 'Verul, near Ellora', state: 'Maharashtra', lat: 20.02, lng: 75.17 }, { rel: [JYOTI], lenses: [unesco('The neighbouring Ellora Caves, with the great Kailasa temple cut from the rock, are a UNESCO World Heritage Site (1983).')] }),
  {
    id: 'circuit.char-dham', vol: 12, type: 'circuit', name: 'Char Dham', sa: 'चार धाम', alt: ['Four abodes'],
    short: 'Four holy abodes at the four corners of India.',
    body: ['Tradition links this circuit with Adi Shankaracharya: Badrinath in the north, Dwarka in the west, Puri in the east and Rameshwaram in the south. Three are Vishnu\'s and one is Shiva\'s.'],
    list: [
      { name: 'Badrinath', note: 'north', id: 'temple.badrinath' }, { name: 'Dwarka', note: 'west', id: 'temple.dwarkadhish' },
      { name: 'Puri', note: 'east', id: 'deity.jagannath' }, { name: 'Rameshwaram', note: 'south', id: 'temple.rameshwaram' },
    ],
    sources: ['Advaita tradition'],
    rel: [{ id: 'circuit.chota-char-dham', how: 'not the same as' }],
  },
  {
    id: 'circuit.chota-char-dham', vol: 12, type: 'circuit', name: 'Chota Char Dham', alt: ['Char Dham of Uttarakhand'],
    short: 'Four Himalayan shrines in Uttarakhand, open only in the warmer months.',
    list: [
      { name: 'Yamunotri', note: 'source of the Yamuna', id: 'temple.yamunotri' }, { name: 'Gangotri', note: 'source of the Ganga', id: 'temple.gangotri' },
      { name: 'Kedarnath', note: 'Shiva', id: 'temple.kedarnath' }, { name: 'Badrinath', note: 'Vishnu', id: 'temple.badrinath' },
    ],
    lenses: [{ lens: 'devotional', text: 'Registration, opening dates and road conditions change every year; check with the Uttarakhand government before you go.', source: 'Skrim' }],
    sources: ['Uttarakhand tradition'],
  },
  t('badrinath', 'Badrinath', 'Vishnu as Badri Narayana, in the Himalaya; a Char Dham and a Divya Desam.', 'Here Nara and Narayana did their penance. Adi Shankaracharya is said to have re-established the worship, and the chief priest (Rawal) still comes from Kerala. It opens only in the warmer months.', { town: 'Badrinath', state: 'Uttarakhand', lat: 30.74, lng: 79.49 }, { rel: [{ id: 'circuit.char-dham', how: 'one of' }, { id: 'circuit.chota-char-dham', how: 'one of' }, { id: 'avatar.nara-narayana', how: 'penance of' }] }),
  t('dwarkadhish', 'Dwarkadhish, Dwarka', 'Krishna as king of Dwarka, on the Gujarat coast.', 'Dwarka was Krishna\'s city, said to have sunk beneath the sea after he left the world. It is a Char Dham, one of the seven holy cities and a Divya Desam.', { town: 'Dwarka', state: 'Gujarat', lat: 22.24, lng: 68.97 }, { links: { story: 'dvapara.departure' }, rel: [{ id: 'circuit.char-dham', how: 'one of' }, { id: 'circuit.sapta-puri', how: 'in' }, { id: 'avatar.krishna', how: 'king here' }] }),
  t('yamunotri', 'Yamunotri', 'The shrine of the goddess Yamuna, near the river\'s source.', 'Pilgrims cook rice in the hot springs beside the temple as an offering.', { town: 'Yamunotri', state: 'Uttarakhand', lat: 31.01, lng: 78.46 }, { rel: [{ id: 'deity.yamuna', how: 'of' }, { id: 'circuit.chota-char-dham', how: 'one of' }] }),
  t('gangotri', 'Gangotri', 'The shrine of the goddess Ganga, where Bhagiratha is said to have prayed.', 'The river\'s glacier source, Gaumukh, lies about 18 km further up.', { town: 'Gangotri', state: 'Uttarakhand', lat: 30.99, lng: 78.94 }, { links: { story: 'treta.ganga' }, rel: [{ id: 'deity.ganga', how: 'of' }, { id: 'circuit.chota-char-dham', how: 'one of' }] }),
  {
    id: 'circuit.pancha-bhoota', vol: 12, type: 'circuit', name: 'Pancha Bhoota Sthalas', alt: ['Five element temples'],
    short: 'Five South Indian Shiva temples, one for each element.',
    list: [
      { name: 'Earth: Ekambareswarar, Kanchipuram', id: 'temple.ekambareswarar' },
      { name: 'Water: Jambukeswarar, Thiruvanaikaval', id: 'temple.jambukeswarar' },
      { name: 'Fire: Arunachaleswarar, Tiruvannamalai', id: 'temple.arunachaleswarar' },
      { name: 'Air: Srikalahasti', id: 'temple.srikalahasti' },
      { name: 'Space: Nataraja, Chidambaram', id: 'deity.nataraja' },
    ],
    sources: ['Tamil Shaiva tradition'],
    rel: [{ id: 'deity.shiva', how: 'of' }],
  },
  t('ekambareswarar', 'Ekambareswarar, Kanchipuram', 'Shiva as the earth linga, under an ancient mango tree.', 'Parvati is said to have made a linga of sand under a mango tree here and held it through a flood.', { town: 'Kanchipuram', state: 'Tamil Nadu', lat: 12.85, lng: 79.7 }, { rel: [{ id: 'circuit.pancha-bhoota', how: 'earth' }, { id: 'circuit.sapta-puri', how: 'in' }] }),
  t('jambukeswarar', 'Jambukeswarar, Thiruvanaikaval', 'Shiva as the water linga, near Srirangam.', 'Water seeps up around the linga in the inner shrine.', { town: 'Thiruvanaikaval, Tiruchirappalli', state: 'Tamil Nadu', lat: 10.85, lng: 78.71 }, { rel: [{ id: 'circuit.pancha-bhoota', how: 'water' }] }),
  t('arunachaleswarar', 'Arunachaleswarar, Tiruvannamalai', 'Shiva as the fire linga, and the holy hill Arunachala.', 'The hill itself is worshipped as Shiva. On Karthigai Deepam a great flame is lit on its top, and pilgrims walk around it on full-moon nights. Ramana Maharshi lived here.', { town: 'Tiruvannamalai', state: 'Tamil Nadu', lat: 12.23, lng: 79.07 }, { rel: [{ id: 'circuit.pancha-bhoota', how: 'fire' }, { id: 'scripture.linga-purana', how: 'the pillar of fire' }] }),
  t('srikalahasti', 'Srikalahasti', 'Shiva as the air linga, where a lamp flickers with no breeze.', 'Named after a spider (sri), a snake (kala) and an elephant (hasti) who worshipped Shiva here. It is also linked with the hunter-saint Kannappa.', { town: 'Srikalahasti', state: 'Andhra Pradesh', lat: 13.75, lng: 79.7 }, { links: { story: 'kali.kannappa' }, rel: [{ id: 'circuit.pancha-bhoota', how: 'air' }, { id: 'circuit.navagraha-sthalas', how: 'see also (Rahu and Ketu worship)' }] }),
  {
    id: 'circuit.ashta-vinayaka', vol: 12, type: 'circuit', name: 'Ashta Vinayaka', sa: 'अष्टविनायक',
    short: 'Eight Ganesha temples around Pune, each with a self-formed image.',
    list: [
      { name: 'Mayureshwar', note: 'Morgaon (usually visited first and last)' }, { name: 'Siddhivinayak', note: 'Siddhatek' },
      { name: 'Ballaleshwar', note: 'Pali' }, { name: 'Varadavinayak', note: 'Mahad' }, { name: 'Chintamani', note: 'Theur' },
      { name: 'Girijatmaj', note: 'Lenyadri, in a Buddhist rock cave' }, { name: 'Vighneshwar', note: 'Ozar' }, { name: 'Mahaganapati', note: 'Ranjangaon' },
    ],
    place: { state: 'Maharashtra', country: 'India' },
    sources: ['Maharashtra Ganapatya tradition; Mudgala and Ganesha Puranas'],
    rel: [{ id: 'deity.ganesha', how: 'of' }, { id: 'concept.ganesha-forms', how: 'see also' }],
  },
  {
    id: 'circuit.arupadai-veedu', vol: 12, type: 'circuit', name: 'Arupadai Veedu', alt: ['Six abodes of Murugan'],
    short: 'Six holy abodes of Murugan in Tamil Nadu.',
    list: [
      { name: 'Thiruparankundram', note: 'near Madurai, where he married Devasena' }, { name: 'Tiruchendur', note: 'on the sea shore, where he defeated Surapadman' },
      { name: 'Palani', note: 'the hill where he stands as a renunciant' }, { name: 'Swamimalai', note: 'where he taught his father the meaning of Om' },
      { name: 'Tiruttani', note: 'where he married Valli' }, { name: 'Pazhamudircholai', note: 'in the Alagar hills near Madurai' },
    ],
    place: { state: 'Tamil Nadu', country: 'India' },
    sources: ['Nakkirar, Tirumurukarruppatai; Tamil tradition'],
    rel: [{ id: 'deity.kartikeya', how: 'of' }],
  },
  {
    id: 'circuit.sapta-puri', vol: 12, type: 'circuit', name: 'Sapta Puri', sa: 'सप्तपुरी', alt: ['Seven holy cities'],
    short: 'Seven cities said to grant liberation.',
    list: [
      { name: 'Ayodhya', note: 'Rama' }, { name: 'Mathura', note: 'Krishna\'s birthplace' }, { name: 'Haridwar (Maya)' },
      { name: 'Varanasi (Kashi)', id: 'temple.kashi-vishwanath' }, { name: 'Kanchipuram', id: 'temple.ekambareswarar' },
      { name: 'Ujjain (Avantika)', id: 'temple.mahakaleshwar' }, { name: 'Dwarka', id: 'temple.dwarkadhish' },
    ],
    sources: ['A verse found in the Garuda Purana and other texts'],
  },
  {
    id: 'circuit.kumbh', vol: 12, type: 'circuit', name: 'Kumbh Mela', sa: 'कुम्भ मेला',
    short: 'The largest gathering of pilgrims on earth, in four river cities.',
    body: ['Tradition says drops of the nectar of immortality fell at four places when it was carried away after the churning of the ocean. The Kumbh Mela moves between them on a cycle fixed by the positions of Jupiter, the Sun and the Moon, and pilgrims bathe in the rivers at the most auspicious times.'],
    list: [{ name: 'Prayagraj', note: 'where the Ganga, Yamuna and the unseen Sarasvati meet' }, { name: 'Haridwar', note: 'Ganga' }, { name: 'Ujjain', note: 'Shipra', id: 'temple.mahakaleshwar' }, { name: 'Nashik', note: 'Godavari', id: 'temple.trimbakeshwar' }],
    lenses: [unesco('The Kumbh Mela is on UNESCO\'s Representative List of the Intangible Cultural Heritage of Humanity (2017).')],
    links: { story: 'satya.kurma' },
    sources: ['Tradition; UNESCO'],
    rel: [{ id: 'avatar.kurma', how: 'the churning' }],
  },
  {
    id: 'circuit.shakti-peetha', vol: 12, type: 'circuit', name: 'Shakti Peethas', sa: 'शक्तिपीठ',
    short: 'Shrines of the Goddess where parts of Sati\'s body are said to have fallen.',
    body: ['After Sati gave up her body at Daksha\'s sacrifice, Shiva carried it in grief, and the places where it fell became seats of the Goddess, each with a Bhairava as guardian. They stretch from Hinglaj in Pakistan to Kamakhya in Assam, and into Nepal, Bangladesh and Sri Lanka.'],
    list: [{ name: 'Kamakhya, Guwahati', id: 'temple.kamakhya' }, { name: 'Kalighat, Kolkata' }, { name: 'Jwalamukhi, Himachal Pradesh' }, { name: 'Hinglaj, Balochistan, Pakistan' }, { name: 'Bhramaramba, Srisailam', id: 'temple.mallikarjuna' }],
    lenses: [{ lens: 'disputed', text: 'The count is given as 4, 18, 51, 52 or 108, and the lists name different places.', source: 'Devi Bhagavata; Kalika Purana; Tantrachudamani' }],
    sources: ['Devi Bhagavata; Kalika Purana'],
    rel: [{ id: 'deity.sati', how: 'of' }],
  },
  t('kamakhya', 'Kamakhya, Guwahati', 'A great Shakti Peetha on Nilachal hill above the Brahmaputra.', 'There is no image in the inner shrine; the Goddess is worshipped as a natural rock cleft with a spring. The Ambubachi Mela each June draws huge crowds.', { town: 'Guwahati', state: 'Assam', lat: 26.17, lng: 91.71 }, { rel: [{ id: 'circuit.shakti-peetha', how: 'one of' }], sources: ['Kalika Purana; Yogini Tantra'] }),
  t('meenakshi', 'Meenakshi Amman, Madurai', 'The Goddess Meenakshi and Shiva as Sundareshwarar, in the heart of Madurai.', 'Meenakshi, a warrior princess of Madurai, married Shiva, and their wedding is celebrated each year in the Chithirai festival. The temple\'s towering gopurams are covered in thousands of painted figures.', { town: 'Madurai', state: 'Tamil Nadu', lat: 9.92, lng: 78.12 }, { rel: [{ id: 'deity.parvati', how: 'form of' }], lenses: [{ lens: 'history', text: 'Much of the present temple was built under the Nayak rulers in the 16th and 17th centuries.', source: 'Historical record' }] }),
  t('brihadeeswarar', 'Brihadeeswarar, Thanjavur', 'The great Chola temple of Shiva, built by Rajaraja I.', 'Its tower rises about 66 metres, and its huge Nandi is carved from a single stone.', { town: 'Thanjavur', state: 'Tamil Nadu', lat: 10.78, lng: 79.13 }, { period: 'Completed about 1010 CE (inscriptions)', lenses: [unesco('One of the Great Living Chola Temples, a UNESCO World Heritage Site (1987).')], rel: [{ id: 'deity.nandi', how: 'great Nandi' }] }),
  t('konark', 'Sun Temple, Konark', 'Surya\'s chariot in stone, on the Odisha coast.', 'Built as a giant chariot with 24 carved wheels and seven horses. It is no longer a place of worship.', { town: 'Konark', state: 'Odisha', lat: 19.89, lng: 86.09 }, { period: '13th century CE', lenses: [unesco('A UNESCO World Heritage Site (1984).')], rel: [{ id: 'deity.surya', how: 'of' }] }),
  t('khajuraho', 'Khajuraho temples', 'Temples of the Chandela kings, famous for their carvings.', 'Of about 85 temples, some 25 survive, to Shiva, Vishnu, the Devi and the Jain tirthankaras. The Kandariya Mahadeva is the largest.', { town: 'Khajuraho', state: 'Madhya Pradesh', lat: 24.85, lng: 79.92 }, { period: 'About 950 to 1050 CE', lenses: [unesco('A UNESCO World Heritage Site (1986).')] }),
  t('vaishno-devi', 'Vaishno Devi', 'A cave shrine of the Goddess in the Trikuta hills of Jammu.', 'The Goddess is worshipped as three natural rock forms (pindis), for Mahakali, Mahalakshmi and Mahasarasvati. Pilgrims climb about 12 km from Katra.', { town: 'Katra', state: 'Jammu and Kashmir', lat: 33.03, lng: 74.95 }, { rel: [{ id: 'concept.tridevi', how: 'three forms' }] }),
  t('pashupatinath', 'Pashupatinath, Kathmandu', 'Shiva as lord of all beings, on the Bagmati river in Nepal.', 'Nepal\'s most sacred Hindu temple.', { town: 'Kathmandu', country: 'Nepal', lat: 27.71, lng: 85.35 }, { lenses: [unesco('Part of the Kathmandu Valley World Heritage Site (1979).')], rel: [{ id: 'concept.shiva-forms', how: 'Pashupati' }] }),
  t('angkor-wat', 'Angkor Wat', 'A vast temple built for Vishnu by the Khmer king Suryavarman II.', 'Later it became a Buddhist temple. Its walls carry long carvings of the churning of the ocean and of the Ramayana and Mahabharata.', { town: 'Siem Reap', country: 'Cambodia', lat: 13.41, lng: 103.87 }, { period: 'Early 12th century CE', lenses: [unesco('Part of the Angkor World Heritage Site (1992).')], rel: [{ id: 'deity.vishnu', how: 'built for' }] }),
  t('prambanan', 'Prambanan', 'A great Trimurti temple complex in Java.', 'Its three main shrines are for Shiva, Vishnu and Brahma, with Ramayana reliefs around the main temple.', { town: 'near Yogyakarta', country: 'Indonesia', lat: -7.75, lng: 110.49 }, { period: '9th century CE', lenses: [unesco('A UNESCO World Heritage Site (1991).')], rel: [{ id: 'concept.trimurti', how: 'of' }] }),
];

export default entries;
