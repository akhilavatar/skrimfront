import React, { useEffect, useRef, useState } from 'react';
import { CouplesGameShell, PassPhoneCover, type CouplesGameApi } from '../../components/couplesGames/CouplesGameShell';
import { DrawCanvas } from '../../components/couplesGames/DrawCanvas';
import {
  DRAWGUESS_ROUNDS, DRAWGUESS_TRIES, DRAW_SECONDS, STROKE_COLOURS, drawerFor, randomWord, isRightGuess, cleanStroke, splitStroke, type Stroke,
} from '../../lib/couplesGames/drawguess';

/**
 * Couples round 3: "Draw and Guess" from Skrim. Take turns: one of you
 * draws a word, the other has three tries to guess it. You play as a team.
 * Together on one phone, or online (the drawing appears on your partner's
 * phone stroke by stroke).
 */
export default function DrawGuessScreen() {
  return (
    <CouplesGameShell skrimId="drawguess" title="Draw and Guess" emoji="🎨" blurb="Take turns drawing a word while your partner guesses. Every word guessed is a point for you both.">
      {(api) => (api.mode === 'online' ? <DrawGuessOnline api={api} /> : <DrawGuessOnePhone names={api.names} />)}
    </CouplesGameShell>
  );
}

function useCountdown(running: boolean, seconds: number, onEnd: () => void, resetKey: unknown) {
  const [left, setLeft] = useState(seconds);
  const endRef = useRef(onEnd);
  endRef.current = onEnd;
  useEffect(() => { setLeft(seconds); }, [resetKey, seconds]);
  useEffect(() => {
    if (!running) return;
    const t = window.setInterval(() => setLeft((n) => {
      if (n <= 1) { window.clearInterval(t); window.setTimeout(() => endRef.current(), 0); return 0; }
      return n - 1;
    }), 1000);
    return () => window.clearInterval(t);
  }, [running, resetKey]);
  return left;
}

function Palette({ colour, setColour, onClear, onUndo }: { colour: string; setColour: (c: string) => void; onClear: () => void; onUndo?: () => void }) {
  return (
    <div className="flex items-center gap-2 mt-3 flex-wrap">
      {STROKE_COLOURS.map((c) => (
        <button key={c} type="button" aria-label={`Colour ${c}`} aria-pressed={colour === c} onClick={() => setColour(c)}
          className={`w-9 h-9 rounded-full border-2 ${colour === c ? 'border-white' : 'border-transparent'}`} style={{ background: c }} />
      ))}
      {onUndo && <button type="button" onClick={onUndo} className="min-h-11 px-3 rounded-xl bg-white/10 text-xs font-bold">Undo</button>}
      <button type="button" onClick={onClear} className="min-h-11 px-3 rounded-xl bg-white/10 text-xs font-bold">Clear</button>
    </div>
  );
}

function GuessBox({ triesLeft, onGuess, disabled }: { triesLeft: number; onGuess: (text: string) => void; disabled?: boolean }) {
  const [text, setText] = useState('');
  const submit = () => { const t = text.trim(); if (!t) return; onGuess(t.slice(0, 40)); setText(''); };
  return (
    <div className="mt-3">
      <div className="flex gap-2">
        <input value={text} onChange={(e) => setText(e.target.value.slice(0, 40))} onKeyDown={(e) => { if (e.key === 'Enter') submit(); }} disabled={disabled}
          placeholder="Type your guess" aria-label="Your guess" className="flex-1 min-h-12 rounded-xl bg-white/5 border border-white/10 px-3 text-sm" />
        <button type="button" onClick={submit} disabled={disabled || !text.trim()} className="min-h-12 px-5 rounded-xl bg-pink-500 font-bold disabled:opacity-40">Guess</button>
      </div>
      <p className="text-[11px] text-gray-400 mt-1">{triesLeft} {triesLeft === 1 ? 'try' : 'tries'} left</p>
    </div>
  );
}

function Reveal({ ok, word, score, round, children }: { ok: boolean; word: string; score: number; round: number; children?: React.ReactNode }) {
  return (
    <div className="px-5 py-8 max-w-md mx-auto text-center">
      <p className="text-5xl" aria-hidden="true">{ok ? '🎉' : '🙈'}</p>
      <p className="text-xl font-black mt-2">{ok ? 'Got it!' : 'Not this time'}</p>
      <p className="text-sm text-gray-300 mt-1">The word was <b className="text-pink-200">{word}</b>.</p>
      <p className="text-xs text-gray-400 mt-3">Team score: {score} of {round}</p>
      {children}
    </div>
  );
}

