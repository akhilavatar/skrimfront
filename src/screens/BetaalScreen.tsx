/**
 * Vikram aur Betaal (/games/betaal) — one riddle every night.
 *
 * King Vikram carries Betaal down the forest path, and Betaal asks one riddle.
 * Pick one of four answers; you get one try. A right answer keeps Betaal on
 * your shoulder and your streak going; a wrong one sends him laughing back to
 * the tree (once a week a wrong answer is forgiven). The server holds the
 * answer, so it can't be found in the app.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronLeft, Flame, Moon, Settings, Share2 } from 'lucide-react';
import confetti from 'canvas-confetti';
import { BetaalScene, type SceneMood } from '../components/betaal/BetaalScene';
import { BetaalScene3D } from '../components/betaal/BetaalScene3D';
import { loadPicture, pickPicture, savePicture, type PicturePref } from '../lib/betaal/picture';
import { BetaalApiError, fetchToday, sendAnswer, type BetaalAnswer, type BetaalToday } from '../lib/betaal/api';
import { countdown, istDay, msToNextRiddle } from '../lib/betaal/time';
import { useBetaalT, type Lang } from '../lib/betaal/i18n';
import { BetaalSound, loadSound, saveSound, type SoundMood, type SoundSettings } from '../lib/betaal/sound';
import { buzzRight, buzzTick, buzzWrong, loadVibrate, saveVibrate } from '../lib/betaal/feel';
import { markStorySeen, SettingsSheet, StorySheet, storySeen } from '../components/betaal/BetaalSheets';
import { TalesView, type TalesText } from '../components/betaal/TalesView';
import { PuzzlesView } from '../components/betaal/PuzzlesView';
import { cachedAll, highestDone } from '../lib/betaal/progress';
import { markPlayed } from '../lib/betaal/tales';
import { milestoneTonight, nextMilestone } from '../lib/betaal/milestones';
import { allOf, CAPE_COLOURS, loadExtraKit, loadKit, usableExtraKit, usableKit } from '../lib/betaal/looks';
import { treeFull, treeOf, type TreeCounts } from '../lib/betaal/tree';
import { loadTales } from '../lib/betaal/tales';
import { gameLink, readPuzzle, resultCard, resultLine, shareOut, treeCard } from '../lib/betaal/share';
import { StreakBoard } from '../components/betaal/StreakBoard';
import { WeeklyCard } from '../components/betaal/WeeklyCard';

type Load = { state: 'loading' } | { state: 'error'; kind: BetaalApiError['kind'] } | { state: 'ready'; today: BetaalToday };

/**
 * Round 5: the countdown to the next riddle keeps its own clock, so only this line redraws every
 * second (not the whole screen), and the clock stops while the app is in the background.
 */
function NightClock({ day, done, t, onNew }: { day: string; done: boolean; t: (k: string, v?: Record<string, string | number>) => string; onNew: () => void }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    let id = 0;
    const run = () => { window.clearInterval(id); if (document.visibilityState !== 'hidden') { setNow(Date.now()); id = window.setInterval(() => setNow(Date.now()), 1000); } };
    run();
    document.addEventListener('visibilitychange', run);
    return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', run); };
  }, []);
  if (istDay(now) !== day) return <button onClick={onNew} className="px-4 py-2 rounded-xl bg-amber-300 text-[#2b1d12] font-bold">{t('newRiddle')} {t('loadNew')}</button>;
  if (!done) return null;
  const left = countdown(msToNextRiddle(now));
  return <p>{left.h > 0 ? t('nextIn', { h: left.h, m: left.m }) : t('nextInShort', { m: left.m, s: left.s })}</p>;
}

