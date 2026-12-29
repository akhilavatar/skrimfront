/**
 * Vikram aur Betaal — tale mode. Twenty-five short tales, told the way Betaal
 * tells them on the walk from the tree: a few scenes, then a question about
 * who was right. Most retell the old Vetala stories (public domain) in new
 * words and gently, for all ages; where an old tale isn't right for children,
 * a new tale in the same spirit takes its place. The last two close the story.
 * Each tale has a "king's answer": what wise Vikram says, and why.
 */

import { TALES_I18N, type TaleText } from './talesI18n';

export interface Tale {
  id: number;
  title: string;
  /** Pictures for the scenes, drawn as simple storybook cards. */
  cast: string[][];
  scenes: string[];
  question: string;
  choices: string[];
  /** Index of the king's answer in choices; -1 for the tale with no answer. */
  answer: number;
  king: string;
}

export const TALES: Tale[] = [
  {
    id: 1, title: 'The three who saved the princess',
    cast: [['👸', '💤'], ['🧭', '🛕', '🌿'], ['👸', '✨']],
    scenes: [
      'A princess fell into a deep, enchanted sleep, and no doctor could wake her. Three young men loved her.',
      'The first sat beside her day and night to keep her safe. The second walked to a far temple to fetch holy water. The third searched the forests and found a rare herb.',
      'With the holy water and the herb, she woke up and smiled. All three asked to marry her.',
    ],
    question: 'Which of the three should marry the princess?',
    choices: ['The one who found the herb', 'The one who stayed beside her', 'The one who fetched the water'],
    answer: 1,
    king: 'The one who found the cure gave her life again, like a parent. The one who fetched the water served her like a son. The one who stayed beside her, caring for her every hour, behaved like a husband.',
  },
  {
    id: 2, title: 'The mixed-up heads',
    cast: [['🧑', '👩', '🧑‍🦱'], ['🌊', '✨'], ['🤔', '🧑‍🦱']],
    scenes: [
      'A young woman was travelling with her husband and her brother. They stopped at a magic pool in a goddess\'s temple.',
      'The two men dived in first, and the pool\'s magic played a trick: when they came up, each man\'s head was on the other man\'s body!',
      'The goddess said the woman could keep them that way. She asked herself which of the two was now her husband.',
    ],
    question: 'Which man is her husband now?',
    choices: ['The one with her husband\'s body', 'The one with her husband\'s head', 'Neither of them'],
    answer: 1,
    king: 'The head is where the mind, the memories and the love live. The one with her husband\'s head is her husband.',
  },
  {
    id: 3, title: 'The three gentle queens',
    cast: [['👑', '🪷'], ['🌕', '👑'], ['🥣', '👑']],
    scenes: [
      'A king had three queens, each more delicate than the last. A lotus petal fell on the first queen\'s hand, and it left a bruise.',
      'The second queen sat in the moonlight, and the moonlight left marks on her skin.',
      'The third queen heard, far away, the thump of rice being pounded, and her hands ached as if they had been hit.',
    ],
    question: 'Which queen was the most delicate?',
    choices: ['The first, bruised by a petal', 'The second, marked by moonlight', 'The third, hurt by a sound'],
    answer: 2,
    king: 'The first two were touched by something. The third was hurt by a sound alone, which never touched her at all.',
  },
  {
    id: 4, title: 'The three fussy brothers',
    cast: [['🍚', '👃'], ['🛏️', '🛏️', '🛏️'], ['👂', '🎵']],
    scenes: [
      'Three brothers each said they were the fussiest in the world. The first said the king\'s rice smelled of smoke from a field far away, and the cook said it had grown there.',
      'The second slept on seven soft mattresses and woke with a red line on his back: a single hair lay under the bottom one.',
      'The third heard a musician play one wrong note in a song of a thousand notes and walked out of the hall.',
    ],
    question: 'Which brother was the fussiest?',
    choices: ['The one who smelled the rice', 'The one who felt the hair', 'The one who heard the wrong note'],
    answer: 1,
    king: 'Smelling and hearing are what noses and ears are for. But feeling a single hair through seven mattresses is beyond what anyone\'s body should feel.',
  },
  {
    id: 5, title: 'The prince and the great eagle',
    cast: [['🐍', '🪨'], ['🤴', '🦅'], ['🐍', '🤴', '🦅']],
    scenes: [
      'Each day a great eagle came to a rock by the sea, and each day one snake had to go there to be its meal.',
      'A kind prince took the snake\'s place and lay on the rock wrapped in a red cloth. The eagle carried him into the sky.',
      'The snake whose turn it was ran after them, crying, "Take me, it is my turn!" The eagle was so moved that it promised never to eat snakes again.',
    ],
    question: 'Who was the bravest?',
    choices: ['The prince who took the snake\'s place', 'The snake who came back', 'The eagle who changed its ways'],
    answer: 1,
    king: 'The prince had given things up all his life; for him it was natural. The snake was safe and could have stayed hidden, but chose to come back. That took the most courage.',
  },
  {
    id: 6, title: 'The bride\'s promise',
    cast: [['👰', '🤝'], ['🗡️', '👰'], ['🧑', '🙏']],
    scenes: [
      'Before her wedding, a girl promised her old friend that she would show him her wedding finery first. After the wedding she told her husband, who said, "A promise is a promise. Go."',
      'On the way, a robber stopped her. When he heard why she was walking alone at night, he said, "Keep your jewels. Keep your promise."',
      'Her friend saw her, bowed, and said, "You are another man\'s wife now. Go home with honour." And she did.',
    ],
    question: 'Who was the most generous?',
    choices: ['The husband', 'The robber', 'The old friend'],
    answer: 1,
    king: 'The husband was being fair, and the friend was being proper. But a robber lives by taking, and he gave up the jewels in his hand. That was the greatest kindness.',
  },
  {
    id: 7, title: 'The loyal guard',
    cast: [['💂', '👑'], ['🛕', '💂'], ['👑', '💂', '✨']],
    scenes: [
      'A poor guard named Veeravar served his king faithfully, standing at the gate in rain and storm.',
      'One night he heard that the kingdom was in danger, and he went to the goddess\'s temple and offered to serve her for the rest of his life if she would save the king.',
      'The king followed him, heard everything, and offered to take his place. The goddess, pleased with both, saved the kingdom and let them both go home.',
    ],
    question: 'Whose offer was greater?',
    choices: ['The guard\'s', 'The king\'s', 'They were equal'],
    answer: 1,
    king: 'A guard\'s duty is to protect his king, so he was doing his duty well. But a king offering himself for a servant went beyond any duty.',
  },
  {
    id: 8, title: 'The lion made of bones',
    cast: [['📚', '🧑', '🧑', '🧑', '🧑'], ['🦴', '🦁'], ['🌳', '🧑']],
    scenes: [
      'Four brothers went out to show what they had learned. Three had studied great magic. The fourth had only common sense.',
      'In the forest they found a lion\'s bones. One put the bones together, one gave it skin, and the third said, "I will give it life!" The fourth said, "Wait, let me climb this tree first."',
      'The lion woke up roaring and chased the three brothers all the way out of the forest. The fourth climbed down safely and walked home.',
    ],
    question: 'Who was the most foolish?',
    choices: ['The one who put the bones together', 'The one who gave it skin', 'The one who gave it life'],
    answer: 2,
    king: 'By then anyone could see it was a lion. The one who gave it life used great learning with no sense at all.',
  },
  {
    id: 9, title: 'The four gifts for the princess',
    cast: [['👸', '🤔'], ['🏹', '🧵', '🐦', '🎨'], ['👸', '💍']],
    scenes: [
      'A princess said she would marry the young man with the most useful skill. Four came to the palace.',
      'One could weave cloth so fine it fitted through a ring. One understood the language of birds. One painted pictures that looked alive. One was an archer who never missed.',
      'That very week, bandits came to the city gates.',
    ],
    question: 'Whose skill was the most useful that week?',
    choices: ['The weaver\'s', 'The bird-talker\'s', 'The archer\'s', 'The painter\'s'],
    answer: 2,
    king: 'Every skill is good, but the right skill is the one that is needed. With bandits at the gate, the archer could protect everyone.',
  },
  {
    id: 10, title: 'The thief and the merchant\'s daughter',
    cast: [['🦹', '⛓️'], ['👩', '🦹'], ['💰', '😄']],
    scenes: [
      'A thief was caught and was about to be taken to prison. As he passed, a merchant\'s daughter saw him and said, "I will marry him."',
      'Her father begged her to change her mind, and offered the thief\'s family gold so they would refuse. The thief first wept, then laughed out loud.',
      'He laughed so hard that the guards stopped and asked him why.',
    ],
    question: 'Why did the thief first weep and then laugh?',
    choices: ['He wept for his old life and laughed at how strange luck is', 'He was afraid and then went mad', 'He laughed at the guards'],
    answer: 0,
    king: 'He wept for the life he had wasted, and he laughed because a girl saw something good in him that no one else had. Life can turn in ways no one expects.',
  },
  {
    id: 11, title: 'The flute in the forest',
    cast: [['🧒', '🪈'], ['🐅', '🎶'], ['🧒', '🐅', '🌙']],
    scenes: [
      'A shepherd boy played his bamboo flute every evening at the edge of the forest.',
      'One night a tiger crept close. The boy was frightened, but he kept playing, slow and soft. The tiger lay down and listened.',
      'Every night after that, the tiger came to listen, and no tiger ever troubled the village again.',
    ],
    question: 'What saved the boy?',
    choices: ['His courage to keep playing', 'The tiger was not hungry', 'His flute was magic'],
    answer: 0,
    king: 'Fear tells you to run, and a tiger chases what runs. The boy\'s courage to stay calm and keep playing is what saved him.',
  },
  {
    id: 12, title: 'The two brothers and the field',
    cast: [['👨‍🌾', '👨‍🌾'], ['🌾', '🌙'], ['🤗']],
    scenes: [
      'Two brothers shared a field and split the harvest equally. One brother had a big family; the other lived alone.',
      'The lonely brother thought, "My brother has many mouths to feed," and each night he carried a sack of grain to his brother\'s store. The other thought, "My brother has no one to care for him in old age," and carried a sack the other way.',
      'Every morning both stores were full again. One night they met in the middle of the field with their sacks.',
    ],
    question: 'Who was kinder?',
    choices: ['The brother with the big family', 'The brother who lived alone', 'They were equally kind'],
    answer: 2,
    king: 'Each thought only of the other\'s need and gave in secret. Their kindness was the same size.',
  },
  {
    id: 13, title: 'The washerman\'s donkey',
    cast: [['🫏', '🧺'], ['🐕', '🦹'], ['🫏', '🔊']],
    scenes: [
      'A washerman had a dog and a donkey. One night a thief crept into the house, but the dog, angry that its master had forgotten to feed it, stayed quiet.',
      'The donkey said, "That\'s not right!" and brayed as loudly as it could to wake the master.',
      'The washerman woke up, saw nothing, and scolded the donkey for the noise. The thief got away.',
    ],
    question: 'Who did the right thing?',
    choices: ['The dog, who stayed quiet', 'The donkey, who tried to help', 'Neither'],
    answer: 1,
    king: 'The donkey\'s way was clumsy, but its heart was right. The dog let its master come to harm over a grudge.',
  },
  {
    id: 14, title: 'The wise judge and the baby',
    cast: [['👩', '👶', '👩'], ['⚖️', '👑'], ['👩', '👶']],
    scenes: [
      'Two women came before the king, each saying a baby was hers.',
      'The king\'s judge said, "Let the one who is strong enough pull the child to her side." Both took an arm.',
      'One pulled hard. The other let go at once, so the baby would not be hurt.',
    ],
    question: 'Who is the baby\'s true mother?',
    choices: ['The one who pulled harder', 'The one who let go', 'We can\'t tell'],
    answer: 1,
    king: 'A true mother would rather lose the argument than see her child hurt.',
  },
  {
    id: 15, title: 'The parrot and the mynah',
    cast: [['🦜', '🐦'], ['👦', '👧'], ['🤔']],
    scenes: [
      'A parrot and a mynah lived in the same cage and argued all day. The parrot said boys are unkind, and the mynah said girls are unkind.',
      'Each told a story of someone who had been selfish and cruel: the parrot about a greedy son, the mynah about a proud daughter.',
      'At the end they asked the king to say who was right.',
    ],
    question: 'Who is right, the parrot or the mynah?',
    choices: ['The parrot', 'The mynah', 'Neither; kindness has nothing to do with being a boy or a girl'],
    answer: 2,
    king: 'In both stories the unkindness came from greed and pride, not from being a boy or a girl. Good and bad can be found in anyone.',
  },
  {
    id: 16, title: 'The rich man\'s three sons',
    cast: [['👴', '🪙🪙🪙'], ['🌾', '🧶', '🕯️'], ['🏠', '✨']],
    scenes: [
      'A rich old man gave each of his three sons one coin and said, "Fill this big empty room with something, and the house is yours."',
      'The first son filled half the room with straw. The second hung bundles of cotton that filled a little more.',
      'The third son bought a single small lamp and lit it, and its light reached every corner.',
    ],
    question: 'Who should get the house?',
    choices: ['The son with straw', 'The son with cotton', 'The son with the lamp'],
    answer: 2,
    king: 'The third son understood that some things fill a room without taking up space. Wisdom is worth more than the biggest pile.',
  },
  {
    id: 17, title: 'The magic pot',
    cast: [['🏺', '✨'], ['🧔', '🏺', '🧔'], ['🧒', '🏺']],
    scenes: [
      'Two neighbours found a pot that filled itself with rice every morning. One said, "I saw it first." The other said, "It was in my field."',
      'They argued for so long that the rice spilled and went bad, day after day.',
      'A small child asked, "Why not cook it together and feed both your families?" The pot never ran empty again.',
    ],
    question: 'Who was the wisest?',
    choices: ['The one who saw it first', 'The one who owned the field', 'The child'],
    answer: 2,
    king: 'The neighbours fought over owning it while the rice went to waste. The child cared about the rice feeding people.',
  },
  {
    id: 18, title: 'The learned scholar and the boatman',
    cast: [['🧓', '📜', '⛵'], ['⛈️', '🌊'], ['🧑‍✈️', '🏊']],
    scenes: [
      'A proud scholar crossed a river in a boat and asked the boatman, "Do you know grammar? Astronomy? Poetry?" The boatman said no each time. "Then half your life is wasted," said the scholar.',
      'A storm came, and the boat began to sink.',
      'The boatman asked, "Can you swim, sir?" The scholar said no. "Then your whole life is about to be wasted," said the boatman, and he carried him safely to shore.',
    ],
    question: 'What is the lesson of this tale?',
    choices: ['Every kind of knowledge has its time and place', 'Swimming is better than reading', 'Never take a boat'],
    answer: 0,
    king: 'The scholar looked down on knowledge he didn\'t have. Book learning and the boatman\'s skill are both valuable, each when it\'s needed.',
  },
  {
    id: 19, title: 'The honest woodcutter',
    cast: [['🪓', '🌊'], ['🧜', '🪓'], ['🪓', '🎁']],
    scenes: [
      'A poor woodcutter dropped his iron axe into a deep river and sat down sadly.',
      'A river spirit rose with a golden axe and asked, "Is this yours?" "No," he said. Then a silver axe. "No." Then his own iron axe. "Yes, that\'s mine!"',
      'The spirit gave him all three. His greedy neighbour threw his own axe in, claimed the golden one, and got nothing at all.',
    ],
    question: 'Why did the neighbour get nothing?',
    choices: ['Because he lied', 'Because he threw it on purpose', 'Because the spirit ran out of axes'],
    answer: 0,
    king: 'The spirit rewarded honesty, not luck. The neighbour reached for gold with a lie and lost even his own axe.',
  },
  {
    id: 20, title: 'The king\'s three questions',
    cast: [['👑', '❓'], ['🧙', '🌱'], ['👑', '🤕', '🙏']],
    scenes: [
      'A king wished to know: when is the best time to act, who is the most important person, and what is the most important thing to do?',
      'He went to a hermit, who was digging his garden and said nothing. The king helped him dig. Then a wounded man came running from the forest, and the king cared for him all night.',
      'In the morning the man confessed he had come to harm the king, and now he would serve him forever. The hermit finally spoke.',
    ],
    question: 'What answer did the hermit give?',
    choices: ['Now is the time; the person in front of you matters most; doing them good is the task', 'Only kings matter', 'Wait for the right moment', ],
    answer: 0,
    king: 'The king learned it by living it: the only time is now, the most important person is the one you are with, and the most important thing is to do them good.',
  },
  {
    id: 21, title: 'The elephant and the blind travellers',
    cast: [['🐘', '🧑‍🦯', '🧑‍🦯', '🧑‍🦯'], ['🐘', '🤚'], ['🗣️', '🗣️', '🗣️']],
    scenes: [
      'Three travellers who could not see met an elephant on the road.',
      'One touched its trunk and said, "An elephant is like a snake." One touched its leg: "No, it\'s like a tree." One touched its ear: "You\'re both wrong, it\'s like a big fan."',
      'They argued all the way to the next village.',
    ],
    question: 'Who was right?',
    choices: ['Each was partly right, and none had the whole picture', 'The one who touched the trunk', 'The one who touched the leg'],
    answer: 0,
    king: 'Each told the truth about the part he touched. Wise people listen to each other to see the whole.',
  },
  {
    id: 22, title: 'The jackal who fell in the dye',
    cast: [['🦊', '🪣'], ['🦊💙', '🦁', '🐘'], ['🦊', '🌕', '🎵']],
    scenes: [
      'A jackal fell into a tub of blue dye and came out bright blue.',
      'The animals of the forest had never seen such a creature. "I am your new king, sent from the sky," it said, and even the lion bowed.',
      'One full-moon night, other jackals howled far away, and the blue jackal could not help howling back. Everyone knew what it really was.',
    ],
    question: 'What gave the jackal away?',
    choices: ['Its own nature', 'The rain washing the colour off', 'The lion\'s cleverness'],
    answer: 0,
    king: 'You can change your colour, but not who you are inside. Pretending lasts only until your true self speaks.',
  },
  {
    id: 23, title: 'The well that belonged to everyone',
    cast: [['🧔', '🪙', '🕳️'], ['👨‍🌾', '🪣'], ['🧒', '💡']],
    scenes: [
      'A clever man sold his well to a farmer for a good price.',
      'The next day he stopped the farmer from drawing water. "I sold you the well," he said, "but not the water in it."',
      'A young judge said, "Then your water is sitting in the farmer\'s well. Pay him rent for keeping it there, or take it out today."',
    ],
    question: 'Who won the argument?',
    choices: ['The farmer', 'The clever man', 'Nobody'],
    answer: 0,
    king: 'The trick was turned back on the trickster. If the water was his, he was using the farmer\'s well to keep it.',
  },
  {
    id: 24, title: 'The riddle with no answer',
    cast: [['🧔', '🧑'], ['👣', '👣'], ['👶', '👶', '❓']],
    scenes: [
      'A father and his son were travelling through a forest when they found two sets of footprints, a big pair and a small pair. They belonged to a widowed queen and her grown-up daughter, who had lost their way.',
      'The father said, "I will marry the one with the small feet." The son said, "And I the one with the big feet." So the father married the daughter, and the son married the mother.',
      'In time, both couples had children.',
    ],
    question: 'What is the relation between the two couples\' children?',
    choices: ['Cousins', 'Brother and sister', 'Uncle and nephew', 'There is no simple name for it'],
    answer: -1,
    king: 'For the first time, wise Vikram was silent. He thought and thought and could not answer. Betaal laughed with delight and said, "At last, a riddle that beats the king!"',
  },
  {
    id: 25, title: 'Betaal\'s warning',
    cast: [['🧙', '🔥'], ['👑', '🙇'], ['👑', '🌅', '😄']],
    scenes: [
      'Because the king was honest enough to stay silent, Betaal told him a secret: the magician who sent him was planning to trick him.',
      '"He will ask you to bow before the fire, and then push you in. Ask him to show you how to bow first."',
      'Vikram did just that, and when the magician bowed low, the king caught him in his own trap. The magician ran away, never to be seen again, and Betaal flew off laughing, a friend at last.',
    ],
    question: 'What saved the king in the end?',
    choices: ['His honesty and a little cleverness', 'His sword', 'Luck'],
    answer: 0,
    king: 'Vikram\'s honesty made Betaal his friend, and the friend\'s warning, used cleverly, saved him.',
  },
];

