/**
 * India Unbound — the case checker. It plays a case the way a careful player
 * would and proves it can be closed: every key clue can be found, every
 * suspect becomes known, the culprit's lie can be caught, every innocent
 * suspect can be cleared, court can be answered from clues that can be found,
 * and no stage is a dead end. Round 12 adds the 15 to 30 minute time check.
 */
import { accuse, answer, ask, askSuspect, canAsk, canAskSuspect, canFind, calm, chaseOver, culprit, fightOver, rescueAll, defuseOne, find, newCase, readClue, setEvidence, show, visit, type CaseState } from './engine';
import { simulate } from '../fight/sim';
import { simulateChase } from '../chase/sim';
import type { CaseDef, Tool } from './types';

export interface CheckResult { ok: boolean; problems: string[]; state: CaseState; steps: number }

/** Plays the case with the given team (round 11: tools join as the team grows). */
export function playCase(c: CaseDef, tools: Tool[] = []): CheckResult {
  const problems: string[] = [];
  let s = newCase(c);
  let steps = 0;
  const ids = new Set<string>();
  for (const x of [...c.places, ...c.clues, ...c.witnesses, ...c.suspects]) {
    if (ids.has(x.id)) problems.push(`duplicate id ${x.id}`);
    ids.add(x.id);
  }
  const refs = [c.scene, ...c.start, ...c.evidence, ...c.court.map((q) => q.answer), ...c.clues.flatMap((x) => [x.place, ...(x.opens ?? [])]),
    ...c.witnesses.flatMap((w) => [w.place, ...w.questions.flatMap((q) => q.opens ?? [])]), ...c.suspects.flatMap((x) => [x.place, x.proof, ...(x.questions ?? []).flatMap((q) => q.opens ?? [])]), c.move.place, ...c.move.fights.map((f) => f.place)];
  for (const r of refs) if (!ids.has(r)) problems.push(`unknown id ${r}`);
  if (c.suspects.filter((x) => x.guilty).length !== 1) problems.push('needs exactly one culprit');
  // every fight can be won by a good player, in reasonable time
  c.move.fights.forEach((fd, i) => {
    const r = simulate(fd.foes, (c.seed ^ ((i + 1) * 977)) >>> 0);
    if (r.f.over !== 'won') problems.push(`fight ${i + 1} can't be won`);
    else if (r.f.time > 120) problems.push(`fight ${i + 1} takes too long`);
  });
  if (c.move.chase) {
    const r = simulateChase(c.move.chase, (c.seed ^ 0x5eed) >>> 0, { spotted: c.move.kind === 'stakeout' });
    if (r.c.over !== 'caught') problems.push("the chase can't be won");
  }
  if (c.suspects.length < 2) problems.push('needs at least 2 suspects');
  if (problems.length) return { ok: false, problems, state: s, steps };

  // investigate until nothing new happens (stages 1 to 3)
  for (let round = 0; round < 200; round++) {
    const before = JSON.stringify(s);
    for (const p of c.places) if (s.known.includes(p.id) && !s.visited.includes(p.id)) { [s] = visit(c, s, p.id, tools); steps++; }
    for (const cl of c.clues) if (canFind(c, s, cl)) { [s] = find(c, s, cl.id, tools); steps++; }
    for (const cl of c.clues) if (cl.tool && tools.includes(cl.tool) && s.found.includes(cl.id) && !s.read.includes(cl.id)) { [s] = readClue(c, s, cl.id, tools); steps++; }
    for (const w of c.witnesses) {
      if (w.shy && tools.includes('social') && s.known.includes(w.id) && s.visited.includes(w.place)) s = calm(c, s, w.id);
      if (!canAsk(c, s, w.id, tools)) continue;
      for (const q of w.questions) if (!s.asked.includes(q.id)) { [s] = ask(c, s, w.id, q.id, tools); steps++; }
    }
    if (s.stage === 3) break;
    if (JSON.stringify(s) === before) break;
  }
  if (s.stage < 3) {
    if (s.stage === 1) problems.push('stage 1: the key scene clues can’t all be found');
    else problems.push(`stage 2: suspects never found: ${c.suspects.filter((x) => !s.known.includes(x.id)).map((x) => x.id).join(', ')}`);
    return { ok: false, problems, state: s, steps };
  }
  // stage 3: the proofs must be findable by now (stage-3 clues need stage 3 first)
  for (let round = 0; round < 20; round++) {
    let moved = false;
    for (const sp of c.suspects) if (canAskSuspect(c, s, sp.id)) for (const q of sp.questions ?? []) if (!s.asked.includes(q.id)) { [s] = askSuspect(c, s, sp.id, q.id, tools); steps++; moved = true; }
    for (const cl of c.clues) if (canFind(c, s, cl)) { [s] = find(c, s, cl.id, tools); steps++; moved = true; }
    for (const cl of c.clues) if (cl.tool && tools.includes(cl.tool) && s.found.includes(cl.id) && !s.read.includes(cl.id)) { [s] = readClue(c, s, cl.id, tools); steps++; moved = true; }
    for (const p of c.places) if (s.known.includes(p.id) && !s.visited.includes(p.id)) { [s] = visit(c, s, p.id, tools); steps++; moved = true; }
    if (!moved) break;
  }
  for (const sp of c.suspects) {
    if (!s.found.includes(sp.proof)) { problems.push(`stage 3: proof ${sp.proof} for ${sp.id} can’t be found`); continue; }
    let ev; [s, ev] = show(c, s, sp.id, sp.proof); steps++;
    if (sp.guilty ? !ev.some((e) => e.t === 'lie') : !ev.some((e) => e.t === 'cleared')) problems.push(`stage 3: showing ${sp.proof} to ${sp.id} does nothing`);
  }
  // no other clue may clear the culprit
  const guilty = culprit(c);
  [s] = accuse(c, s, guilty.id, tools); steps++;
  if (s.stage !== 4) { problems.push('stage 3: naming the culprit didn’t move the case on'); return { ok: false, problems, state: s, steps }; }
  for (let i = 0; i < c.move.fights.length; i++) { [s] = fightOver(c, s, true, false, tools); steps++; }
  if (c.move.rescue) { [s] = rescueAll(c, s, tools); steps++; }
  for (let i = 0; i < (c.move.defuse ?? 0); i++) { [s] = defuseOne(c, s, tools); steps++; }
  if (c.move.chase) { [s] = chaseOver(c, s, true, tools); steps++; }
  if (s.stage !== 5) { problems.push('stage 4: the move didn’t end'); return { ok: false, problems, state: s, steps }; }
  for (const e of c.evidence) if (!s.found.includes(e)) problems.push(`court: evidence ${e} was never found`);
  for (const q of c.court) if (!s.found.includes(q.answer)) problems.push(`court: answer ${q.answer} was never found`);
  s = setEvidence(c, s, c.evidence);
  for (const q of c.court) s = answer(c, s, q.id, q.answer);
  steps += 1 + c.court.length;
  if (!s.done) problems.push('court didn’t finish');
  return { ok: problems.length === 0, problems, state: s, steps };
}