/** Round 10: how full Betaal's Tree is, and a button to share a painted picture of it. */
function TreeLine({ t, tree }: { t: (k: string, v?: Record<string, string | number>) => string; tree: TreeCounts }) {
  const [note, setNote] = useState<string | null>(null);
  const share = async () => {
    const line = t('treeCounts', { l: tree.lanterns, b: tree.bells, r: tree.ribbons });
    const pic = await treeCard({ title: t('treeTitle'), line, footer: t('cardFooter'), tree }).catch(() => undefined);
    const how = await shareOut(`${t('treeShare')}\n${line}\n${gameLink()}`, pic);
    setNote(how === 'copied' ? t('copied') : null);
  };
  return (
    <div className="mt-2 flex items-center gap-2 text-xs text-indigo-200">
      <span className="flex-1">🌳 {t('treeTitle')}: {t('treeCounts', { l: tree.lanterns, b: tree.bells, r: tree.ribbons })} · {t('treeFull', { p: treeFull(tree) })}</span>
      <button onClick={() => void share()} className="px-2 py-1 rounded-lg bg-white/10 flex items-center gap-1"><Share2 className="w-3 h-3" />{note ?? t('share')}</button>
    </div>
  );
}

export default function BetaalScreen() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const friendPuzzle = readPuzzle(params.get('puzzle'));
  const [shareNote, setShareNote] = useState<string | null>(null);
  const { lang, t } = useBetaalT();
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [picked, setPicked] = useState<number | null>(null);
  const [sending, setSending] = useState(false);
  const [reward, setReward] = useState<Pick<BetaalAnswer, 'coinsAwarded' | 'limitReached'> | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const sceneBox = useRef<HTMLDivElement>(null);
  const [sound, setSound] = useState<SoundSettings>(loadSound);
  const sfx = useRef<BetaalSound | null>(null);
  const [storyOpen, setStoryOpen] = useState(() => !storySeen());
  const [settingsOpen, setSettingsOpen] = useState(false);
  /** Round 4: the picture level (Simple = the SVG scene; Medium/High = the 3D scene on phones that can draw it). */
  const [picturePref, setPicturePref] = useState<PicturePref>(loadPicture);
  const [picture, setPicture] = useState(pickPicture);
  const [fellBack, setFellBack] = useState(false);
  const [vibrate, setVibrate] = useState(loadVibrate);
  /** The sound mood (kept in a ref so a newly made sound starts in it). */
  const soundMood = useRef<SoundMood>('walk');
  /** Sound can only start after a tap, so each tap makes sure it's running. */
  const wake = useCallback(() => {
    if (!sfx.current) { sfx.current = new BetaalSound(loadSound()); sfx.current.setMood(soundMood.current); }
    sfx.current.start(); return sfx.current;
  }, []);
  useEffect(() => () => sfx.current?.dispose(), []);
  // silence and no timers while the app is in the background or the tab is hidden
  useEffect(() => {
    const onVis = () => { if (document.hidden) sfx.current?.pause(); else sfx.current?.resume(); };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);
  /** A right or wrong answer anywhere in the game: sound and a little vibration. */
  const onRight = useCallback(() => { wake().right(); buzzRight(); }, [wake]);
  const onWrong = useCallback(() => { wake().laugh(); buzzWrong(); }, [wake]);
  const [tab, setTab] = useState<'tonight' | 'tales' | 'puzzles'>(friendPuzzle ? 'puzzles' : 'tonight');
  const [solved, setSolved] = useState(() => highestDone(cachedAll()));
  const kit = usableKit(loadKit(), solved);
  const xkit = usableExtraKit(loadExtraKit(), solved);
  const sceneLook = { lantern: allOf('lantern')[kit.lantern].colour, robe: allOf('robe')[kit.robe].colour, face: kit.face,
    robePattern: xkit.robePattern, crown: xkit.crown, sword: xkit.sword, cape: xkit.cape ? CAPE_COLOURS[xkit.cape] : undefined, outfit: xkit.outfit };
  const talesText: TalesText = {
    tales: t('tales'), taleNo: (n) => t('taleNo', { n }), read: t('next'), next: t('next'), question: t('question'), kingSays: t('kingSays'),
    agree: t('agree'), disagree: t('disagree'), silent: t('silent'), back: t('back'), lockedTale: t('lockedNight'), again: t('again'),
    agreedYou: (p) => t('agreedYou', { p }), agreedKing: (p) => t('agreedKing', { p }), firstVoters: t('firstVoters'),
  };

  const open = useCallback(async (l: Lang) => {
    setLoad({ state: 'loading' }); setPicked(null); setReward(null); setSendError(null);
    try { setLoad({ state: 'ready', today: await fetchToday(l) }); }
    catch (e) { setLoad({ state: 'error', kind: e instanceof BetaalApiError ? e.kind : 'other' }); }
  }, []);
  useEffect(() => { void open(lang); }, [lang, open]);

  const answer = async () => {
    if (load.state !== 'ready' || picked === null || sending) return;
    setSending(true); setSendError(null);
    try {
      const r = await sendAnswer(load.today.day, picked, lang);
      setLoad({ state: 'ready', today: r });
      setReward({ coinsAwarded: r.coinsAwarded, limitReached: r.limitReached });
      markPlayed(r.day); // round 6: a night played opens one more tale
      if (r.answered?.correct) onRight(); else onWrong();
      // bring the scene back into view so the player sees Betaal stay or fly off
      const reduce = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      sceneBox.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      if (r.answered?.correct) confetti({ particleCount: 70, spread: 70, origin: { y: 0.4 }, colors: ['#ffe27a', '#e8f0ff', '#8c9bff'] });
    } catch (e) {
      if (e instanceof BetaalApiError && (e.kind === 'late' || e.kind === 'done')) { void open(lang); return; }
      setSendError(e instanceof BetaalApiError && e.kind === 'offline' ? t('offline') : (e as Error).message);
    } finally { setSending(false); }
  };

  const today = load.state === 'ready' ? load.today : null;
  /** Shares tonight's result and streak (never the answer), with a picture where the phone allows. */
  const shareDaily = async () => {
    if (!today?.answered) return;
    const line = resultLine(today.riddle.no, today.answered.correct, today.answered.saved, today.streak);
    const streakText = today.streak === 1 ? t('streak1') : today.streak > 1 ? t('streak', { n: today.streak }) : '';
    const pic = await resultCard({ title: t('title'), line, streakText, footer: t('cardFooter') }).catch(() => undefined);
    const how = await shareOut(`${t('shareText')}\n${line}\n${gameLink()}`, pic);
    setShareNote(how === 'copied' ? t('copied') : null);
  };
  const done = today?.answered ?? null;
  const mood: SceneMood = !done ? 'walk' : done.correct ? 'right' : 'wrong';
  // round 10: Betaal's Tree fills with lanterns (puzzles), bells (streak milestones) and ribbons (tales)
  const tree = treeOf({ bestStreak: today?.best ?? 0, puzzlesSolved: solved, talesDone: Object.keys(loadTales().done).length });
  const bubble = !today ? '' : !done ? (picked === null ? t('bubbleAsk') : t('bubbleSure')) : done.correct ? t('bubbleRight') : t('bubbleWrong');
  // the night sounds follow the scene; while tonight's riddle waits, Betaal is asking
  const moodNow: SoundMood = tab === 'tonight' && today && !done ? 'asking' : tab === 'tonight' ? mood : 'walk';
  useEffect(() => { soundMood.current = moodNow; sfx.current?.setMood(moodNow); }, [moodNow]);
  // soft tabla while an answer is picked but not yet sent
  const holding = tab === 'tonight' && !!today && !done && picked !== null && !sending;
  useEffect(() => { sfx.current?.tension(holding); }, [holding]);

  return (
    <>
    {storyOpen && <StorySheet onDone={() => { markStorySeen(); setStoryOpen(false); wake(); }} />}
    {settingsOpen && <SettingsSheet picture={picturePref} onPicture={(p) => { savePicture(p); setPicturePref(p); setPicture(pickPicture()); setFellBack(false); }} vibrate={vibrate} onVibrate={(on) => { setVibrate(on); saveVibrate(on); if (on) buzzTick(); }} sound={sound} onSound={(s) => { setSound(s); saveSound(s); wake().setSettings(s); }} onStory={() => { setSettingsOpen(false); setStoryOpen(true); }} onClose={() => setSettingsOpen(false)} />}
    <div className="min-h-screen bg-gradient-to-b from-[#0b1030] via-[#1b2350] to-[#2a2450] text-white pb-10">
      <div className="max-w-xl mx-auto px-4">
        <header className="flex items-center gap-2 py-3">
          <button onClick={() => navigate(-1)} className="p-2 rounded-full hover:bg-white/10" aria-label={t('back')}><ChevronLeft className="w-5 h-5" /></button>
          <div className="flex-1 min-w-0">
            <h1 className="text-lg font-bold leading-tight">{t('title')}</h1>
            <p className="text-xs text-indigo-200 truncate">{t('tagline')}</p>
          </div>
          <button onClick={() => setSettingsOpen(true)} className="p-2 rounded-full hover:bg-white/10" aria-label={t('settings')}><Settings className="w-5 h-5" /></button>
        </header>

        <div className="flex gap-2 mb-3" role="tablist">
          {(['tonight', 'puzzles', 'tales'] as const).map((k) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => { wake(); setTab(k); }}
              className={`flex-1 py-2 rounded-xl text-sm font-semibold ${tab === k ? 'bg-amber-300 text-[#2b1d12]' : 'bg-white/10'}`}>
              {k === 'tonight' ? t('tabTonight') : k === 'tales' ? t('tabTales') : t('tabPuzzles')}
            </button>
          ))}
        </div>

        {tab === 'tales' && <TalesView tt={talesText} lang={lang} />}
        {tab === 'puzzles' && <PuzzlesView t={t} friendPuzzle={friendPuzzle} onSolvedCount={setSolved} onRight={() => { markPlayed(istDay()); onRight(); }} onWrong={() => { markPlayed(istDay()); onWrong(); }} onPick={() => { wake().tap(); buzzTick(); }} />}

        {tab === 'tonight' && <>
        <div ref={sceneBox} className="scroll-mt-2">
          {picture !== 'simple' && !fellBack
            ? <BetaalScene3D mood={mood} look={sceneLook} reading={!done && picked === null} picked={picture} bubble={bubble} onFallback={() => setFellBack(true)} />
            : <BetaalScene mood={mood} look={sceneLook} reading={!done && picked === null} picked={!done && picked !== null} bubble={bubble} tree={tree} tiltLabel={t('tiltOn')} />}
        </div>

        {today && (
          <div className="flex items-center justify-between mt-3 text-sm">
            <span className="flex items-center gap-1 font-semibold text-amber-200">
              <Flame className="w-4 h-4" />
              {today.streak === 0 ? t('noStreak') : today.streak === 1 ? t('streak1') : t('streak', { n: today.streak })}
            </span>
            <span className="text-indigo-200 text-xs">{today.best > 0 ? t('best', { n: today.best }) : ''}</span>
          </div>
        )}

        <TreeLine t={t} tree={tree} />

        <section className="mt-3 rounded-3xl bg-[#f4ead2] text-[#2b1d12] p-4 shadow-xl" style={{ transform: 'rotateX(2deg)' }}>
          {load.state === 'loading' && <p className="text-center py-6">{t('loading')}</p>}
          {load.state === 'error' && (
            <div className="text-center py-4">
              <p className="mb-3">{load.kind === 'signin' ? t('signin') : t('offline')}</p>
              {load.kind !== 'signin' && <button onClick={() => void open(lang)} className="px-4 py-2 rounded-xl bg-[#2b1d12] text-[#f4ead2] font-semibold">{t('tryAgain')}</button>}
            </div>
          )}
          {today && (
            <>
              <p className="text-xs uppercase tracking-wide text-[#7a5a3a] flex items-center gap-1"><Moon className="w-3.5 h-3.5" />{t('tonight')} · {t('riddleNo', { n: today.riddle.no })}</p>
              {today.riddle.lang !== lang && <p className="text-[11px] text-[#7a5a3a] mt-1">{t('englishOnly')}</p>}
              <p className="mt-2 text-base font-semibold leading-snug">{today.riddle.text}</p>
              <div className="grid gap-2 mt-3">
                {today.riddle.choices.map((c, i) => {
                  const isAnswer = done && i === done.answer;
                  const isMineWrong = done && i === done.choice && !done.correct;
                  const cls = done
                    ? isAnswer ? 'bg-emerald-600 text-white border-emerald-700' : isMineWrong ? 'bg-rose-600 text-white border-rose-700' : 'bg-white/50 border-[#d8c8a8] opacity-70'
                    : picked === i ? 'bg-[#2b1d12] text-[#f4ead2] border-[#2b1d12]' : 'bg-white/70 border-[#d8c8a8] hover:bg-white';
                  return (
                    <button key={i} disabled={!!done || sending} onClick={() => { wake().tap(); buzzTick(); setPicked(i); }}
                      className={`text-left px-3 py-2.5 rounded-xl border-2 font-medium transition ${cls}`}>
                      <span className="mr-2 font-bold">{'ABCD'[i]}</span>{c}
                    </button>
                  );
                })}
              </div>
              {!done && (
                <>
                  <p className="text-xs text-[#7a5a3a] mt-3">{picked === null ? t('pick') : t('sure', { a: today.riddle.choices[picked] })}</p>
                  <button disabled={picked === null || sending} onClick={() => void answer()}
                    className="w-full mt-2 py-3 rounded-2xl bg-[#3b2a6a] text-white font-bold disabled:opacity-40">
                    {sending ? t('sending') : t('answer')}
                  </button>
                  {sendError && <p className="text-xs text-rose-700 mt-2">{sendError}</p>}
                </>
              )}
              {done && (
                <div className="mt-3">
                  <p className={`font-bold ${done.correct ? 'text-emerald-700' : 'text-rose-700'}`}>{done.correct ? t('right') : t('wrong')}</p>
                  {done.saved && <p className="text-sm mt-1">{t('saved')}</p>}
                  {!done.correct && <p className="text-sm mt-1 font-semibold">{t('theAnswer', { a: today.riddle.choices[done.answer] })}</p>}
                  <p className="text-sm mt-1">{done.why}</p>
                  {today.stats?.rightPct != null && <p className="text-sm mt-2 font-semibold">{t('nightPct', { p: today.stats.rightPct })}</p>}
                  {(() => { const m = done.correct || done.saved ? milestoneTonight(today.streak) : null; return m ? <p className="text-sm mt-2 font-bold text-amber-700">🔔 {t('milestone', { n: m })}</p> : null; })()}
                  {(() => { const n = nextMilestone(today.streak); return n && today.streak > 0 ? <p className="text-xs mt-1 text-[#7a5a3a]">{t('nextMilestone', { n, left: n - today.streak })}</p> : null; })()}
                  <div className="grid grid-cols-2 gap-2 mt-3">
                    <button onClick={() => { wake(); setTab('tales'); }} className="py-2 rounded-xl border-2 border-[#3b2a6a] text-[#3b2a6a] font-semibold text-sm">📖 {t('whileTale')}</button>
                    <button onClick={() => { wake(); setTab('puzzles'); }} className="py-2 rounded-xl border-2 border-[#3b2a6a] text-[#3b2a6a] font-semibold text-sm">🧩 {t('whilePuzzles')}</button>
                  </div>
                  {reward && reward.coinsAwarded > 0 && <p className="text-sm font-bold text-amber-700 mt-2">{t('coins', { n: reward.coinsAwarded })}</p>}
                  {reward?.limitReached && <p className="text-xs mt-1">{t('coinLimit')}</p>}
                  <button onClick={() => void shareDaily()} className="mt-3 w-full py-2 rounded-xl bg-[#3b2a6a] text-white font-semibold flex items-center justify-center gap-2"><Share2 className="w-4 h-4" />{t('share')}</button>
                  {shareNote && <p className="text-xs mt-1 text-center">{shareNote}</p>}
                </div>
              )}
            </>
          )}
        </section>

        {today && (
          <div className="mt-3 text-center text-sm text-indigo-200">
            <NightClock day={today.day} done={!!done} t={t} onNew={() => void open(lang)} />
            <p className="text-xs mt-2">{today.secondChance ? t('secondChance') : t('secondUsed')}</p>
          </div>
        )}
        {today && <WeeklyCard t={t} onRight={onRight} onWrong={onWrong} onPick={() => { wake().tap(); buzzTick(); }} />}
        {today && <StreakBoard t={t} />}
        </>}
      </div>
    </div>
    </>
  );
}
