/**
 * India Unbound — builds a hand-written story mission into a case. The words
 * are written by hand (story/<district>.ts); this wires them into the same
 * 5 stages as every case, with more places, people and fights:
 *
 *   scene ─ 4 clues: two needed; they open the first innocent, lead 1, lead 2
 *   victim ─ opens the second innocent and lead 3
 *   lead 1 ─ the key clue that names the culprit; CCTV of what they wore
 *   lead 2 ─ phone records; its witness names the third innocent
 *   lead 3 ─ another clue; its witness names the fourth innocent (if any)
 *   each innocent ─ their alibi where they live or work
 *   culprit ─ the proof at their place
 *   move ─ as written, 2 or 3 fights, a chase or a rescue
 * Story missions take 30 to 60 minutes (the checker proves it).
 */
import { hash, int, pick, rng } from '../rng';
import type { CaseDef, Clue, Colour, FoeKind, PlaceKind, Suspect, Witness } from '../case/types';

type QA = [string, string];
export interface StoryPerson { name: string; role: string; place: [string, PlaceKind]; story: string; lines: QA[]; manner?: 'calm' | 'nervous' | 'angry' }
export interface StorySpec {
  n: number; story: string; part: number; title: string; brief: string; twist?: string;
  scene: [string, PlaceKind];
  victim: { name: string; role: string; lines: [QA, QA, QA] };
  sceneClues: [string, string, string, string];
  leads: { place: [string, PlaceKind]; witness: { name: string; role: string; lines: QA[]; shy?: boolean }; clue: string }[];
  /** the clue at lead 1 that names the culprit */
  culpritClue: string;
  colour: Colour; carry: 'box' | 'bag' | 'none'; time: string;
  culprit: StoryPerson & { caught: string; motive: string };
  innocents: (StoryPerson & { alibi: string })[];
  proof: string;
  move: { kind: 'raid' | 'chase' | 'stakeout' | 'rescue' | 'evacuate'; text: string; chase?: 'foot' | 'road' | 'boat'; fights: FoeKind[][]; rescue?: number; defuse?: number };
  /** 3-star time limit in seconds (the city finale’s three hours) */
  limit?: number;
  court: [string, string, string];
  helpline?: 'childline' | 'cyber';
  finale?: boolean;
  /** blood words in scene clue n (shown as a plain stain with blood off) */
  bloodClue?: number;
}

