/**
 * Indus Seal Decoder — the notes that open as you solve: a short story of
 * each made-up city (game fiction), and history notes about the real Indus
 * sites that inspired it.
 *
 * Every note is a DRAFT until an archaeologist checks it. The server setting
 * INDUS_NOTES_CHECKED lists the checked note ids; on the live site an
 * unchecked note does not show at all. On test servers
 * (INDUS_NOTES_SHOW_DRAFTS) drafts show, marked "Draft". Text is English for
 * now; it is translated once the expert has checked it, so translators work
 * from the checked words.
 *
 * The game never claims to read the Indus script. No one has read it yet.
 */
export interface Note { id: string; world: number; at: number; kind: 'story' | 'history'; title: string; text: string }

const S = (world: number, title: string, text: string): Note => ({ id: `w${world}_story`, world, at: 1, kind: 'story', title, text });
const H = (world: number, k: number, at: number, title: string, text: string): Note => ({ id: `w${world}_h${k}`, world, at, kind: 'history', title, text });

export const NOTES: Note[] = [
  S(1, 'Your first day at the market', 'You are the new helper of an old trader in a made-up river city. Bundles of cotton, grain and beads come in every morning, each needing the right seals before it can go out. The traders have one rule: in every row of tags, and every column, each seal is used once.'),
  H(1, 1, 50, 'A planned city', 'Mohenjo-daro, in Sindh in today\'s Pakistan, was one of the largest cities of the Indus civilisation, about 4,500 years ago. Its streets ran in straight lines, and many houses had their own wells and drains that joined covered drains along the streets.'),
  H(1, 2, 150, 'The Great Bath', 'In the high part of Mohenjo-daro stands a large brick pool with steps at both ends, now called the Great Bath. Its bricks were laid closely and sealed so that it held water. What it was used for is not known for certain.'),
  S(2, 'The granary keeper', 'Sacks of wheat and barley arrive from the fields, all of different weights. The granary keeper trusts only the balance. Heavier sacks need heavier seals.'),
  H(2, 1, 50, 'Where the name comes from', 'Harappa, in Punjab in today\'s Pakistan, was the first of these cities to be dug up by archaeologists, in the 1920s. That is why the whole civilisation is often called the Harappan civilisation.'),
  H(2, 2, 150, 'A building for grain?', 'At Harappa there is a large building with rows of brick platforms, often called a granary. Archaeologists still debate whether it really stored grain or had another use.'),
  S(3, 'Boats at the dock', 'Boats unload along the river, and goods move from hand to hand along set routes. On a trade route, each next seal must be heavier than the one before.'),
  H(3, 1, 50, 'A dockyard or a tank?', 'At Lothal, in Gujarat, there is a long brick basin next to the old town. Many think it was a dockyard for boats; others think it held water for the town. Lothal also had workshops for making beads.'),
  H(3, 2, 150, 'Trade with far lands', 'Indus seals and beads have been found far to the west, in Mesopotamia. Old writings there speak of a land called Meluhha, which many experts think was the Indus region.'),
  S(4, 'Around the water tanks', 'This city lives by its water. Every drop is shared fairly, and every bundle near the tanks is checked twice.'),
  H(4, 1, 50, 'A city that saved water', 'Dholavira, in Kutch in Gujarat, had large stone-cut tanks and channels to catch and store rainwater in a dry land. It is a UNESCO World Heritage Site.'),
  H(4, 2, 150, 'A row of large signs', 'At Dholavira, archaeologists found a row of large Indus signs that may once have hung over a gateway. Like all Indus writing, no one has been able to read it.'),
  S(5, 'Rows in the fields', 'Out in the fields, everything comes in rows: furrows, sacks, carts. The farmers weigh everything, and the balances are everywhere.'),
  H(5, 1, 50, 'Furrows in the ground', 'At Kalibangan, in Rajasthan, archaeologists found the marks of a ploughed field, with furrows crossing each other, from before the city was built.'),
  H(5, 2, 150, 'Fair weights', 'Across Indus cities, small stone weights were made in fixed sizes. Using the same weights in many places helped traders deal fairly with one another.'),
  S(6, 'Busy homes', 'In the homes quarter, families trade with neighbours all day. Long trade routes run from door to door.'),
  H(6, 1, 50, 'One of the largest sites', 'Rakhigarhi, in Haryana, is one of the largest known Indus sites. Archaeologists are still studying its houses, streets and burials.'),
  H(6, 2, 150, 'Bricks of one shape', 'Many Indus bricks were made in the same shape, about four times as long as they were thick and twice as wide. Builders in different cities used bricks of these same shapes.'),
  S(7, 'The bead makers', 'Tiny beads, heavy decisions. The bead makers\' bundles are small, but their traders are the hardest to please.'),
  H(7, 1, 50, 'A town of workshops', 'Chanhudaro, in Sindh, had many workshops where beads were made from hard red stone, shell and other materials. Drilling such beads took great skill and time.'),
  H(7, 2, 150, 'Long red beads', 'Some Indus craftspeople made long beads of red carnelian, polished and drilled from end to end. Such beads travelled far in trade.'),
  S(8, 'The straight streets', 'Every street here is straight, and every bundle has six seals to choose from. The young traders learn fast.'),
  H(8, 1, 50, 'A clay plough', 'At Banawali, in Haryana, archaeologists found a small clay model of a plough, a clue to how fields were worked.'),
  H(8, 2, 150, 'Seals and their pictures', 'Indus seals are small, mostly square, carved with an animal and a few signs. They were pressed into clay, perhaps to mark goods. The seals in this game are made up and mean nothing.'),
  S(9, 'The hill fort', 'Behind the fort\'s walls the toughest traders of all wait with their bundles. Only a careful mind gets through.'),
  H(9, 1, 50, 'Walls of stone and mud', 'Surkotada, in Kutch in Gujarat, was a small settlement with strong walls of stone and mud brick around it.'),
  H(9, 2, 150, 'Why the cities changed', 'After about 1900 BCE, many large Indus cities slowly emptied. Changes in rivers and climate are among the reasons experts study; there is no single agreed answer.'),
  S(10, 'The great river festival', 'Everyone comes to the river festival: traders from every city, boats from the dock, farmers from the fields. Every rule you have learned, all at once.'),
  H(10, 1, 50, 'A script still unread', 'Thousands of short Indus inscriptions are known, but no one has read the script. Many have tried; no reading is agreed. This game does not claim to read it.'),
  H(10, 2, 150, 'Learning from what is left', 'Much of what we know about the Indus cities comes from careful digging: bricks, drains, beads, weights and seals. New finds still change what experts think.'),
];

export const noteAt = (world: number, local: number) => NOTES.find((x) => x.world === world && x.at === local) ?? null;

export interface NoteGate { checked: Set<string>; showDrafts: boolean; all: boolean }
let gate: NoteGate = { checked: new Set(), showDrafts: false, all: false };
export const currentGate = () => gate;
export const setGate = (g: NoteGate) => { gate = g; };
export function visible(id: string, g: NoteGate = gate): { show: boolean; draft: boolean } {
  const ok = g.all || g.checked.has(id);
  return { show: ok || g.showDrafts, draft: !ok };
}
const SEEN_KEY = 'indus_notes_seen_v1';
export function noteSeen(id: string): boolean { try { return (JSON.parse(localStorage.getItem(SEEN_KEY) || '[]') as string[]).includes(id); } catch { return false; } }
export function markNoteSeen(id: string) { try { const a: string[] = JSON.parse(localStorage.getItem(SEEN_KEY) || '[]'); if (!a.includes(id)) localStorage.setItem(SEEN_KEY, JSON.stringify([...a, id])); } catch { /* ignore */ } }
