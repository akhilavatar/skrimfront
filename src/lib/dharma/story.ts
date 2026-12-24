/**
 * Dharmakshetra — the story told in painted still scenes.
 *
 * Source: the Critical Edition of the Mahabharata (Bhandarkar Oriental
 * Research Institute, Pune). All text here is written in our own words and
 * kept short. Other versions tell some parts differently, and the story book
 * says so.
 *
 * Every scene is a DRAFT until a Mahabharata scholar checks it. The server
 * setting DHARMA_STORY_CHECKED lists the checked scene ids; on the live site
 * an unchecked scene does not show at all (its story level can still be
 * played, with its short neutral title). On test servers
 * (DHARMA_STORY_SHOW_DRAFTS) drafts show, marked "Draft".
 *
 * Some events are told only here and never played: the dice game, Draupadi's
 * court (shown in silhouette), Arjuna and Shiva as the hunter, Abhimanyu's
 * death and the night raid. The burning of Khandava forest is left out.
 * Krishna is a guide and charioteer and never fights.
 *
 * Text is English for now; it is translated once the scholar has checked it,
 * so translators work from the checked words.
 */

/** Painted backdrops for a scene. */
export type Setting = 'palace' | 'court' | 'field' | 'forest' | 'river' | 'night' | 'battlefield' | 'chariot' | 'hermitage';
/** Who stands in a scene: kinds of figure, painted as flat shapes with outlines. */
export type FigureKind = 'prince' | 'king' | 'queen' | 'guru' | 'elder' | 'warrior' | 'crowd' | 'krishna' | 'sage' | 'child' | 'woman';
export interface Figure { kind: FigureKind; x: number; scale?: number; colour?: string; silhouette?: boolean; label?: string }
export interface Panel { setting: Setting; figures: Figure[]; text: string }
export interface Scene {
  id: string;
  part: number;
  /** the level it belongs to: it plays the first time that level is opened, and the book opens it once that level is reached */
  at: number;
  title: string;
  panels: Panel[];
  /** told only in this scene, never played */
  storyOnly?: boolean;
  /** plays after the level is won (instead of before it is played) */
  after?: boolean;
}

const P = (setting: Setting, figures: Figure[], text: string): Panel => ({ setting, figures, text });

