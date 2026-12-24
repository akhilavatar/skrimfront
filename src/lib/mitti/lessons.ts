/**
 * Mitti — Kheti Pathshala (farm school). A short lesson opens the first time
 * a player uses a technique, with a 3-question check that gives bonus seed.
 *
 * These are DRAFTS written in our own words from general public material
 * (ICAR and Krishi Vigyan Kendra guides, the National Mission on Natural
 * Farming, state natural-farming programmes, FAO). Because wrong farming
 * advice can hurt a real farmer, a lesson shows on the live site only after an
 * agriculture expert has checked it: the server setting MITTI_LESSONS_CHECKED
 * lists the checked ids (GET /games/mitti/lessons). On test servers
 * (MITTI_LESSONS_SHOW_DRAFTS) all lessons show, marked "draft".
 */

export interface Quiz { q: string; options: [string, string, string]; answer: 0 | 1 | 2 }
export interface Lesson {
  id: string;
  emoji: string;
  title: string;
  /** what farmers do */
  what: string;
  /** why it helps */
  why: string;
  /** where research is mixed: what scientists say */
  science?: string;
  quiz: [Quiz, Quiz, Quiz];
}

export const LEARNING_NOTE = 'For learning only. Ask your local Krishi Vigyan Kendra or an agriculture officer before changing your farm.';

