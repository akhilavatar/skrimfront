/**
 * India Unbound — case 1, made by hand: your first day at the Crime Branch.
 * A cash box goes missing from a sweet shop in the Old Market. It teaches every
 * stage: clues at the scene, two leads, three suspects, an arrest and court.
 */
import type { CaseDef } from './types';

export const FIRST_CASE: CaseDef = {
  n: 1, district: 1, kind: 'theft', seed: 1,
  title: 'The sweet shop cash box',
  brief: 'Day one. Before dawn, the cash box of Laxmi Sweets in the Old Market vanished: three days of takings. The owner, Mr Ganpat Rao, is shaken. Find out who took it.',
  story: { id: 'hafta', part: 0 },
  scene: 'p_shop',
  start: ['p_shop', 'w_owner'],
  places: [
    { id: 'p_hq', name: 'Crime Branch office', kind: 'hq' },
    { id: 'p_shop', name: 'Laxmi Sweets', kind: 'shop' },
    { id: 'p_tea', name: 'Anna’s tea stall', kind: 'tea' },
    { id: 'p_garage', name: 'Ruby Auto Works', kind: 'garage' },
    { id: 'p_chawl', name: 'Sai Krupa chawl', kind: 'chawl' },
  ],
  clues: [
    { id: 'c_lock', kind: 'lock', text: 'The back door lock isn’t broken: someone opened it with a key.', place: 'p_shop', stage: 1, key: true, opens: ['s_karan'] },
    { id: 'c_print', kind: 'footprint', text: 'Muddy shoe prints with a zigzag sole lead from the back door into the lane.', place: 'p_shop', stage: 1, key: true, tool: 'forensic' },
    { id: 'c_wrapper', kind: 'wrapper', text: 'A paper twist from Anna’s tea stall, still warm, dropped near the counter.', place: 'p_shop', stage: 1, opens: ['p_tea', 'w_anna'] },
    { id: 'c_grease', kind: 'stain', text: 'Black engine grease on the cash box shelf.', place: 'p_shop', stage: 1, opens: ['p_garage'] },
    { id: 'c_cctv', kind: 'cctv', text: 'The tea stall camera shows a man in a blue jacket walking past at 4:10 AM with a box under his arm.', place: 'p_tea', stage: 2, key: true, opens: ['s_bablu'], look: { top: 'blue', carry: 'box', time: '4:10 AM' } },
    { id: 'c_boots', kind: 'shoes', text: 'Work boots with a zigzag sole drying outside the garage, with fresh mud.', place: 'p_garage', stage: 2, key: true, opens: ['s_imran', 'w_ruby'] },
    { id: 'c_jacket', kind: 'clothes', text: 'A blue jacket on a hook in the garage, with grease on the sleeve.', place: 'p_garage', stage: 2, key: true },
    { id: 'c_calls', kind: 'calls', text: 'Imran’s phone bill, left on the garage desk: a call at 3:58 AM to a number ending in 407, a known gambling den. Someone was chasing him for money.', place: 'p_garage', stage: 2, tool: 'cyber', call: { time: '3:58 AM', last: '407' } },
    { id: 'c_register', kind: 'register', text: 'The chawl watchman’s book: Karan signed in at 11 PM and didn’t go out until 7 AM.', place: 'p_chawl', stage: 2 },
    { id: 'c_bus', kind: 'ticket', text: 'Bablu’s bus ticket: he was on the night bus to his village at 3:30 AM.', place: 'p_chawl', stage: 3 },
    { id: 'c_cashbox', kind: 'cashbox', text: 'The cash box, hidden under a tarpaulin behind the garage, still locked.', place: 'p_garage', stage: 3, key: true },
  ],
  witnesses: [
    { id: 'w_owner', name: 'Ganpat Rao', role: 'shop owner', place: 'p_shop', questions: [
      { id: 'q_o1', text: 'Who has keys to the back door?', answer: 'Only me and Karan, my helper. He lives in Sai Krupa chawl.', opens: ['p_chawl'] },
      { id: 'q_o2', text: 'Has anyone been in the shop lately who doesn’t usually come?', answer: 'A mechanic fixed our fridge last week. From Ruby Auto Works, I think. He saw where the box was kept.', opens: ['p_garage'] },
      { id: 'q_o3', text: 'Did anyone owe you money?', answer: 'Bablu, the boy who delivers milk. He borrowed from me and left town yesterday.', opens: ['s_bablu'] },
    ] },
    { id: 'w_anna', name: 'Anna', role: 'tea seller', place: 'p_tea', questions: [
      { id: 'q_a1', text: 'Were you open early this morning?', answer: 'From 4. My camera was on, saar. Have a look.' },
      { id: 'q_a2', text: 'Did anyone buy tea around 4?', answer: 'A man in a blue jacket. Grease on his hands. He paid in coins from a sweet shop bag.' },
    ] },
    { id: 'w_ruby', name: 'Ruby D’Souza', role: 'garage owner', place: 'p_garage', questions: [
      { id: 'q_r1', text: 'Who works here?', answer: 'Imran is my mechanic. He went to fix a fridge at the sweet shop last week.', opens: ['s_imran'] },
      { id: 'q_r2', text: 'Was Imran here this morning?', answer: 'He came at 5, which he never does. Said he couldn’t sleep.' },
    ] },
  ],
  suspects: [
    { id: 's_karan', name: 'Karan', role: 'shop helper with a key', place: 'p_chawl', guilty: false, proof: 'c_register',
      story: 'I was asleep in the chawl all night. Ask the watchman.', caught: 'See? I never left. I would never steal from Ganpat-ji.', manner: 'nervous',
      questions: [
        { id: 'qs_k1', text: 'Where is your key now?', answer: 'Here, on my thread. It never leaves my neck. Look.' },
        { id: 'qs_k2', text: 'Who else knew where the cash box was kept?', answer: 'The mechanic who fixed the fridge last week. He asked a lot of questions.' },
      ] },
    { id: 's_bablu', name: 'Bablu', role: 'milk delivery boy who owed money', place: 'p_chawl', guilty: false, proof: 'c_bus',
      story: 'I went home to my village. I owed money, yes, but I’m no thief.', caught: 'There, my ticket. I was on the bus.', manner: 'angry',
      questions: [
        { id: 'qs_b1', text: 'When did you leave the city?', answer: 'Night bus at 3:30. My ticket is in my bag at my brother’s room in the chawl.' },
      ] },
    { id: 's_imran', name: 'Imran', role: 'mechanic who fixed the shop fridge', place: 'p_garage', guilty: true, proof: 'c_cashbox', motive: 'gambling debts',
      story: 'I came to work early, that’s all. I don’t know any sweet shop.', caught: 'Okay… okay. I copied the key when I fixed the fridge. I owe people money.', manner: 'calm',
      questions: [
        { id: 'qs_i1', text: 'Did you fix a fridge at Laxmi Sweets last week?', answer: 'Maybe. I fix many fridges. I don’t remember every shop.' },
        { id: 'qs_i2', text: 'Whose boots are those outside?', answer: 'Mine. So what? Everyone has boots.' },
        { id: 'qs_i3', text: 'What’s behind the garage, under the tarpaulin?', answer: 'Old parts. Nothing. Don’t touch it.' },
      ] },
  ],
  move: { kind: 'chase', place: 'p_garage', text: 'Imran bolts out of the back of the garage. Catch him.', chase: 'foot', fights: [{ foes: ['runner'], place: 'p_garage' }] },
  evidence: ['c_lock', 'c_print', 'c_cctv', 'c_cashbox'],
  court: [
    { id: 'k1', text: 'Defence: “Anyone could have broken in. Where is your proof it was someone with a key?”', answer: 'c_lock' },
    { id: 'k2', text: 'Defence: “My client was at work. How do you place him at the shop?”', answer: 'c_print' },
    { id: 'k3', text: 'Defence: “Blue jackets are everywhere. What ties him to the jacket?”', answer: 'c_jacket' },
  ],
};
