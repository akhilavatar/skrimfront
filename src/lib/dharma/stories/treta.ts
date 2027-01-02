/**
 * Sanatana Dharma round 2: the stories of Treta Yuga, retold in our own words.
 * The Ramayana chapters follow Valmiki's Ramayana.
 */
import type { StoryChapter } from '../types';

export const TRETA: StoryChapter[] = [
  {
    id: 'vamana',
    title: 'Vamana and the three steps',
    source: 'Bhagavata Purana, Book 8, chapters 18 to 23',
    scene: 'dwarf',
    paras: [
      'Bali, grandson of Prahlada, was a generous asura king who had won all three worlds. The devas lost their home, and their mother Aditi prayed to Vishnu for help.',
      'Vishnu was born as her son, a small brahmin boy named Vamana. He walked to Bali\'s great yajna, where the king was giving gifts to everyone who asked.',
      '"I only want as much land as I can cover in three steps," said Vamana. Bali\'s teacher Shukracharya warned him that this was Vishnu, but Bali had given his word and would not take it back.',
      'Vamana began to grow until he filled the sky. With one step he covered the earth, with the second the heavens. "Where shall I put my third step?" he asked. Bali bowed his head: "Place it here."',
      'Vishnu placed his foot on Bali\'s head and sent him to rule Sutala, a beautiful world below, and promised to guard his door himself. In Kerala, Onam welcomes King Bali home for a visit each year.',
    ],
    quiz: [
      { q: 'How much land did Vamana ask for?', options: ['A whole kingdom', 'Three steps', 'A village', 'One acre'], answer: 1 },
      { q: 'Why did Bali keep his promise even after being warned?', options: ['He was afraid', 'He had given his word', 'He wanted to test Vamana', 'His teacher told him to'], answer: 1 },
      { q: 'Which festival welcomes King Bali each year?', options: ['Onam', 'Diwali', 'Baisakhi', 'Bihu'], answer: 0 },
    ],
  },
  {
    id: 'parashurama',
    title: 'Parashurama, the sage with the axe',
    source: 'Mahabharata, Vana Parva and Shanti Parva; Bhagavata Purana, Book 9, chapters 15 and 16',
    scene: 'axe',
    paras: [
      'Parashurama was the son of the sage Jamadagni and Renuka. He prayed to Shiva, who gave him a divine axe, the parashu, and taught him every art of war.',
      'King Kartavirya Arjuna, who had a thousand arms, visited Jamadagni\'s hermitage and was fed by the wish-granting cow Kamadhenu. Wanting her for himself, he took her by force.',
      'Parashurama brought the cow back and defeated the king. In revenge, the king\'s sons killed Jamadagni. Grief turned to fury, and Parashurama fought the proud kings of the earth again and again.',
      'At last he laid down his anger, gave away all the land he had won, and went to live as a sage on Mount Mahendra. Later he became the teacher of great warriors, including Bhishma and Karna.',
      'Parashurama is one of the chiranjivis, those said to live through the ages, and he appears again in the Ramayana and the Mahabharata.',
    ],
    quiz: [
      { q: 'Who gave Parashurama his axe?', options: ['Indra', 'Shiva', 'Brahma', 'Agni'], answer: 1 },
      { q: 'What did King Kartavirya take from the hermitage?', options: ['Gold', 'The cow Kamadhenu', 'A sacred fire', 'Sage Jamadagni\'s books'], answer: 1 },
      { q: 'Which of these warriors did Parashurama teach?', options: ['Arjuna', 'Bhishma', 'Bhima', 'Lakshmana'], answer: 1 },
    ],
  },
  {
    id: 'ganga',
    title: 'Bhagiratha brings the Ganga to earth',
    source: 'Valmiki Ramayana, Bala Kanda, chapters 38 to 44',
    scene: 'ganga',
    paras: [
      'The sixty thousand sons of King Sagara were burned to ashes after they wrongly blamed the sage Kapila for stealing their father\'s horse. Only the holy river Ganga, flowing in heaven, could free their souls.',
      'Generation after generation of their family tried and failed. Then Bhagiratha, a king of the same line, gave up his throne and prayed for years until Ganga agreed to come down.',
      'But Ganga\'s fall from heaven would shatter the earth. So Bhagiratha prayed to Shiva, who stood ready and caught the mighty river in his matted hair, calming her into gentle streams.',
      'Ganga followed Bhagiratha\'s chariot across the land to the ocean and the ashes of his ancestors, freeing them at last. Shiva is remembered as Gangadhara, the bearer of the Ganga.',
      'A huge effort is still called a "Bhagiratha prayatna" in many Indian languages, and the river is also named Bhagirathi after him.',
    ],
    quiz: [
      { q: 'Who caught the Ganga in his hair?', options: ['Vishnu', 'Shiva', 'Indra', 'Brahma'], answer: 1 },
      { q: 'Why did Bhagiratha want the Ganga on earth?', options: ['To water his fields', 'To free the souls of his ancestors', 'To defeat an enemy', 'To build a city'], answer: 1 },
      { q: 'What does "Bhagiratha prayatna" mean?', options: ['A quick win', 'A huge effort', 'A river journey', 'A royal feast'], answer: 1 },
    ],
  },
  {
    id: 'rama-birth',
    title: 'Rama is born',
    source: 'Valmiki Ramayana, Bala Kanda',
    scene: 'palace',
    paras: [
      'King Dasharatha of Ayodhya had three queens, Kausalya, Kaikeyi and Sumitra, but no children. On the advice of the sages he held a great yajna, and from the fire came a pot of sweet payasam for the queens to share.',
      'Four sons were born: Rama to Kausalya, Bharata to Kaikeyi, and the twins Lakshmana and Shatrughna to Sumitra. Rama was Vishnu born as a man, to show how one can live by dharma.',
      'The brothers grew up strong and kind. Lakshmana was always at Rama\'s side, and Shatrughna at Bharata\'s.',
      'When the sage Vishwamitra asked for Rama\'s help against demons troubling his yajna, Dasharatha was afraid to send a boy. But Rama and Lakshmana went, protected the sage, and learned divine weapons from him.',
    ],
    quiz: [
      { q: 'Who was Rama\'s mother?', options: ['Kaikeyi', 'Kausalya', 'Sumitra', 'Sita'], answer: 1 },
      { q: 'Which brothers were twins?', options: ['Rama and Bharata', 'Lakshmana and Shatrughna', 'Rama and Lakshmana', 'Bharata and Shatrughna'], answer: 1 },
      { q: 'Which sage took Rama and Lakshmana to protect his yajna?', options: ['Vasishtha', 'Vishwamitra', 'Valmiki', 'Agastya'], answer: 1 },
    ],
  },
  {
    id: 'sita-swayamvara',
    title: 'The bow of Shiva',
    source: 'Valmiki Ramayana, Bala Kanda',
    scene: 'bow',
    paras: [
      'King Janaka of Mithila had found a baby girl in a furrow while ploughing the earth. He named her Sita and raised her as his own daughter.',
      'Janaka owned a mighty bow that had once belonged to Shiva. He declared that only a man who could string it would marry Sita. Kings and princes came from everywhere, and none could even lift it.',
      'Vishwamitra brought Rama to Mithila. Rama lifted the bow easily, and as he drew the string, it snapped in two with a sound like thunder.',
      'Rama and Sita were married, and Rama\'s brothers married Sita\'s sister and cousins. Ayodhya celebrated, and for twelve years the family lived in happiness.',
    ],
    quiz: [
      { q: 'Where was Sita found as a baby?', options: ['In a lotus', 'In a furrow in the earth', 'By a river', 'In a temple'], answer: 1 },
      { q: 'What happened when Rama drew the bow?', options: ['It caught fire', 'It broke in two', 'It disappeared', 'It turned to gold'], answer: 1 },
      { q: 'Whose bow was it?', options: ['Indra\'s', 'Shiva\'s', 'Parashurama\'s', 'Vishnu\'s'], answer: 1 },
    ],
  },
  {
    id: 'exile',
    title: 'Fourteen years in the forest',
    source: 'Valmiki Ramayana, Ayodhya Kanda',
    scene: 'forest',
    paras: [
      'Dasharatha decided to crown Rama as the next king. But Queen Kaikeyi, stirred up by her maid Manthara, reminded the king of two boons he had once promised her.',
      'She asked that her son Bharata be crowned, and that Rama live in the forest for fourteen years. Dasharatha was heartbroken, but a king\'s word could not be broken.',
      'Rama accepted without a trace of anger. Sita refused to stay behind, and Lakshmana would not leave his brother. The three walked out of Ayodhya as the whole city wept. Soon after, Dasharatha died of grief.',
      'Bharata was horrified when he learned what had happened. He followed Rama into the forest and begged him to return. When Rama would not break his father\'s promise, Bharata took Rama\'s sandals, placed them on the throne, and ruled only in his name.',
    ],
    quiz: [
      { q: 'How long was Rama\'s exile?', options: ['Seven years', 'Twelve years', 'Fourteen years', 'Twenty years'], answer: 2 },
      { q: 'What did Bharata place on the throne?', options: ['Rama\'s crown', 'Rama\'s sandals', 'Rama\'s bow', 'A lamp'], answer: 1 },
      { q: 'How did Rama take the news of his exile?', options: ['With anger', 'Without a trace of anger', 'He refused to go', 'He asked for an army'], answer: 1 },
    ],
  },
  {
    id: 'golden-deer',
    title: 'The golden deer',
    source: 'Valmiki Ramayana, Aranya Kanda',
    scene: 'deer',
    paras: [
      'In the Panchavati forest, Ravana\'s sister Shurpanakha tried to win Rama and then attacked Sita. Lakshmana drove her away, and she ran to her brother Ravana, the ten-headed king of Lanka, demanding revenge.',
      'Ravana sent the demon Maricha disguised as a shining golden deer. Sita longed for it, and Rama went after it, telling Lakshmana to guard her.',
      'Struck by Rama\'s arrow, Maricha cried out in Rama\'s voice for help. Sita begged Lakshmana to go. Before leaving, he drew a line around the hut, the Lakshmana rekha, and asked her not to cross it.',
      'Ravana came disguised as a wandering holy man asking for food. When Sita stepped out to give it, he seized her and flew away in his chariot, the Pushpaka Vimana. The old vulture Jatayu fought him bravely and fell.',
      'Dying, Jatayu told Rama and Lakshmana which way Ravana had gone. Rama performed his last rites as he would for his own father.',
    ],
    quiz: [
      { q: 'Who disguised himself as the golden deer?', options: ['Ravana', 'Maricha', 'Kumbhakarna', 'Indrajit'], answer: 1 },
      { q: 'What is the Lakshmana rekha?', options: ['A river', 'A line drawn around the hut', 'A bow string', 'A mountain path'], answer: 1 },
      { q: 'Which bird fought Ravana to save Sita?', options: ['Garuda', 'Jatayu', 'Sampati', 'A peacock'], answer: 1 },
    ],
  },
  {
    id: 'hanuman',
    title: 'Hanuman finds Sita',
    source: 'Valmiki Ramayana, Kishkindha and Sundara Kandas',
    scene: 'monkey',
    paras: [
      'Searching the forests, Rama and Lakshmana met Hanuman, the son of the wind god Vayu, who served the vanara king Sugriva. From their first meeting Hanuman gave Rama his whole heart.',
      'Rama helped Sugriva win back his kingdom, and Sugriva sent search parties in every direction. The southern group reached the ocean, and learned that Sita was in Lanka, far across the water.',
      'Reminded of his forgotten strength, Hanuman grew huge and leapt across the ocean. In Lanka he found Sita sitting under a tree in the Ashoka garden, refusing Ravana every day.',
      'Hanuman gave her Rama\'s ring as a sign, and she gave him a jewel from her hair to carry back. Caught by Ravana\'s soldiers, Hanuman let them set his tail on fire, then leapt from roof to roof and set Lanka ablaze.',
    ],
    quiz: [
      { q: 'Whose son is Hanuman?', options: ['Indra\'s', 'Vayu\'s, the wind god', 'Surya\'s', 'Agni\'s'], answer: 1 },
      { q: 'What did Hanuman give Sita as a sign from Rama?', options: ['A flower', 'Rama\'s ring', 'A letter', 'A bow'], answer: 1 },
      { q: 'Where in Lanka did Hanuman find Sita?', options: ['In the palace', 'In the Ashoka garden', 'In a temple', 'By the sea'], answer: 1 },
    ],
  },
  {
    id: 'setu',
    title: 'The bridge to Lanka',
    source: 'Valmiki Ramayana, Yuddha Kanda',
    scene: 'bridge',
    paras: [
      'Ravana\'s own brother Vibhishana told him to return Sita and make peace. Ravana threw him out, and Vibhishana came to Rama, who welcomed him as a friend.',
      'Rama prayed to the ocean for a way across. When the ocean did not answer, Rama raised his bow, and the ocean god appeared and said the vanaras could build a bridge that the waters would hold up.',
      'Led by Nala, the vanara army carried rocks and trees and built the bridge, called Rama Setu, in five days. Later tellings add that a little squirrel helped by rolling in sand and shaking it onto the stones, and that Rama stroked its back in thanks.',
      'The army crossed to Lanka. Before the war, Rama sent Angada to give Ravana one last chance to return Sita in peace.',
    ],
    quiz: [
      { q: 'Who led the building of the bridge?', options: ['Hanuman', 'Nala', 'Sugriva', 'Jambavan'], answer: 1 },
      { q: 'Which of Ravana\'s brothers joined Rama?', options: ['Kumbhakarna', 'Vibhishana', 'Khara', 'Maricha'], answer: 1 },
      { q: 'Which small creature helped build the bridge?', options: ['A sparrow', 'A squirrel', 'A rabbit', 'A frog'], answer: 1 },
    ],
  },
  {
    id: 'war',
    title: 'The battle of Lanka',
    source: 'Valmiki Ramayana, Yuddha Kanda',
    scene: 'lanka',
    paras: [
      'Ravana refused peace, and the great war began. Ravana\'s giant brother Kumbhakarna and his son Indrajit fought fiercely against Rama\'s army.',
      'When Lakshmana fell, struck by a powerful weapon, the healer Sushena said only the Sanjeevani herb from a Himalayan mountain could save him before sunrise. Hanuman flew north and, unsure which plant it was, carried the whole mountain back.',
      'At last Rama faced Ravana. Before the final battle, the sage Agastya taught Rama the Aditya Hridayam, a hymn to the Sun, to give him strength.',
      'Rama\'s arrow ended Ravana. Rama honoured him as a great king and scholar and had Vibhishana perform his last rites, then crowned Vibhishana king of Lanka. Dussehra celebrates this victory.',
    ],
    quiz: [
      { q: 'What did Hanuman carry back to save Lakshmana?', options: ['A pot of amrita', 'A whole mountain', 'A healer from heaven', 'A golden flower'], answer: 1 },
      { q: 'Which hymn did Agastya teach Rama?', options: ['Gayatri', 'Aditya Hridayam', 'Vishnu Sahasranama', 'Hanuman Chalisa'], answer: 1 },
      { q: 'Which festival celebrates Rama\'s victory over Ravana?', options: ['Dussehra', 'Holi', 'Makar Sankranti', 'Ugadi'], answer: 0 },
    ],
  },
  {
    id: 'return',
    title: 'Return to Ayodhya',
    source: 'Valmiki Ramayana, Yuddha Kanda',
    scene: 'crown',
    paras: [
      'With the fourteen years complete, Rama, Sita and Lakshmana flew home to Ayodhya in the Pushpaka Vimana, along with Hanuman, Sugriva and Vibhishana.',
      'Hanuman went ahead to tell Bharata, who had been counting the days. The people of Ayodhya lit rows of lamps along every street to welcome them home, and that is one of the stories Diwali remembers.',
      'Rama was crowned king with Sita beside him. His rule, Rama Rajya, is remembered as a time of fairness, when every person was safe and no one went hungry.',
      'Hanuman asked for no reward except to stay near Rama forever and to live as long as people tell Rama\'s story.',
    ],
    quiz: [
      { q: 'How did the people welcome Rama home?', options: ['With drums only', 'With rows of lamps', 'With a feast only', 'With fireworks only'], answer: 1 },
      { q: 'What is Rama\'s rule remembered as?', options: ['Rama Rajya', 'Dharma Yuga', 'Satya Rajya', 'Ayodhya Kanda'], answer: 0 },
      { q: 'What reward did Hanuman ask for?', options: ['A kingdom', 'To stay near Rama forever', 'Gold', 'A palace'], answer: 1 },
    ],
  },
];