export const SCENES: Scene[] = [
  {
    id: 'p1_return', part: 1, at: 1, title: 'The five come to Hastinapur',
    panels: [
      P('forest', [{ kind: 'queen', x: 0.5, label: 'Kunti' }, { kind: 'child', x: 0.28 }, { kind: 'child', x: 0.38 }, { kind: 'child', x: 0.62 }, { kind: 'child', x: 0.72 }, { kind: 'child', x: 0.82, scale: 0.8 }],
        'King Pandu has died in the forest. Queen Kunti brings his five young sons, Yudhishthira, Bhima, Arjuna, Nakula and Sahadeva, home to Hastinapur.'),
      P('palace', [{ kind: 'elder', x: 0.3, label: 'Bhishma' }, { kind: 'king', x: 0.55, label: 'Dhritarashtra' }, { kind: 'child', x: 0.78 }, { kind: 'child', x: 0.86 }],
        'Their grandsire Bhishma welcomes them. Their uncle, King Dhritarashtra, has a hundred sons, led by the eldest, Duryodhana. The cousins grow up together, and so does a rivalry.'),
    ],
  },
  {
    id: 'p1_river', part: 1, at: 30, title: 'Bhima and the river', storyOnly: true,
    panels: [
      P('river', [{ kind: 'prince', x: 0.5, label: 'Bhima', scale: 1.15 }],
        'Bhima is the strongest of the boys, and he likes to win. In a game by the river he is made to fall asleep and is carried away by the water.'),
      P('river', [{ kind: 'prince', x: 0.5, label: 'Bhima', scale: 1.15 }, { kind: 'sage', x: 0.25, colour: '#0e7490' }, { kind: 'sage', x: 0.75, colour: '#0e7490' }],
        'The Nagas who live beneath the river take care of him and send him home stronger than before. Kunti tells her sons to stay watchful and keep together.'),
    ],
  },
  {
    id: 'p1_drona', part: 1, at: 41, title: 'Drona, the teacher',
    panels: [
      P('field', [{ kind: 'guru', x: 0.5, label: 'Drona' }, { kind: 'child', x: 0.2 }, { kind: 'child', x: 0.32 }, { kind: 'child', x: 0.7 }, { kind: 'child', x: 0.82 }],
        'Bhishma brings the teacher Drona to train all the princes. Drona teaches the bow, the mace, the sword, the spear and the chariot.'),
      P('field', [{ kind: 'guru', x: 0.35, label: 'Drona' }, { kind: 'prince', x: 0.65, label: 'Arjuna' }],
        'Arjuna practises day and night, even in the dark. Drona sees his care and promises to make him the finest archer of all.'),
    ],
  },
  {
    id: 'p1_test', part: 1, at: 120, title: 'Only the target',
    panels: [
      P('forest', [{ kind: 'guru', x: 0.25, label: 'Drona' }, { kind: 'prince', x: 0.55, label: 'Arjuna' }, { kind: 'crowd', x: 0.82 }],
        'Drona sets a wooden bird high in a tree and asks each pupil what he sees. One by one they name the tree, the branches and their brothers.'),
      P('forest', [{ kind: 'prince', x: 0.5, label: 'Arjuna' }],
        'Arjuna says he sees only the bird’s eye. Drona tells him to shoot.'),
    ],
  },
  {
    id: 'p1_tournament', part: 1, at: 480, title: 'The tournament',
    panels: [
      P('field', [{ kind: 'crowd', x: 0.15 }, { kind: 'crowd', x: 0.85 }, { kind: 'prince', x: 0.5, label: 'Arjuna' }],
        'Drona holds a tournament so the city can see what the princes have learned. Bhima and Duryodhana show the mace; Arjuna shows the bow and the astras of fire, water and wind.'),
      P('field', [{ kind: 'warrior', x: 0.62, label: 'Karna', colour: '#b45309' }, { kind: 'prince', x: 0.38, label: 'Arjuna' }, { kind: 'crowd', x: 0.12 }],
        'A stranger, Karna, steps into the arena and matches Arjuna’s feats. When he is asked about his birth, Duryodhana makes him king of Anga on the spot. A long friendship begins.'),
    ],
  },
  {
    id: 'p1_fee', part: 1, at: 800, title: 'Drona’s teaching fee',
    panels: [
      P('palace', [{ kind: 'guru', x: 0.5, label: 'Drona' }, { kind: 'prince', x: 0.2 }, { kind: 'prince', x: 0.8 }],
        'As his teaching fee, Drona asks his pupils to bring him King Drupada of Panchala, a friend of his youth who once turned him away.'),
      P('battlefield', [{ kind: 'warrior', x: 0.3 }, { kind: 'warrior', x: 0.45 }, { kind: 'king', x: 0.72, label: 'Drupada' }],
        'The Pandavas march on Panchala. In the end Arjuna faces Drupada himself.'),
    ],
  },
  {
    id: 'p1_after', part: 1, at: 1000, after: true, title: 'Half a kingdom',
    panels: [
      P('court', [{ kind: 'guru', x: 0.35, label: 'Drona' }, { kind: 'king', x: 0.65, label: 'Drupada' }],
        'Drupada is brought before Drona. Drona spares him and returns half his kingdom, keeping the other half, so that they meet as equals.'),
      P('hermitage', [{ kind: 'king', x: 0.5, label: 'Drupada' }],
        'Drupada goes home with peace on the outside and a wish in his heart, which will shape what comes later.'),
    ],
  },
  {
    id: 'p2_lac', part: 2, at: 1001, title: 'The house of lac',
    panels: [
      P('palace', [{ kind: 'prince', x: 0.35, label: 'Duryodhana', colour: '#a16207' }, { kind: 'elder', x: 0.65, label: 'Purochana', colour: '#57534e' }],
        'Duryodhana cannot bear that the people love Yudhishthira. He has a fine house built for the Pandavas at Varanavata, made of lac and other things that burn easily.'),
      P('palace', [{ kind: 'elder', x: 0.4, label: 'Vidura' }, { kind: 'prince', x: 0.62, label: 'Yudhishthira', colour: '#ca8a04' }],
        'Their uncle Vidura warns Yudhishthira in words only the two of them understand. The Pandavas go to Varanavata and keep watch.'),
    ],
  },
  {
    id: 'p2_tunnel', part: 2, at: 1060, title: 'The tunnel',
    panels: [
      P('night', [{ kind: 'sage', x: 0.3, label: 'The miner', colour: '#78350f' }, { kind: 'prince', x: 0.62, label: 'Bhima', scale: 1.15 }],
        'A miner sent by Vidura digs a secret tunnel from the house into the forest. When the time comes, the house is set alight and the Pandavas slip away under the ground.'),
    ],
  },
  {
    id: 'p2_hidimba', part: 2, at: 1200, title: 'Hidimba’s forest',
    panels: [
      P('forest', [{ kind: 'warrior', x: 0.7, label: 'Hidimba', colour: '#3f3f46', scale: 1.3 }, { kind: 'woman', x: 0.45, label: 'Hidimbi' }, { kind: 'prince', x: 0.2, label: 'Bhima', scale: 1.15 }],
        'Deep in the forest lives the rakshasa Hidimba with his sister Hidimbi. While the others sleep, Bhima keeps watch, and Hidimba comes for them.'),
    ],
  },
  {
    id: 'p2_ghatotkacha', part: 2, at: 1250, title: 'Ghatotkacha', storyOnly: true,
    panels: [
      P('forest', [{ kind: 'woman', x: 0.35, label: 'Hidimbi' }, { kind: 'prince', x: 0.6, label: 'Bhima', scale: 1.15 }, { kind: 'child', x: 0.8, label: 'Ghatotkacha', scale: 1.1 }],
        'Hidimbi and Bhima marry, with Kunti’s blessing, and their son Ghatotkacha is born. He promises to come whenever his father needs him.'),
    ],
  },
  {
    id: 'p2_ekachakra', part: 2, at: 1500, title: 'Ekachakra',
    panels: [
      P('hermitage', [{ kind: 'queen', x: 0.3, label: 'Kunti' }, { kind: 'elder', x: 0.6, label: 'The Brahmin host' }, { kind: 'woman', x: 0.78 }],
        'Disguised as Brahmins, the Pandavas live in the village of Ekachakra. Every week the village must send a cart of food, and a person, to the rakshasa Bakasura. This week it is their host’s turn.'),
      P('hermitage', [{ kind: 'queen', x: 0.35, label: 'Kunti' }, { kind: 'prince', x: 0.62, label: 'Bhima', scale: 1.15 }],
        'Kunti says that one of her sons will go instead. Bhima takes the cart.'),
    ],
  },
  {
    id: 'p2_baka_after', part: 2, at: 1600, after: true, title: 'A free village',
    panels: [
      P('hermitage', [{ kind: 'crowd', x: 0.2 }, { kind: 'prince', x: 0.5, label: 'Bhima', scale: 1.15 }, { kind: 'crowd', x: 0.8 }],
        'Bakasura is beaten. His followers promise to leave the people in peace, and Ekachakra is free.'),
    ],
  },
  {
    id: 'p2_gandharva', part: 2, at: 2000, title: 'The Gandharva at the river',
    panels: [
      P('river', [{ kind: 'warrior', x: 0.65, label: 'Angaraparna', colour: '#7c3aed' }, { kind: 'prince', x: 0.35, label: 'Arjuna' }],
        'On the way to Panchala, the brothers reach the Ganga at night. The Gandharva Angaraparna, who is bathing there, says the river is his at night and blocks their way.'),
    ],
  },
  {
    id: 'p2_after', part: 2, at: 2000, after: true, title: 'A new friend',
    panels: [
      P('river', [{ kind: 'warrior', x: 0.62, label: 'Angaraparna', colour: '#7c3aed' }, { kind: 'prince', x: 0.38, label: 'Arjuna' }],
        'Beaten, Angaraparna becomes their friend and tells them to find a priest to guide them. They take Dhaumya as their priest and hear that King Drupada will hold a swayamvara for his daughter, Draupadi.'),
    ],
  },
  {
    id: 'p3_swayamvara', part: 3, at: 2200, title: 'Draupadi’s swayamvara',
    panels: [
      P('court', [{ kind: 'king', x: 0.25, label: 'Drupada' }, { kind: 'woman', x: 0.5, label: 'Draupadi' }, { kind: 'crowd', x: 0.82 }],
        'King Drupada calls the princes of the land. High above a pool a fish turns on a wheel. Whoever strings the great bow and strikes the fish’s eye, looking only at its reflection in the water, may be chosen by Draupadi.'),
      P('court', [{ kind: 'crowd', x: 0.2 }, { kind: 'prince', x: 0.55, label: 'Arjuna', colour: '#f8fafc' }],
        'One king after another fails even to string the bow. Then a young man dressed as a Brahmin steps forward. It is Arjuna.'),
    ],
  },
  {
    id: 'p3_won', part: 3, at: 2200, after: true, title: 'The garland',
    panels: [
      P('court', [{ kind: 'woman', x: 0.42, label: 'Draupadi' }, { kind: 'prince', x: 0.62, label: 'Arjuna', colour: '#f8fafc' }, { kind: 'crowd', x: 0.12 }],
        'His arrow strikes the eye. Draupadi places the garland on him. Some of the kings are angry that a Brahmin has won, and they rise against him.'),
    ],
  },
  {
    id: 'p3_krishna', part: 3, at: 2320, title: 'Krishna sees',
    panels: [
      P('court', [{ kind: 'krishna', x: 0.3, label: 'Krishna' }, { kind: 'elder', x: 0.5, label: 'Balarama', colour: '#e0f2fe' }, { kind: 'warrior', x: 0.78, label: 'Karna', colour: '#b45309' }],
        'Krishna, watching with his brother Balarama, knows at once who the young Brahmins are. Karna steps up to test the archer.'),
    ],
  },
  {
    id: 'p3_five', part: 3, at: 2400, after: true, title: 'Five brothers, one family', storyOnly: true,
    panels: [
      P('hermitage', [{ kind: 'queen', x: 0.3, label: 'Kunti' }, { kind: 'woman', x: 0.5, label: 'Draupadi' }, { kind: 'prince', x: 0.72 }, { kind: 'prince', x: 0.85 }],
        'At home, Kunti tells her sons to share what they have brought, before she sees it is Draupadi. As the story tells, after the sage Vyasa explains, Draupadi becomes the wife of all five brothers.'),
    ],
  },
  {
    id: 'p3_kingdom', part: 3, at: 2550, title: 'Half the kingdom',
    panels: [
      P('palace', [{ kind: 'king', x: 0.35, label: 'Dhritarashtra' }, { kind: 'prince', x: 0.62, label: 'Yudhishthira', colour: '#ca8a04' }],
        'The Pandavas are alive, and now allied with Panchala. Vidura brings them home, and Dhritarashtra gives them half the kingdom: the wild land of Khandavaprastha.'),
    ],
  },
  {
    id: 'p3_indraprastha', part: 3, at: 2650, title: 'Indraprastha', storyOnly: true,
    panels: [
      P('palace', [{ kind: 'prince', x: 0.3, label: 'Yudhishthira', colour: '#ca8a04' }, { kind: 'krishna', x: 0.55, label: 'Krishna' }, { kind: 'crowd', x: 0.82 }],
        'With Krishna’s help they build a great city, Indraprastha. Later the architect Maya makes them a hall of wonders, where water looks like floor and floor looks like water.'),
    ],
  },
  {
    id: 'p3_journey', part: 3, at: 2750, title: 'Arjuna’s journey', storyOnly: true,
    panels: [
      P('river', [{ kind: 'prince', x: 0.5, label: 'Arjuna' }],
        'To keep a promise the brothers made among themselves, Arjuna leaves Indraprastha for twelve years and travels to holy rivers and far kingdoms.'),
    ],
  },
  {
    id: 'p3_waters', part: 3, at: 2950, title: 'The five waters',
    panels: [
      P('river', [{ kind: 'prince', x: 0.3, label: 'Arjuna' }, { kind: 'woman', x: 0.55 }, { kind: 'woman', x: 0.7 }, { kind: 'woman', x: 0.85 }],
        'In the south, people are afraid to bathe at five holy waters. Five apsaras live there as crocodiles because of a curse. Arjuna draws them out of the water one by one, and each takes her own form again.'),
    ],
  },
  {
    id: 'p3_after', part: 3, at: 3000, after: true, title: 'Subhadra',
    panels: [
      P('palace', [{ kind: 'prince', x: 0.35, label: 'Arjuna' }, { kind: 'woman', x: 0.55, label: 'Subhadra' }, { kind: 'krishna', x: 0.78, label: 'Krishna' }],
        'At Dvaraka, Arjuna marries Subhadra, Krishna’s sister, and brings her home to Indraprastha. Their son will be Abhimanyu.'),
    ],
  },
  {
    id: 'p4_jarasandha', part: 4, at: 3050, title: 'Jarasandha',
    panels: [
      P('palace', [{ kind: 'prince', x: 0.25, label: 'Yudhishthira', colour: '#ca8a04' }, { kind: 'krishna', x: 0.5, label: 'Krishna' }],
        'Yudhishthira wishes to hold the Rajasuya, the great royal sacrifice. Krishna tells him that King Jarasandha of Magadha holds many kings captive, and must be faced first.'),
      P('court', [{ kind: 'king', x: 0.7, label: 'Jarasandha', colour: '#7f1d1d' }, { kind: 'prince', x: 0.35, label: 'Bhima', scale: 1.15 }],
        'Krishna, Bhima and Arjuna come to Magadha. Jarasandha chooses Bhima, and the two wrestle for many days.'),
    ],
  },
  {
    id: 'p4_rajasuya', part: 4, at: 3250, after: true, title: 'The Rajasuya', storyOnly: true,
    panels: [
      P('palace', [{ kind: 'prince', x: 0.5, label: 'Yudhishthira', colour: '#ca8a04' }, { kind: 'crowd', x: 0.15 }, { kind: 'crowd', x: 0.85 }],
        'The captive kings are freed. The four brothers travel north, east, south and west, and kings everywhere send gifts. Yudhishthira is crowned at the Rajasuya.'),
      P('palace', [{ kind: 'prince', x: 0.4, label: 'Duryodhana', colour: '#7c2d12' }],
        'In Maya’s hall of wonders, Duryodhana mistakes water for floor and falls in. He is laughed at, and he goes home burning with envy.'),
    ],
  },
  {
    id: 'p4_dice', part: 4, at: 3320, title: 'The game of dice', storyOnly: true,
    panels: [
      P('court', [{ kind: 'elder', x: 0.2, label: 'Shakuni', colour: '#57534e' }, { kind: 'prince', x: 0.45, label: 'Duryodhana', colour: '#7c2d12' }, { kind: 'prince', x: 0.75, label: 'Yudhishthira', colour: '#ca8a04' }],
        'Duryodhana invites Yudhishthira to a game of dice. His uncle Shakuni throws for him. Yudhishthira loses his wealth, his kingdom, his brothers and himself.'),
      P('court', [{ kind: 'woman', x: 0.5, silhouette: true, label: 'Draupadi' }, { kind: 'elder', x: 0.2, label: 'Bhishma' }, { kind: 'elder', x: 0.8, label: 'Vidura' }],
        'Draupadi is dragged into the court and wronged before everyone. She asks the elders a question none of them can answer. Her honour is protected, and Dhritarashtra grants her wishes and sets the brothers free.'),
      P('forest', [{ kind: 'prince', x: 0.3 }, { kind: 'prince', x: 0.42 }, { kind: 'woman', x: 0.55, label: 'Draupadi' }, { kind: 'prince', x: 0.68 }, { kind: 'prince', x: 0.8 }],
        'But a second game is played, and lost. The Pandavas and Draupadi must live twelve years in the forest and a thirteenth year in hiding.'),
    ],
  },
  {
    id: 'p4_kirata', part: 4, at: 3400, after: true, title: 'The hunter', storyOnly: true,
    panels: [
      P('forest', [{ kind: 'prince', x: 0.3, label: 'Arjuna' }, { kind: 'warrior', x: 0.7, label: 'A hunter', colour: '#1e3a8a' }],
        'Arjuna and a forest hunter shoot the same boar at the same moment, and quarrel over it. They fight, and Arjuna cannot win.'),
      P('forest', [{ kind: 'sage', x: 0.6, label: 'Shiva', colour: '#1e3a8a' }, { kind: 'prince', x: 0.35, label: 'Arjuna' }],
        'The hunter is Shiva. Pleased with Arjuna’s courage, he gives him the Pashupata.'),
    ],
  },
  {
    id: 'p4_indra', part: 4, at: 3500, title: 'In Indra’s heaven',
    panels: [
      P('palace', [{ kind: 'king', x: 0.5, label: 'Indra', colour: '#f8fafc' }, { kind: 'prince', x: 0.3, label: 'Arjuna' }],
        'Arjuna is taken to Indra’s heaven, where he learns the celestial weapons. As his teacher’s fee he faces the Nivatakavachas, danavas who trouble the gods.'),
    ],
  },
  {
    id: 'p4_hanuman', part: 4, at: 3600, title: 'Hanuman',
    panels: [
      P('forest', [{ kind: 'elder', x: 0.6, label: 'Hanuman', colour: '#b45309' }, { kind: 'prince', x: 0.32, label: 'Bhima', scale: 1.15 }],
        'Seeking a flower for Draupadi, Bhima finds an old monkey lying across the path. He cannot lift its tail. It is Hanuman, his elder brother, who blesses him.'),
    ],
  },
  {
    id: 'p4_jayadratha', part: 4, at: 3800, title: 'Jayadratha',
    panels: [
      P('forest', [{ kind: 'warrior', x: 0.65, label: 'Jayadratha', colour: '#4c1d95' }, { kind: 'woman', x: 0.4, label: 'Draupadi' }],
        'While the brothers are away, King Jayadratha tries to carry Draupadi off. Bhima and Arjuna chase him. Yudhishthira spares his life.'),
    ],
  },
  {
    id: 'p4_lake', part: 4, at: 3900, title: 'The lake',
    panels: [
      P('river', [{ kind: 'prince', x: 0.3 }, { kind: 'prince', x: 0.5 }, { kind: 'prince', x: 0.7 }],
        'Thirsty, the brothers come to a clear lake. A voice says: answer my questions before you drink. One by one, Nakula, Sahadeva, Arjuna and Bhima drink without answering, and fall still beside the water.'),
    ],
  },
  {
    id: 'yaksha', part: 4, at: 4000, title: 'The Yaksha’s questions',
    panels: [
      P('river', [{ kind: 'prince', x: 0.35, label: 'Yudhishthira', colour: '#ca8a04' }, { kind: 'sage', x: 0.68, label: 'The Yaksha', colour: '#065f46' }],
        'Yudhishthira does not drink. He asks the voice to speak, and a Yaksha appears. Answer my questions, it says, and you may drink.'),
    ],
  },
  {
    id: 'p4_dharma', part: 4, at: 4000, after: true, title: 'Dharma’s blessing',
    panels: [
      P('river', [{ kind: 'elder', x: 0.62, label: 'Dharma', colour: '#f8fafc' }, { kind: 'prince', x: 0.35, label: 'Yudhishthira', colour: '#ca8a04' }],
        'Pleased, the Yaksha lets him choose one brother to live. Yudhishthira chooses Nakula, so that each of his fathers’ two queens keeps a son. The Yaksha reveals he is Dharma, Yudhishthira’s own father, and brings all four brothers back.'),
    ],
  },
  {
    id: 'p5_hiding', part: 5, at: 4040, title: 'The year in hiding',
    panels: [
      P('palace', [{ kind: 'king', x: 0.7, label: 'Virata' }, { kind: 'prince', x: 0.3, label: 'Yudhishthira', colour: '#ca8a04' }],
        'The twelve forest years are over. For the thirteenth the brothers must stay hidden, or go back to the forest for twelve more. They come to King Virata of Matsya in disguise.'),
      P('palace', [{ kind: 'prince', x: 0.15 }, { kind: 'prince', x: 0.32, scale: 1.15 }, { kind: 'prince', x: 0.5 }, { kind: 'woman', x: 0.65 }, { kind: 'prince', x: 0.8 }, { kind: 'prince', x: 0.92 }],
        'Yudhishthira becomes Kanka, the king’s companion at dice. Bhima is Ballava the cook. Arjuna is Brihannala, who teaches dance to Princess Uttara. Nakula keeps the horses, Sahadeva the cattle, and Draupadi serves the queen as Sairandhri.'),
    ],
  },
  {
    id: 'p5_jimuta', part: 5, at: 4100, title: 'The wrestler',
    panels: [
      P('court', [{ kind: 'warrior', x: 0.65, label: 'Jimuta', colour: '#7c2d12' }, { kind: 'prince', x: 0.35, label: 'Ballava', scale: 1.15 }, { kind: 'crowd', x: 0.1 }],
        'At a festival, a great wrestler challenges anyone in Matsya. The king sends his cook, Ballava.'),
    ],
  },
  {
    id: 'p5_kichaka', part: 5, at: 4400, title: 'Kichaka', storyOnly: true,
    panels: [
      P('night', [{ kind: 'warrior', x: 0.65, label: 'Kichaka', colour: '#4c1d95' }, { kind: 'woman', x: 0.35, silhouette: true, label: 'Sairandhri' }],
        'Kichaka, the queen’s powerful brother and commander of the army, harasses Sairandhri and will not stop. She goes to Bhima at night for help.'),
      P('night', [{ kind: 'prince', x: 0.5, silhouette: true, label: 'Bhima', scale: 1.15 }],
        'Bhima waits for Kichaka in the dark dance hall, and Kichaka never troubles anyone again. The court whispers that Sairandhri is guarded by gandharvas.'),
    ],
  },
  {
    id: 'p5_susharma', part: 5, at: 4500, title: 'Raid from the south',
    panels: [
      P('field', [{ kind: 'king', x: 0.68, label: 'Susharma', colour: '#57534e' }, { kind: 'crowd', x: 0.85 }],
        'With Kichaka gone, King Susharma of Trigarta raids Matsya’s cattle from the south. Virata rides out, and the four brothers go with him.'),
    ],
  },
  {
    id: 'p5_free', part: 5, at: 4600, after: true, title: 'The king freed',
    panels: [
      P('field', [{ kind: 'king', x: 0.4, label: 'Virata' }, { kind: 'prince', x: 0.65, label: 'Bhima', scale: 1.15 }],
        'Susharma captures Virata, and Bhima frees him. Susharma is let go with his life.'),
    ],
  },
  {
    id: 'p5_north', part: 5, at: 4700, title: 'Raid from the north',
    panels: [
      P('palace', [{ kind: 'prince', x: 0.35, label: 'Uttara', colour: '#0e7490' }, { kind: 'prince', x: 0.65, label: 'Brihannala' }],
        'Meanwhile the Kuru army takes the cattle from the north. Only young Prince Uttara is left in the city, and Brihannala drives his chariot. Seeing Bhishma, Drona and Karna, Uttara turns to run.'),
      P('forest', [{ kind: 'prince', x: 0.4, label: 'Arjuna' }, { kind: 'prince', x: 0.7, label: 'Uttara', colour: '#0e7490' }],
        'Brihannala takes him to a shami tree where the brothers hid their weapons, and tells him who he really is. Arjuna takes up the Gandiva again.'),
    ],
  },
  {
    id: 'p5_sleep', part: 5, at: 5000, after: true, title: 'The army sleeps',
    panels: [
      P('battlefield', [{ kind: 'prince', x: 0.3, label: 'Arjuna' }, { kind: 'crowd', x: 0.7 }],
        'Arjuna turns back the Kuru champions one by one, then puts the whole army to sleep with the Sammohana astra. Uttara takes their upper cloths as a sign of victory, and the cattle go home.'),
      P('palace', [{ kind: 'king', x: 0.6, label: 'Virata' }, { kind: 'prince', x: 0.3, label: 'Yudhishthira', colour: '#ca8a04' }],
        'The year is over. The Pandavas show who they are. Virata is overjoyed, and his daughter Uttara marries Arjuna’s son Abhimanyu.'),
    ],
  },
  {
    id: 'p6_council', part: 6, at: 5040, title: 'The council at Upaplavya',
    panels: [
      P('palace', [{ kind: 'prince', x: 0.3, label: 'Yudhishthira', colour: '#ca8a04' }, { kind: 'krishna', x: 0.5, label: 'Krishna' }, { kind: 'king', x: 0.72, label: 'Drupada' }],
        'The Pandavas ask for their kingdom back. Duryodhana will not return it. Their friends gather at Upaplavya and send an envoy to Hastinapur, hoping for peace.'),
    ],
  },
  {
    id: 'p6_choice', part: 6, at: 5100, title: 'Krishna’s choice',
    panels: [
      P('palace', [{ kind: 'krishna', x: 0.5, label: 'Krishna' }, { kind: 'prince', x: 0.25, label: 'Duryodhana', colour: '#7c2d12' }, { kind: 'prince', x: 0.78, label: 'Arjuna' }],
        'Arjuna and Duryodhana both come to Krishna for help. Krishna offers one of them his great Narayani army, and the other himself alone, unarmed, who will not fight. Arjuna chooses Krishna. Duryodhana is glad to take the army.'),
    ],
  },
  {
    id: 'p6_shalya', part: 6, at: 5200, title: 'Shalya on the road', storyOnly: true,
    panels: [
      P('field', [{ kind: 'king', x: 0.35, label: 'Shalya' }, { kind: 'prince', x: 0.65, label: 'Duryodhana', colour: '#7c2d12' }],
        'King Shalya, the twins’ uncle, marches to join the Pandavas. On the way Duryodhana welcomes him with feasts, and Shalya, thinking his nephews arranged them, promises a wish. Duryodhana asks him to fight on his side.'),
    ],
  },
  {
    id: 'p6_mission', part: 6, at: 5300, title: 'The peace mission', storyOnly: true,
    panels: [
      P('court', [{ kind: 'krishna', x: 0.5, label: 'Krishna' }, { kind: 'king', x: 0.2, label: 'Dhritarashtra' }, { kind: 'prince', x: 0.8, label: 'Duryodhana', colour: '#7c2d12' }],
        'Krishna goes to Hastinapur himself. He asks for just five villages for the five brothers. Duryodhana says he will not give up even as much land as the point of a needle.'),
      P('court', [{ kind: 'krishna', x: 0.5, label: 'Krishna', scale: 1.4 }, { kind: 'crowd', x: 0.15 }, { kind: 'crowd', x: 0.85 }],
        'When Duryodhana tries to seize him, Krishna shows the court his universal form. Then he leaves. Peace has failed.'),
    ],
  },
  {
    id: 'p6_kunti', part: 6, at: 5500, title: 'Kunti and Karna', storyOnly: true,
    panels: [
      P('river', [{ kind: 'queen', x: 0.35, label: 'Kunti' }, { kind: 'warrior', x: 0.65, label: 'Karna', colour: '#b45309' }],
        'By the river, Kunti tells Karna that he is her first son, the eldest of the Pandavas. Karna will not leave Duryodhana, who stood by him. But he promises that he will not kill any of her sons except Arjuna, so she will always have five.'),
    ],
  },
  {
    id: 'p6_commanders', part: 6, at: 5600, title: 'The commanders',
    panels: [
      P('battlefield', [{ kind: 'warrior', x: 0.3, label: 'Dhrishtadyumna', colour: '#0e7490' }, { kind: 'elder', x: 0.72, label: 'Bhishma' }],
        'Seven armies gather for the Pandavas under Dhrishtadyumna, Draupadi’s brother. Eleven armies gather for the Kauravas under Bhishma.'),
    ],
  },
  {
    id: 'p6_conch', part: 6, at: 5900, title: 'The conches',
    panels: [
      P('battlefield', [{ kind: 'krishna', x: 0.35, label: 'Krishna' }, { kind: 'prince', x: 0.55, label: 'Arjuna' }, { kind: 'crowd', x: 0.85 }],
        'At dawn the armies face each other on the field of Kurukshetra. Bhishma blows his conch, and Krishna answers with the Panchajanya, Arjuna with the Devadatta.'),
    ],
  },
  {
    id: 'p6_blessings', part: 6, at: 6000, after: true, title: 'Asking the elders',
    panels: [
      P('battlefield', [{ kind: 'prince', x: 0.35, label: 'Yudhishthira', colour: '#ca8a04' }, { kind: 'elder', x: 0.65, label: 'Bhishma' }],
        'Before the first arrow, Yudhishthira puts down his weapons and walks across to the Kaurava side. He bows to Bhishma, Drona, Kripa and Shalya and asks for their blessing. Each blesses him. Then the war begins.'),
    ],
  },
  {
    id: 'p7_day1', part: 7, at: 6040, title: 'The first day',
    panels: [
      P('battlefield', [{ kind: 'elder', x: 0.7, label: 'Bhishma' }, { kind: 'crowd', x: 0.3 }],
        'The war begins. On the first days Bhishma, the grandsire, moves through the Pandava army like a storm, and no one can stand before him for long.'),
    ],
  },
  {
    id: 'p7_wheel', part: 7, at: 6200, after: true, title: 'The chariot wheel',
    panels: [
      P('battlefield', [{ kind: 'krishna', x: 0.4, label: 'Krishna' }, { kind: 'elder', x: 0.75, label: 'Bhishma' }, { kind: 'prince', x: 0.2, label: 'Arjuna' }],
        'Krishna sees that Arjuna is holding back against his grandsire. He leaps down from the chariot and lifts a broken wheel. Bhishma lowers his bow and welcomes him.'),
      P('battlefield', [{ kind: 'prince', x: 0.4, label: 'Arjuna' }, { kind: 'krishna', x: 0.6, label: 'Krishna' }],
        'Arjuna runs and holds Krishna back, reminding him of his promise not to fight, and vows to fight with all his strength. Krishna returns to the reins.'),
    ],
  },
  {
    id: 'p7_supratika', part: 7, at: 6600, title: 'Supratika',
    panels: [
      P('battlefield', [{ kind: 'king', x: 0.7, label: 'Bhagadatta', colour: '#57534e' }, { kind: 'prince', x: 0.3, label: 'Bhima', scale: 1.15 }],
        'Old King Bhagadatta rides into battle on his great elephant Supratika, and the Pandava lines break before it. Bhima stands in its path.'),
    ],
  },
  {
    id: 'p7_ask', part: 7, at: 6900, title: 'A visit in the night', storyOnly: true,
    panels: [
      P('night', [{ kind: 'elder', x: 0.65, label: 'Bhishma' }, { kind: 'prince', x: 0.3, label: 'Yudhishthira', colour: '#ca8a04' }, { kind: 'krishna', x: 0.45, label: 'Krishna' }],
        'After nine days, the Pandavas go to Bhishma’s tent at night and ask him how he can be stopped. He tells them: he will not raise his bow against Shikhandi, who was born a woman.'),
    ],
  },
  {
    id: 'p7_fall', part: 7, at: 7000, after: true, title: 'The bed of arrows',
    panels: [
      P('battlefield', [{ kind: 'warrior', x: 0.3, label: 'Shikhandi', colour: '#0e7490' }, { kind: 'prince', x: 0.45, label: 'Arjuna' }, { kind: 'elder', x: 0.75, label: 'Bhishma' }],
        'On the tenth day Shikhandi rides before Arjuna. Bhishma lowers his bow, and Arjuna’s arrows bring him down.'),
      P('battlefield', [{ kind: 'elder', x: 0.5, label: 'Bhishma', scale: 0.9 }, { kind: 'crowd', x: 0.15 }, { kind: 'crowd', x: 0.85 }],
        'He lies on a bed of arrows, and both armies stop fighting and come to him. He was given the boon of choosing the time of his death, and he chooses to wait for the sun’s turn north.'),
    ],
  },
  {
    id: 'p8_drona', part: 8, at: 7040, title: 'Drona leads',
    panels: [
      P('battlefield', [{ kind: 'guru', x: 0.6, label: 'Drona' }, { kind: 'prince', x: 0.3, label: 'Duryodhana', colour: '#7c2d12' }],
        'With Bhishma fallen, Drona commands the Kaurava army. Duryodhana asks him to take Yudhishthira alive, so that the war can end with another game of dice.'),
    ],
  },
  {
    id: 'p8_samsaptaka', part: 8, at: 7200, title: 'The Samsaptakas',
    panels: [
      P('battlefield', [{ kind: 'crowd', x: 0.7 }, { kind: 'prince', x: 0.3, label: 'Arjuna' }, { kind: 'krishna', x: 0.18, label: 'Krishna' }],
        'Warriors who have sworn to defeat Arjuna or never return call him to the far side of the field, away from his brothers.'),
    ],
  },
  {
    id: 'p8_vaishnava', part: 8, at: 7300, after: true, title: 'Krishna takes the weapon',
    panels: [
      P('battlefield', [{ kind: 'krishna', x: 0.45, label: 'Krishna' }, { kind: 'prince', x: 0.25, label: 'Arjuna' }, { kind: 'king', x: 0.78, label: 'Bhagadatta', colour: '#57534e' }],
        'Bhagadatta hurls a weapon that nothing can stop. Krishna rises in the chariot and receives it on his chest, where it becomes a garland. Then Bhagadatta falls.'),
    ],
  },
  {
    id: 'p8_abhimanyu', part: 8, at: 7400, after: true, title: 'Abhimanyu', storyOnly: true,
    panels: [
      P('battlefield', [{ kind: 'prince', x: 0.5, label: 'Abhimanyu', scale: 0.9, colour: '#f8fafc' }, { kind: 'crowd', x: 0.15 }, { kind: 'crowd', x: 0.85 }],
        'On the thirteenth day Drona forms the Chakravyuha, the wheel formation. Only Arjuna knows how to break it, and he is far away. His young son Abhimanyu knows how to enter it, but not how to come out.'),
      P('battlefield', [{ kind: 'warrior', x: 0.5, label: 'Jayadratha', colour: '#4c1d95' }, { kind: 'prince', x: 0.2, label: 'Bhima', scale: 1.15 }],
        'Abhimanyu breaks in, and the brothers follow him, but Jayadratha closes the gap behind him. Inside, surrounded by many great warriors at once, Abhimanyu fights bravely and falls.'),
    ],
  },
  {
    id: 'p8_vow', part: 8, at: 7500, title: 'Arjuna’s vow',
    panels: [
      P('night', [{ kind: 'prince', x: 0.45, label: 'Arjuna' }, { kind: 'krishna', x: 0.65, label: 'Krishna' }],
        'Grieving, Arjuna vows that he will defeat Jayadratha before sunset the next day, or walk into fire himself.'),
    ],
  },
  {
    id: 'p8_sunset', part: 8, at: 7900, title: 'Sunset',
    panels: [
      P('battlefield', [{ kind: 'krishna', x: 0.35, label: 'Krishna' }, { kind: 'prince', x: 0.55, label: 'Arjuna' }, { kind: 'warrior', x: 0.82, label: 'Jayadratha', colour: '#4c1d95' }],
        'All day the Kaurava army stands between Arjuna and Jayadratha. As the light fades, Jayadratha comes out of hiding, thinking the sun has set. It has not.'),
    ],
  },
  {
    id: 'p8_night', part: 8, at: 8000, after: true, title: 'The night battle', storyOnly: true,
    panels: [
      P('night', [{ kind: 'warrior', x: 0.62, label: 'Ghatotkacha', scale: 1.4, colour: '#365314' }, { kind: 'warrior', x: 0.3, label: 'Karna', colour: '#b45309' }],
        'For the first time the armies fight on by torchlight. Bhima’s son Ghatotkacha, strongest at night, drives the Kauravas back, until Karna uses the one weapon he had saved for Arjuna. Ghatotkacha falls, and Arjuna is safe from it.'),
    ],
  },
  {
    id: 'p9_drona', part: 9, at: 8100, after: true, title: 'Drona lays down his bow', storyOnly: true,
    panels: [
      P('battlefield', [{ kind: 'prince', x: 0.35, label: 'Bhima', scale: 1.15 }, { kind: 'guru', x: 0.7, label: 'Drona' }],
        'No one can stand against Drona. Bhima strikes down an elephant named Ashvatthama, the same name as Drona’s beloved son, and cries out that Ashvatthama is dead.'),
      P('battlefield', [{ kind: 'prince', x: 0.35, label: 'Yudhishthira', colour: '#ca8a04' }, { kind: 'guru', x: 0.7, label: 'Drona' }],
        'Drona asks Yudhishthira, who never lies. Yudhishthira says Ashvatthama is dead, and adds “the elephant” too softly to hear. Drona lays down his weapons and sits in meditation, and Dhrishtadyumna ends his life. Yudhishthira’s chariot, which always ran a hand’s breadth above the ground, touches the earth.'),
    ],
  },
  {
    id: 'p9_narayana', part: 9, at: 8200, title: 'The Narayanastra',
    panels: [
      P('battlefield', [{ kind: 'warrior', x: 0.7, label: 'Ashvatthama', colour: '#7f1d1d' }, { kind: 'krishna', x: 0.35, label: 'Krishna' }],
        'In fury Ashvatthama releases the Narayanastra, which grows stronger against anyone who resists it. Krishna tells the whole army: put down your weapons and step down from your chariots. Only those who bow are spared.'),
    ],
  },
  {
    id: 'p9_karna', part: 9, at: 8300, title: 'Karna leads',
    panels: [
      P('battlefield', [{ kind: 'warrior', x: 0.6, label: 'Karna', colour: '#b45309' }, { kind: 'king', x: 0.35, label: 'Shalya' }],
        'Karna becomes commander, and King Shalya drives his chariot, though Shalya talks Karna down at every turn. Karna defeats Yudhishthira, Nakula, Sahadeva and Bhima in turn, and lets each of them go, as he promised Kunti.'),
    ],
  },
  {
    id: 'p9_vow', part: 9, at: 8600, after: true, title: 'Bhima’s vow',
    panels: [
      P('battlefield', [{ kind: 'prince', x: 0.4, label: 'Bhima', scale: 1.15 }, { kind: 'woman', x: 0.7, label: 'Draupadi' }],
        'On the day of the dice game Bhima swore that he would answer for the way Duhshasana treated Draupadi. Now he keeps that vow.'),
    ],
  },
  {
    id: 'p9_wheel', part: 9, at: 9000, title: 'Arjuna and Karna',
    panels: [
      P('battlefield', [{ kind: 'prince', x: 0.3, label: 'Arjuna' }, { kind: 'krishna', x: 0.18, label: 'Krishna' }, { kind: 'warrior', x: 0.72, label: 'Karna', colour: '#b45309' }],
        'At last the two great archers meet. Karna aims the serpent weapon at Arjuna’s head, and Krishna presses the chariot down into the earth so that it only strikes his crown.'),
    ],
  },
  {
    id: 'p9_after', part: 9, at: 9000, after: true, title: 'Karna’s chariot wheel',
    panels: [
      P('battlefield', [{ kind: 'warrior', x: 0.62, label: 'Karna', colour: '#b45309' }, { kind: 'prince', x: 0.3, label: 'Arjuna' }],
        'Karna’s chariot wheel sinks into the earth, as a curse long ago foretold, and he forgets the mantra for his great weapon. He asks for time to free the wheel. Krishna reminds him of Abhimanyu and Draupadi’s court, and Arjuna looses his arrow.'),
      P('battlefield', [{ kind: 'queen', x: 0.4, label: 'Kunti', silhouette: true }, { kind: 'crowd', x: 0.8 }],
        'The sun sets on the seventeenth day. Of the Kaurava champions, only a few remain.'),
    ],
  },
  {
    id: 'p10_day18', part: 10, at: 9040, title: 'The eighteenth day',
    panels: [
      P('battlefield', [{ kind: 'king', x: 0.65, label: 'Shalya' }, { kind: 'prince', x: 0.32, label: 'Yudhishthira', colour: '#ca8a04' }],
        'On the last morning Shalya leads what is left of the Kaurava army. Gentle Yudhishthira, who has avoided great duels all through the war, goes out to meet him himself.'),
    ],
  },
  {
    id: 'p10_shakuni', part: 10, at: 9200, title: 'The dice player',
    panels: [
      P('battlefield', [{ kind: 'elder', x: 0.68, label: 'Shakuni', colour: '#57534e' }, { kind: 'prince', x: 0.32, label: 'Sahadeva' }],
        'Sahadeva, the youngest, faces Shakuni, whose dice began all of this.'),
    ],
  },
  {
    id: 'p10_lake', part: 10, at: 9400, title: 'Duryodhana at the lake',
    panels: [
      P('river', [{ kind: 'prince', x: 0.5, label: 'Duryodhana', colour: '#7c2d12', silhouette: true }],
        'Alone, Duryodhana hides beneath the waters of a lake. The Pandavas find him, and Yudhishthira offers him a fair fight: choose any one of us, with any weapon.'),
    ],
  },
  {
    id: 'p10_mace', part: 10, at: 9500, title: 'The mace duel',
    panels: [
      P('field', [{ kind: 'prince', x: 0.35, label: 'Bhima', scale: 1.15 }, { kind: 'prince', x: 0.65, label: 'Duryodhana', colour: '#7c2d12' }, { kind: 'elder', x: 0.88, label: 'Balarama', colour: '#e0f2fe' }],
        'Duryodhana chooses the mace and chooses Bhima. Balarama, teacher of both, comes to watch. They are evenly matched until Bhima, remembering his vow, strikes Duryodhana’s thigh, a blow the rules forbid. Balarama is angry, and Krishna calms him.'),
    ],
  },
  {
    id: 'p10_raid', part: 10, at: 9600, title: 'The night raid', storyOnly: true,
    panels: [
      P('night', [{ kind: 'warrior', x: 0.5, label: 'Ashvatthama', colour: '#7f1d1d', silhouette: true }],
        'That night, while the Pandavas are away from their camp, Ashvatthama enters it in the dark. Draupadi’s five sons and Dhrishtadyumna do not live to see the morning.'),
      P('river', [{ kind: 'sage', x: 0.5, label: 'Vyasa' }, { kind: 'prince', x: 0.25, label: 'Arjuna' }, { kind: 'warrior', x: 0.78, label: 'Ashvatthama', colour: '#7f1d1d' }],
        'Arjuna and Ashvatthama release their most terrible weapons. Vyasa stands between them. Arjuna draws his back; Ashvatthama cannot, and turns his away. He gives up the gem on his forehead and goes into the forest.'),
    ],
  },
  {
    id: 'p10_grief', part: 10, at: 9700, title: 'After the war', storyOnly: true,
    panels: [
      P('battlefield', [{ kind: 'queen', x: 0.35, label: 'Gandhari' }, { kind: 'king', x: 0.55, label: 'Dhritarashtra' }, { kind: 'queen', x: 0.75, label: 'Kunti' }],
        'The war is won, and almost everyone is gone. Gandhari, who lost all her hundred sons, grieves with Kunti. The women of both families mourn together on the field.'),
      P('palace', [{ kind: 'prince', x: 0.5, label: 'Yudhishthira', colour: '#ca8a04' }, { kind: 'woman', x: 0.7, label: 'Draupadi' }],
        'Yudhishthira does not want the throne he has won at such a cost. Krishna and the sages persuade him that ruling well is now his duty, and he is crowned at Hastinapur.'),
    ],
  },
  {
    id: 'p10_bhishma', part: 10, at: 9800, title: 'Bhishma’s teaching',
    panels: [
      P('battlefield', [{ kind: 'elder', x: 0.6, label: 'Bhishma', scale: 0.9 }, { kind: 'prince', x: 0.3, label: 'Yudhishthira', colour: '#ca8a04' }, { kind: 'krishna', x: 0.16, label: 'Krishna' }],
        'Krishna takes Yudhishthira to Bhishma, still on his bed of arrows. For many days the grandsire teaches him how to rule, how to be fair, and how to live. When the sun turns north, Bhishma lets go of his life.'),
    ],
  },
  {
    id: 'p10_horse', part: 10, at: 9900, title: 'The horse',
    panels: [
      P('field', [{ kind: 'prince', x: 0.35, label: 'Arjuna' }, { kind: 'crowd', x: 0.8 }],
        'Yudhishthira holds the horse sacrifice. A horse is set free to wander for a year, and Arjuna follows it across the land, making friends of old enemies where he can.'),
    ],
  },
  {
    id: 'p10_peace', part: 10, at: 10000, after: true, title: 'Peace',
    panels: [
      P('field', [{ kind: 'prince', x: 0.18 }, { kind: 'prince', x: 0.34, scale: 1.15 }, { kind: 'prince', x: 0.5, label: 'Yudhishthira', colour: '#ca8a04' }, { kind: 'prince', x: 0.66 }, { kind: 'prince', x: 0.82 }],
        'Back at the training field where they learned as boys, the five brothers watch Abhimanyu’s son Parikshit take his first lessons. The kingdom is at peace.'),
      P('river', [{ kind: 'krishna', x: 0.5, label: 'Krishna' }],
        'Dharmakshetra means the field of dharma. The war is over. What stays is how we choose to act, and that we keep choosing well.'),
    ],
  },
  {
    // the Gita scene: a few lines of the Sanskrit original (public domain) with the meaning in plain words
    id: 'gita', part: 6, at: 5990, title: 'The song at Kurukshetra',
    panels: [
      P('chariot', [{ kind: 'krishna', x: 0.38, label: 'Krishna' }, { kind: 'prince', x: 0.62, label: 'Arjuna' }],
        'Between the two armies, Arjuna sees his teachers, his grandsire and his cousins across the field, and puts down his bow. His charioteer Krishna speaks to him.'),
    ],
  },
];

