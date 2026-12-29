/**
 * UPI Scam Buster — round 8: more ways to play, each a full-screen sheet.
 * - RapidFire: Scam or Safe, one after another, until 3 mistakes.
 * - ClueHunt: tap the word that gives the scam away.
 * - GangChat: a world's long con as a live chat; pick your replies.
 * - CheckHow: after a right "Check first", pick the safe way to check.
 * Bests stay on this phone; nothing here sends a score to the server.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft } from 'lucide-react';
import { screenLabels, useScamT } from '../../lib/scam/i18n';
import { pattern, render, wording, type Item, type Kind } from '../../lib/scam/content';
import { loadMore, moreLoaded, msgText } from '../../lib/scam/msgLangs';
import { drawPhone, type PhoneView } from '../../lib/scam/draw';
import { worldTheme } from '../../lib/scam/theme';
import { dailyKey } from '../../lib/scam/maker';
import {
  chatStars, checkChoices, clueRound, clueWords, CLUE_ROUND, gangChat, GANGS, loadClueBest, loadGangStars, loadRapidBest,
  rapidItem, rapidRight, rapidSeconds, rapidSeed, RAPID_LIVES, saveClueBest, saveGangStars, saveRapidBest, type Gang,
} from '../../lib/scam/modes';
import { hash } from '../../lib/scam/rng';

type T = ReturnType<typeof useScamT>['t'];

/** A message in the player's language (English where it isn't translated yet). */
function useShow() {
  const { lang } = useScamT();
  const [ready, setReady] = useState(() => moreLoaded(lang));
  useEffect(() => { let on = true; if (!moreLoaded(lang)) void loadMore(lang).then((ok) => { if (on && ok) setReady(true); }); return () => { on = false; }; }, [lang]);
  return useCallback((it: Item) => { void ready; return render(it, msgText(lang, it.pid, pattern(it.pid).from, it.vars.v, wording(it).from)); }, [lang, ready]);
}

function Shell({ title, onClose, children }: { title: string; onClose: () => void; children?: ReactNode }) {
  const { t } = useScamT();
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-[300] bg-[#0a121a] flex flex-col">
      <div className="flex items-center gap-2 px-3 pt-3 pb-2 shrink-0">
        <button onClick={onClose} aria-label={t('back')} className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-5 h-5 text-white" /></button>
        <p className="flex-1 text-white font-black">{title}</p>
      </div>
      <div className="flex-1 min-h-0 flex flex-col">{children}</div>
    </div>,
    document.body,
  );
}