/** Tale mode progress: which tales were finished, and what you picked. */
const KEY = 'betaal_tales_v1';
export interface TaleProgress { done: Record<number, number> }

export function loadTales(): TaleProgress {
  try { const j = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<TaleProgress>; return { done: j.done ?? {} }; } catch { return { done: {} }; }
}
export function saveTale(p: TaleProgress, id: number, pick: number): TaleProgress {
  const next = { done: { ...p.done, [id]: pick } };
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* ignore */ }
  return next;
}
// Round 6: tales are no longer locked behind puzzles. The first 3 are open, then one more opens
// each night (India date) you play anything: tonight's riddle, a puzzle or a tale.
const NIGHTS = 'betaal_nights_v1';
export const FIRST_OPEN_TALES = 3;
export function loadNights(): string[] {
  try { const j = JSON.parse(localStorage.getItem(NIGHTS) ?? '[]'); return Array.isArray(j) ? j.filter((d) => typeof d === 'string') : []; } catch { return []; }
}
/** Notes that the player played tonight (an India date, YYYY-MM-DD). Returns the nights played so far. */
export function markPlayed(day: string): string[] {
  const nights = loadNights();
  if (nights.includes(day)) return nights;
  const next = [...nights, day].sort().slice(-400);
  try { localStorage.setItem(NIGHTS, JSON.stringify(next)); } catch { /* ignore */ }
  return next;
}
/** How many tales are open after playing on this many nights: 3, then one more each night after the first. */
export function talesOpen(nightsPlayed: number): number {
  return Math.min(TALES.length, Math.max(FIRST_OPEN_TALES, FIRST_OPEN_TALES - 1 + nightsPlayed));
}
/** The tales in a language (titles, scenes, question, choices and the king's words); English where missing. */
export function talesIn(lang: string): Tale[] {
  const rows = (TALES_I18N as Record<string, TaleText[] | undefined>)[lang];
  if (!rows) return TALES;
  return TALES.map((t) => {
    const r = rows.find((x) => x.id === t.id);
    if (!r || r.scenes.length !== t.scenes.length || r.choices.length !== t.choices.length) return t;
    return { ...t, title: r.title, scenes: r.scenes, question: r.question, choices: r.choices, king: r.king };
  });
}
/** True when the pick matches the king's answer (any pick counts on the tale with no answer). */
export function agreesWithKing(t: Tale, pick: number): boolean {
  return t.answer === -1 ? pick === t.choices.length - 1 : pick === t.answer;
}
