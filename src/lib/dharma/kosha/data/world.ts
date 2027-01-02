/**
 * Gyana Kosha, volumes 9, 10, 11 and 13: the royal lines and the people of
 * the epics, the other beings of the Puranas, the sacred rivers, mountains
 * and places, and the great events. As the texts tell them, in our own words.
 */
import type { KoshaEntry, Relation } from '../types';

function p(slug: string, name: string, sa: string, short: string, body: string, rel: Relation[] = [], extra: Partial<KoshaEntry> = {}): KoshaEntry {
  return { id: `person.${slug}`, vol: 9, type: 'person', name, sa, short, body: [body], rel, ...extra };
}
function b(slug: string, name: string, sa: string, short: string, body: string, rel: Relation[] = [], extra: Partial<KoshaEntry> = {}): KoshaEntry {
  return { id: `being.${slug}`, vol: 10, type: 'being', name, sa, short, body: [body], rel: [{ id: 'concept.beings', how: 'among' }, ...rel], ...extra };
}
function pl(slug: string, name: string, sa: string, short: string, body: string, rel: Relation[] = [], extra: Partial<KoshaEntry> = {}): KoshaEntry {
  return { id: `place.${slug}`, vol: 11, type: 'place', name, sa, short, body: [body], rel, ...extra };
}
function ev(slug: string, name: string, sa: string, short: string, body: string, story: string, rel: Relation[] = [], extra: Partial<KoshaEntry> = {}): KoshaEntry {
  return { id: `event.${slug}`, vol: 13, type: 'event', name, sa, short, body: [body], ...(story ? { links: { story } } : {}), rel, ...extra };
}