/** The plain phone with one message on it. */
function Phone({ view, world }: { view: PhoneView | null; world: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const draw = useCallback(() => { if (ref.current && view) drawPhone(ref.current, view, worldTheme(world)); }, [view, world]);
  useEffect(() => { draw(); window.addEventListener('resize', draw); return () => window.removeEventListener('resize', draw); }, [draw]);
  return <canvas ref={ref} role="img" aria-label={view ? `${view.from}: ${view.body}` : ''} className="w-full h-full max-w-sm mx-auto block" />;
}

const viewOf = (t: T, shown: ReturnType<ReturnType<typeof useShow>>, extra: Partial<PhoneView> = {}): PhoneView => ({
  kind: shown.kind, from: shown.from, body: shown.body, stamp: t('practice'), practiceLine: t('practiceLine'), sub: t(`kind_${shown.kind}`),
  amount: shown.amount, screen: shown.screen, labels: screenLabels(t), ...extra,
});

// ---------------------------------------------------------------- rapid fire

export function RapidFire({ open, onClose }: { open: number; onClose: () => void }) {
  const { t } = useScamT();
  const show = useShow();
  const day = dailyKey(), seed = useMemo(() => rapidSeed(day), [day]);
  const [n, setN] = useState(0);
  const [lives, setLives] = useState(RAPID_LIVES);
  const [score, setScore] = useState(0);
  const [phase, setPhase] = useState<'ready' | 'play' | 'over'>('ready');
  const [flash, setFlash] = useState<'right' | 'wrong' | null>(null);
  const [best, setBest] = useState(() => loadRapidBest(day));
  const it = useMemo(() => rapidItem(seed, n, open), [seed, n, open]);
  const shown = useMemo(() => show(it), [show, it]);
  const view = useMemo(() => viewOf(t, shown), [t, shown]);
  const secs = rapidSeconds(n);
  const timer = useRef(0);

  const end = useCallback((final: number) => { setPhase('over'); saveRapidBest(day, final); setBest(loadRapidBest(day)); }, [day]);
  const pick = useCallback((a: 'scam' | 'safe' | null) => {
    if (phase !== 'play' || flash) return;
    window.clearTimeout(timer.current);
    const right = !!a && rapidRight(it, a);
    setFlash(right ? 'right' : 'wrong');
    const left = right ? lives : lives - 1;
    const sc = right ? score + 1 : score;
    if (right) setScore(sc); else setLives(left);
    window.setTimeout(() => { setFlash(null); if (left <= 0) end(sc); else setN((x) => x + 1); }, right ? 350 : 900);
  }, [phase, flash, it, lives, score, end]);
  useEffect(() => {
    if (phase !== 'play' || flash) return;
    timer.current = window.setTimeout(() => pick(null), secs * 1000);
    return () => window.clearTimeout(timer.current);
  }, [phase, flash, n, secs, pick]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'ArrowLeft') pick('scam'); else if (e.key === 'ArrowRight') pick('safe'); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [pick]);
  const restart = () => { setN(0); setLives(RAPID_LIVES); setScore(0); setPhase('play'); };

  return (
    <Shell title={`⚡ ${t('rapid')}`} onClose={onClose}>
      <div className="flex items-center justify-between px-4 text-white text-sm font-black shrink-0">
        <span aria-label={t('livesLeft', { n: lives })}>{'❤'.repeat(lives)}<span className="opacity-25">{'❤'.repeat(RAPID_LIVES - lives)}</span></span>
        <span>{t('rapidScore', { n: score })}</span>
        <span className="text-white/50 text-xs">{t('bestToday', { n: best.day })}</span>
      </div>
      {phase === 'play' && !flash && (
        <div className="h-1 mx-4 mt-2 rounded-full bg-white/10 overflow-hidden shrink-0" aria-hidden="true">
          <div key={n} className="h-full bg-amber-300" style={{ animation: `scam-bonus ${secs}s linear forwards` }} />
        </div>
      )}
      <style>{'@keyframes scam-bonus { from { width: 100% } to { width: 0% } }'}</style>
      <div className="relative flex-1 min-h-0 p-3">
        <Phone view={phase === 'ready' ? null : view} world={1} />
        {flash && <div role="status" className={`absolute top-10 left-1/2 -translate-x-1/2 px-4 py-2 rounded-2xl font-black ${flash === 'right' ? 'bg-lime-500 text-black' : 'bg-red-600 text-white'}`}>{flash === 'right' ? '✓' : `✗ ${t(rapidRight(it, 'scam') ? 'itWasScam' : 'itWasSafe')}`}</div>}
        {phase !== 'play' && (
          <div className="absolute inset-0 flex items-center justify-center p-4">
            <div className="w-full max-w-xs rounded-2xl bg-[#0f1a24]/95 border border-white/10 p-4 text-center">
              {phase === 'over' && <p className="text-white font-black text-2xl">{t('rapidScore', { n: score })}</p>}
              <p className="text-white/70 text-sm mt-1">{phase === 'over' ? t('rapidBest', { d: best.day, e: best.ever }) : t('rapidLine', { n: RAPID_LIVES })}</p>
              <button onClick={restart} className="mt-3 w-full py-2.5 rounded-xl bg-sky-300 text-black font-black">{phase === 'over' ? t('again') : t('play')}</button>
            </div>
          </div>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3 p-3 pb-[max(env(safe-area-inset-bottom),12px)] w-full max-w-md mx-auto shrink-0">
        <button disabled={phase !== 'play'} onClick={() => pick('scam')} className="py-4 rounded-2xl bg-red-600 text-white font-black text-lg disabled:opacity-40">✗ {t('scam')}</button>
        <button disabled={phase !== 'play'} onClick={() => pick('safe')} className="py-4 rounded-2xl bg-lime-500 text-black font-black text-lg disabled:opacity-40">✓ {t('safe')}</button>
      </div>
    </Shell>
  );
}

// ---------------------------------------------------------------- find the clue

export function ClueHunt({ open, onClose }: { open: number; onClose: () => void }) {
  const { t } = useScamT();
  const show = useShow();
  const [seed, setSeed] = useState(() => hash(`clue:${Date.now()}`));
  const items = useMemo(() => clueRound(seed, open), [seed, open]);
  const [i, setI] = useState(0);
  const [found, setFound] = useState(0);
  const [tap, setTap] = useState<{ at: number; right: boolean } | null>(null);
  const [best, setBest] = useState(loadClueBest);
  const it = items[i];
  // the player's language when the clue words can be found in it, English otherwise
  const text = useMemo(() => {
    if (!it) return null;
    const own = show(it);
    if (clueWords(own.body, own.clues).length) return own;
    return render(it);
  }, [it, show]);
  const hits = useMemo(() => (text ? clueWords(text.body, text.clues) : []), [text]);
  const done = i >= items.length;
  const choose = (at: number) => {
    if (tap || !text) return;
    const right = hits.includes(at);
    setTap({ at, right });
    if (right) setFound((f) => f + 1);
  };
  const next = () => {
    setTap(null);
    if (i + 1 >= items.length) { saveClueBest(found); setBest(loadClueBest()); }
    setI((x) => x + 1);
  };
  return (
    <Shell title={`🔎 ${t('clueHunt')}`} onClose={onClose}>
      <div className="flex-1 min-h-0 overflow-y-auto px-4 pb-6 max-w-md w-full mx-auto">
        {!done && text ? (
          <>
            <p className="text-white/70 text-sm mb-2">{t('clueHuntLine')} · {t('itemOf', { i: i + 1, n: items.length })}</p>
            <div className="rounded-2xl bg-white p-4">
              <p className="text-slate-500 text-xs font-bold mb-2">{text.from}</p>
              <p className="text-slate-900 text-base leading-relaxed">
                {text.body.split(' ').map((w, k) => {
                  const shownHit = tap && hits.includes(k);
                  const wrongTap = tap && !tap.right && tap.at === k;
                  return (
                    <span key={k}>
                      <button onClick={() => choose(k)} disabled={!!tap}
                        className={`rounded px-0.5 ${shownHit ? 'bg-yellow-300 underline decoration-red-600 decoration-2' : wrongTap ? 'bg-red-200 line-through' : 'hover:bg-sky-100'}`}>{w}</button>{' '}
                    </span>
                  );
                })}
              </p>
            </div>
            {tap && (
              <div className="mt-3 rounded-2xl bg-white/5 border border-white/10 p-3">
                <p className={`font-black ${tap.right ? 'text-lime-300' : 'text-amber-300'}`}>{tap.right ? `✓ ${t('clueFound')}` : t('clueMissed')}</p>
                <p className="text-white/75 text-sm mt-1">{text.why}</p>
                <button onClick={next} className="mt-3 w-full py-2.5 rounded-xl bg-sky-300 text-black font-black">{t('nextMsg')}</button>
              </div>
            )}
          </>
        ) : (
          <div className="mt-10 rounded-2xl bg-[#0f1a24] border border-white/10 p-5 text-center">
            <p className="text-white font-black text-2xl">{t('clueScore', { n: found, m: CLUE_ROUND })}</p>
            <p className="text-white/60 text-sm mt-1">{t('clueBest', { n: best })}</p>
            <button onClick={() => { setSeed(hash(`clue:${Date.now()}`)); setI(0); setFound(0); setTap(null); }} className="mt-4 w-full py-2.5 rounded-xl bg-sky-300 text-black font-black">{t('again')}</button>
          </div>
        )}
      </div>
    </Shell>
  );
}

// ---------------------------------------------------------------- scam gang chats

/** The gang's boss, drawn: a round face behind a mask, a hat and a coat in the gang's colours. Made up, nobody real. */
export function GangBoss({ gang, size = 64, beaten = false }: { gang: Gang; size?: number; beaten?: boolean }) {
  const hat = {
    cap: <path d="M18 26 Q32 10 46 26 L54 28 L18 28 Z" fill={gang.coat} />,
    hood: <path d="M12 40 Q12 8 32 8 Q52 8 52 40 L46 40 Q46 16 32 16 Q18 16 18 40 Z" fill={gang.coat} />,
    fedora: <g fill={gang.coat}><rect x="20" y="10" width="24" height="14" rx="4" /><rect x="12" y="22" width="40" height="5" rx="2" /></g>,
    turban: <path d="M16 26 Q16 8 32 8 Q48 8 48 26 Q32 20 16 26 Z" fill={gang.mask} stroke={gang.coat} strokeWidth="2" />,
    helmet: <path d="M16 28 Q16 8 32 8 Q48 8 48 28 Z" fill={gang.coat} />,
  }[gang.hat];
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" style={{ filter: beaten ? 'grayscale(1)' : undefined }}>
      <path d="M8 64 Q8 44 32 44 Q56 44 56 64 Z" fill={gang.coat} />
      <circle cx="32" cy="30" r="15" fill="#d9a07a" />
      <rect x="17" y="24" width="30" height="9" rx="4" fill={gang.mask} />
      <circle cx="26" cy="28.5" r="2.4" fill="#111" /><circle cx="38" cy="28.5" r="2.4" fill="#111" />
      <path d={beaten ? 'M26 39 Q32 35 38 39' : 'M26 37 Q32 41 38 37'} stroke="#5b3a29" strokeWidth="2" fill="none" />
      {hat}
    </svg>
  );
}

export function GangChats({ open, onClose }: { open: number; onClose: () => void }) {
  const { t } = useScamT();
  const [world, setWorld] = useState<number | null>(null);
  const [stars, setStars] = useState(loadGangStars);
  if (world) return <GangChat world={world} onClose={() => { setStars(loadGangStars()); setWorld(null); }} />;
  return (
    <Shell title={`🕵️ ${t('gangs')}`} onClose={onClose}>
      <div className="flex-1 min-h-0 overflow-y-auto px-4 pb-6 max-w-md w-full mx-auto">
        <p className="text-white/70 text-sm mb-3">{t('gangsLine')}</p>
        {GANGS.slice(0, Math.max(1, Math.min(10, open))).map((g) => (
          <button key={g.world} onClick={() => setWorld(g.world)} className="w-full flex items-center gap-3 rounded-2xl bg-white/5 border border-white/10 p-3 mb-2 text-left">
            <GangBoss gang={g} size={48} beaten={(stars[g.world] ?? 0) >= 2} />
            <span className="flex-1"><span className="block text-white font-black text-sm">{t(`gang_${g.world}`)}</span><span className="block text-white/55 text-xs">{t(`world_${g.world}`)}</span></span>
            <span className="text-amber-300 text-sm">{'★'.repeat(stars[g.world] ?? 0)}</span>
          </button>
        ))}
      </div>
    </Shell>
  );
}

function GangChat({ world, onClose }: { world: number; onClose: () => void }) {
  const { t } = useScamT();
  const show = useShow();
  const gang = GANGS[world - 1];
  const [seed] = useState(() => hash(`gang:${world}:${Date.now()}`));
  const steps = useMemo(() => gangChat(world, seed), [world, seed]);
  const [step, setStep] = useState(0);
  const [typing, setTyping] = useState(true);
  const [log, setLog] = useState<{ who: 'them' | 'me'; text: string; good?: boolean | null }[]>([]);
  const [picks, setPicks] = useState<(boolean | null)[]>([]);
  const end = useRef<HTMLDivElement>(null);
  const finished = step >= steps.length;
  // the scammer types, then the message lands
  useEffect(() => {
    if (finished) return;
    setTyping(true);
    const id = window.setTimeout(() => { setTyping(false); setLog((l) => [...l, { who: 'them', text: show(steps[step].item).body }]); }, 900);
    return () => window.clearTimeout(id);
  }, [step, steps, show, finished]);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [log, typing]);
  const reply = (key: string, good: boolean | null) => {
    setLog((l) => [...l, { who: 'me', text: t(key), good }]);
    const all = [...picks, good];
    setPicks(all);
    if (step + 1 >= steps.length) saveGangStars(world, chatStars(all));
    setStep((s) => s + 1);
  };
  const stars = chatStars(picks);
  const cur = steps[step];
  return (
    <Shell title={t(`gang_${world}`)} onClose={onClose}>
      <div className="flex items-center gap-3 px-4 pb-2 shrink-0">
        <GangBoss gang={gang} size={44} beaten={finished && stars >= 2} />
        <p className="text-white/60 text-xs flex-1">{typing && !finished ? t('scr_typing') : t('practiceLine')}</p>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto px-3 py-2 bg-[#0b3b36]/40">
        {log.map((m, k) => (
          <div key={k} className={`flex mb-2 ${m.who === 'me' ? 'justify-end' : ''}`}>
            <div className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm ${m.who === 'me' ? (m.good === false ? 'bg-red-200 text-red-950' : m.good ? 'bg-lime-200 text-lime-950' : 'bg-sky-100 text-slate-900') : 'bg-white text-slate-900'}`}>{m.text}</div>
          </div>
        ))}
        {typing && !finished && <div className="inline-block rounded-2xl bg-white px-3 py-2 text-slate-400 mb-2">• • •</div>}
        <div ref={end} />
      </div>
      <div className="shrink-0 p-3 pb-[max(env(safe-area-inset-bottom),12px)] max-w-md w-full mx-auto">
        {finished ? (
          <div className="rounded-2xl bg-[#0f1a24] border border-white/10 p-4 text-center">
            <p className="text-amber-300 text-2xl">{'★'.repeat(stars)}{'☆'.repeat(3 - stars)}</p>
            <p className="text-white font-black mt-1">{stars >= 2 ? t('gangBeaten') : t('gangWon')}</p>
            <button onClick={onClose} className="mt-3 w-full py-2.5 rounded-xl bg-sky-300 text-black font-black">{t('close')}</button>
          </div>
        ) : !typing && cur ? (
          <div className="flex flex-col gap-2" role="group" aria-label={t('pickReply')}>
            {cur.replies.map((r) => <button key={r.key} onClick={() => reply(r.key, r.good)} className="w-full rounded-2xl bg-white/10 text-white text-sm font-bold px-3 py-3 text-left">{t(r.key)}</button>)}
          </div>
        ) : null}
      </div>
    </Shell>
  );
}

// ---------------------------------------------------------------- how to check (inside a round)

export function CheckHow({ kind, seed, onDone }: { kind: Kind; seed: number; onDone: () => void }) {
  const { t } = useScamT();
  const choices = useMemo(() => checkChoices(kind, seed), [kind, seed]);
  const [picked, setPicked] = useState<number | null>(null);
  return (
    <div className="w-full max-w-md mx-auto rounded-2xl bg-[#0f1a24]/95 border border-amber-300/40 p-3">
      <p className="text-amber-200 font-black text-sm mb-2">{t('checkHowQ')}</p>
      {choices.map((c, k) => (
        <button key={c.way} disabled={picked !== null} onClick={() => setPicked(k)}
          className={`w-full rounded-xl px-3 py-2 mb-1.5 text-left text-sm font-bold border ${picked === null ? 'bg-white/5 border-white/10 text-white' : c.right ? 'bg-lime-500/20 border-lime-400 text-lime-100' : picked === k ? 'bg-red-500/20 border-red-400 text-red-100' : 'bg-white/5 border-white/10 text-white/50'}`}>
          {picked !== null && (c.right ? '✓ ' : picked === k ? '✗ ' : '')}{t(c.way)}
        </button>
      ))}
      {picked !== null && (
        <>
          <p className="text-white/75 text-xs mt-1">{choices[picked].right ? t('checkHowRight') : t('checkHowWrong')}</p>
          <button onClick={onDone} className="mt-2 w-full py-2.5 rounded-xl bg-sky-300 text-black font-black text-sm">{t('nextMsg')}</button>
        </>
      )}
    </div>
  );
}
