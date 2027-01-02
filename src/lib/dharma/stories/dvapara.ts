/**
 * Sanatana Dharma round 3: the stories of Dvapara Yuga, retold in our own
 * words. Krishna's childhood follows the Bhagavata Purana (Book 10); the
 * Mahabharata chapters follow Vyasa's Mahabharata. The war is told gently.
 */
import type { StoryChapter } from '../types';

export const DVAPARA: StoryChapter[] = [
  {
    id: 'krishna-birth',
    title: 'Krishna is born in a prison',
    source: 'Bhagavata Purana, Book 10, chapters 1 to 4',
    scene: 'palace',
    paras: [
      'King Kamsa of Mathura heard a voice from the sky at his sister Devaki\'s wedding: "Her eighth child will end you." Kamsa threw Devaki and her husband Vasudeva into prison and took each child they had.',
      'On a stormy midnight in the month of Shravana, the eighth child was born: Krishna, Vishnu himself. The chains fell away, the guards fell asleep and the prison doors swung open.',
      'Vasudeva carried the baby in a basket across the flooded Yamuna. The river parted for him, and the serpent Shesha spread his hoods over them like an umbrella against the rain.',
      'In Gokula, Vasudeva left Krishna with the cowherd chief Nanda and his wife Yashoda, and brought their newborn daughter back to the prison. Krishna\'s birth is celebrated as Janmashtami.',
    ],
    quiz: [
      { q: 'Who was Krishna\'s mother who gave birth to him?', options: ['Yashoda', 'Devaki', 'Kunti', 'Rohini'], answer: 1 },
      { q: 'Who sheltered baby Krishna from the rain over the Yamuna?', options: ['Garuda', 'The serpent Shesha', 'Indra', 'A banyan tree'], answer: 1 },
      { q: 'Which festival celebrates Krishna\'s birth?', options: ['Janmashtami', 'Rama Navami', 'Shivaratri', 'Ugadi'], answer: 0 },
    ],
  },
  {
    id: 'govardhan',
    title: 'Krishna lifts Govardhan hill',
    source: 'Bhagavata Purana, Book 10, chapters 24 and 25',
    scene: 'mountain',
    paras: [
      'Every year the people of Vraja held a great offering for Indra, the god of rain. Young Krishna asked them why. "The hill Govardhan feeds our cows and the rain comes by nature. Let us honour the hill, our cows and each other."',
      'The villagers agreed. Indra, hurt and proud, sent a terrible storm that went on for seven days. The rivers rose and the people and cattle had nowhere to go.',
      'Krishna lifted the whole of Govardhan hill on the little finger of his left hand and held it up like an umbrella. Everyone, with every cow and calf, sheltered underneath.',
      'Indra saw his mistake and came to ask forgiveness. Govardhan Puja and the Annakut offering, the day after Diwali in many places, remember this day.',
    ],
    quiz: [
      { q: 'What did Krishna lift to shelter the village?', options: ['A tree', 'Govardhan hill', 'A temple roof', 'A boat'], answer: 1 },
      { q: 'How long did the storm last?', options: ['One night', 'Three days', 'Seven days', 'A month'], answer: 2 },
      { q: 'Which god sent the storm?', options: ['Varuna', 'Indra', 'Vayu', 'Surya'], answer: 1 },
    ],
  },
  {
    id: 'kaliya',
    title: 'Krishna and the serpent Kaliya',
    source: 'Bhagavata Purana, Book 10, chapters 16 and 17',
    scene: 'flute',
    paras: [
      'The many-headed serpent Kaliya had poisoned a deep pool of the Yamuna. Cows and cowherd boys who drank there fell ill, and birds flying over it dropped from the sky.',
      'Krishna climbed a kadamba tree and jumped into the pool. Kaliya wrapped him in his coils, and the people of Vraja ran to the bank in terror.',
      'Krishna slipped free and leapt onto Kaliya\'s hoods. He danced on them, stepping on each head that rose, until the serpent was tired and humbled.',
      'Kaliya\'s wives begged for his life. Krishna forgave him and sent him away to the ocean, and the Yamuna was clean again.',
    ],
    quiz: [
      { q: 'What had Kaliya done to the pool?', options: ['Dried it up', 'Poisoned it', 'Frozen it', 'Filled it with stones'], answer: 1 },
      { q: 'What did Krishna do on Kaliya\'s hoods?', options: ['Slept', 'Danced', 'Played dice', 'Sang'], answer: 1 },
      { q: 'Where did Krishna send Kaliya?', options: ['To the mountains', 'To the ocean', 'To Lanka', 'To heaven'], answer: 1 },
    ],
  },
  {
    id: 'sudama',
    title: 'Sudama and the handful of rice',
    source: 'Bhagavata Purana, Book 10, chapters 80 and 81',
    scene: 'temple',
    paras: [
      'Sudama and Krishna had been friends at the ashram of their teacher Sandipani. Years later, Krishna was king of Dvaraka and Sudama was a poor brahmin who sometimes had nothing to feed his family.',
      'His wife urged him to visit his old friend. Sudama had no gift except a handful of flattened rice, poha, tied in a cloth, and he was embarrassed even to offer that.',
      'Krishna ran to the palace gate, embraced him, washed his feet and seated him on his own bed. He found the little bundle and ate the rice with joy, saying it tasted better than any feast.',
      'Sudama went home without asking for anything. When he arrived, his hut had become a fine house and his family was well. He understood that his friend had given without being asked.',
    ],
    quiz: [
      { q: 'What gift did Sudama bring?', options: ['Gold coins', 'Flattened rice', 'Flowers', 'A cow'], answer: 1 },
      { q: 'Where had Krishna and Sudama studied together?', options: ['At Sandipani\'s ashram', 'In Mathura', 'In Hastinapura', 'In Vrindavan'], answer: 0 },
      { q: 'What did Sudama ask Krishna for?', options: ['A house', 'Nothing', 'Money', 'A job'], answer: 1 },
    ],
  },
  {
    id: 'pandavas',
    title: 'The Pandavas and the Kauravas',
    source: 'Mahabharata, Adi Parva',
    scene: 'palace',
    paras: [
      'In Hastinapura there were two brothers. Pandu had five sons, the Pandavas: Yudhishthira, Bhima, Arjuna, Nakula and Sahadeva. His blind elder brother Dhritarashtra had a hundred sons, the Kauravas, led by Duryodhana.',
      'The cousins grew up together under their grand-uncle Bhishma and learned the arts of war from their teacher Drona. Arjuna became the greatest archer of all, and Drona\'s favourite.',
      'Duryodhana grew jealous of the Pandavas. He once tried to burn them alive in a house made of lac, but they escaped through a secret tunnel and lived in hiding for a time.',
      'Disguised as a brahmin, Arjuna won the hand of Princess Draupadi at her swayamvara by stringing a huge bow and hitting a high, moving target. Many later tellings say he aimed by looking only at its reflection in water. Krishna, cousin of the Pandavas through their mother Kunti, became their closest friend.',
    ],
    quiz: [
      { q: 'How many Kaurava brothers were there?', options: ['Five', 'Twelve', 'A hundred', 'A thousand'], answer: 2 },
      { q: 'Who taught the cousins the arts of war?', options: ['Drona', 'Vyasa', 'Kripa', 'Vidura'], answer: 0 },
      { q: 'How did Arjuna win Draupadi\'s swayamvara?', options: ['By wrestling', 'By stringing a huge bow and hitting the target', 'By singing', 'By winning a chariot race'], answer: 1 },
    ],
  },
  {
    id: 'dice',
    title: 'The game of dice',
    source: 'Mahabharata, Sabha Parva',
    scene: 'dice',
    paras: [
      'The Pandavas built the shining city of Indraprastha. Duryodhana, jealous of their wealth, invited Yudhishthira to a game of dice, with his uncle Shakuni playing for him with loaded dice.',
      'Yudhishthira could not refuse a challenge. He lost his wealth, his kingdom, his brothers, himself and at last Draupadi.',
      'Draupadi was dragged into the hall and Duhshasana tried to pull away her sari. She prayed to Krishna, and the cloth kept coming without end until Duhshasana fell back, exhausted.',
      'The elders in the hall stayed silent, and that silence was remembered. In the end the Pandavas had to go into exile for twelve years in the forest and a thirteenth year in hiding.',
    ],
    quiz: [
      { q: 'Who played the dice for Duryodhana?', options: ['Karna', 'Shakuni', 'Duhshasana', 'Drona'], answer: 1 },
      { q: 'Whom did Draupadi pray to in the hall?', options: ['Shiva', 'Krishna', 'Indra', 'Brahma'], answer: 1 },
      { q: 'How long was the Pandavas\' exile?', options: ['Twelve years plus one in hiding', 'Fourteen years', 'Seven years', 'Five years'], answer: 0 },
    ],
  },
  {
    id: 'peace',
    title: 'Krishna goes to ask for peace',
    source: 'Mahabharata, Udyoga Parva',
    scene: 'palace',
    paras: [
      'After thirteen years the Pandavas asked for their kingdom back. Duryodhana refused. Krishna went to Hastinapura himself as a messenger of peace.',
      '"Give them just five villages," he said, "one for each brother, and there will be no war." Duryodhana answered that he would not give them land enough to fit the point of a needle.',
      'When Duryodhana tried to capture him, Krishna showed his universal form, filling the hall with light. Only a few, like Bhishma and Vidura, saw it with devotion.',
      'Both sides prepared for war. Arjuna chose Krishna himself, who would not fight, over Krishna\'s whole army. Krishna became Arjuna\'s charioteer.',
    ],
    quiz: [
      { q: 'How many villages did Krishna ask for?', options: ['One', 'Five', 'Twelve', 'A hundred'], answer: 1 },
      { q: 'What did Arjuna choose before the war?', options: ['Krishna\'s army', 'Krishna himself, who would not fight', 'Gold', 'Bhishma\'s blessing'], answer: 1 },
      { q: 'What role did Krishna take in the war?', options: ['General', 'Arjuna\'s charioteer', 'King', 'Archer'], answer: 1 },
    ],
  },
  {
    id: 'gita',
    title: 'The song on the battlefield',
    source: 'Mahabharata, Bhishma Parva, chapters 23 to 40 (the Bhagavad Gita)',
    scene: 'chariot',
    paras: [
      'On the field of Kurukshetra, the two armies stood facing each other. Arjuna asked Krishna to drive the chariot between them so he could see who had come to fight.',
      'He saw his grandfather Bhishma, his teacher Drona, his cousins and friends. His bow slipped from his hand. "I cannot fight my own family," he said, and sat down in the chariot, in tears.',
      'Then Krishna spoke, and his words became the Bhagavad Gita, the Song of the Lord: about the soul that never dies, about doing your duty without clinging to the results, and about devotion.',
      'At the end, his doubts gone, Arjuna picked up his bow. "My confusion is gone," he said. "I will do as you say." You can hear the whole Gita, verse by verse, in the Bhagavad Gita section of the Yuga Yatra.',
    ],
    quiz: [
      { q: 'Where was the Bhagavad Gita spoken?', options: ['In Dvaraka', 'On the field of Kurukshetra', 'In Hastinapura', 'In a forest'], answer: 1 },
      { q: 'Why did Arjuna put down his bow?', options: ['He was injured', 'He could not fight his own family', 'Krishna told him to', 'The war was over'], answer: 1 },
      { q: 'What does "Bhagavad Gita" mean?', options: ['The Song of the Lord', 'The Book of War', 'The Story of Kings', 'The Way of the Sages'], answer: 0 },
    ],
  },
  {
    id: 'war',
    title: 'Eighteen days',
    source: 'Mahabharata, Bhishma to Sauptika Parvas',
    scene: 'battle',
    paras: [
      'The war lasted eighteen days, and both sides suffered terribly. Bhishma, who could choose the time of his own death, lay on a bed of arrows and waited for the sun to turn north.',
      'Great warriors fell one by one: Drona, Karna, and at last Duryodhana. Karna, it turned out, had been Kunti\'s first son, the Pandavas\' own eldest brother.',
      'The Pandavas won, but the cost was immense. Almost every young warrior on both sides was gone, and the victory felt like sorrow.',
      'Lying on his bed of arrows, Bhishma taught Yudhishthira how to rule with fairness and compassion, teachings kept in the Shanti and Anushasana Parvas.',
    ],
    quiz: [
      { q: 'How long did the Kurukshetra war last?', options: ['Seven days', 'Eighteen days', 'A month', 'A year'], answer: 1 },
      { q: 'Who was secretly Kunti\'s first son?', options: ['Drona', 'Karna', 'Ashwatthama', 'Shakuni'], answer: 1 },
      { q: 'What did Bhishma teach from his bed of arrows?', options: ['Archery', 'How to rule with fairness', 'Astrology', 'Music'], answer: 1 },
    ],
  },
  {
    id: 'departure',
    title: 'Krishna leaves the world',
    source: 'Mahabharata, Mausala Parva; Bhagavata Purana, Book 11',
    scene: 'farewell',
    paras: [
      'Thirty-six years after the war, the Yadavas of Dvaraka quarrelled among themselves and the clan came to an end, as a sage\'s curse had foretold.',
      'Krishna sat quietly beneath a tree in a forest near the sea. A hunter named Jara, mistaking his foot for a deer, shot an arrow. Krishna forgave him and left his earthly body.',
      'Before leaving, Krishna taught his friend Uddhava his last teachings, kept in the Uddhava Gita in the Bhagavata Purana. The sea rose and covered the city of Dvaraka.',
      'Tradition says Kali Yuga began the moment Krishna left the world. The Pandavas gave their kingdom to Arjuna\'s grandson Parikshit and set out on their last journey to the Himalayas.',
    ],
    quiz: [
      { q: 'What happened to the city of Dvaraka?', options: ['It was burned', 'The sea covered it', 'It became the capital of the world', 'It was abandoned in the desert'], answer: 1 },
      { q: 'What did Krishna do for the hunter Jara?', options: ['Punished him', 'Forgave him', 'Made him king', 'Chased him'], answer: 1 },
      { q: 'What began when Krishna left the world?', options: ['Satya Yuga', 'Treta Yuga', 'Kali Yuga', 'A great flood'], answer: 2 },
    ],
  },
];
