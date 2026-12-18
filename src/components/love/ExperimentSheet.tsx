import { useEffect, useState } from 'react';
import { X, FlaskConical, Loader2 } from 'lucide-react';
import {
  getExperiment, inviteExperiment, respondExperiment, submitExperimentStep, chooseExperiment,
  type ExperimentView, type LoveCatalog, type MatchView,
} from '../../lib/loveApi';
import { friendlyError } from '../../lib/friendlyError';

/**
 * The Experiment — an opt-in game for two matched people:
 * Mind test → Spark test → Connection game → Reveal → each chooses privately.
 * Nothing is shown until you've both finished; if either stops, both just see "ended".
 */
export function ExperimentSheet({ match, catalog, onClose, onChanged }: { match: MatchView; catalog: LoveCatalog; onClose: () => void; onChanged: () => void }) {
  const [exp, setExp] = useState<ExperimentView | null>(null);
  const [loading, setLoading] = useState(!!match.experiment);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mind, setMind] = useState<Record<string, string>>({});
  const [spark, setSpark] = useState<Record<string, string>>({});
  const [mine, setMine] = useState<Record<string, 'a' | 'b'>>({});
  const [guess, setGuess] = useState<Record<string, 'a' | 'b'>>({});
  const name = match.person.displayName || match.card.firstName;

  useEffect(() => {
    if (!match.experiment) return;
    getExperiment(match.experiment.id).then(setExp).catch((e) => setError(friendlyError(e, "Couldn't load the Experiment. Try again."))).finally(() => setLoading(false));
  }, [match.experiment]);

  // Low round 7 (ORB-B31): Esc closes the sheet.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // While waiting on the other person, check back every 15s.
  useEffect(() => {
    if (!exp || !['invited', 'active', 'revealed'].includes(exp.status)) return;
    const t = setInterval(() => { getExperiment(exp.id).then(setExp).catch(() => {}); }, 15_000);
    return () => clearInterval(t);
  }, [exp]);

  const act = async (fn: () => Promise<ExperimentView>) => {
    setBusy(true);
    setError(null);
    try {
      setExp(await fn());
      onChanged();
    } catch (e: any) {
      setError(friendlyError(e, 'Something went wrong. Try again.'));
    } finally {
      setBusy(false);
    }
  };

  const Btn = ({ onClick, disabled, children, tone = 'primary' }: { onClick: () => void; disabled?: boolean; children: React.ReactNode; tone?: 'primary' | 'ghost' }) => (
    <button
      onClick={onClick}
      disabled={busy || disabled}
      className={`w-full py-3 rounded-2xl font-black text-sm disabled:opacity-40 ${tone === 'primary' ? 'bg-gradient-to-r from-pink-500 to-neon-purple' : 'bg-white/10'}`}
    >
      {busy ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : children}
    </button>
  );

  const body = () => {
    if (loading) return <Loader2 className="w-6 h-6 animate-spin mx-auto my-10" />;
    if (!exp || exp.status === 'declined' || exp.status === 'ended' || exp.status === 'done') {
      if (exp?.status === 'done') {
        return exp.outcome === 'both_continue' ? (
          <div className="text-center space-y-2 py-6">
            <p className="text-4xl">💞</p>
            <p className="font-black text-lg">You both want to keep going!</p>
            <p className="text-sm text-white/60">Keep chatting and see where it goes.</p>
          </div>
        ) : (
          <div className="text-center space-y-2 py-6">
            <p className="text-4xl">🌙</p>
            <p className="font-black text-lg">The Experiment has ended</p>
            <p className="text-sm text-white/60">Thanks for playing. Nobody sees who chose what.</p>
          </div>
        );
      }
      return (
        <div className="tap-targets-44 space-y-4">
          {exp && <p className="text-xs text-white/50 text-center">Your last Experiment {exp.status === 'declined' ? 'was declined' : 'ended'}.</p>}
          <p className="text-sm text-white/80">
            Play a short game with {name}: answer 3 deep questions, 3 fun ones, and guess each other's picks. You'll see each other's answers only when you've both finished. Then you each choose privately whether to keep going.
          </p>
          <Btn onClick={() => act(() => inviteExperiment(match.matchId))}>Invite {name}</Btn>
        </div>
      );
    }
    if (exp.status === 'invited') {
      return exp.invitedByMe ? (
        <p className="text-sm text-white/70 text-center py-6">Waiting for {name} to accept…</p>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-white/80">{name} invited you to The Experiment. It's a short game — your answers show only after you both finish.</p>
          <Btn onClick={() => act(() => respondExperiment(exp.id, true))}>Let's play</Btn>
          <Btn tone="ghost" onClick={() => act(() => respondExperiment(exp.id, false))}>No thanks</Btn>
        </div>
      );
    }
    if (exp.status === 'active') {
      if (!exp.steps.mind.me) {
        return (
          <div className="space-y-3">
            <p className="text-xs font-bold text-neon-purple">Step 1 of 3 · Mind test</p>
            {catalog.experiment.mind.map((q) => (
              <div key={q.id} className="space-y-1.5">
                <p className="text-sm font-bold">{q.text}</p>
                <div className="flex flex-wrap gap-1.5">
                  {q.options.map((o) => (
                    <button key={o.id} onClick={() => setMind((m) => ({ ...m, [q.id]: o.id }))} className={`px-3 py-1.5 rounded-full text-xs font-bold border ${mind[q.id] === o.id ? 'bg-neon-purple text-black border-neon-purple' : 'bg-white/5 border-white/10'}`}>
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <Btn disabled={catalog.experiment.mind.some((q) => !mind[q.id])} onClick={() => act(() => submitExperimentStep(exp.id, 'mind', mind))}>Next</Btn>
          </div>
        );
      }
      if (!exp.steps.spark.me) {
        return (
          <div className="space-y-3">
            <p className="text-xs font-bold text-neon-purple">Step 2 of 3 · Spark test</p>
            {catalog.experiment.spark.map((q) => (
              <label key={q.id} className="block text-sm font-bold">
                {q.text}
                <input value={spark[q.id] || ''} onChange={(e) => setSpark((sp) => ({ ...sp, [q.id]: e.target.value.slice(0, 140) }))} className="mt-1 w-full bg-black/40 rounded-xl px-3 py-2 text-sm font-normal border border-white/10 outline-none" />
              </label>
            ))}
            <Btn disabled={catalog.experiment.spark.some((q) => !spark[q.id]?.trim())} onClick={() => act(() => submitExperimentStep(exp.id, 'spark', spark))}>Next</Btn>
          </div>
        );
      }
      if (!exp.steps.game.me) {
        return (
          <div className="space-y-3">
            <p className="text-xs font-bold text-neon-purple">Step 3 of 3 · Connection game</p>
            <p className="text-[11px] text-white/50">Pick yours, then guess what {name} picked.</p>
            {catalog.experiment.game.map((p) => (
              <div key={p.id} className="rounded-xl bg-white/5 p-2 space-y-1.5">
                {(['mine', 'guess'] as const).map((row) => (
                  <div key={row} className="flex items-center gap-2">
                    <span className="w-24 shrink-0 text-xs leading-tight text-white/60 font-bold break-words">{row === 'mine' ? 'Me' : `${name}'s pick?`}</span>
                    {(['a', 'b'] as const).map((side) => {
                      const val = row === 'mine' ? mine[p.id] : guess[p.id];
                      return (
                        <button
                          key={side}
                          onClick={() => (row === 'mine' ? setMine((m) => ({ ...m, [p.id]: side })) : setGuess((g) => ({ ...g, [p.id]: side })))}
                          className={`flex-1 py-1.5 rounded-lg text-xs font-bold ${val === side ? 'bg-pink-500/80' : 'bg-white/5'}`}
                        >
                          {p[side]}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            ))}
            <Btn disabled={catalog.experiment.game.some((p) => !mine[p.id] || !guess[p.id])} onClick={() => act(() => submitExperimentStep(exp.id, 'game', { mine, guess }))}>Finish</Btn>
          </div>
        );
      }
      {
        // Round 9 (ORB-I11): a clear waiting state with their progress.
        const theirDone = (['mind', 'spark', 'game'] as const).filter((k) => exp.steps[k].them).length;
        return (
          <div className="text-center py-6 space-y-3">
            <div className="w-10 h-10 mx-auto rounded-full border-2 border-t-transparent border-neon-purple animate-spin" />
            <p className="text-sm text-white/70">You're done! Waiting for {name} to finish.</p>
            <p className="text-[11px] text-white/45">{name} has finished {theirDone} of 3 steps. Your results show when you both have.</p>
          </div>
        );
      }
    }
    // revealed
    const r = exp.reveal!;
    return (
      <div className="space-y-4">
        <p className="text-xs font-bold text-neon-purple">The Reveal</p>
        <div className="rounded-2xl bg-white/5 p-3">
          <p className="text-sm font-black">Mind alignment: {r.mindAlignment}%</p>
          {r.mind.map((m) => (
            <div key={m.question} className="mt-2 text-xs">
              <p className="text-white/50">{m.question}</p>
              <p>You: <b>{m.mine}</b> · {name}: <b>{m.theirs}</b> {m.same ? '✅' : ''}</p>
            </div>
          ))}
        </div>
        <div className="rounded-2xl bg-white/5 p-3">
          <p className="text-sm font-black">Spark answers</p>
          {r.spark.map((s) => (
            <div key={s.question} className="mt-2 text-xs">
              <p className="text-white/50">{s.question}</p>
              <p>You: {s.mine}</p>
              <p>{name}: {s.theirs}</p>
            </div>
          ))}
        </div>
        <div className="rounded-2xl bg-white/5 p-3 text-xs">
          <p className="text-sm font-black">Connection game</p>
          <p className="mt-1">You guessed {r.game.myCorrectGuesses} of {r.game.total} right. {name} guessed {r.game.theirCorrectGuesses} of {r.game.total}.</p>
        </div>
        {exp.myChoice ? (
          <p className="text-sm text-white/70 text-center">You chose. Waiting for {name}… (nobody sees who chose what)</p>
        ) : (
          <div className="space-y-2">
            <p className="text-sm text-white/80 text-center">Do you want to keep going? Your choice stays private.</p>
            <Btn onClick={() => act(() => chooseExperiment(exp.id, 'continue'))}>Keep going 💞</Btn>
            <Btn tone="ghost" onClick={() => act(() => chooseExperiment(exp.id, 'stop'))}>End it here</Btn>
          </div>
        )}
      </div>
    );
  };

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="experiment-title" className="fixed inset-0 z-[80] bg-black/70 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#0f0f12] border border-white/10 p-5 pb-8 space-y-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 id="experiment-title" className="font-black text-lg flex items-center gap-2"><FlaskConical className="w-5 h-5 text-neon-purple" /> The Experiment</h2>
          <button onClick={onClose} aria-label="Close" className="min-h-11 min-w-11 inline-flex items-center justify-center rounded-full hover:bg-white/10"><X className="w-5 h-5" /></button>
        </div>
        {error && <p className="text-xs text-red-400">{error}</p>}
        {body()}
      </div>
    </div>
  );
}
