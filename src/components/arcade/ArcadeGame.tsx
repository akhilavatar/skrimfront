/**
 * The arcade kit's shared game screen, used by the nine games built on it
 * (Bullet Train Sprint first). It shows the map of 10 parts of 1,000 levels,
 * today's level and this week's challenge, group challenge invites, and for
 * one level the ready panel, the game's own Play view and the result panel
 * with saving, coins, sharing and group boards. The game gives its levels,
 * text and Play view through its ArcadeSpec (lib/arcade/spec.ts).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronLeft, Lock, Settings as Cog, Star, Trophy, Volume2, VolumeX } from 'lucide-react';
import { useGameNav } from '../../lib/gameNav';
import { useGameScoreSession } from '../../hooks/useGameScoreSession';
import { fetchDailyToday, sendDaily, type DailyResult, type DailyToday } from '../../lib/replayDailyApi';
import { arcadeDay, arcadeWeek } from '../../lib/arcade/days';
import { encodeInputs, type Input } from '../../lib/arcade/inputs';
import { levelOpen, levelsDone, nextInPart, partOpen, PART_COUNT, PART_SIZE, starsAt, totalStars, UNLOCK_AFTER, type AllProgress } from '../../lib/arcade/progress';
import { readBeat, type Group, type LevelRef } from '../../lib/arcade/share';
import { loadSettings, qualityOf, type Settings } from '../../lib/arcade/settings';
import { tierFor } from '../../lib/look3d/base';
import { loadOn, saveOn } from '../../lib/soft/sound';
import type { ArcadeResult, ArcadeSpec } from '../../lib/arcade/spec';
import { ArcadeShareSheet } from './ArcadeShareSheet';
import { ArcadeSettingsSheet } from './ArcadeSettingsSheet';

type Special = 'daily' | 'weekly' | 'group';

// ---------------------------------------------------------------- one level

function LevelView<L>({ spec, levelNo, special, beat, all, settings, onSaved, onMap, onNext }: { spec: ArcadeSpec<L>; levelNo: number; special?: Special; beat: number | null; all: AllProgress; settings: Settings; onSaved: () => void; onMap: () => void; onNext: () => void }) {
  const { t, lang } = spec.useT();
  const navigate = useNavigate();
  const S = spec.share;
  const daily = special === 'daily';
  const [group, setGroup] = useState<Group | null>(() => (special === 'group' ? S.loadGroup() : null));
  // a "beat my score" link to a level you haven't reached yet plays as a friend challenge: no coins, nothing saved
  const friend = !special && !levelOpen(all, levelNo);
  const [day] = useState(() => arcadeDay(Date.now()));
  const [week] = useState(() => arcadeWeek(Date.now()));
  const done = levelsDone(all);
  const [level] = useState<L | null>(() => {
    let l: L | null = null;
    const ref = special === 'group' ? group?.ref : null;
    if (daily || ref?.kind === 'daily') l = spec.dailyLevel ? spec.dailyLevel(ref?.kind === 'daily' ? ref.key : day) : null;
    else if (special === 'weekly' || ref?.kind === 'weekly') l = spec.weeklyLevel(ref?.kind === 'weekly' ? ref.key : week);
    else { const n = ref?.kind === 'level' ? ref.n : levelNo; l = n <= spec.levelsAvailable() ? spec.getLevel(n) : null; }
    return l && spec.applySettings ? spec.applySettings(l, settings, done, !!special) : l;
  });
  const ref: LevelRef = daily ? { kind: 'daily', key: day } : special === 'weekly' ? { kind: 'weekly', key: week } : special === 'group' && group ? group.ref : { kind: 'level', n: levelNo };
  const [phase, setPhase] = useState<'ready' | 'playing' | 'result'>('ready');
  const [runId, setRunId] = useState(0);
  const [res, setRes] = useState<ArcadeResult | null>(null);
  const record = useRef<Input[]>([]);
  const [unlock, setUnlock] = useState<string | null>(null);
  const [dailyRes, setDailyRes] = useState<DailyResult | null>(null);
  const [dailyErr, setDailyErr] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [myName, setMyName] = useState(S.loadMyName);
  const helpKey = `${spec.key}_help_seen_v1`;
  const [help, setHelp] = useState(() => { try { return !localStorage.getItem(helpKey); } catch { return true; } });
  const scorePlay = useGameScoreSession(special === 'weekly' ? spec.scoreTypes.weekly : spec.scoreTypes.play);
  const soundKey = `${spec.key}_sound_v1`;
  const [soundOn, setSoundOn] = useState(() => loadOn(soundKey));

  const onEnd = useCallback((r: ArcadeResult, inputs: Input[]) => {
    record.current = inputs;
    setRes(r);
    setPhase('result');
    if (daily) {
      // the daily level: the server replays the recorded moves and writes the score itself
      setDailyRes(null); setDailyErr(null);
      sendDaily(spec.key, day, encodeInputs(inputs)).then(setDailyRes).catch((e: Error) => setDailyErr(e.message));
      return;
    }
    // group and friend challenges pay no coins and save nothing on the server
    if (special === 'group' || friend) {
      if (special === 'group' && group && r.won) { const g = S.addEntry(group, { name: S.loadMyName() || 'Me', score: r.score, x: r.x }); setGroup(g); S.saveGroup(g); }
      return;
    }
    if (special === 'weekly') { void scorePlay.submitFinalScore(r.won ? r.score : 0); return; }
    void scorePlay.submitFinalScore(r.score, { level: levelNo, won: r.won });
    if (r.won) {
      if (!starsAt(all, levelNo)) setUnlock(spec.unlockText?.(t, levelNo) ?? null);
      void spec.progress.saveLevel(levelNo, Math.max(1, Math.min(3, r.stars)) as 1 | 2 | 3, r.score).then(onSaved).catch(() => {});
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [daily, day, special, friend, group, scorePlay, levelNo, all, onSaved, lang]);

  const start = () => {
    if (!level) return;
    if (help) { try { localStorage.setItem(helpKey, '1'); } catch { /* ignore */ } setHelp(false); }
    setRes(null); setUnlock(null); record.current = [];
    if (!daily && special !== 'group' && !friend) scorePlay.beginSession();
    setRunId((x) => x + 1);
    setPhase('playing');
  };

  if (!level) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-4 text-white/70">
        <p>{t('notReady')}</p>
        <button onClick={onMap} className="px-5 py-2 rounded-xl bg-white/10 text-white font-bold">{t('map')}</button>
      </div>
    );
  }

  const kind = spec.kindOf(level);
  const title = daily ? t('dailyTitle') : special === 'weekly' ? t('weeklyTitle') : special === 'group' ? t('groupTitle') : t('level', { n: levelNo.toLocaleString('en-IN') });
  const partN = Math.ceil(levelNo / PART_SIZE);
  const shareLink = group ? S.groupLink(group) : S.beatLink(daily ? 'daily' : special === 'weekly' ? 'weekly' : levelNo, res?.score ?? 0);
  const shareText = group ? t('groupText') : t('beatText', { n: (res?.score ?? 0).toLocaleString('en-IN') });
  const Play = spec.Play;
  const stop = (e: React.PointerEvent) => e.stopPropagation();

  return (
    <div className="relative flex-1 select-none touch-none overflow-hidden">
      <Play key={runId} level={level} running={phase === 'playing'} settings={settings} quality={tierFor(spec.key, qualityOf(settings), settings.quality === 'auto')} soundOn={soundOn} t={t} lang={lang} title={title} onEnd={onEnd} />
      <div className="absolute top-0 inset-x-0 p-3 pt-[calc(env(safe-area-inset-top)+0.5rem)] flex items-start gap-2 pointer-events-none">
        <button onClick={onMap} onPointerDown={stop} aria-label={t('back')} className="pointer-events-auto w-10 h-10 rounded-full bg-black/40 flex items-center justify-center"><ChevronLeft className="w-6 h-6 text-white" /></button>
        <div className="flex-1 rounded-2xl bg-black/45 px-3 py-2">
          <p className="text-white font-black text-sm">{title}</p>
          <p className="text-white/80 text-xs">{spec.goalText(t, level)}</p>
        </div>
        <button onClick={() => { const on = !soundOn; setSoundOn(on); saveOn(soundKey, on); }} onPointerDown={stop} aria-label={t('sound')} className="pointer-events-auto w-10 h-10 rounded-full bg-black/40 flex items-center justify-center">
          {soundOn ? <Volume2 className="w-5 h-5 text-white" /> : <VolumeX className="w-5 h-5 text-white/60" />}
        </button>
      </div>
      {phase === 'ready' && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/40 p-6" onPointerDown={stop}>
          <div className="w-full max-w-sm max-h-[85dvh] overflow-y-auto rounded-3xl bg-[#18181b] border border-white/10 p-5 text-center">
            {!special && <p className="text-white/60 text-xs">{t('part', { n: partN })} · {t(`part_${partN}`)}</p>}
            <h2 className="text-white font-black text-xl mt-1">{title}</h2>
            {daily && <p className="text-white/60 text-xs mt-1">{t('dailyLine')}</p>}
            {special === 'weekly' && <p className="text-white/60 text-xs mt-1">{t('weeklyLine')}</p>}
            {special === 'group' && <p className="text-white/60 text-xs mt-1">{t('groupLine')}</p>}
            {friend && <p className="text-white/60 text-xs mt-1">{t('friendLine')}</p>}
            {beat !== null && <p className="text-emerald-200 text-sm font-bold mt-2">🎯 {t('beatTarget', { n: beat.toLocaleString('en-IN') })}</p>}
            <p className="text-emerald-200 text-sm mt-2">{spec.goalText(t, level)}</p>
            {kind !== 'normal' && <p className="text-pink-300 text-xs mt-1">{t(kind)}</p>}
            {help && (
              <div className="mt-4 text-left text-white/75 text-xs space-y-1.5">
                <p className="font-bold text-white">{t('helpTitle')}</p>
                {spec.helpKeys.map((k, i) => <p key={k}>{i + 1}. {t(k)}</p>)}
              </div>
            )}
            {spec.madeUpKey && <p className="text-white/40 text-[10px] mt-3">{t(spec.madeUpKey)}</p>}
            <button onClick={start} className="mt-4 w-full py-3 rounded-2xl text-black font-black" style={{ background: spec.accent }}>{help ? t('helpOk') : special ? t('groupStart') : t('play', { n: levelNo.toLocaleString('en-IN') })}</button>
          </div>
        </div>
      )}
      {res && (
        <ArcadeShareSheet spec={spec} open={shareOpen} onClose={() => setShareOpen(false)} onOpenVibes={() => navigate('/vibes?create=1')}
          id={daily ? `d${day}` : special === 'weekly' ? `w${week}` : String(levelNo)} title={title} level={level} res={res}
          sub={special ? t('title') : `${t('part', { n: partN })} · ${t(`part_${partN}`)}`} link={shareLink} linkText={shareText} inputs={record.current} settings={settings} />
      )}
      {phase === 'result' && res && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/50 p-6" onPointerDown={stop}>
          <div className="w-full max-w-sm max-h-[88dvh] overflow-y-auto rounded-3xl bg-[#18181b] border border-white/10 p-5 text-center">
            <h2 className="text-white font-black text-xl">{res.headline}</h2>
            {res.tip && <p className="text-white/70 text-xs mt-1">{res.tip}</p>}
            <div className="flex justify-center gap-1 mt-3">{[1, 2, 3].map((i) => <Star key={i} className={`w-8 h-8 ${i <= res.stars ? 'text-amber-300 fill-amber-300' : 'text-white/20'}`} />)}</div>
            {res.lines.map((l) => <p key={l} className="text-white/80 text-sm mt-1">{l}</p>)}
            <p className="text-white font-black mt-2">{t('score', { n: res.score.toLocaleString('en-IN') })}</p>
            {daily && !dailyRes && !dailyErr && <p className="text-white/50 text-xs mt-1">{t('dailyChecking')}</p>}
            {daily && dailyRes && <p className="text-white/80 text-xs mt-1">{dailyRes.won ? t('dailyChecked', { r: dailyRes.rank ?? '–', n: dailyRes.players }) : t('dailyNotWon')}</p>}
            {daily && dailyRes?.coinsAwarded ? <p className="text-amber-300 text-sm font-bold mt-1">{t('coins', { n: dailyRes.coinsAwarded })}</p> : null}
            {daily && dailyErr && <p className="text-red-300 text-xs mt-1">{dailyErr === 'offline' ? t('dailyOffline') : dailyErr === 'signin' ? t('dailySignin') : dailyErr}</p>}
            {beat !== null && res.won && <p className="text-emerald-200 text-sm font-bold mt-1">{res.score > beat ? t('beatWon') : t('beatLost', { n: beat.toLocaleString('en-IN') })}</p>}
            {special === 'group' && group && (
              <div className="mt-3 text-left rounded-xl bg-white/5 p-2">
                <p className="text-white text-xs font-bold mb-1">👥 {t('groupBoard')}</p>
                {group.entries.map((e, i) => <p key={e.name} className="text-white/80 text-xs">{i + 1}. {e.name} · {e.score.toLocaleString('en-IN')} · {spec.xText(t, e.x)}</p>)}
              </div>
            )}
            {unlock && <p className="mt-3 rounded-xl bg-emerald-300/15 text-emerald-100 text-xs p-2">🎁 {unlock}</p>}
            {scorePlay.saveState === 'saving' && <p className="text-white/50 text-xs mt-1">{t('saving')}</p>}
            {scorePlay.coinsAwarded ? <p className="text-amber-300 text-sm font-bold mt-1">{t('coins', { n: scorePlay.coinsAwarded })}</p> : null}
            {scorePlay.saveState === 'failed' && <p className="text-red-300 text-xs mt-1">{scorePlay.saveMessage ?? t('saveFailed')}</p>}
            {special === 'group' && (
              <input value={myName} onChange={(e) => { setMyName(e.target.value); S.saveMyName(e.target.value); }} placeholder={t('yourName')} maxLength={12} className="mt-3 w-full rounded-xl bg-white/10 px-3 py-2 text-white text-sm" />
            )}
            <button onClick={() => setShareOpen(true)} className="mt-3 w-full py-2.5 rounded-2xl bg-white/10 text-white text-sm font-bold">📤 {special === 'group' ? t('sendBoard') : t('share')}</button>
            {!special && !friend && res.won && (
              <button onClick={() => { const g = S.addEntry({ ref, entries: [] }, { name: myName || S.loadMyName() || 'Me', score: res.score, x: res.x }); setGroup(g); S.saveGroup(g); setShareOpen(true); }} className="mt-2 w-full py-2.5 rounded-2xl bg-white/5 text-white/80 text-sm font-bold">👥 {t('startGroup')}</button>
            )}
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button onClick={start} className="py-3 rounded-2xl bg-white/10 text-white font-bold">{t('again')}</button>
              {!special && !friend && res.won && levelNo < spec.levelsAvailable() ? <button onClick={onNext} className="py-3 rounded-2xl text-black font-black" style={{ background: spec.accent }}>{t('next')}</button>
                : <button onClick={onMap} className="py-3 rounded-2xl text-black font-black" style={{ background: spec.accent }}>{t('map')}</button>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- the map

function LevelMap<L>({ spec, all, onPlay, onDaily, onWeekly }: { spec: ArcadeSpec<L>; all: AllProgress; onPlay: (n: number) => void; onDaily: () => void; onWeekly: () => void }) {
  const { t } = spec.useT();
  const goTo = useNavigate();
  const [today, setToday] = useState<DailyToday | null>(null);
  useEffect(() => { if (spec.dailyLevel) fetchDailyToday(spec.key).then(setToday).catch(() => {}); }, [spec]);
  return (
    <div className="flex-1 overflow-y-auto px-4 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] max-w-xl mx-auto w-full space-y-4">
      {spec.dailyLevel && (
        <button onClick={onDaily} className="w-full text-left rounded-2xl border border-white/20 p-4" style={{ background: `linear-gradient(90deg, ${spec.accent}66, transparent)` }}>
          <p className="text-white font-black">{spec.emoji} {t('dailyTitle')}</p>
          <p className="text-white/70 text-xs mt-0.5">{today?.mine ? t('dailyBest', { s: today.mine.score.toLocaleString('en-IN'), r: today.rank ?? '–', n: today.players }) : t('dailyLine')}</p>
        </button>
      )}
      <button onClick={onWeekly} className="w-full text-left rounded-2xl bg-gradient-to-r from-sky-500/40 to-pink-400/30 border border-pink-200/30 p-4">
        <p className="text-white font-black">🏆 {t('weeklyTitle')}</p>
        <p className="text-white/70 text-xs mt-0.5">{t('weeklyLine')}</p>
      </button>
      {spec.extra && (
        <button onClick={() => goTo(spec.extra!.route)} className="w-full text-left rounded-2xl bg-gradient-to-r from-emerald-500/40 to-sky-400/30 border border-emerald-200/30 p-4">
          <p className="text-white font-black">{spec.extra.emoji} {t(spec.extra.titleKey)}</p>
          <p className="text-white/70 text-xs mt-0.5">{t(spec.extra.lineKey)}</p>
        </button>
      )}
      <p className="text-sm font-bold" style={{ color: spec.accent }}>{t('totalStars', { n: totalStars(all) })}</p>
      {Array.from({ length: PART_COUNT }, (_, i) => i + 1).map((p) => {
        const open = partOpen(all, p);
        const next = nextInPart(all, p);
        const first = (p - 1) * PART_SIZE + 1;
        const from = Math.max(first, next - 7);
        const nums = Array.from({ length: 10 }, (_, i) => from + i).filter((n) => n <= spec.levelsAvailable() && n < first + PART_SIZE);
        const c = spec.partColor(p);
        return (
          <div key={p} className="rounded-2xl border border-white/10 p-3" style={{ background: `linear-gradient(135deg, ${c}33, transparent)` }}>
            <div className="flex items-center gap-2">
              <p className="text-white font-black text-sm flex-1">{t('part', { n: p })} · {t(`part_${p}`)}</p>
              {!open && <Lock className="w-4 h-4 text-white/50" />}
            </div>
            <p className="text-white/55 text-xs">{t(`partLine_${p}`)}</p>
            {!open ? <p className="text-white/50 text-xs mt-1">{t('locked', { n: UNLOCK_AFTER })}</p> : (
              <div className="mt-2 grid grid-cols-5 gap-2">
                {nums.map((n) => {
                  const ok = levelOpen(all, n), s = starsAt(all, n);
                  return (
                    <button key={n} disabled={!ok} onClick={() => onPlay(n)} className={`aspect-square rounded-xl flex flex-col items-center justify-center text-sm font-black ${n === next ? 'text-black' : ok ? 'bg-white/10 text-white' : 'bg-white/5 text-white/30'}`} style={n === next ? { background: spec.accent } : undefined}>
                      {n.toLocaleString('en-IN')}
                      <span className="text-[9px] leading-none">{s ? '⭐'.repeat(s) : ''}</span>
                    </button>
                  );
                })}
                {!nums.length && <p className="col-span-5 text-white/50 text-xs">{t('notReady')}</p>}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------- the screen

export function ArcadeGame<L>({ spec }: { spec: ArcadeSpec<L> }) {
  const [params] = useSearchParams();
  const nav = useGameNav();
  const navigate = useNavigate();
  const [all, setAll] = useState<AllProgress>(spec.progress.cachedAll);
  const levelParam = params.get('level');
  const special: Special | undefined = (levelParam === 'daily' && spec.dailyLevel) || levelParam === 'weekly' || levelParam === 'group' ? levelParam as Special : undefined;
  const playing = special ? 1 : Number(levelParam) || 0;
  const beat = readBeat(params.get('beat'));
  const [invite, setInvite] = useState<{ g: Group | null } | null>(() => (params.get('group') ? { g: spec.share.readGroup(params.get('group')) } : null));
  const reload = useCallback(() => { spec.progress.loadAll().then(setAll); }, [spec]);
  useEffect(() => { reload(); }, [reload]);
  const play = (n: number) => nav.openLevel({ level: String(n) });
  const { t } = spec.useT();
  const [settings, setSettings] = useState<Settings>(() => loadSettings(spec.settingsKey, spec.picks));
  const [settingsOpen, setSettingsOpen] = useState(false);
  return (
    <div className="h-[100dvh] bg-[#111113] flex flex-col overflow-hidden">
      {settingsOpen && <ArcadeSettingsSheet spec={spec} settings={settings} done={levelsDone(all)} onChange={setSettings} onClose={() => setSettingsOpen(false)} />}
      {playing > 0 ? (
        <LevelView key={levelParam ?? playing} spec={spec} levelNo={playing} special={special} beat={beat} all={all} settings={settings} onSaved={reload} onMap={() => nav.toMap()} onNext={() => play(playing + 1)} />
      ) : (
        <>
          <div className="flex items-center gap-3 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-3 max-w-xl mx-auto w-full">
            <button onClick={nav.exit} aria-label={t('back')} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-6 h-6 text-white" /></button>
            <div className="flex-1 min-w-0">
              <h1 className="text-white font-black text-lg leading-tight">{spec.emoji} {t('title')}</h1>
              <p className="text-white/55 text-xs">{t('tagline')}</p>
            </div>
            <button onClick={() => setSettingsOpen(true)} aria-label={t('gearTitle')} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><Cog className="w-5 h-5 text-white" /></button>
            <button onClick={() => navigate('/games/leaderboard')} aria-label={t('leaderboard')} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><Trophy className="w-4 h-4 text-white" /></button>
          </div>
          {invite && (
            <div className="mx-4 mb-3 max-w-xl sm:mx-auto rounded-2xl bg-sky-300/10 border border-sky-300/30 p-4 text-center">
              {invite.g ? (
                <>
                  <p className="text-white font-black">👥 {t('groupFrom')}</p>
                  <p className="text-white/70 text-xs mt-1">{t('groupFromLine', { n: invite.g.entries.length, s: (invite.g.entries[0]?.score ?? 0).toLocaleString('en-IN') })}</p>
                  <button onClick={() => { spec.share.saveGroup(invite.g); setInvite(null); nav.openLevel({ level: 'group' }); }} className="mt-3 px-6 py-2.5 rounded-xl bg-sky-300 text-black font-black text-sm">{t('groupStart')}</button>
                </>
              ) : <p className="text-white/70 text-sm">{t('groupBad')}</p>}
            </div>
          )}
          <LevelMap spec={spec} all={all} onPlay={play} onDaily={() => nav.openLevel({ level: 'daily' })} onWeekly={() => nav.openLevel({ level: 'weekly' })} />
        </>
      )}
    </div>
  );
}