const entries: KoshaEntry[] = [
  // ---- Volume 9: royal lines
  {
    id: 'dynasty.surya', vol: 9, type: 'dynasty', name: 'The Solar line (Suryavamsha)', sa: 'सूर्यवंश', alt: ['Ikshvaku dynasty', 'Raghuvamsha'],
    short: 'Kings descended from the Sun through Manu and Ikshvaku, ruling from Ayodhya; Rama\'s line.',
    body: ['The Puranas trace it from Surya to Vaivasvata Manu and his son Ikshvaku, king of Ayodhya. Kalidasa\'s Raghuvamsha tells the story of its kings. Vasishtha was the family guru.'],
    list: [
      { name: 'Ikshvaku', note: 'first king of Ayodhya' }, { name: 'Mandhata', note: 'a great conqueror' },
      { name: 'Harishchandra', note: 'who never broke his word', id: 'person.harishchandra' }, { name: 'Sagara', note: 'whose sons dug the ocean' },
      { name: 'Bhagiratha', note: 'who brought the Ganga down', id: 'person.bhagiratha' }, { name: 'Dilipa' }, { name: 'Raghu', note: 'after whom the line is called Raghuvamsha' },
      { name: 'Aja' }, { name: 'Dasharatha', note: 'Rama\'s father' }, { name: 'Rama', id: 'avatar.rama' }, { name: 'Lava and Kusha', note: 'Rama\'s sons' },
    ],
    lenses: [{ lens: 'disputed', text: 'The Puranas and the Ramayana give different and sometimes contradictory lists of these kings.', source: 'Compare Vishnu Purana 4.2 to 4.4 and Valmiki Ramayana, Bala Kanda 70' }],
    sources: ['Vishnu Purana 4.2 to 4.4; Kalidasa, Raghuvamsha'],
    rel: [{ id: 'family.surya', how: 'from' }, { id: 'sage.vasishtha', how: 'guru' }, { id: 'dynasty.chandra', how: 'see also' }],
  },
  {
    id: 'dynasty.chandra', vol: 9, type: 'dynasty', name: 'The Lunar line (Chandravamsha)', sa: 'चन्द्रवंश', alt: ['Somavamsha'],
    short: 'Kings descended from the Moon, through Budha and Pururavas; the line of the Yadavas and the Kurus.',
    list: [
      { name: 'Chandra (Soma)', id: 'graha.chandra' }, { name: 'Budha', id: 'graha.budha' }, { name: 'Pururavas', note: 'who loved the apsara Urvashi' },
      { name: 'Nahusha', note: 'who became king of heaven for a while' }, { name: 'Yayati', id: 'person.yayati' },
      { name: 'Yadu', note: 'founder of the Yadavas', id: 'dynasty.yadava' }, { name: 'Puru', note: 'ancestor of Bharata and the Kurus' },
      { name: 'Bharata', id: 'person.bharata' }, { name: 'Kuru', id: 'dynasty.kuru' },
    ],
    sources: ['Vishnu Purana 4.6 to 4.20; Mahabharata, Adi Parva'],
    rel: [{ id: 'dynasty.surya', how: 'see also' }],
  },
  {
    id: 'dynasty.yadava', vol: 9, type: 'dynasty', name: 'The Yadavas', sa: 'यादव', alt: ['Vrishnis', 'Yadu dynasty'],
    short: 'The descendants of Yadu: Krishna and Balarama\'s clan, at Mathura and Dwarka.',
    body: ['Yayati\'s curse meant Yadu\'s line would not hold the imperial throne. Its branches included the Vrishnis, into which Krishna was born. After Krishna left, the Yadavas destroyed one another in a quarrel, and Dwarka sank into the sea.'],
    sources: ['Harivamsha; Bhagavata Purana 9.23 to 9.24; Mahabharata, Mausala Parva'],
    links: { story: 'dvapara.departure' },
    rel: [{ id: 'avatar.krishna', how: 'born in' }, { id: 'avatar.balarama', how: 'born in' }, { id: 'dynasty.chandra', how: 'branch of' }],
  },
  {
    id: 'dynasty.kuru', vol: 9, type: 'dynasty', name: 'The Kurus', sa: 'कुरु', alt: ['Kuru dynasty', 'Kauravas and Pandavas'],
    short: 'The royal house of Hastinapura, whose family war is the Mahabharata.',
    list: [
      { name: 'Shantanu', note: 'married Ganga, then Satyavati' }, { name: 'Bhishma', note: 'son of Shantanu and Ganga', id: 'person.bhishma' },
      { name: 'Vichitravirya', note: 'son of Shantanu and Satyavati' }, { name: 'Dhritarashtra', note: 'the blind king, father of the hundred Kauravas' },
      { name: 'Pandu', note: 'father of the five Pandavas', id: 'concept.pandavas' }, { name: 'Duryodhana', note: 'eldest Kaurava' },
      { name: 'Abhimanyu', note: 'Arjuna\'s son' }, { name: 'Parikshit', note: 'Abhimanyu\'s son, who heard the Bhagavata' },
      { name: 'Janamejaya', note: 'Parikshit\'s son, who heard the Mahabharata' },
    ],
    lenses: [{ lens: 'academic', text: 'Historians identify the Kurus as a real early Vedic people and kingdom in the upper Ganga and Yamuna region, around 1200 to 500 BCE.', source: 'Witzel, "Early Sanskritization" (1995)' }],
    sources: ['Mahabharata, Adi Parva'],
    links: { story: 'dvapara.pandavas' },
    rel: [{ id: 'scripture.mahabharata', how: 'told in' }, { id: 'dynasty.chandra', how: 'branch of' }, { id: 'place.kurukshetra', how: 'battlefield' }],
  },
  {
    id: 'concept.pandavas', vol: 9, type: 'concept', name: 'The five Pandavas', sa: 'पाण्डव',
    short: 'Yudhishthira, Bhima, Arjuna, Nakula and Sahadeva, and their wife Draupadi.',
    list: [
      { name: 'Yudhishthira', note: 'son of Dharma (Yama); never lied' }, { name: 'Bhima', note: 'son of Vayu; strongest of all', id: 'deity.vayu' },
      { name: 'Arjuna', note: 'son of Indra; the archer who heard the Gita', id: 'scripture.bhagavad-gita' },
      { name: 'Nakula', note: 'son of the Ashvins', id: 'deity.ashvins' }, { name: 'Sahadeva', note: 'son of the Ashvins; the wise one' },
      { name: 'Draupadi', note: 'their shared wife, born from fire', id: 'person.draupadi' }, { name: 'Kunti and Madri', note: 'their mothers' },
      { name: 'Karna', note: 'Kunti\'s firstborn by Surya, raised apart', id: 'person.karna' },
    ],
    sources: ['Mahabharata, Adi Parva'],
    links: { story: 'dvapara.pandavas' },
    rel: [{ id: 'dynasty.kuru', how: 'of' }],
  },
  p('bhishma', 'Bhishma', 'भीष्म', 'The grandsire who gave up the throne and marriage for his father.', 'Son of Shantanu and Ganga, he vowed never to marry or rule so that his father could marry Satyavati, and was granted the power to choose the hour of his death. He fought for the Kauravas, lay on a bed of arrows, and taught Yudhishthira on dharma before he died.', [{ id: 'dynasty.kuru', how: 'of' }, { id: 'deity.ganga', how: 'mother' }, { id: 'scripture.vishnu-sahasranama', how: 'taught' }], { alt: ['Devavrata', 'Pitamaha'], sources: ['Mahabharata, Adi, Bhishma and Shanti Parvas'] }),
  p('karna', 'Karna', 'कर्ण', 'Kunti\'s secret firstborn, son of Surya, the great and generous warrior.', 'Born before Kunti\'s marriage and set adrift, he was raised by a charioteer\'s family and mocked for it. Loyal to Duryodhana, who befriended him, he fought against his own brothers, and was famous for never refusing anyone who asked for a gift.', [{ id: 'concept.pandavas', how: 'brother of' }, { id: 'family.surya', how: 'son of Surya' }], { sources: ['Mahabharata, Adi and Karna Parvas'] }),
  p('draupadi', 'Draupadi', 'द्रौपदी', 'Born from a sacrificial fire, wife of the five Pandavas.', 'Insulted in the Kuru court after Yudhishthira lost her at dice, she called on Krishna, and her sari became endless. Her humiliation is one of the causes of the war.', [{ id: 'concept.pandavas', how: 'wife of' }, { id: 'avatar.krishna', how: 'saved by' }], { alt: ['Panchali', 'Krishnaa'], links: { story: 'dvapara.dice' }, sources: ['Mahabharata, Sabha Parva'] }),
  p('harishchandra', 'Harishchandra', 'हरिश्चन्द्र', 'The king who lost everything rather than break his word.', 'To keep a promise to Vishvamitra he gave up his kingdom, sold his wife and son, and worked at a cremation ground, until the gods restored all he had lost.', [{ id: 'dynasty.surya', how: 'of' }, { id: 'sage.vishvamitra', how: 'tested by' }], { sources: ['Markandeya Purana 7 to 8; Devi Bhagavata'] }),
  p('bhagiratha', 'Bhagiratha', 'भगीरथ', 'The king whose penance brought the Ganga down to earth.', 'His ancestors, the sons of Sagara, had been burned to ashes by the sage Kapila. Only the Ganga could free them, and Bhagiratha\'s long penance brought her down. A "Bhagiratha effort" still means an enormous one.', [{ id: 'dynasty.surya', how: 'of' }, { id: 'deity.ganga', how: 'brought down' }], { links: { story: 'treta.ganga' }, sources: ['Valmiki Ramayana, Bala Kanda; Bhagavata Purana 9.9'] }),
  p('yayati', 'Yayati', 'ययाति', 'A king of the lunar line who borrowed his son\'s youth.', 'Cursed with old age by Shukracharya, he asked his sons for their youth; only the youngest, Puru, agreed. After a thousand years he gave it back, saying desire is never satisfied by enjoyment, as fire only grows with ghee.', [{ id: 'dynasty.chandra', how: 'of' }, { id: 'graha.shukra', how: 'cursed by' }], { sources: ['Mahabharata, Adi Parva; Bhagavata Purana 9.18 to 9.19'] }),
  p('bharata', 'Bharata', 'भरत', 'Son of Dushyanta and Shakuntala, after whom Bharat is said to be named.', 'Raised in the sage Kanva\'s forest, he played with lion cubs as a child and grew into a great king. Tradition names the land Bharatavarsha after him, though the Puranas also name another Bharata, son of Rishabha.', [{ id: 'dynasty.chandra', how: 'of' }, { id: 'concept.jambudvipa', how: 'Bharatavarsha' }], { lenses: [{ lens: 'history', text: 'The Constitution of India begins: "India, that is Bharat, shall be a Union of States."', source: 'Constitution of India, Article 1' }], sources: ['Mahabharata, Adi Parva (Shakuntala); Kalidasa, Abhijnanashakuntalam; Bhagavata Purana 5.4'] }),
  p('janaka', 'Janaka', 'जनक', 'The philosopher-king of Videha, Sita\'s father.', 'Known for being wise and detached while ruling, he hosted Yajnavalkya\'s great debate and found Sita in a furrow. The Gita names him as one who reached perfection through action.', [{ id: 'deity.sita', how: 'father of' }, { id: 'sage.yajnavalkya', how: 'court of' }], { links: { gita: '3.20' }, sources: ['Brihadaranyaka Upanishad 3 to 4; Valmiki Ramayana; Bhagavad Gita 3.20'] }),
  p('ravana', 'Ravana', 'रावण', 'The ten-headed king of Lanka, scholar and devotee of Shiva, who carried off Sita.', 'Son of the sage Vishrava, he won great boons by penance, ruled golden Lanka and was a master of the Vedas and music. His pride and his taking of Sita led to his death at Rama\'s hands. Some communities honour him as a learned king.', [{ id: 'avatar.rama', how: 'killed by' }, { id: 'being.rakshasa', how: 'king of the' }, { id: 'deity.kubera', how: 'half-brother' }], { links: { story: 'treta.war' }, sources: ['Valmiki Ramayana, Aranya, Yuddha and Uttara Kandas'] }),

  // ---- Volume 10: other beings
  {
    id: 'concept.beings', vol: 10, type: 'concept', name: 'Beings of the Puranas', alt: ['Devas and asuras', 'Celestial beings'],
    short: 'Devas, asuras, rakshasas, nagas, yakshas, gandharvas, apsaras, vanaras and more.',
    body: ['The Puranas fill the worlds with many kinds of beings. None is simply good or evil by birth: there are righteous asuras like Prahlada and Bali, a righteous rakshasa in Vibhishana, and proud devas humbled by their faults.'],
    list: [
      { name: 'Asuras', id: 'being.asura' }, { name: 'Rakshasas', id: 'being.rakshasa' }, { name: 'Nagas', id: 'being.naga' },
      { name: 'Yakshas', id: 'being.yaksha' }, { name: 'Gandharvas', id: 'being.gandharva' }, { name: 'Apsaras', id: 'being.apsara' },
      { name: 'Vanaras', id: 'being.vanara' }, { name: 'Kinnaras and Vidyadharas', id: 'being.kinnara' },
    ],
    sources: ['Vishnu Purana 1.5 and 1.21; Bhagavata Purana'],
  },
  b('asura', 'Asuras', 'असुर', 'Powerful rivals of the devas, children of Diti and Danu.', 'Daityas and danavas fight the devas for the three worlds, as when Hiranyakashipu or Mahishasura rose. In the Rigveda "asura" first means a mighty lord and is even used of Varuna; only later does it come to mean the gods\' enemies.', [{ id: 'avatar.narasimha', how: 'Hiranyakashipu' }, { id: 'deity.durga', how: 'Mahishasura' }, { id: 'avatar.vamana', how: 'Bali' }, { id: 'graha.shukra', how: 'guru' }], { sources: ['Rigveda; Vishnu Purana 1.15'] }),
  b('rakshasa', 'Rakshasas', 'राक्षस', 'Shape-shifting night beings, led in the Ramayana by Ravana.', 'Rakshasas can change form and are often fierce. Yet Ravana\'s brother Vibhishana sided with Rama for the sake of dharma, and Bhima\'s rakshasa wife Hidimbi and son Ghatotkacha fought for the Pandavas.', [{ id: 'person.ravana', how: 'king' }], { sources: ['Valmiki Ramayana; Mahabharata'] }),
  b('naga', 'Nagas', 'नाग', 'Serpent beings of the underworld, guardians of waters and treasure.', 'Children of Kashyapa and Kadru, their kings include Shesha, Vasuki, who was the rope at the churning, and Takshaka. Nag Panchami honours them, and the Mahabharata is told at King Janamejaya\'s great snake sacrifice.', [{ id: 'deity.shesha', how: 'king' }, { id: 'deity.garuda', how: 'enemy' }, { id: 'loka.patala', how: 'live in' }], { links: { story: 'dvapara.kaliya' }, sources: ['Mahabharata, Adi Parva (Astika Parva)'] }),
  b('yaksha', 'Yakshas', 'यक्ष', 'Nature spirits and guardians of treasure, ruled by Kubera.', 'In the Mahabharata a yaksha at a lake asks Yudhishthira a long series of riddles about life and dharma, the Yaksha Prashna. Kalidasa\'s Meghaduta is a yaksha\'s message to his wife sent by a cloud.', [{ id: 'deity.kubera', how: 'king' }], { sources: ['Mahabharata, Vana Parva (Yaksha Prashna); Kalidasa, Meghaduta'] }),
  b('gandharva', 'Gandharvas', 'गन्धर्व', 'Celestial musicians of Indra\'s court.', 'They sing in the heavens while the apsaras dance. A "gandharva marriage" in the texts is one made by mutual love alone, as Dushyanta\'s and Shakuntala\'s was.', [{ id: 'science.gandharvaveda', how: 'named after' }, { id: 'being.apsara', how: 'with' }], { sources: ['Puranas; Manusmriti 3.32'] }),
  b('apsara', 'Apsaras', 'अप्सरा', 'Celestial dancers: Urvashi, Menaka, Rambha, Tilottama.', 'Born at the churning of the ocean in some tellings, they dance in Indra\'s court and are sometimes sent to break a sage\'s penance, as Menaka did to Vishvamitra, becoming Shakuntala\'s mother.', [{ id: 'being.gandharva', how: 'with' }, { id: 'sage.vishvamitra', how: 'Menaka and' }], { sources: ['Mahabharata, Adi Parva; Rigveda 10.95 (Urvashi)'] }),
  b('vanara', 'Vanaras', 'वानर', 'The forest people of the Ramayana who helped Rama: Hanuman, Sugriva, Angada.', 'Ruled from Kishkindha by Vali and then Sugriva, they searched for Sita and built the bridge to Lanka with Rama. Jambavan, king of the bears, fought with them.', [{ id: 'deity.hanuman', how: 'among them' }, { id: 'avatar.rama', how: 'helped' }, { id: 'place.ram-setu', how: 'built' }], { links: { story: 'treta.hanuman' }, sources: ['Valmiki Ramayana, Kishkindha Kanda'] }),
  b('kinnara', 'Kinnaras and Vidyadharas', 'किन्नर', 'Celestial musicians and sky-dwelling wizards of the Himalaya.', 'Kinnaras, part human and part bird or horse in art, are famed for their music and love. Vidyadharas, "holders of knowledge", fly through the air with magical powers.', [], { sources: ['Puranas; Kathasaritsagara'] }),

  // ---- Volume 11: sacred geography
  pl('ganga', 'The Ganga', 'गङ्गा', 'India\'s holiest river, from Gangotri to the Bay of Bengal.', 'Pilgrims bathe in her at Haridwar, Prayagraj and Varanasi, carry her water home, and hope to have their ashes scattered in her.', [{ id: 'deity.ganga', how: 'goddess' }, { id: 'temple.gangotri', how: 'source' }, { id: 'place.prayagraj', how: 'meets the Yamuna at' }], { alt: ['Ganges'], links: { story: 'treta.ganga' }, lenses: [{ lens: 'history', text: 'Declared India\'s National River in 2008.', source: 'Government of India' }] }),
  pl('yamuna', 'The Yamuna', 'यमुना', 'Krishna\'s river, flowing past Vrindavan, Mathura and Agra to the Ganga.', 'It rises at Yamunotri and joins the Ganga at Prayagraj.', [{ id: 'deity.yamuna', how: 'goddess' }, { id: 'temple.yamunotri', how: 'source' }, { id: 'place.vrindavan', how: 'flows past' }]),
  pl('sarasvati', 'The Sarasvati river', 'सरस्वती', 'The great river of the Rigveda, later said to flow unseen.', 'The Rigveda praises it as the best of rivers. Later texts say it vanished into the desert at Vinashana, and tradition holds that it joins the Ganga and Yamuna unseen at Prayagraj.', [{ id: 'deity.saraswati', how: 'goddess' }, { id: 'place.prayagraj', how: 'unseen at' }], { lenses: [{ lens: 'disputed', text: 'Many scholars identify it with the now mostly dry Ghaggar-Hakra river system; others with rivers in Afghanistan. The question is still debated.', source: 'Geological and archaeological studies' }], sources: ['Rigveda 2.41.16, 6.61; Mahabharata, Shalya Parva'] }),
  pl('narmada', 'The Narmada', 'नर्मदा', 'The river of central India, so holy that pilgrims walk its whole length and back.', 'Devotees do the Narmada Parikrama, walking from its source at Amarkantak to the sea and back along the other bank, some 2,600 km. Its smooth stones are worshipped as Shiva lingas (banalingas).', [{ id: 'temple.omkareshwar', how: 'flows past' }], { sources: ['Skanda Purana, Reva Khanda'] }),
  pl('godavari', 'The Godavari', 'गोदावरी', 'The longest river of the peninsula, called the Ganga of the south.', 'It rises near Trimbakeshwar, said to have been brought down by the sage Gautama, and flows across the Deccan to the Bay of Bengal. Rama, Sita and Lakshmana lived by it at Panchavati.', [{ id: 'sage.gautama', how: 'brought down' }, { id: 'temple.trimbakeshwar', how: 'source near' }], { alt: ['Dakshina Ganga'] }),
  pl('kaveri', 'The Kaveri', 'காவிரி', 'The sacred river of Karnataka and Tamil Nadu, lined with great temples.', 'It rises at Talakaveri in Kodagu. Srirangam stands on an island in it, and its delta holds many Divya Desams and the Navagraha temples.', [{ id: 'deity.ranganatha', how: 'island of Srirangam' }, { id: 'circuit.divya-desam-chola', how: 'along it' }], { alt: ['Cauvery'] }),
  pl('himalaya', 'The Himalaya', 'हिमालय', 'The abode of snow: home of Shiva, father of Parvati, land of the char dhams.', 'Himavan, the mountain king, is Parvati\'s father. The range holds Kailasa, Badrinath, Kedarnath and the sources of the Ganga and Yamuna. In the Gita, Krishna says that of unmoving things he is the Himalaya.', [{ id: 'deity.parvati', how: 'father of' }, { id: 'loka.kailasa', how: 'holds' }], { links: { gita: '10.25' } }),
  pl('prayagraj', 'Prayagraj (Triveni Sangam)', 'प्रयाग', 'Where the Ganga, the Yamuna and the unseen Sarasvati meet.', 'Called Tirtharaja, the king of holy places. It hosts the largest Kumbh Mela and a Magh Mela every year.', [{ id: 'circuit.kumbh', how: 'Kumbh city' }, { id: 'place.ganga', how: 'meeting of' }], { alt: ['Prayag', 'Allahabad'], place: { town: 'Prayagraj', state: 'Uttar Pradesh', country: 'India', lat: 25.43, lng: 81.88 } }),
  pl('ayodhya', 'Ayodhya', 'अयोध्या', 'Rama\'s city on the Sarayu, capital of the solar kings.', 'One of the seven holy cities. Diwali recalls the lamps lit to welcome Rama home.', [{ id: 'avatar.rama', how: 'city of' }, { id: 'dynasty.surya', how: 'capital of' }, { id: 'circuit.sapta-puri', how: 'one of' }], { links: { story: 'treta.return' }, place: { town: 'Ayodhya', state: 'Uttar Pradesh', country: 'India', lat: 26.8, lng: 82.2 }, lenses: [{ lens: 'history', text: 'A new Ram Mandir was consecrated in January 2024, after the Supreme Court\'s 2019 judgment on the site.', source: 'M Siddiq v. Mahant Suresh Das, Supreme Court of India (2019)' }] }),
  pl('vrindavan', 'Mathura and Vrindavan', 'वृन्दावन', 'The land of Krishna\'s birth and childhood, Braj.', 'Mathura is Krishna\'s birthplace; Gokul, Vrindavan, Govardhan and Barsana, all close by, are where he grew up with Radha and the cowherds. Pilgrims walk around Govardhan hill.', [{ id: 'avatar.krishna', how: 'land of' }, { id: 'deity.radha', how: 'Barsana' }, { id: 'circuit.sapta-puri', how: 'Mathura' }], { alt: ['Braj', 'Mathura', 'Govardhan'], links: { story: 'dvapara.govardhan' }, place: { town: 'Vrindavan', state: 'Uttar Pradesh', country: 'India', lat: 27.58, lng: 77.7 } }),
  pl('kurukshetra', 'Kurukshetra', 'कुरुक्षेत्र', 'The field of dharma, where the Mahabharata war was fought and the Gita spoken.', 'The Gita\'s first words name it "the field of dharma, the field of the Kurus". Jyotisar is honoured as the place of the Gita.', [{ id: 'scripture.bhagavad-gita', how: 'spoken at' }, { id: 'dynasty.kuru', how: 'named after' }, { id: 'event.kurukshetra-war', how: 'war' }], { links: { gita: '1.1', story: 'dvapara.war' }, place: { town: 'Kurukshetra', state: 'Haryana', country: 'India', lat: 29.97, lng: 76.85 } }),
  pl('naimisharanya', 'Naimisharanya', 'नैमिषारण्य', 'The forest where the sages heard the Puranas.', 'Many Puranas and the Mahabharata are framed as told to the sages gathered here for a long sacrifice. It is also a Divya Desam.', [{ id: 'concept.puranas', how: 'told at' }, { id: 'circuit.divya-desam-vada', how: 'one of' }], { alt: ['Nimsar'], place: { town: 'Nimsar', state: 'Uttar Pradesh', country: 'India' } }),
  pl('chitrakoot', 'Chitrakoot', 'चित्रकूट', 'The hills where Rama, Sita and Lakshmana spent part of their exile.', 'Here Bharata came to beg Rama to return, and left with his sandals to place on the throne.', [{ id: 'avatar.rama', how: 'exile' }], { links: { story: 'treta.exile' }, place: { town: 'Chitrakoot', state: 'Madhya Pradesh and Uttar Pradesh', country: 'India' } }),
  pl('ram-setu', 'Ram Setu', 'रामसेतु', 'The chain of shoals between India and Sri Lanka, held to be Rama\'s bridge.', 'The Ramayana tells how the vanaras built a bridge of floating stones to Lanka. The line of sandbanks from Rameswaram to Mannar is honoured as that bridge.', [{ id: 'being.vanara', how: 'built by' }, { id: 'temple.rameshwaram', how: 'starts near' }], { alt: ['Adam\'s Bridge', 'Setu'], links: { story: 'treta.setu' }, lenses: [{ lens: 'disputed', text: 'Geologists generally describe it as a natural chain of limestone shoals and sandbanks; whether any of it was built is disputed.', source: 'Geological Survey of India; ISRO studies' }] }),

  // ---- Volume 13: great events
  ev('samudra-manthan', 'The churning of the ocean', 'समुद्रमन्थन', 'Devas and asuras churn the ocean of milk for the nectar of immortality.', 'With Mount Mandara as the rod, the serpent Vasuki as the rope and Vishnu as Kurma holding the mountain up, they churned. Out came the poison Shiva drank, the wish-granting cow, Lakshmi, Dhanvantari with the nectar, and more, fourteen treasures in most tellings.', 'satya.kurma', [{ id: 'avatar.kurma', how: 'held up by' }, { id: 'avatar.mohini', how: 'nectar shared by' }, { id: 'deity.lakshmi', how: 'rose from it' }, { id: 'circuit.kumbh', how: 'recalled by' }], { sources: ['Bhagavata Purana 8.5 to 8.12; Vishnu Purana 1.9; Mahabharata, Adi Parva'] }),
  ev('daksha-yajna', 'Daksha\'s sacrifice', 'दक्षयज्ञ', 'Sati gives up her body when her father insults Shiva.', 'Daksha held a great sacrifice and invited everyone but Shiva. Sati went anyway and, hearing her husband insulted, gave up her body in the fire. Shiva\'s Virabhadra destroyed the sacrifice, and Daksha was given a goat\'s head when he was forgiven.', '', [{ id: 'deity.sati', how: 'Sati' }, { id: 'deity.virabhadra', how: 'destroyed by' }, { id: 'circuit.shakti-peetha', how: 'led to' }], { sources: ['Shiva Purana, Rudra Samhita; Bhagavata Purana 4.2 to 4.7'] }),
  ev('ganga-avatarana', 'The descent of the Ganga', 'गङ्गावतरण', 'Bhagiratha\'s penance brings the heavenly river down, caught in Shiva\'s hair.', 'The great rock relief at Mamallapuram is thought by many to show this story, or Arjuna\'s penance.', 'treta.ganga', [{ id: 'person.bhagiratha', how: 'brought by' }, { id: 'deity.ganga', how: 'goddess' }], { sources: ['Valmiki Ramayana, Bala Kanda; Bhagavata Purana 9.9'] }),
  ev('rama-ravana-war', 'The war in Lanka', 'रामरावणयुद्ध', 'Rama and the vanaras fight Ravana to win back Sita.', 'After crossing the bridge, Rama\'s army fought Ravana\'s; Lakshmana was saved by Hanuman\'s mountain of herbs, and Rama killed Ravana. Dussehra (Vijayadashami) celebrates the victory.', 'treta.war', [{ id: 'avatar.rama', how: 'won' }, { id: 'person.ravana', how: 'against' }, { id: 'place.ram-setu', how: 'after' }], { sources: ['Valmiki Ramayana, Yuddha Kanda'] }),
  ev('kurukshetra-war', 'The Kurukshetra war', 'कुरुक्षेत्रयुद्ध', 'Eighteen days of war between the Pandavas and the Kauravas.', 'Eighteen armies fought for eighteen days. Before it began Krishna taught Arjuna the Gita. Bhishma fell, then Drona, Karna and Duryodhana; the Pandavas won, at terrible cost to both sides.', 'dvapara.war', [{ id: 'place.kurukshetra', how: 'at' }, { id: 'scripture.bhagavad-gita', how: 'before it' }, { id: 'dynasty.kuru', how: 'family war of' }], { lenses: [{ lens: 'disputed', text: 'Tradition places it just before the Kali Yuga began in 3102 BCE. Proposed historical dates range widely, and many historians see the epic\'s war as a memory of smaller Iron Age conflicts.', source: 'Tradition; mainstream scholarship' }], sources: ['Mahabharata, Bhishma to Shalya Parvas'] }),
  ev('gajendra-moksha', 'Gajendra Moksha', 'गजेन्द्रमोक्ष', 'An elephant king caught by a crocodile calls on Vishnu and is saved.', 'When all his strength failed, the elephant Gajendra lifted a lotus in his trunk and prayed; Vishnu came on Garuda and freed him. It is told as the power of surrender.', '', [{ id: 'deity.vishnu', how: 'saved by' }, { id: 'deity.garuda', how: 'rode' }], { sources: ['Bhagavata Purana 8.2 to 8.4'] }),
];

export default entries;