export const LESSONS: Lesson[] = [
  { id: 'watering', emoji: '💧', title: 'Watering wisely',
    what: 'Many farmers water at the root zone in the early morning or evening, and only when the top soil is dry, instead of flooding the whole field every day.',
    why: 'Less water is lost to the hot sun and wind, roots grow deeper, and the well lasts longer through the dry months.',
    quiz: [{ q: 'When is less water lost to the sun?', options: ['Midday', 'Early morning or evening', 'Any time is the same'], answer: 1 },
      { q: 'Where does water help a plant most?', options: ['On the leaves', 'Near the roots', 'On the path'], answer: 1 },
      { q: 'Why save well water?', options: ['It runs out in the dry months', 'It goes bad', 'It is not needed'], answer: 0 }] },
  { id: 'millets', emoji: '🌾', title: 'Millets of the dry lands',
    what: 'In dry areas like the Deccan, farmers have grown jowar (sorghum), bajra (pearl millet) and ragi (finger millet) for a very long time.',
    why: 'Millets need much less water than rice or sugarcane, stand heat well and are rich in fibre and minerals. India marked 2023 as the International Year of Millets.',
    quiz: [{ q: 'Compared with rice, millets usually need…', options: ['More water', 'Less water', 'The same water'], answer: 1 },
      { q: 'Which of these is a millet?', options: ['Ragi', 'Wheat', 'Tur'], answer: 0 },
      { q: 'Millets suit which kind of land best?', options: ['Dry land', 'Flooded fields', 'Only hills'], answer: 0 }] },
  { id: 'pulses', emoji: '🫘', title: 'Pulses feed the soil',
    what: 'Farmers grow pulses like tur (red gram) alone or as rows between cereals, and grow a cereal after a pulse.',
    why: 'Pulses carry bacteria in small knobs on their roots that take nitrogen from the air. Some of it stays in the soil for the next crop.',
    quiz: [{ q: 'Where do pulses keep the helpful bacteria?', options: ['In the leaves', 'In knobs on the roots', 'In the flowers'], answer: 1 },
      { q: 'What do those bacteria take from the air?', options: ['Nitrogen', 'Smoke', 'Water'], answer: 0 },
      { q: 'A good crop after tur is often…', options: ['Tur again', 'A cereal like jowar', 'Nothing'], answer: 1 }] },
  { id: 'rotation', emoji: '🔄', title: 'Crop rotation',
    what: 'Farmers change the crop on a plot from season to season, for example a pulse, then a cereal, rather than the same crop again and again.',
    why: 'Each crop takes different food from the soil, and pests and diseases of one crop find less to eat when it moves. Yields often hold up better.',
    quiz: [{ q: 'Rotation means…', options: ['The same crop every season', 'Changing crops season to season', 'Leaving land bare'], answer: 1 },
      { q: 'Pests of one crop do worse when…', options: ['That crop moves away', 'It is grown every year', 'It is watered more'], answer: 0 },
      { q: 'A good order is often…', options: ['Pulse then cereal', 'Cereal then the same cereal', 'Only flowers'], answer: 0 }] },
  { id: 'mulch', emoji: '🍂', title: 'Mulching (covering the soil)',
    what: 'Farmers cover the soil between plants with crop waste such as straw, stalks and dry leaves, instead of burning it.',
    why: 'The cover keeps the soil cool and moist, slows weeds and, as it rots, feeds earthworms and the tiny life in the soil.',
    quiz: [{ q: 'Mulch is…', options: ['Crop waste spread on the soil', 'A chemical', 'A kind of seed'], answer: 0 },
      { q: 'Under mulch the soil stays…', options: ['Hot and dry', 'Cool and moist', 'The same'], answer: 1 },
      { q: 'Instead of burning crop waste, farmers can…', options: ['Use it as mulch', 'Throw it in the river', 'Leave it on the road'], answer: 0 }] },
  { id: 'compost', emoji: '🟤', title: 'Compost',
    what: 'Farm waste, dung and leaves are piled or put in a pit, kept a little moist and turned now and then until they become dark, crumbly compost.',
    why: 'Compost slowly gives food to plants and helps the soil hold water and air.',
    quiz: [{ q: 'Compost is made from…', options: ['Farm waste and dung', 'Plastic', 'Stones'], answer: 0 },
      { q: 'A compost pile should be…', options: ['Bone dry', 'A little moist', 'Under water'], answer: 1 },
      { q: 'Good compost helps soil…', options: ['Hold water and air', 'Turn into sand', 'Stop all plants'], answer: 0 }] },
  { id: 'jeevamrut', emoji: '🫙', title: 'Jeevamrut',
    what: 'In natural farming, farmers mix desi cow dung and urine, jaggery, pulse flour, a handful of soil and water, leave it to ferment for a few days, and pour it on moist soil.',
    why: 'Farmers use it to wake up the tiny life in the soil. It is cheap and made on the farm.',
    science: 'Studies are mixed. Some show better soil life; others show lower yields in the first years when no other fertiliser is used. Scientists are still studying it.',
    quiz: [{ q: 'Jeevamrut is poured on…', options: ['Moist soil', 'Dry dust', 'Leaves only'], answer: 0 },
      { q: 'It is left to ferment for…', options: ['A few days', 'A year', 'One minute'], answer: 0 },
      { q: 'What do scientists say about it?', options: ['Results are mixed and still studied', 'It always doubles yield', 'It never works'], answer: 0 }] },
  { id: 'beejamrut', emoji: '🧪', title: 'Beejamrut (seed treatment)',
    what: 'Before sowing, natural farmers coat seeds with a mix of cow dung, urine, lime and water, then dry them in the shade.',
    why: 'Farmers say treated seeds come up more strongly and resist some soil diseases.',
    science: 'There is less research on it than on other seed treatments. Ask the KVK which treatment suits your crop.',
    quiz: [{ q: 'Beejamrut is used on…', options: ['Seeds before sowing', 'Grain after harvest', 'Animals'], answer: 0 },
      { q: 'After coating, seeds are dried…', options: ['In the shade', 'In an oven', 'In water'], answer: 0 },
      { q: 'Who can say which seed treatment suits your crop?', options: ['The Krishi Vigyan Kendra', 'Nobody', 'A shopkeeper selling it'], answer: 0 }] },
  { id: 'zeroTill', emoji: '🌱', title: 'Sowing without ploughing',
    what: 'Some farmers sow straight into the mulch and stubble of the last crop, without ploughing the field.',
    why: 'The soil keeps its structure, earthworm tunnels and moisture, and farmers save time and fuel.',
    science: 'It works well in some soils and crops (for example wheat after rice in north India) and less well in others. Weeds can be harder to manage.',
    quiz: [{ q: 'Zero tillage means…', options: ['Sowing without ploughing', 'Ploughing twice', 'Not sowing'], answer: 0 },
      { q: 'It helps keep…', options: ['Earthworm tunnels and moisture', 'Weeds away always', 'Pests on the farm'], answer: 0 },
      { q: 'Does it suit every farm?', options: ['Not always; it depends on soil and crop', 'Yes, always', 'Never'], answer: 0 }] },
  { id: 'bund', emoji: '🧱', title: 'Bunds (mud walls)',
    what: 'Farmers build low walls of earth around fields or along the slope.',
    why: 'Bunds stop rain from running off and carrying topsoil away. More water soaks into the ground and the well.',
    quiz: [{ q: 'A bund is…', options: ['A low earth wall', 'A water tank', 'A seed'], answer: 0 },
      { q: 'Bunds stop rain from…', options: ['Running off with the topsoil', 'Falling', 'Being clean'], answer: 0 },
      { q: 'Where do bunds often go?', options: ['Along the slope', 'On the roof', 'In the well'], answer: 0 }] },
  { id: 'farmPond', emoji: '🕳️', title: 'Farm ponds',
    what: 'Farmers dig a small pond at a low corner of the farm to collect rain water.',
    why: 'The pond saves water for a dry spell, and water that seeps down fills the ground water. Many states help farmers dig them.',
    quiz: [{ q: 'A farm pond collects…', options: ['Rain water', 'Seeds', 'Dung'], answer: 0 },
      { q: 'Where is it usually dug?', options: ['At a low corner', 'On the highest point', 'Inside the house'], answer: 0 },
      { q: 'Pond water helps most in…', options: ['A dry spell', 'A flood', 'Winter fog'], answer: 0 }] },
  { id: 'drip', emoji: '🚿', title: 'Drip irrigation',
    what: 'Thin pipes with small holes drop water slowly at the root of each plant.',
    why: 'Drip uses much less water than flooding a field and keeps leaves dry. Government schemes often help pay for drip kits.',
    quiz: [{ q: 'Drip lines put water…', options: ['At the root of each plant', 'All over the field', 'Only on leaves'], answer: 0 },
      { q: 'Compared with flooding, drip usually uses…', options: ['Less water', 'More water', 'The same'], answer: 0 },
      { q: 'Who may help pay for drip kits?', options: ['Government schemes', 'Nobody ever', 'The mandi'], answer: 0 }] },
  { id: 'dryspell', emoji: '☀️', title: 'Getting through a dry spell',
    what: 'In a long dry gap in the monsoon, farmers give life-saving water to the crop, cover the soil with mulch and sometimes thin out weak plants.',
    why: 'A little water at the right time and less loss from the soil can save a crop that would otherwise dry up.',
    quiz: [{ q: 'In a dry spell, mulch helps by…', options: ['Keeping moisture in', 'Making it hotter', 'Nothing'], answer: 0 },
      { q: 'A "life-saving" watering is…', options: ['A little water at the right time', 'Flooding every day', 'No water'], answer: 0 },
      { q: 'Weather forecasts help farmers…', options: ['Plan watering and sowing', 'Change the rain', 'Nothing'], answer: 0 }] },
  { id: 'neem', emoji: '🌿', title: 'Neem spray',
    what: 'Farmers soak crushed neem leaves or seed kernels in water, strain it and spray it on crops when pests appear.',
    why: 'Neem puts many insects off eating and laying eggs, and it breaks down quickly.',
    science: 'Neem works against some pests better than others. Spray in the evening and test on a few plants first; strong mixes can harm leaves.',
    quiz: [{ q: 'Neem spray is made from…', options: ['Neem leaves or kernels', 'Petrol', 'Salt'], answer: 0 },
      { q: 'Neem mainly…', options: ['Puts insects off eating', 'Feeds insects', 'Waters plants'], answer: 0 },
      { q: 'Before spraying a whole field, it is wise to…', options: ['Test on a few plants', 'Make it as strong as possible', 'Spray at noon'], answer: 0 }] },
  { id: 'perch', emoji: '🪶', title: 'Bird perches',
    what: 'Farmers put up T-shaped sticks in the field so birds can sit and watch the crop.',
    why: 'Birds like drongos and mynas eat caterpillars and other pests from the plants around the perch.',
    quiz: [{ q: 'A bird perch is…', options: ['A T-shaped stick', 'A cage', 'A net'], answer: 0 },
      { q: 'Birds on perches eat…', options: ['Caterpillars and pests', 'The soil', 'The well water'], answer: 0 },
      { q: 'The drongo is a…', options: ['Helpful bird', 'Pest', 'Seed'], answer: 0 }] },
  { id: 'trapCrop', emoji: '🌼', title: 'Trap crops: the marigold border',
    what: 'Farmers grow a row of marigold (genda) or another crop that pests like, along the border of the field.',
    why: 'Some pests go to the trap crop first, so fewer reach the main crop. Marigold flowers also sell well at festivals.',
    quiz: [{ q: 'A trap crop is grown to…', options: ['Pull pests away from the main crop', 'Feed the cow', 'Stop rain'], answer: 0 },
      { q: 'Where is it often grown?', options: ['On the border', 'Inside the house', 'In the well'], answer: 0 },
      { q: 'Marigold is called…', options: ['Genda', 'Ragi', 'Tur'], answer: 0 }] },
  { id: 'friends', emoji: '🐞', title: 'Friendly insects',
    what: 'Farmers learn to tell pests from friends like ladybird beetles, spiders and wasps, and keep flowers and cover on the farm for them.',
    why: 'Friendly insects eat pests for free. Spraying everything kills the friends too.',
    quiz: [{ q: 'A ladybird beetle is usually…', options: ['A friend that eats pests', 'A pest', 'A seed'], answer: 0 },
      { q: 'Friends live better where there are…', options: ['Flowers and cover', 'Bare dry soil', 'Fires'], answer: 0 },
      { q: 'Spraying everything can…', options: ['Kill the friends too', 'Only kill pests', 'Feed the soil'], answer: 0 }] },
  { id: 'cow', emoji: '🐄', title: 'The desi cow',
    what: 'Many small farms keep an Indian breed of cow (like Gir, Ongole or Deoni). Its dung and urine go into compost and jeevamrut.',
    why: 'The cow turns crop stalks into milk and manure, so little on the farm goes to waste.',
    quiz: [{ q: 'Which is an Indian cow breed?', options: ['Ongole', 'Jersey', 'Holstein'], answer: 0 },
      { q: 'Cow dung is used for…', options: ['Compost and jeevamrut', 'Drinking water', 'Seeds'], answer: 0 },
      { q: 'The cow eats…', options: ['Fodder like crop stalks', 'Plastic', 'Stones'], answer: 0 }] },
  { id: 'bullock', emoji: '🐂', title: 'Bullocks',
    what: 'A pair of bullocks pulls the plough and the cart on many small farms.',
    why: 'They cost no fuel, their dung goes back to the soil, and they work well on small plots.',
    quiz: [{ q: 'Bullocks usually work in…', options: ['Pairs', 'Groups of ten', 'Alone always'], answer: 0 },
      { q: 'Bullocks need no…', options: ['Fuel', 'Food', 'Water'], answer: 0 },
      { q: 'Working bullocks must be…', options: ['Fed and rested', 'Kept hungry', 'Worked all night'], answer: 0 }] },
  { id: 'goatHen', emoji: '🐐', title: 'Goats and hens',
    what: 'Small farms often keep a few goats and backyard hens.',
    why: 'Goats give milk and manure; hens give eggs and pick insects from the fields. Both bring money all year, not just at harvest.',
    quiz: [{ q: 'Backyard hens can help by…', options: ['Picking insects', 'Ploughing', 'Pumping water'], answer: 0 },
      { q: 'Goat manure goes into…', options: ['Compost', 'The well', 'Seed bags'], answer: 0 },
      { q: 'Small animals bring money…', options: ['All year', 'Only at harvest', 'Never'], answer: 0 }] },
  { id: 'bees', emoji: '🐝', title: 'Bees on the farm',
    what: 'Farmers keep bee boxes near crops and fruit trees.',
    why: 'Bees carry pollen from flower to flower, which helps many crops set more seed and fruit, and they give honey.',
    science: 'How much bees help depends on the crop: many pulses, oilseeds and fruits gain a lot; wind-pollinated grains like jowar gain little.',
    quiz: [{ q: 'Bees carry…', options: ['Pollen', 'Soil', 'Water'], answer: 0 },
      { q: 'Bees help most with…', options: ['Many fruits, pulses and oilseeds', 'Every crop the same', 'No crops'], answer: 0 },
      { q: 'Bee boxes also give…', options: ['Honey', 'Milk', 'Eggs'], answer: 0 }] },
  { id: 'seeds', emoji: '🫘', title: 'Saving your own seed',
    what: 'Farmers keep the best grain of a good harvest, dry it well and store it for next season, and share it through village seed banks.',
    why: 'Local seed is used to the local soil and weather and costs nothing. Seed banks keep old varieties alive.',
    science: 'Seed saved from hybrid crops does not grow true to type; saving works with open-pollinated and traditional varieties.',
    quiz: [{ q: 'Which seed is good to keep?', options: ['From the best plants', 'From the weakest plants', 'Any wet grain'], answer: 0 },
      { q: 'Seed from hybrid crops…', options: ['Does not grow true to type', 'Is always the best', 'Cannot be sown'], answer: 0 },
      { q: 'A village seed bank…', options: ['Keeps and shares local seed', 'Lends money', 'Sells chemicals'], answer: 0 }] },
  { id: 'mandi', emoji: '🏪', title: 'Selling at the mandi',
    what: 'Farmers watch mandi prices, sell part of the crop when prices are good and store the rest well.',
    why: 'Prices often fall right after harvest when everyone sells. Selling a little at a time can earn more. The government also sets minimum support prices for some crops.',
    quiz: [{ q: 'Prices are often lowest…', options: ['Right after harvest', 'Before sowing', 'Always the same'], answer: 0 },
      { q: 'Selling a little at a time can…', options: ['Earn more', 'Always lose money', 'Spoil the grain'], answer: 0 },
      { q: 'MSP stands for…', options: ['Minimum support price', 'Market seed plan', 'Monsoon start point'], answer: 0 }] },
  { id: 'soilHealth', emoji: '🪱', title: 'Soil health',
    what: 'Farmers can test their soil through the Soil Health Card scheme and watch for earthworms, dark crumbly soil and good smell.',
    why: 'Healthy soil holds water, feeds plants and keeps the farm going for the next generation.',
    quiz: [{ q: 'A sign of living soil is…', options: ['Earthworms', 'Cracks and dust only', 'A bad smell'], answer: 0 },
      { q: 'Farmers can test soil through…', options: ['The Soil Health Card scheme', 'A weather app', 'The mandi'], answer: 0 },
      { q: 'Healthy soil…', options: ['Holds water and feeds plants', 'Needs no care', 'Is always sandy'], answer: 0 }] },
];

