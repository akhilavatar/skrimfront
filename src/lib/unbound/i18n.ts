/**
 * India Unbound — game text. English now; Hindi, Telugu, Tamil and Kannada join
 * in round 20 (for a native speaker to check). The language is the same one
 * picked in the other games (one choice for all).
 */
import { useEffect, useState } from 'react';
import { getLang, LANGS, setLang, type Lang } from '../awaaz/i18n';

export { getLang, setLang, LANGS, type Lang };

/** [English, Hindi, Telugu, Tamil, Kannada]; a missing language falls back to English. */
type Row = string[];
export const T: Record<string, Row> = {
  title: ['India Unbound'],
  city: ['Mayanagri 2.0'],
  tagline: ['Crime Branch, Mayanagri. Find the truth, make the arrest, win in court.'],
  ageNote: ['18+'],
  ageTitle: ['Before your first case'],
  ageBody: ['India Unbound has fighting, blood and crime stories, including drugs, trafficking and a terror plot. You play an officer who stops crime; crime is never the reward. You can turn blood off in settings.'],
  ageOk: ['I understand'],
  ageNoBlood: ['Play with blood off'],
  madeUp: ['Mayanagri and every person, gang, company and place in this game are made up.'],
  back: ['Back'],
  settings: ['Settings'],
  case: ['Case {n}'],
  play: ['Open the case'],
  continue: ['Continue case {n}'],
  continueStage: ['Stage {s} of 5'],
  next: ['Next case'],
  replay: ['Play again'],
  cases: ['Cases'],
  locked: ['Close the case before it to open this one.'],
  districtLocked: ['Close case {n} of the district before to open this one.'],
  moreSoon: ['More cases soon'],
  noCase: ['This case isn’t here yet.'],
  district_1: ['Old Market'], district_2: ['Tech Park'], district_3: ['Highway and Garages'], district_4: ['Hospital Lane'], district_5: ['Mill Lands'],
  district_6: ['The Creek'], district_7: ['Film City'], district_8: ['The Docks'], district_9: ['Railway Junction'], district_10: ['Mayanagri'],
  stage_1: ['The scene'], stage_2: ['The leads'], stage_3: ['The suspects'], stage_4: ['The move'], stage_5: ['Court'],
  stageGoal_1: ['Search the scene for clues.'],
  stageGoal_2: ['Follow the clues around the city and question witnesses. Find every suspect.'],
  stageGoal_3: ['Question the suspects. Show them the clue that proves or breaks their story, then name the culprit.'],
  stageGoal_4: ['Make the arrest.'],
  stageGoal_5: ['Put the evidence in order and answer the defence lawyer.'],
  newStage: ['Stage {s}: {name}'],
  places: ['Places'],
  cityTab: ['City'],
  nothingHere: ['Nothing here.'],
  nothingYet: ['Nothing that means anything yet.'],
  notNow: ['Not now'],
  board: ['Evidence board'],
  cctvTitle: ['CCTV footage'],
  cctvLook: ['Look for someone in {top} {carry}. Scrub through the footage and mark the frame.'],
  cctvScrub: ['Scrub through the footage'],
  cctvMark: ['That’s the one'],
  cctvWrong: ['Not that frame. Look again.'],
  callsTitle: ['Phone records'],
  callsLook: ['Find the call at {time} to a number ending in {last}.'],
  callsWrong: ['Not that call. Check the time and the last digits.'],
  colour_blue: ['blue'], colour_red: ['red'], colour_green: ['green'], colour_yellow: ['yellow'], colour_white: ['white'], colour_black: ['black'], colour_grey: ['grey'], colour_orange: ['orange'],
  carry_box: ['carrying a box'], carry_bag: ['carrying a bag'], carry_none: ['with empty hands'],
  hq: ['Crime Branch office'],
  caseFile: ['Case file'],
  backToCity: ['Back to the city ✕'],
  showWay: ['Show the way'],
  visited: ['Visited'],
  notVisited: ['Not visited yet'],
  startHint: ['You start at the Crime Branch office. Walk to {place}: follow the arrow at the top.'],
  pickOnMap: ['Tap a pin to go there'],
  bigMap: ['Big map'],
  run: ['Run'],
  ride: ['Ride'],
  autoGo: ['Auto'],
  autoStop: ['Stop'],
  train: ['Local train'],
  trainLine: ['Ride the local train to another halt in this district. Quick, and no licence needed.'],
  halt: ['Halt {n}'],
  onTrain: ['On the local train… {m} min'],
  getOff: ['Get off'],
  noDrivingShort: ['No driving today'],
  nearMiss: ['Careful! They jumped clear, but it goes on your review: {n} of {max} today.'],
  hardCrash: ['Hard crash. That goes on your review: {n} of {max} today.'],
  licenceGone: ['Your driving licence is taken away for today. Walk, or take the train.'],
  noWebGL: ['This phone can’t show the 3D city.'],
  useCaseFile: ['Open the case file to go from place to place.'],
  talkLater: ['Search the scene first; you can question people once the scene is done.'],
  goTo: ['Go'],
  youAreHere: ['You are here'],
  search: ['Search here'],
  searchSpot: ['Look closer'],
  nothingMore: ['Nothing more to find here for now.'],
  people: ['People here'],
  ask: ['Ask'],
  notebook: ['Notebook'],
  clues: ['Clues'],
  noClues: ['No clues yet.'],
  suspects: ['Suspects'],
  showClue: ['Show a clue'],
  nameCulprit: ['Name as culprit'],
  cleared: ['Story checks out'],
  lieCaught: ['Caught in a lie'],
  pickClue: ['Which clue?'],
  sureName: ['Yes, it’s {name}'],
  sureLine: ['A wrong name sends the case back to the leads.'],
  replyCalm: ['“That proves nothing about me.”'],
  replyNervous: ['“I… I don’t know anything about that.”'],
  replyAngry: ['“Are you wasting my time, officer?”'],
  nothingHappens: ['That doesn’t change anything.'],
  wrongName: ['{name} is the wrong person. Go back over the leads: visit a lead again.'],
  rightName: ['{name} is the one. Time to make the move.'],
  move: ['The move'],
  fight: ['Fight'],
  fightWon: ['Down and cuffed'],
  skipFight: ['Skip this fight'],
  chase: ['Chase'],
  caught: ['Caught!'],
  court: ['Court'],
  evidenceOrder: ['Put the evidence in order: tap each clue in the order it happened.'],
  clear: ['Clear'],
  answerWith: ['Answer with a clue'],
  closed: ['Case closed'],
  score: ['Score {n}'],
  time: ['{m} min'],
  coins: ['+{n} Skrim coins'],
  saving: ['Saving…'],
  saveFailed: ['Couldn’t save your score.'],
  retry: ['Try again'],
  savedNote: ['Saved. You can stop and carry on later, on any phone.'],
  blood: ['Show blood'],
  bloodLine: ['Blood in fights and stains at crime scenes'],
  easyFights: ['Easier fights'],
  easyLine: ['Opponents attack slower and hit softer'],
  autoDrive: ['Auto-drive'],
  autoLine: ['Tap a place and get there on your own'],
  sound: ['Sound'],
  music: ['Music'],
  quality: ['Picture quality'],
  close: ['Close'],
  stars: ['{n} stars'],
  helplineChild: ['If a child needs help in India, call Childline on 1098.'],
  helplineCyber: ['To report cyber crime in India, call 1930 or visit cybercrime.gov.in.'],
  briefing: ['Case file'],
  start: ['Start'],
};

const IDX: Record<Lang, number> = { en: 0, hi: 1, te: 2, ta: 3, kn: 4 };

export function tr(lang: Lang, key: string, vars: Record<string, string | number> = {}): string {
  const row = T[key];
  let s = row ? (row[IDX[lang] ?? 0] || row[0]) : key;
  for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

export function useUnboundT() {
  const [lang, setL] = useState<Lang>(getLang);
  useEffect(() => {
    const on = (e: Event) => setL((e as CustomEvent).detail as Lang);
    window.addEventListener('awaaz-lang', on);
    return () => window.removeEventListener('awaaz-lang', on);
  }, []);
  return { lang, t: (key: string, vars?: Record<string, string | number>) => tr(lang, key, vars) };
}
