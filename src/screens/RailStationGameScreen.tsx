/**
 * Skrim Rail live-map round 8 — Station Khoj: one station a day, five
 * guesses. A wrong guess says how far and which way, and opens another clue.
 * The answer stays on the server until the game is over.
 */
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Lightbulb, MapPin, Search, Share2, TrainFront } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { RailHeader } from '../components/rail/RailHeader';
import { getStationGame, guessStation, RailApiError, searchRail, type StationGame, type StationRow } from '../lib/railApi';
import { arrow, clueText, shareText } from '../lib/rail/stationKhoj';
import { shortDate } from '../lib/rail/format';
import { useT } from '../lib/rail/i18n';

export default function RailStationGameScreen() {
  const navigate = useNavigate();
  const { t, lang } = useT();
  const [game, setGame] = useState<StationGame | null | undefined>(undefined);
  const [err, setErr] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [q, setQ] = useState('');
  const [found, setFound] = useState<StationRow[] | null>(null);
  const [picked, setPicked] = useState<StationRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [left, setLeft] = useState('');
  const answerBox = useRef<HTMLElement | null>(null);

  useEffect(() => {
    let alive = true;
    setErr(null);
    getStationGame().then((g) => { if (alive) setGame(g); }).catch((e: Error) => { if (alive) setErr(e.message || t('loadFailed')); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- t is a new function each render
  }, [reload]);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2 || picked) { setFound(null); return; }
    let on = true;
    const timer = setTimeout(() => { searchRail(term).then((r) => { if (on) setFound(r.stations.filter((s) => s.lat !== null).slice(0, 6)); }).catch(() => undefined); }, 250);
    return () => { on = false; clearTimeout(timer); };
  }, [q, picked]);

  // time to the next puzzle; a new day loads by itself
  const nextAt = game?.nextAtMs;
  useEffect(() => {
    if (!nextAt) return;
    const tick = () => {
      const s = Math.floor((nextAt - Date.now()) / 1000);
      if (s <= 0) { setReload((n) => n + 1); return; }
      setLeft(`${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}`);
    };
    tick();
    const timer = setInterval(tick, 20_000);
    return () => clearInterval(timer);
  }, [nextAt]);

  const guess = async () => {
    if (!picked || !game || busy) return;
    setBusy(true);
    setNote(null);
    try {
      const g = await guessStation(game.day, picked.code);
      setGame(g);
      setPicked(null);
      setQ('');
      if (g.over) setTimeout(() => answerBox.current?.focus(), 50);
    } catch (e) {
      setNote(e instanceof RailApiError ? e.message : t('loadFailed'));
      if (e instanceof RailApiError && e.status === 409) { setPicked(null); setQ(''); setReload((n) => n + 1); }
    } finally {
      setBusy(false);
    }
  };
  const share = async () => {
    if (!game) return;
    const text = shareText(t, game, shortDate(game.day, lang));
    try {
      if (navigator.share) { await navigator.share({ text }); return; }
      await navigator.clipboard.writeText(text);
      setNote(t('khCopied'));
    } catch { /* they closed the share sheet */ }
  };

  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h,0px)+2rem)]">
      <RailHeader title={t('khTitle')} sub={game ? `${shortDate(game.day, lang)} · ${t('khNext', { t: left })}` : t('khLine')} />
      <main className="px-4 pt-4 flex flex-col gap-4">
        {err && <EmptyState icon={MapPin} title={err} actionLabel={t('retry')} onAction={() => setReload((n) => n + 1)} />}
        {!err && game === undefined && <div className="h-48 rounded-3xl bg-white/5 animate-pulse" role="status" aria-label={t('khTitle')} />}
        {!err && game === null && <EmptyState icon={MapPin} title={t('khNone')} line={t('khNoneLine')} />}
        {!err && game && (
          <>
            {game.over && game.answer && (
              <section ref={answerBox} tabIndex={-1} aria-label={t('khAnswer')} className={`rounded-3xl border p-4 outline-none ${game.solved ? 'border-emerald-300/40 bg-emerald-400/10' : 'border-white/15 bg-white/5'}`}>
                <p className="text-sm text-white/70">{game.solved ? t('khWon', { n: game.guesses.length }) : t('khLost')}</p>
                <h2 className="text-2xl font-black">{game.answer.name}</h2>
                {game.answer.state && <p className="text-sm text-white/60">{game.answer.state}</p>}
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => void share()} className="min-h-12 rounded-2xl bg-neon-blue text-black font-black flex items-center justify-center gap-2"><Share2 className="w-4 h-4" aria-hidden />{t('khShare')}</button>
                  <button type="button" onClick={() => navigate(`/rail/station/${encodeURIComponent(game.answer!.code)}`)} className="min-h-12 rounded-2xl bg-white/10 font-bold flex items-center justify-center gap-2"><TrainFront className="w-4 h-4" aria-hidden />{t('openStation')}</button>
                </div>
              </section>
            )}

            {!game.over && (
              <section aria-label={t('khGuess')}>
                <p className="mb-2 text-sm font-bold">{t('khAsk')} <span className="text-white/50 font-normal">{t('khLeft', { n: game.maxGuesses - game.guesses.length })}</span></p>
                <label className="flex items-center gap-2 rounded-2xl bg-white/5 border border-white/10 px-3 min-h-12 focus-within:border-neon-blue/60">
                  <Search className="w-5 h-5 text-white/50 shrink-0" aria-hidden />
                  <input type="search" value={picked ? picked.name : q} onChange={(e) => { setPicked(null); setQ(e.target.value); }} placeholder={t('khType')} aria-label={t('khType')} autoComplete="off" className="flex-1 min-w-0 bg-transparent outline-none text-base placeholder:text-white/40" />
                </label>
                {found && (
                  <ul className="mt-2 rounded-2xl bg-white/5 border border-white/10 divide-y divide-white/5">
                    {found.length === 0 && <li className="px-3 py-3 text-sm text-white/60">{t('noResults')}</li>}
                    {found.map((s) => { const used = game.guesses.some((x) => x.code === s.code); return <li key={s.code}><button type="button" disabled={used} onClick={() => setPicked(s)} className="w-full min-h-11 px-3 flex items-center gap-2 text-left text-sm hover:bg-white/5 disabled:opacity-40"><MapPin className="w-4 h-4 text-premium-gold" aria-hidden /><span className="flex-1 truncate">{s.name}</span></button></li>; })}
                  </ul>
                )}
                <button type="button" disabled={!picked || busy} onClick={() => void guess()} className="mt-3 w-full min-h-12 rounded-2xl bg-neon-blue text-black font-black disabled:opacity-40">{picked ? t('khGo', { a: picked.name }) : t('khGuess')}</button>
              </section>
            )}
            {note && <p role="status" className="text-sm text-amber-200">{note}</p>}

            <section aria-label={t('khClues')}>
              <h2 className="text-xs uppercase tracking-wider text-white/50 mb-2">{t('khClues')}</h2>
              <ol className="flex flex-col gap-2" aria-live="polite">
                {game.clues.map((c, i) => <li key={c.kind} className={`flex items-start gap-3 rounded-2xl px-3 py-3 text-sm ${i === game.clues.length - 1 && !game.over ? 'bg-neon-purple/20 border border-neon-purple/40' : 'bg-white/5'}`}><Lightbulb className="w-4 h-4 mt-0.5 text-premium-gold shrink-0" aria-hidden /><span>{clueText(t, c)}</span></li>)}
              </ol>
            </section>

            {game.guesses.length > 0 && (
              <section aria-label={t('khGuesses')}>
                <h2 className="text-xs uppercase tracking-wider text-white/50 mb-2">{t('khGuesses')}</h2>
                <ol className="flex flex-col gap-2">
                  {game.guesses.map((x) => (
                    <li key={x.code} className={`rounded-2xl px-3 py-2.5 flex items-center gap-3 ${x.right ? 'bg-emerald-400/15' : 'bg-white/5'}`}>
                      <span className="flex-1 min-w-0 text-sm font-bold truncate">{x.name}</span>
                      {x.right ? <span className="flex items-center gap-1 text-sm font-bold text-emerald-200"><Check className="w-4 h-4" aria-hidden />{t('khRight')}</span>
                        : <span className="text-sm tabular-nums text-white/80">{t('km', { n: x.km })} <span role="img" aria-label={t(`wind_${x.heading}`)}>{arrow(x.heading)}</span></span>}
                    </li>
                  ))}
                </ol>
                {!game.over && <p className="mt-2 text-[11px] text-white/50">{t('khHow')}</p>}
              </section>
            )}

            <dl className="grid grid-cols-4 gap-2 text-center">
              {([['khPlayed', game.stats.played], ['khSolved', game.stats.solved], ['khStreak', game.stats.streak], ['khBest', game.stats.best]] as Array<[string, number]>).map(([k, n]) => <div key={k} className="rounded-2xl bg-white/5 py-2"><dd className="text-lg font-black tabular-nums">{n}</dd><dt className="text-[10px] text-white/50">{t(k)}</dt></div>)}
            </dl>
          </>
        )}
      </main>
    </div>
  );
}