export const lessonOf = (id: string) => LESSONS.find((l) => l.id === id);

// ------------------------------------------------------------------ which lessons may show

export interface LessonGate { checked: Set<string>; showDrafts: boolean; all: boolean }
let gate: LessonGate = { checked: new Set(), showDrafts: false, all: false };
/** Sets which lessons may show (lessonsApi.ts asks the server). */
export function setGate(g: LessonGate): void { gate = g; }
export const currentGate = () => gate;

export const isChecked = (id: string, g = gate) => g.all || g.checked.has(id);
export const mayShow = (id: string, g = gate) => isChecked(id, g) || g.showDrafts;

// ------------------------------------------------------------------ what this player has seen

const KEY = 'mitti-lessons';
interface Seen { seen: string[]; passed: string[] }
export function loadSeen(): Seen {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? '{}'); return { seen: Array.isArray(v.seen) ? v.seen : [], passed: Array.isArray(v.passed) ? v.passed : [] }; } catch { return { seen: [], passed: [] }; }
}
function save(v: Seen) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* private mode */ } }
export function markSeen(id: string) { const v = loadSeen(); if (!v.seen.includes(id)) { v.seen.push(id); save(v); } }
/** Marks a check as passed; returns true the first time (that's when bonus seed is given). */
export function markPassed(id: string): boolean { const v = loadSeen(); if (v.passed.includes(id)) return false; v.passed.push(id); save(v); return true; }

