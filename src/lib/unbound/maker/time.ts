/**
 * India Unbound — how long a case takes a careful player, from timed steps:
 * travel between places on the district map (half on foot, half by bike),
 * searching each place (careful looks at clues, quick looks at empty spots),
 * the CCTV and phone puzzles, the team's tasks, every question, showing clues
 * to suspects, the move (stake-out, fights, rescue, chase) and court.
 * The case maker aims for 15 to 30 minutes (900 to 1,800 seconds).
 */
import type { CaseDef } from '../case/types';
import { cityOf, findWay, placeCase, wayLength } from '../city/gen';
import { teamFor } from '../team';
import { simulate } from '../fight/sim';
import { simulateChase } from '../chase/sim';

export const TARGET: [number, number] = [900, 1800];
/** Story missions are longer: 30 to 60 minutes. */
export const STORY_TARGET: [number, number] = [1800, 3600];
/** Real seconds for each kind of step, for a careful player who reads everything and stops to think. */
export const STEP = {
  brief: 40, read: 6, look: 6, empty: 4, cctv: 35, calls: 25, task: 25, question: 10, show: 12, name: 15,
  think: 60, // stopping to think, once per stage
  stakeout: 50, fight: 2.2, fightStart: 25, chase: 1.4, chaseStart: 15, rescue: 12,
  evidence: 12, defence: 18, court: 20,
};
const SPEED = 6; // metres a second: some walking, mostly riding
const TRIP = 12; // getting going, parking, finding the door

export function travelSeconds(def: CaseDef): number {
  const m = cityOf(def.district);
  const at = placeCase(m, def.places, def.seed);
  const hq = def.places.find((p) => p.kind === 'hq');
  // a careful route: HQ, the scene, every other place once, back to the culprit's place, then court
  const order = [hq?.id, def.scene, ...def.places.filter((p) => p.kind !== 'hq' && p.id !== def.scene && p.id !== def.move.place).map((p) => p.id), def.move.place].filter(Boolean) as string[];
  let sec = 0, px = m.hq.x, pz = m.hq.z;
  for (const id of order.slice(1)) {
    const s = at[id]; if (!s) continue;
    sec += wayLength(px, pz, findWay(m, px, pz, s.x, s.z)) / SPEED + TRIP;
    px = s.x; pz = s.z;
  }
  sec += wayLength(px, pz, findWay(m, px, pz, m.court.x, m.court.z)) / SPEED + TRIP;
  return sec;
}

export function estimateSeconds(def: CaseDef): number {
  const team = teamFor(def.n);
  let sec = STEP.brief + STEP.think * 3;
  sec += travelSeconds(def);
  const searched = new Set(def.clues.map((c) => c.place));
  sec += def.clues.length * (STEP.look + STEP.read) + searched.size * 2 * STEP.empty;
  for (const c of def.clues) { if (c.look) sec += STEP.cctv; if (c.call) sec += STEP.calls; if (c.tool && team.includes(c.tool)) sec += STEP.task; }
  for (const w of def.witnesses) { sec += w.questions.length * (STEP.question + STEP.read); if (w.shy && team.includes('social')) sec += STEP.task; }
  for (const s of def.suspects) sec += (s.questions?.length ?? 0) * (STEP.question + STEP.read) + 2 * STEP.show + STEP.read;
  sec += STEP.name;
  if (def.move.kind === 'stakeout') sec += STEP.stakeout;
  def.move.fights.forEach((f, i) => { sec += STEP.fightStart + simulate(f.foes, (def.seed ^ ((i + 1) * 977)) >>> 0).f.time * STEP.fight; });
  if (def.move.rescue) sec += STEP.rescue * def.move.rescue;
  if (def.move.chase) sec += STEP.chaseStart + simulateChase(def.move.chase, (def.seed ^ 0x5eed) >>> 0, { spotted: def.move.kind === 'stakeout' }).c.t * STEP.chase;
  sec += STEP.court + def.evidence.length * STEP.evidence + def.court.length * STEP.defence;
  return Math.round(sec);
}