function Finished({ score, onAgain }: { score: number; onAgain?: () => void }) {
  return (
    <div className="px-5 py-10 max-w-md mx-auto text-center" data-testid="drawguess-done">
      <p className="text-5xl" aria-hidden="true">💞</p>
      <p className="text-xl font-black mt-2">You guessed {score} of {DRAWGUESS_ROUNDS} words together</p>
      <p className="text-sm text-gray-300 mt-1">{score >= DRAWGUESS_ROUNDS - 1 ? 'Dream team.' : score >= DRAWGUESS_ROUNDS / 2 ? 'Nicely done.' : 'The drawings were the best part anyway.'}</p>
      {onAgain && <button type="button" onClick={onAgain} className="mt-6 w-full min-h-12 rounded-2xl bg-pink-500 font-bold">Play again</button>}
    </div>
  );
}

type OneStep = 'pass-draw' | 'draw' | 'pass-guess' | 'guess' | 'reveal' | 'done';

function DrawGuessOnePhone({ names }: { names: [string, string] }) {
  const [round, setRound] = useState(1);
  const [step, setStep] = useState<OneStep>('pass-draw');
  const [word, setWord] = useState(() => randomWord());
  const [used, setUsed] = useState<string[]>([]);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [colour, setColour] = useState(STROKE_COLOURS[0]);
  const [tries, setTries] = useState(DRAWGUESS_TRIES);
  const [ok, setOk] = useState(false);
  const [score, setScore] = useState(0);
  const [wrong, setWrong] = useState<string | null>(null);
  const drawer = names[drawerFor(round)];
  const guesser = names[drawerFor(round) === 0 ? 1 : 0];
  const left = useCountdown(step === 'draw', DRAW_SECONDS, () => setStep('pass-guess'), round);

  const finishRound = (right: boolean) => { setOk(right); if (right) setScore((s) => s + 1); setStep('reveal'); };
  const next = () => {
    if (round >= DRAWGUESS_ROUNDS) { setStep('done'); return; }
    const nextUsed = [...used, word];
    setUsed(nextUsed);
    setWord(randomWord(nextUsed));
    setStrokes([]); setTries(DRAWGUESS_TRIES); setWrong(null);
    setRound(round + 1);
    setStep('pass-draw');
  };
  const again = () => { setRound(1); setScore(0); setUsed([]); setWord(randomWord()); setStrokes([]); setTries(DRAWGUESS_TRIES); setWrong(null); setStep('pass-draw'); };

  if (step === 'pass-draw') return <PassPhoneCover to={drawer} note={`Round ${round} of ${DRAWGUESS_ROUNDS}. ${guesser}, look away: ${drawer} sees the word.`} onReady={() => setStep('draw')} />;
  if (step === 'draw') {
    return (
      <div className="px-4 py-4 max-w-md mx-auto">
        <div className="flex items-center justify-between">
          <p className="text-sm">Draw: <b className="text-pink-200 text-lg">{word}</b></p>
          <p className={`text-sm font-bold ${left <= 10 ? 'text-red-300' : 'text-gray-300'}`}>{left}s</p>
        </div>
        <p className="text-[11px] text-gray-400 mb-2">No letters or numbers. Just pictures.</p>
        <DrawCanvas strokes={strokes} editable colour={colour} onStroke={(s) => setStrokes((l) => [...l, s])} />
        <Palette colour={colour} setColour={setColour} onClear={() => setStrokes([])} onUndo={() => setStrokes((l) => l.slice(0, -1))} />
        <button type="button" onClick={() => setStep('pass-guess')} className="mt-4 w-full min-h-12 rounded-2xl bg-pink-500 font-bold">Done drawing</button>
      </div>
    );
  }
  if (step === 'pass-guess') return <PassPhoneCover to={guesser} note={`Guess what ${drawer} drew.`} onReady={() => setStep('guess')} />;
  if (step === 'guess') {
    return (
      <div className="px-4 py-4 max-w-md mx-auto">
        <p className="text-sm mb-2">What did {drawer} draw?</p>
        <DrawCanvas strokes={strokes} editable={false} />
        {wrong && <p className="text-xs text-amber-200 mt-2" role="status">Not “{wrong}”. Try again.</p>}
        <GuessBox triesLeft={tries} onGuess={(t) => {
          if (isRightGuess(t, word)) { finishRound(true); return; }
          setWrong(t);
          if (tries <= 1) finishRound(false); else setTries(tries - 1);
        }} />
        <button type="button" onClick={() => finishRound(false)} className="mt-3 min-h-11 text-xs font-bold text-gray-400 underline">Give up</button>
      </div>
    );
  }
  if (step === 'reveal') {
    return (
      <Reveal ok={ok} word={word} score={score} round={round}>
        <button type="button" onClick={next} className="mt-6 w-full min-h-12 rounded-2xl bg-pink-500 font-bold">{round >= DRAWGUESS_ROUNDS ? 'See how you did' : 'Next round'}</button>
      </Reveal>
    );
  }
  return <Finished score={score} onAgain={again} />;
}