export function buildStory(sp: StorySpec): CaseDef {
  const district = Math.ceil(sp.n / 1000);
  const seed = hash(`story:${sp.story}:${sp.part}`) >>> 0;
  const r = rng(seed);
  const places = [{ id: 'p0', name: 'Crime Branch office', kind: 'hq' as PlaceKind }];
  const add = ([name, kind]: [string, PlaceKind]) => { const ex = places.find((p) => p.name === name); if (ex) return ex.id; const id = `p${places.length}`; places.push({ id, name, kind }); return id; };
  const scene = add(sp.scene);
  const leads = sp.leads.map((l) => add(l.place));
  const cPlace = add(sp.culprit.place);
  const iPlaces = sp.innocents.map((x) => add(x.place));
  const inn = sp.innocents.map((_, i) => `s_${i}`);
  const clues: Clue[] = [];
  const clue = (c: Omit<Clue, 'id'>) => { const id = `c${clues.length}`; clues.push({ ...c, id }); return id; };

  const c1 = clue({ kind: 'scene', text: sp.sceneClues[0], place: scene, stage: 1, key: true, opens: [inn[0], iPlaces[0]], blood: sp.bloodClue === 0 || undefined });
  clue({ kind: 'scene', text: sp.sceneClues[1], place: scene, stage: 1, key: true, tool: 'forensic', blood: sp.bloodClue === 1 || undefined });
  clue({ kind: 'scene', text: sp.sceneClues[2], place: scene, stage: 1, opens: [leads[0], 'w_1'], blood: sp.bloodClue === 2 || undefined });
  clue({ kind: 'scene', text: sp.sceneClues[3], place: scene, stage: 1, opens: [leads[1]], blood: sp.bloodClue === 3 || undefined });
  // once the culprit has a name, the Crime Branch's own records are worth a trip back to HQ
  const RECORDS = [
    'three complaints against them in two years, each one closed without a visit.',
    'an old case, dropped when the witness changed their story.',
    'no arrests, but their phone number turns up in two other open files.',
    'a licence application with a false address on it.',
    'a warning letter from five years ago, never followed up.',
  ];
  const rec = `c_rec`;
  const cName = clue({ kind: 'lead', text: sp.culpritClue, place: leads[0], stage: 2, key: true, opens: ['s_x', cPlace, rec] });
  clues.push({ id: rec, kind: 'records', text: `Crime Branch records on ${sp.culprit.name}: ${RECORDS[sp.part % RECORDS.length]}`, place: 'p0', stage: 2, tool: 'cyber' });
  const cCctv = clue({ kind: 'cctv', text: `A street camera near ${sp.leads[0].place[0]} shows someone in a ${sp.colour} shirt${sp.carry === 'none' ? '' : ` carrying a ${sp.carry}`} at ${sp.time}.`, place: leads[0], stage: 2, key: true, look: { top: sp.colour, carry: sp.carry, time: sp.time } });
  const last = String(int(r, 100, 999)), callT = pick(r, ['11:42 PM', '12:15 AM', '1:05 AM', '10:58 PM']);
  clue({ kind: 'calls', text: `Phone records: calls every night at ${callT} to a number ending in ${last}. ${sp.leads[1].clue}`, place: leads[1], stage: 2, tool: 'cyber', call: { time: callT, last } });
  if (sp.leads[2]) {
    clue({ kind: 'lead', text: sp.leads[2].clue, place: leads[2], stage: 2 });
    // a second camera, later the same night: the same shirt heading somewhere
    const later = `${sp.time.split(':')[0]}:${String((Number(sp.time.split(':')[1].slice(0, 2)) + 17) % 60).padStart(2, '0')} ${sp.time.slice(-2)}`;
    clue({ kind: 'cctv', text: `A shop camera at ${sp.leads[2].place[0]}: the same ${sp.colour} shirt again at ${later}, walking towards ${sp.culprit.place[0]}.`, place: leads[2], stage: 2, look: { top: sp.colour, carry: sp.carry, time: later } });
  }
  const alibis = sp.innocents.map((x, i) => clue({ kind: 'alibi', text: x.alibi, place: iPlaces[i], stage: 2 }));
  const cProof = clue({ kind: 'proof', text: sp.proof, place: cPlace, stage: 3, key: true });
  // the lab ties the culprit's place to the scene
  clue({ kind: 'match', text: `Dr. Rao’s lab: what was found at ${sp.scene[0]} matches what’s here at ${sp.culprit.place[0]}.`, place: cPlace, stage: 3, tool: 'forensic' });

  const qs = (pre: string, lines: QA[], opens: (string[] | undefined)[] = []) => lines.map(([q, a], i) => ({ id: `${pre}${i}`, text: q, answer: a, opens: opens[i] }));
  const witnesses: Witness[] = [
    { id: 'w_v', name: sp.victim.name, role: sp.victim.role, place: scene, questions: qs('qv', sp.victim.lines, [[inn[1], iPlaces[1]], sp.leads[2] ? [leads[2], 'w_3'] : undefined]) },
    { id: 'w_1', name: sp.leads[0].witness.name, role: sp.leads[0].witness.role, place: leads[0], shy: sp.leads[0].witness.shy, questions: qs('q1', sp.leads[0].witness.lines) },
    { id: 'w_2', name: sp.leads[1].witness.name, role: sp.leads[1].witness.role, place: leads[1], shy: sp.leads[1].witness.shy, questions: qs('q2', sp.leads[1].witness.lines, [inn[2] ? [inn[2], iPlaces[2]] : undefined]) },
  ];
  if (sp.leads[2]) witnesses.push({ id: 'w_3', name: sp.leads[2].witness.name, role: sp.leads[2].witness.role, place: leads[2], shy: sp.leads[2].witness.shy, questions: qs('q3', sp.leads[2].witness.lines, [inn[3] ? [inn[3], iPlaces[3]] : undefined]) });
  // lead 2 is opened by the scene; the victim's answer also points there
  witnesses[0].questions[2].opens = [leads[1], 'w_2'];

  // every innocent is asked where they were; the answer depends on how they are
  const WHERE: Record<string, string> = { calm: 'Somewhere else entirely. You’ll find it written down, if you look.', nervous: 'N-not there. I can prove it, I think. Please check.', angry: 'Not there! Go and check instead of asking me twice.' };
  const suspects: Suspect[] = [
    ...sp.innocents.map((x, i) => ({ id: inn[i], name: x.name, role: x.role, place: iPlaces[i], guilty: false, proof: alibis[i], story: x.story, caught: 'See? I had nothing to do with it.', manner: x.manner ?? 'nervous',
      questions: qs(`qs${i}_`, [[`Where were you at ${sp.time} that night?`, WHERE[x.manner ?? 'nervous']], ...x.lines]) })),
    { id: 's_x', name: sp.culprit.name, role: sp.culprit.role, place: cPlace, guilty: true, proof: cProof, story: sp.culprit.story, caught: sp.culprit.caught, motive: sp.culprit.motive, manner: sp.culprit.manner ?? 'calm', questions: qs('qsx_', sp.culprit.lines) },
  ];
  // the culprit's place in the list is fixed by hand-feel, not always last
  const at = sp.part % suspects.length;
  const culprit = suspects.pop()!;
  suspects.splice(at, 0, culprit);

  return {
    n: sp.n, district, kind: 'story', seed, title: sp.title, brief: sp.brief, story: { id: sp.story, part: sp.part }, finale: sp.finale || undefined, boss: sp.finale || undefined,
    scene, places, clues, witnesses, suspects,
    move: { kind: sp.move.kind, place: cPlace, text: sp.move.text, chase: sp.move.chase, rescue: sp.move.rescue, defuse: sp.move.defuse, fights: sp.move.fights.map((foes) => ({ foes, place: cPlace })) },
    evidence: [c1, cName, cCctv, cProof],
    court: [{ id: 'k1', text: sp.court[0], answer: c1 }, { id: 'k2', text: sp.court[1], answer: cName }, { id: 'k3', text: sp.court[2], answer: cProof }],
    helpline: sp.helpline, twist: sp.twist, start: [scene, 'w_v'], limit: sp.limit, challenge: sp.limit ? true : undefined,
  };
}
