import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CouplesGameShell, PassPhoneCover, type CouplesGameApi } from '../../components/couplesGames/CouplesGameShell';
import { KNOWME_QUESTIONS, KNOWME_ROUND, pickQuestions, countMatches, cleanPicks, resultLine } from '../../lib/couplesGames/knowme';

/**
 * Couples round 3: "How Well Do You Know Me?" from Skrim. Each of you
 * answers five questions about yourself, then guesses your partner's
 * answers. Together on one phone (passing it, so answers stay hidden) or
 * online with your partner.
 */
export default function KnowMeScreen() {
  return (
    <CouplesGameShell skrimId="knowme" title="How Well Do You Know Me?" emoji="💭" blurb="Answer five questions about yourself, then guess how your partner answered.">
      {(api) => (api.mode === 'online' ? <KnowMeOnline api={api} /> : <KnowMeOnePhone names={api.names} />)}
    </CouplesGameShell>
  );
}

function Pager({ questions, heading, onDone }: { questions: number[]; heading: string; onDone: (picks: number[]) => void }) {
  const [i, setI] = useState(0);
  const [picks, setPicks] = useState<number[]>([]);
  const q = KNOWME_QUESTIONS[questions[i]];
  if (!q) return null;
  const choose = (opt: number) => {
    const next = [...picks, opt];
    if (next.length >= questions.length) { onDone(next); return; }
    setPicks(next);
    setI(i + 1);
  };
  return (
    <div className="px-5 py-6 max-w-md mx-auto">
      <p className="text-xs font-bold text-pink-200">{heading}</p>
      <p className="text-[11px] text-gray-400 mt-1">Question {i + 1} of {questions.length}</p>
      <p className="text-xl font-black mt-4">{q.q}</p>
      <div className="mt-5 space-y-2">
        {q.options.map((o, n) => (
          <button key={o} type="button" onClick={() => choose(n)} className="w-full min-h-14 rounded-2xl bg-white/5 border border-white/10 hover:border-pink-400/60 px-4 text-left font-bold">
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}

function Results({ questions, names, answers, guesses, onAgain, againLabel }: {
  questions: number[];
  names: [string, string];
  answers: [number[], number[]];
  /** guesses[p] = player p's guesses of the other player's answers. */
  guesses: [number[], number[]];
  onAgain?: () => void;
  againLabel?: string;
}) {
  const score0 = countMatches(answers[1], guesses[0]);
  const score1 = countMatches(answers[0], guesses[1]);
  const total = questions.length;
  return (
    <div className="px-5 py-6 max-w-md mx-auto" data-testid="knowme-results">
      <p className="text-center text-4xl" aria-hidden="true">💞</p>
      <p className="text-center text-xl font-black mt-2">{resultLine(score0 + score1, total * 2)}</p>
      <div className="grid grid-cols-2 gap-2 mt-4">
        <div className="rounded-2xl bg-white/5 p-3 text-center"><p className="text-xs text-gray-400">{names[0]} guessed</p><p className="text-2xl font-black text-pink-200">{score0} of {total}</p></div>
        <div className="rounded-2xl bg-white/5 p-3 text-center"><p className="text-xs text-gray-400">{names[1]} guessed</p><p className="text-2xl font-black text-pink-200">{score1} of {total}</p></div>
      </div>
      <ul className="mt-5 space-y-3">
        {questions.map((qi, i) => {
          const q = KNOWME_QUESTIONS[qi];
          return (
            <li key={qi} className="rounded-2xl bg-white/5 border border-white/10 p-3">
              <p className="text-sm font-bold">{q.q}</p>
              {[0, 1].map((p) => {
                const other = p === 0 ? 1 : 0;
                const right = guesses[p][i] === answers[other][i];
                return (
                  <p key={p} className="text-[12px] mt-1 text-gray-300">
                    {names[other]}: <b>{q.options[answers[other][i]]}</b> · {names[p]} guessed {q.options[guesses[p][i]]} {right ? '✅' : '❌'}
                  </p>
                );
              })}
            </li>
          );
        })}
      </ul>
      {onAgain && <button type="button" onClick={onAgain} className="mt-6 w-full min-h-12 rounded-2xl bg-pink-500 font-bold">{againLabel ?? 'Play again'}</button>}
    </div>
  );
}

type Step = 'pass0' | 'answer0' | 'pass1' | 'answer1' | 'guess1' | 'pass0g' | 'guess0' | 'done';

function KnowMeOnePhone({ names }: { names: [string, string] }) {
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 2 ** 31));
  const questions = useMemo(() => pickQuestions(seed), [seed]);
  const [step, setStep] = useState<Step>('pass0');
  const [answers, setAnswers] = useState<[number[], number[]]>([[], []]);
  const [guesses, setGuesses] = useState<[number[], number[]]>([[], []]);
  const again = () => { setSeed(Math.floor(Math.random() * 2 ** 31)); setAnswers([[], []]); setGuesses([[], []]); setStep('pass0'); };

  switch (step) {
    case 'pass0': return <PassPhoneCover to={names[0]} note={`${names[1]}, no peeking. ${names[0]} answers about themself first.`} onReady={() => setStep('answer0')} />;
    case 'answer0': return <Pager key={`${names[0]}: answer about yourself` + seed} questions={questions} heading={`${names[0]}: answer about yourself`} onDone={(p) => { setAnswers([p, answers[1]]); setStep('pass1'); }} />;
    case 'pass1': return <PassPhoneCover to={names[1]} note={`Your turn to answer about yourself, then guess ${names[0]}'s answers.`} onReady={() => setStep('answer1')} />;
    case 'answer1': return <Pager key={`${names[1]}: answer about yourself` + seed} questions={questions} heading={`${names[1]}: answer about yourself`} onDone={(p) => { setAnswers([answers[0], p]); setStep('guess1'); }} />;
    case 'guess1': return <Pager key={`${names[1]}: how did ${names[0]} answer?` + seed} questions={questions} heading={`${names[1]}: how did ${names[0]} answer?`} onDone={(p) => { setGuesses([guesses[0], p]); setStep('pass0g'); }} />;
    case 'pass0g': return <PassPhoneCover to={names[0]} note={`Now guess how ${names[1]} answered.`} onReady={() => setStep('guess0')} />;
    case 'guess0': return <Pager key={`${names[0]}: how did ${names[1]} answer?` + seed} questions={questions} heading={`${names[0]}: how did ${names[1]} answer?`} onDone={(p) => { setGuesses([p, guesses[1]]); setStep('done'); }} />;
    default: return <Results questions={questions} names={names} answers={answers} guesses={guesses} onAgain={again} />;
  }
}

/** Moves: {t:'seed', seed, round} from seat 0; {t:'answers', round, a:[…]} and {t:'guesses', round, g:[…]} from both. */
function KnowMeOnline({ api }: { api: CouplesGameApi }) {
  const me = api.seat;
  const them = me === 0 ? 1 : 0;
  const [round, setRound] = useState(0);
  const [seed, setSeed] = useState<number | null>(null);
  const [myAnswers, setMyAnswers] = useState<number[] | null>(null);
  const [myGuesses, setMyGuesses] = useState<number[] | null>(null);
  const [theirAnswers, setTheirAnswers] = useState<number[] | null>(null);
  const [theirGuesses, setTheirGuesses] = useState<number[] | null>(null);
  const roundRef = useRef(0);
  const sentSeed = useRef(false);
  const questions = useMemo(() => (seed === null ? [] : pickQuestions(seed)), [seed]);

  const startRound = (r: number, s: number) => {
    roundRef.current = r;
    setRound(r); setSeed(s);
    setMyAnswers(null); setMyGuesses(null); setTheirAnswers(null); setTheirGuesses(null);
  };

  useEffect(() => api.onMove((raw) => {
    const m = raw as { t?: string; seed?: unknown; round?: unknown; a?: unknown; g?: unknown } | null;
    if (!m || typeof m !== 'object') return;
    const r = Number.isInteger(m.round) ? (m.round as number) : 0;
    if (m.t === 'seed' && me === 1 && Number.isInteger(m.seed) && r >= roundRef.current) { startRound(r, m.seed as number); return; }
    if (r !== roundRef.current) return;
    if (m.t === 'answers') { const a = cleanPicks(m.a, KNOWME_ROUND); if (a) setTheirAnswers(a); }
    if (m.t === 'guesses') { const g = cleanPicks(m.g, KNOWME_ROUND); if (g) setTheirGuesses(g); }
  }), [api.onMove, me]);

  // Seat 0 picks the questions for both phones.
  useEffect(() => {
    if (me !== 0 || sentSeed.current) return;
    sentSeed.current = true;
    const s = Math.floor(Math.random() * 2 ** 31);
    startRound(1, s);
    void api.send({ t: 'seed', seed: s, round: 1 });
  }, [api.send, me]);

  const again = () => {
    const s = Math.floor(Math.random() * 2 ** 31);
    const r = roundRef.current + 1;
    startRound(r, s);
    void api.send({ t: 'seed', seed: s, round: r });
  };

  if (seed === null || round === 0) return <p className="text-center text-sm text-gray-300 py-10">Getting the questions…</p>;
  if (!myAnswers) return <Pager key={"Answer about yourself" + seed} questions={questions} heading="Answer about yourself" onDone={(p) => { setMyAnswers(p); void api.send({ t: 'answers', round, a: p }); }} />;
  if (!myGuesses) return <Pager key={`How did ${api.names[them]} answer?` + seed} questions={questions} heading={`How did ${api.names[them]} answer?`} onDone={(p) => { setMyGuesses(p); void api.send({ t: 'guesses', round, g: p }); }} />;
  if (!theirAnswers || !theirGuesses) {
    return <p className="text-center text-sm text-gray-300 py-10 px-6">{api.partnerGone ? `${api.names[them]} left before finishing.` : `Waiting for ${api.names[them]} to finish…`}</p>;
  }
  const answers: [number[], number[]] = me === 0 ? [myAnswers, theirAnswers] : [theirAnswers, myAnswers];
  const guesses: [number[], number[]] = me === 0 ? [myGuesses, theirGuesses] : [theirGuesses, myGuesses];
  return (
    <Results
      questions={questions}
      names={api.names}
      answers={answers}
      guesses={guesses}
      onAgain={me === 0 && !api.partnerGone ? again : undefined}
      againLabel="New questions for both of you"
    />
  );
}