/** The Gita lines shown in the Gita scene: the original, a reading guide, and the meaning in our own words. */
export const GITA_LINES: { ref: string; sa: string; roman: string; meaning: string }[] = [
  {
    ref: '2.47',
    sa: 'कर्मण्येवाधिकारस्ते मा फलेषु कदाचन ।\nमा कर्मफलहेतुर्भूर्मा ते सङ्गोऽस्त्वकर्मणि ॥',
    roman: 'karmaṇy evādhikāras te mā phaleṣu kadācana\nmā karma-phala-hetur bhūr mā te saṅgo ’stv akarmaṇi',
    meaning: 'Your part is the work itself, never its fruits. Do not work only for the reward, and do not hold on to doing nothing.',
  },
  {
    ref: '2.14',
    sa: 'मात्रास्पर्शास्तु कौन्तेय शीतोष्णसुखदुःखदाः ।\nआगमापायिनोऽनित्यास्तांस्तितिक्षस्व भारत ॥',
    roman: 'mātrā-sparśās tu kaunteya śītoṣṇa-sukha-duḥkha-dāḥ\nāgamāpāyino ’nityās tāṁs titikṣasva bhārata',
    meaning: 'Heat and cold, joy and sorrow come and go through the senses. They do not last; bear them with patience.',
  },
];