/** Options are shown in a mixed order (the same each time), so the right answer isn't always in one place. */
export function optionOrder(lessonId: string, qi: number): number[] {
  let h = 7; for (const c of `${lessonId}:${qi}`) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return [[0, 1, 2], [1, 2, 0], [2, 0, 1], [1, 0, 2], [2, 1, 0], [0, 2, 1]][h % 6];
}

/** Seeds given for passing a lesson's check, into the family seed bank. */
export const QUIZ_BONUS = 2;

/** The lesson that opens when a player first does something. */
export const LESSON_FOR_ACTION: Record<string, string> = {
  water: 'watering', mulch: 'mulch', compost: 'compost', brew: 'jeevamrut', jeevamrut: 'jeevamrut', treat: 'beejamrut', bund: 'bund', dig: 'farmPond',
  drip: 'drip', neem: 'neem', makeNeem: 'neem', perch: 'perch', feed: 'cow', saveSeed: 'seeds', sell: 'mandi',
};
export const LESSON_FOR_CROP: Record<string, string> = { jowar: 'millets', bajra: 'millets', ragi: 'millets', tur: 'pulses', genda: 'trapCrop' };
export const LESSON_FOR_EVENT: Record<string, string> = { wither: 'dryspell', pests: 'friends', bullockPlough: 'bullock' };
