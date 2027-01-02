/**
 * Sanatana Dharma round 3: Kali Yuga, our age. What the Bhagavata Purana says
 * about it, a few of the saints and poets who kept devotion alive, and the
 * prophecy of Kalki. Saints' lives follow their traditional biographies;
 * dates are the ones tradition and most historians give.
 */
import type { StoryChapter } from '../types';

export const KALI: StoryChapter[] = [
  {
    id: 'parikshit',
    title: 'King Parikshit meets Kali',
    source: 'Bhagavata Purana, Book 1, chapters 16 and 17',
    scene: 'kaliage',
    paras: [
      'Arjuna\'s grandson Parikshit was ruling when Kali Yuga began. On a journey he saw something strange: a bull standing on one leg, and a cow in tears. A man dressed as a king was beating them.',
      'The bull was Dharma, who once stood on four legs, and the cow was Bhumi, the Earth, weeping because Krishna had left. The man was Kali, the spirit of this age.',
      'Parikshit raised his sword. Kali fell at his feet and begged for mercy. A king does not strike someone who surrenders, so Parikshit let him live, but told him to leave his kingdom.',
      '"Where can I go? You rule the whole world," said Kali. Parikshit gave him only the places where people gamble, get drunk, are cruel and are greedy for gold. So the Bhagavata says Kali lives wherever those are found.',
    ],
    quiz: [
      { q: 'How many legs was the bull of Dharma standing on?', options: ['Four', 'Three', 'Two', 'One'], answer: 3 },
      { q: 'Why did Parikshit spare Kali?', options: ['Kali was too strong', 'Kali surrendered', 'Krishna told him to', 'He forgot'], answer: 1 },
      { q: 'Who was the weeping cow?', options: ['Kamadhenu', 'Bhumi, the Earth', 'Surabhi', 'Nandini'], answer: 1 },
    ],
  },
  {
    id: 'name',
    title: 'The gift of our age',
    source: 'Bhagavata Purana, Book 12, chapter 3; Vishnu Purana, Book 6, chapter 2',
    scene: 'veena',
    paras: [
      'The Puranas do not hide how hard Kali Yuga is. People forget their promises, the strong take from the weak, and life feels short and busy.',
      'But the Bhagavata gives this age one great gift. What people reached by meditation in Satya Yuga, by sacred fire rituals in Treta and by worship in Dvapara can be reached in Kali Yuga by sincerely singing and remembering the divine name.',
      'The Vishnu Purana tells how the sage Vyasa once came out of the river and called out, "Kali is good! Kali is good!" The sages asked why. Because, he said, a little sincere effort in this age goes a very long way.',
      'That is why the saints of this age sang. The next chapters tell a few of their stories.',
    ],
    quiz: [
      { q: 'What way to the divine does the Bhagavata name for Kali Yuga?', options: ['Long meditation', 'Great fire rituals', 'Singing and remembering the divine name', 'Temple building'], answer: 2 },
      { q: 'What did Vyasa call out when he came out of the river?', options: ['"Kali is good!"', '"Kali is ending!"', '"Satya has returned!"', '"Dharma has fallen!"'], answer: 0 },
      { q: 'Why did Vyasa praise this age?', options: ['It is the longest', 'A little sincere effort goes a long way', 'It has no suffering', 'It has many kings'], answer: 1 },
    ],
  },
  {
    id: 'shankara',
    title: 'Adi Shankara walks across India',
    source: 'Traditional biographies (Shankara Digvijaya); dated by most historians to the 8th century',
    scene: 'saint',
    paras: [
      'Shankara was born in Kaladi in Kerala to Aryamba and Shivaguru. He learned the Vedas so quickly that his teachers were amazed, and he longed to become a sannyasi.',
      'His widowed mother would not let him go. One day, bathing in the river, a crocodile caught his leg. He called out: "Let me take sannyasa now, at least at the end." She agreed, and the crocodile let him go.',
      'He walked north to the Narmada, where his guru Govinda Bhagavatpada taught him. Still very young, he wrote commentaries on the Upanishads, the Bhagavad Gita and the Brahma Sutras, teaching Advaita: that the self and the divine are one.',
      'He walked the length of India, debating with scholars and reviving temples, and founded four mathas in the four directions: Sringeri, Dwarka, Puri and Jyotirmath. Tradition says he left the world at thirty-two.',
    ],
    quiz: [
      { q: 'Where was Adi Shankara born?', options: ['Kashi', 'Kaladi in Kerala', 'Sringeri', 'Puri'], answer: 1 },
      { q: 'What caught Shankara\'s leg in the river?', options: ['A snake', 'A crocodile', 'A fishing net', 'A tree root'], answer: 1 },
      { q: 'What does Advaita teach?', options: ['The self and the divine are one', 'Only rituals matter', 'There are many separate gods', 'The world is ruled by fate'], answer: 0 },
    ],
  },
  {
    id: 'ramanuja',
    title: 'Ramanuja shares the mantra with everyone',
    source: 'Sri Vaishnava traditional biographies (Guruparampara Prabhavam); dated 11th to 12th century',
    scene: 'temple',
    paras: [
      'Ramanuja was born in Sriperumbudur in Tamil Nadu. He became a great teacher of Vishishtadvaita, the teaching that the soul and the world are one with the divine and yet truly distinct, like the body and the one who lives in it.',
      'He went to the teacher Thirukoshtiyur Nambi to learn the sacred eight-syllable mantra of Narayana. Nambi made him come back eighteen times before agreeing, and made him promise to keep it secret.',
      'Ramanuja climbed the tower of the temple at once and called the mantra out to everyone gathered below, whatever their caste.',
      'His teacher was angry: "You will suffer for breaking your word." Ramanuja said, "If all these people are saved, I am happy to suffer." Nambi embraced him and called him "Emperumanar", our lord.',
    ],
    quiz: [
      { q: 'Where was Ramanuja born?', options: ['Srirangam', 'Sriperumbudur', 'Madurai', 'Tirupati'], answer: 1 },
      { q: 'What did Ramanuja do with the secret mantra?', options: ['Kept it secret', 'Called it out from the temple tower to everyone', 'Wrote it on a wall', 'Gave it only to kings'], answer: 1 },
      { q: 'How many times did Ramanuja go back to his teacher?', options: ['Three', 'Seven', 'Eighteen', 'Twenty-one'], answer: 2 },
    ],
  },
  {
    id: 'kannappa',
    title: 'Kannappa, the hunter who gave his eyes',
    source: 'Periya Puranam (12th century Tamil); also told at the Srikalahasti temple',
    scene: 'forest',
    paras: [
      'Thinnan was a young hunter who came across a Shiva linga in the forest near Srikalahasti. He felt a love for it he could not explain.',
      'He knew no rituals. He carried water to it in his mouth, flowers in his hair, and offered the best of what he hunted. The temple priest who came each morning was shocked, but Shiva was moved by the hunter\'s love.',
      'One day Thinnan saw that one eye of the linga was bleeding. Without a second thought he took out his own eye and placed it there, and the bleeding stopped.',
      'Then the other eye began to bleed. He put his foot on the spot so he could find it, and began to take out his second eye. Shiva stopped his hand, healed him and called him Kannappa, "the one who gave his eye". He is one of the sixty-three Nayanar saints.',
    ],
    quiz: [
      { q: 'Where is the temple of Kannappa\'s story?', options: ['Srikalahasti', 'Madurai', 'Rameswaram', 'Kashi'], answer: 0 },
      { q: 'Why did Thinnan place his foot on the linga?', options: ['To rest', 'To mark where the second eye was', 'Out of anger', 'To clean it'], answer: 1 },
      { q: 'Which group of saints is Kannappa counted among?', options: ['The Alvars', 'The sixty-three Nayanars', 'The Saptarishis', 'The Siddhas of Kashi'], answer: 1 },
    ],
  },
  {
    id: 'meera',
    title: 'Meera and her Giridhar',
    source: 'Traditional accounts and her songs; 16th century',
    scene: 'veena',
    paras: [
      'As a little girl in Rajasthan, Meera was given an image of Krishna, and from that day she thought of him as her own. She called him Giridhar Gopal, the cowherd who lifted the hill.',
      'She was married into the royal family of Mewar, but her heart stayed with Krishna. She sang and danced in temples with ordinary devotees, which her royal in-laws thought was shameful.',
      'Tradition says they sent her a cup of poison, and she drank it as an offering to Krishna, and it did her no harm. A snake sent in a basket became a garland of flowers.',
      'Meera left the palace and went to Vrindavan and then Dwarka, singing all the way. Her songs are still sung across India. Tradition says she merged into Krishna\'s image at Dwarka.',
    ],
    quiz: [
      { q: 'What did Meera call Krishna?', options: ['Giridhar Gopal', 'Vitthala', 'Jagannatha', 'Ranganatha'], answer: 0 },
      { q: 'What happened when Meera drank the poison?', options: ['She fell ill', 'It did her no harm', 'She refused it', 'It turned to water'], answer: 1 },
      { q: 'Where does tradition say Meera merged with Krishna\'s image?', options: ['Mathura', 'Dwarka', 'Puri', 'Udupi'], answer: 1 },
    ],
  },
  {
    id: 'annamacharya',
    title: 'Annamacharya\'s songs for Venkateswara',
    source: 'Tallapaka family records and the copper-plate collection at Tirumala; 1408 to 1503',
    scene: 'temple',
    paras: [
      'Annamacharya was born in Tallapaka, in today\'s Andhra Pradesh. As a boy he went up the hills of Tirumala and felt he had come home to Lord Venkateswara.',
      'Tradition says he promised to sing at least one song for the Lord every day. Over his long life he wrote about thirty-two thousand sankirtanas in Telugu and Sanskrit.',
      'His songs speak of everyday life, of love for the divine and of the equality of all people before God. His family had them carved on copper plates, and about twelve thousand survive at Tirumala.',
      'He is called the grandfather of Telugu song, and his kirtanas are still sung in temples and concert halls every day.',
    ],
    quiz: [
      { q: 'Which deity did Annamacharya sing for?', options: ['Venkateswara', 'Shiva', 'Ganesha', 'Murugan'], answer: 0 },
      { q: 'About how many songs did he write?', options: ['Three hundred', 'Three thousand', 'Thirty-two thousand', 'A million'], answer: 2 },
      { q: 'Where were his songs preserved?', options: ['On palm leaves in Kashi', 'On copper plates', 'In a king\'s library', 'Only in memory'], answer: 1 },
    ],
  },
  {
    id: 'thyagaraja',
    title: 'Thyagaraja and the king\'s gold',
    source: 'Traditional accounts and his kritis; 1767 to 1847',
    scene: 'veena',
    paras: [
      'Thyagaraja was born in Thiruvarur in Tamil Nadu and lived in Thiruvaiyaru on the banks of the Kaveri. From childhood he sang for Rama.',
      'His music became famous, and the king of Thanjavur invited him to the royal court with the promise of wealth. Thyagaraja declined with a song asking, "Is wealth true happiness, or is the nearness of Rama?"',
      'He lived simply, collecting rice each day as alms while singing in the streets. His five great Pancharatna kritis are among the best loved works of Carnatic music.',
      'Every year at Thiruvaiyaru, musicians gather at his samadhi for the Thyagaraja Aradhana and sing the Pancharatna kritis together.',
    ],
    quiz: [
      { q: 'Which deity did Thyagaraja sing for?', options: ['Rama', 'Krishna', 'Shiva', 'Devi'], answer: 0 },
      { q: 'Why did he decline the king\'s invitation?', options: ['He was ill', 'He valued Rama above wealth', 'He was travelling', 'He disliked music at court'], answer: 1 },
      { q: 'What are the Pancharatna kritis?', options: ['Five great songs', 'Five temples', 'Five disciples', 'Five instruments'], answer: 0 },
    ],
  },
  {
    id: 'kalki',
    title: 'Kalki, the one who will come',
    source: 'Bhagavata Purana, Book 12, chapter 2; Vishnu Purana, Book 4, chapter 24',
    scene: 'horse',
    paras: [
      'The Puranas say that at the very end of Kali Yuga, when dharma has almost vanished, Vishnu will come once more as Kalki.',
      'He will be born in a village called Shambhala, in the home of a good brahmin named Vishnuyasha, and will ride a swift white horse named Devadatta.',
      'Kalki will end the rule of cruelty and greed. Then the minds of people will become clear again, and a new Satya Yuga will begin.',
      'So the wheel of the yugas keeps turning: from the age of truth, down to our age, and back to truth again. The Puranas ask us not to wait for that day, but to live by dharma now.',
    ],
    quiz: [
      { q: 'In which village will Kalki be born?', options: ['Ayodhya', 'Shambhala', 'Mathura', 'Kaladi'], answer: 1 },
      { q: 'What is the name of Kalki\'s horse?', options: ['Uchchaihshravas', 'Devadatta', 'Chetak', 'Airavata'], answer: 1 },
      { q: 'What begins after Kalki comes?', options: ['A new Satya Yuga', 'Treta Yuga', 'The end of all time', 'Dvapara Yuga'], answer: 0 },
    ],
  },
];