/** The scene that belongs to a level, if any. */
export const sceneAt = (level: number, after = false) => SCENES.find((s) => s.at === level && !!s.after === after) ?? null;
/** Scenes the book can open once this level has been reached. */
export const scenesReached = (highest: number) => SCENES.filter((s) => s.at <= Math.max(1, highest + 1));

// ---------------------------------------------------------------- the scholar's check

export interface StoryGate { checked: Set<string>; showDrafts: boolean; all: boolean }
let gate: StoryGate = { checked: new Set(), showDrafts: false, all: false };
export const currentGate = () => gate;
export const setGate = (g: StoryGate) => { gate = g; };
/** Can this scene (or the roster, id "roster") show? and is it a draft? */
export function visible(id: string, g: StoryGate = gate): { show: boolean; draft: boolean } {
  const ok = g.all || g.checked.has(id);
  return { show: ok || g.showDrafts, draft: !ok };
}

const SEEN_KEY = 'dharma_scenes_seen_v1';
export function sceneSeen(id: string): boolean { try { return (JSON.parse(localStorage.getItem(SEEN_KEY) || '[]') as string[]).includes(id); } catch { return false; } }
export function markSceneSeen(id: string) { try { const a: string[] = JSON.parse(localStorage.getItem(SEEN_KEY) || '[]'); if (!a.includes(id)) localStorage.setItem(SEEN_KEY, JSON.stringify([...a, id])); } catch { /* ignore */ } }