/**
 * Moves (r = round):
 *   drawer → {t:'round', r, len}, {t:'stroke', r, s}, {t:'clear', r}, {t:'wrong', r, text, left}, {t:'result', r, ok, word, score}
 *   guesser → {t:'guess', r, text}
 * The drawer's phone knows the word and decides each guess.
 */
type OnlinePhase = 'waiting' | 'playing' | 'reveal' | 'done';

function DrawGuessOnline({ api }: { api: CouplesGameApi }) {
  const me = api.seat;
  const other = api.names[me === 0 ? 1 : 0];
  const [round, setRound] = useState(0);
  const [phase, setPhase] = useState<OnlinePhase>('waiting');
  const [word, setWord] = useState<string | null>(null);
  const [len, setLen] = useState(0);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [colour, setColour] = useState(STROKE_COLOURS[0]);
  const [tries, setTries] = useState(DRAWGUESS_TRIES);
  const [wrong, setWrong] = useState<string | null>(null);
  const [result, setResult] = useState<{ ok: boolean; word: string } | null>(null);
  const [score, setScore] = useState(0);
  const used = useRef<string[]>([]);
  // Refs so move handlers always see the newest values.
  const st = useRef({ round, phase, word, tries, score });
  st.current = { round, phase, word, tries, score };
  const iDraw = round > 0 && drawerFor(round) === me;

  const startRound = (r: number) => {
    const w = randomWord(used.current);
    used.current = [...used.current, w];
    const letters = w.replace(/[^a-z]/gi, '').length;
    setRound(r); setWord(w); setLen(letters); setStrokes([]); setTries(DRAWGUESS_TRIES); setWrong(null); setResult(null); setPhase('playing');
    void api.send({ t: 'round', r, len: letters });
  };

  const endRound = (ok: boolean) => {
    const s = st.current;
    if (s.phase !== 'playing' || !s.word) return;
    const newScore = s.score + (ok ? 1 : 0);
    setScore(newScore); setResult({ ok, word: s.word }); setPhase('reveal');
    void api.send({ t: 'result', r: s.round, ok, word: s.word, score: newScore });
  };

  useEffect(() => api.onMove((raw) => {
    const m = raw as Record<string, unknown> | null;
    if (!m || typeof m !== 'object') return;
    const r = Number.isInteger(m.r) ? (m.r as number) : -1;
    const s = st.current;
    if (m.t === 'round' && r > s.round && r <= DRAWGUESS_ROUNDS) {
      setRound(r); setWord(null); setLen(typeof m.len === 'number' ? Math.min(40, Math.max(0, m.len)) : 0);
      setStrokes([]); setTries(DRAWGUESS_TRIES); setWrong(null); setResult(null); setPhase('playing');
      return;
    }
    if (r !== s.round) return;
    if (m.t === 'stroke') { const stroke = cleanStroke(m.s); if (stroke) setStrokes((l) => [...l, stroke]); return; }
    if (m.t === 'clear') { setStrokes([]); return; }
    if (m.t === 'wrong' && typeof m.text === 'string') { setWrong(m.text.slice(0, 40)); if (typeof m.left === 'number') setTries(Math.max(0, m.left)); return; }
    if (m.t === 'result' && typeof m.word === 'string') {
      setResult({ ok: m.ok === true, word: m.word.slice(0, 40) });
      if (typeof m.score === 'number') setScore(Math.max(0, Math.min(DRAWGUESS_ROUNDS, Math.floor(m.score))));
      setPhase('reveal');
      return;
    }
    // A guess reaches the drawer's phone, which decides it.
    if (m.t === 'guess' && typeof m.text === 'string' && drawerFor(s.round) === me && s.phase === 'playing' && s.word) {
      const text = m.text.slice(0, 40);
      if (isRightGuess(text, s.word)) { endRound(true); return; }
      const leftNow = s.tries - 1;
      setTries(leftNow); setWrong(text);
      if (leftNow <= 0) endRound(false);
      else void api.send({ t: 'wrong', r: s.round, text, left: leftNow });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [api.onMove, me]);

  // Player 0 starts the first round.
  const started = useRef(false);
  useEffect(() => {
    if (me !== 0 || started.current) return;
    started.current = true;
    startRound(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me]);

  const left = useCountdown(phase === 'playing' && iDraw, DRAW_SECONDS, () => endRound(false), round);

  const sendStroke = (s: Stroke) => {
    setStrokes((l) => [...l, s]);
    for (const part of splitStroke(s)) void api.send({ t: 'stroke', r: round, s: part });
  };

  if (phase === 'done') return <Finished score={score} />;
  if (phase === 'waiting' || round === 0) {
    return <p className="text-center text-sm text-gray-300 py-10 px-6">{api.partnerGone ? `${other} left the game.` : `Waiting for ${other} to start…`}</p>;
  }
  if (phase === 'reveal' && result) {
    const nextRound = round + 1;
    const last = round >= DRAWGUESS_ROUNDS;
    return (
      <Reveal ok={result.ok} word={result.word} score={score} round={round}>
        {last ? (
          <button type="button" onClick={() => setPhase('done')} className="mt-6 w-full min-h-12 rounded-2xl bg-pink-500 font-bold">See how you did</button>
        ) : drawerFor(nextRound) === me ? (
          <button type="button" disabled={api.partnerGone} onClick={() => startRound(nextRound)} className="mt-6 w-full min-h-12 rounded-2xl bg-pink-500 font-bold disabled:opacity-40">Your turn to draw</button>
        ) : (
          <p className="mt-6 text-sm text-gray-300">{api.partnerGone ? `${other} left the game.` : `${other} draws next. Waiting for them to start…`}</p>
        )}
      </Reveal>
    );
  }
  if (iDraw) {
    return (
      <div className="px-4 py-4 max-w-md mx-auto">
        <div className="flex items-center justify-between">
          <p className="text-sm">Draw: <b className="text-pink-200 text-lg">{word}</b></p>
          <p className={`text-sm font-bold ${left <= 10 ? 'text-red-300' : 'text-gray-300'}`}>{left}s</p>
        </div>
        <p className="text-[11px] text-gray-400 mb-2">Round {round} of {DRAWGUESS_ROUNDS}. {other} sees your drawing as you go.</p>
        <DrawCanvas strokes={strokes} editable colour={colour} onStroke={sendStroke} />
        <Palette colour={colour} setColour={setColour} onClear={() => { setStrokes([]); void api.send({ t: 'clear', r: round }); }} />
        {wrong && <p className="text-xs text-amber-200 mt-2" role="status">{other} guessed “{wrong}”. {tries} {tries === 1 ? 'try' : 'tries'} left.</p>}
        <button type="button" onClick={() => endRound(false)} className="mt-3 min-h-11 text-xs font-bold text-gray-400 underline">Skip this word</button>
      </div>
    );
  }
  return (
    <div className="px-4 py-4 max-w-md mx-auto">
      <p className="text-sm">What is {other} drawing?</p>
      <p className="text-[11px] text-gray-400 mb-2">Round {round} of {DRAWGUESS_ROUNDS}{len ? ` · ${len} letters` : ''}</p>
      <DrawCanvas strokes={strokes} editable={false} />
      {wrong && <p className="text-xs text-amber-200 mt-2" role="status">Not “{wrong}”. Try again.</p>}
      <GuessBox triesLeft={tries} disabled={tries <= 0} onGuess={(text) => { void api.send({ t: 'guess', r: round, text }); }} />
    </div>
  );
}
