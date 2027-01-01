/**
 * Truth or Dare — "Together": one phone, pass and play (?together=1; the old
 * ?classic=1 links and chat challenges open it too). Part of the one Truth or
 * Dare page (TruthOrDareScreen.tsx): Solo = levels, Together = this wheel,
 * Online = friends rooms (TodFriends.tsx).
 *
 * Jan 2027: the questions come from the same packs as Solo and Online (the
 * prompt bank: Fun + Family, Fun, Friends, Family, Couples 18+), plus the
 * Spicy deck (18+, Together only). The pack picked here is shared with Solo
 * through localStorage `truthdare_pack`; it's picked once on the page (Spicy
 * too), and here it shows as one line with Change.
 * Your own questions and the party best stay as they were.
 */
import { pushClassicBest, useCloudBest } from '../lib/games/round11';
import { perUserKey } from '../lib/perUserKey';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronLeft, Share2, Users, Plus, X, RotateCcw, AlertTriangle, ShieldCheck, Trophy } from 'lucide-react';
import confetti from 'canvas-confetti';
import { useCurrentUser } from '../hooks/useCurrentUser';
import { saveGameScore } from '../lib/gamesStorage';
import { amAdult } from '../lib/truthdare/partyApi';
import { addOwnPrompt, parseOwnPrompts, OWN_MAX_LEN, type OwnPrompts } from '../lib/truthdare/ownPrompts';
import { loadBank } from '../lib/truthdare/loadBank';
import { deckOf, PACK_LABEL, packsFor, savedTogetherPack, saveTogetherPack, type TogetherPack } from '../lib/truthdare/together';
import { TodWheel, type WheelSpin } from '../components/truthdare/TodWheel';
import { flickPower, spinTarget } from '../lib/truthdare/wheelSpin';
import { newScores, scoreTurn, ranking, DOUBLE_AFTER, PARTY_POINTS, WIN_AT, type PartyScores, type TurnResult } from '../lib/truthdare/partyScore';
import { sfx } from '../lib/truthdare/ui';
import type { P } from '../lib/truthdare/bank';

type GameState = 'SETUP' | 'WHEEL' | 'CHOICE' | 'CARD' | 'WINNER';
type CardType = 'TRUTH' | 'DARE';

type Player = {
  id: string;
  name: string;
  color: string;
};

const COLORS = [
  '#ef4444', // red
  '#f97316', // orange
  '#f59e0b', // amber
  '#84cc16', // lime
  '#10b981', // emerald
  '#0ea5e9', // sky
  '#6366f1', // indigo
  '#d946ef', // fuchsia
];

export default function TruthOrDareTogetherScreen() {
  const navigate = useNavigate();
  const currentUser = useCurrentUser();
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(() => {
    return parseInt(localStorage.getItem(perUserKey('truthdare_best')) || '0', 10);
  });
  // Round 11 (GAM-I09): best scores follow the account to any phone.
  useCloudBest('truthdare', perUserKey('truthdare_best'), setBestScore);

  const [gameState, setGameState] = useState<GameState>('SETUP');
  
  const [players, setPlayers] = useState<Player[]>([
    { id: '1', name: 'Player 1', color: COLORS[0] },
    { id: '2', name: 'Player 2', color: COLORS[1] }
  ]);
  const [newPlayerName, setNewPlayerName] = useState('');
  const [selectedPack, setSelectedPackState] = useState<TogetherPack>(savedTogetherPack);
  // Jan 2027: the pack is picked once on the Truth or Dare page; Together shows it and can change it.
  const setSelectedPack = (p: TogetherPack) => { setSelectedPackState(p); saveTogetherPack(p); };
  const [changingPack, setChangingPack] = useState(false);
  // Couples and Spicy are for 18+ accounts (date of birth, the server says).
  const [adult, setAdult] = useState(false);
  useEffect(() => { void amAdult().then((a) => { setAdult(a); if (!a) setSelectedPackState((p) => (p === 'couples' || p === 'spicy' ? 'mixed' : p)); }); }, []);
  // The prompt bank is its own download (shared with Solo and Online).
  const [bank, setBank] = useState<P[] | null>(null);
  const [bankError, setBankError] = useState(false);
  const fetchBank = () => { setBankError(false); loadBank().then(setBank).catch(() => setBankError(true)); };
  useEffect(() => { fetchBank(); }, []);
  const deck = useMemo(() => deckOf(selectedPack, bank), [selectedPack, bank]);
  const needsAdult = selectedPack === 'couples' || selectedPack === 'spicy';
  const deckReady = (selectedPack === 'spicy' || (deck.truths.length > 0 && deck.dares.length > 0)) && (!needsAdult || adult);

  const [showSpicyWarning, setShowSpicyWarning] = useState(false);
  // Jan 2027: the Spicy deck is for accounts that are 18+ by date of birth (same check as the Couples pack).
  const [spicyNotAdult, setSpicyNotAdult] = useState(false);
  // Jan 2027: your own truths and dares, saved on this phone only.
  const ownKey = perUserKey('truthdare_own');
  const [own, setOwn] = useState<OwnPrompts>(() => { try { return parseOwnPrompts(localStorage.getItem(ownKey)); } catch { return { truths: [], dares: [] }; } });
  const [useOwn, setUseOwn] = useState(true);
  const [ownDraft, setOwnDraft] = useState('');
  const [ownKind, setOwnKind] = useState<'truth' | 'dare'>('truth');
  const [ownError, setOwnError] = useState<string | null>(null);
  const saveOwn = (next: OwnPrompts) => { setOwn(next); try { localStorage.setItem(ownKey, JSON.stringify(next)); } catch { /* still works for this game */ } };
  const addOwn = () => {
    const r = addOwnPrompt(own, ownKind, ownDraft);
    if (!r.ok) { setOwnError(r.reason); return; }
    setOwnError(null); setOwnDraft(''); saveOwn(r.list);
  };
  const removeOwn = (kind: 'truths' | 'dares', i: number) => saveOwn({ ...own, [kind]: own[kind].filter((_, j) => j !== i) });

  // Wheel State
  // Jan 2027: a 3D wheel you flick, and scores to play for (lib/truthdare/partyScore.ts).
  const [spin, setSpin] = useState<WheelSpin | null>(null);
  const [restAt, setRestAt] = useState(0); // where the wheel stopped last (it reopens there)
  const spinIdRef = useRef(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [selectedPlayer, setSelectedPlayer] = useState<Player | null>(null);
  const [landed, setLanded] = useState<number | null>(null);
  const [scores, setScores] = useState<PartyScores>(() => newScores(2));
  const [lastTurn, setLastTurn] = useState<{ who: string; gained: number; usedDouble: boolean; earnedDouble: boolean } | null>(null);
  const spinTargetRef = useRef<number>(-1);
  
  // Card State
  const [cardType, setCardType] = useState<CardType>('TRUTH');
  const [currentPrompt, setCurrentPrompt] = useState('');
  const [isFlipped, setIsFlipped] = useState(false);

  // History tracking to avoid repeats
  const [usedTruths, setUsedTruths] = useState<Set<string>>(new Set());
  const [usedDares, setUsedDares] = useState<Set<string>>(new Set());

  const addPlayer = () => {
    if (newPlayerName.trim() && players.length < 8) {
      setPlayers([...players, { 
        id: Math.random().toString(), 
        name: newPlayerName.trim().substring(0, 12),
        color: COLORS[players.length % COLORS.length]
      }]);
      setNewPlayerName('');
    }
  };

  const removePlayer = (id: string) => {
    if (players.length > 2) {
      setPlayers(players.filter(p => p.id !== id));
    }
  };

  const handlePackSelect = (pack: TogetherPack) => {
    if (pack === 'spicy') {
      void amAdult().then((ok) => {
        if (!ok) { setSpicyNotAdult(true); return; }
        setShowSpicyWarning(true);
      });
    } else {
      setSelectedPack(pack);
    }
  };

  const confirmSpicy = () => {
    setSelectedPack('spicy');
    setShowSpicyWarning(false);
    setChangingPack(false);
  };

  const startGame = () => {
    if (players.length >= 2 && deckReady) {
      setUsedTruths(new Set());
      setUsedDares(new Set());
      setScores(newScores(players.length));
      setLastTurn(null); setSelectedPlayer(null); setLanded(null);
      setGameState('WHEEL');
    }
  };

  /** Spin (a tap or a flick of the wheel): the landing name is picked now, the wheel eases out onto it. */
  const spinWheel = (pxPerMs = 0) => {
    if (isSpinning || players.length < 2) return;
    const index = Math.floor(Math.random() * players.length);
    const { turns, ms } = flickPower(pxPerMs);
    const from = restAt;
    spinTargetRef.current = index;
    setIsSpinning(true);
    setSelectedPlayer(null);
    setLanded(null);
    setLastTurn(null);
    sfx.play('dice');
    spinIdRef.current += 1;
    setSpin({ id: spinIdRef.current, to: spinTarget(from, index, players.length, turns, Math.random()), ms });
  };
  const onLanded = (index: number) => {
    const winner = players[index] ?? players[spinTargetRef.current];
    setIsSpinning(false);
    if (spin) setRestAt(spin.to);
    setSpin(null); // done: a wheel shown again later must not replay it
    setLanded(index);
    setSelectedPlayer(winner ?? null);
    sfx.play('star');
    confetti({ origin: { y: 0.55 }, particleCount: 60, spread: 70, colors: [winner?.color ?? '#facc15', '#ffffff', '#facc15'] });
  };

  const drawPrompt = (type: CardType) => {
    const base = type === 'TRUTH' ? deck.truths : deck.dares;
    const mine = useOwn ? (type === 'TRUTH' ? own.truths : own.dares) : [];
    const list = [...base, ...mine.filter((m) => !base.includes(m))];
    const usedSet = type === 'TRUTH' ? usedTruths : usedDares;
    
    // reset if all used
    if (usedSet.size >= list.length) {
      usedSet.clear(); 
    }

    const available = list.filter(item => !usedSet.has(item));
    const selected = available[Math.floor(Math.random() * available.length)];
    
    if (type === 'TRUTH') {
      const newUsed = new Set(usedTruths);
      newUsed.add(selected);
      setUsedTruths(newUsed);
    } else {
      const newUsed = new Set(usedDares);
      newUsed.add(selected);
      setUsedDares(newUsed);
    }

    return selected;
  };

  const selectChoice = (type: CardType) => {
    setCardType(type);
    setCurrentPrompt(drawPrompt(type));
    setGameState('CARD');
    setIsFlipped(false);
    
    setTimeout(() => {
      setIsFlipped(true);
      navigator.vibrate?.([100]);
      if (type === 'TRUTH') {
        confetti({ origin: { y: 0.8 }, particleCount: 50, colors: ['#60a5fa', '#3b82f6', '#93c5fd'] });
      } else {
        confetti({ origin: { y: 0.8 }, particleCount: 50, colors: ['#f87171', '#ef4444', '#fca5a5'] });
      }
    }, 400); // wait for initial render then flip
  };

  /** The turn's result: answered / done scores, chicken out loses a point. Prompts completed still count for the party best. */
  const finishTurn = (result: TurnResult) => {
    setIsFlipped(false);
    const who = selectedPlayer ? players.findIndex((p) => p.id === selectedPlayer.id) : -1;
    const r = who >= 0 ? scoreTurn(scores, who, result) : null;
    if (r) { setScores(r.scores); setLastTurn({ who: selectedPlayer!.name, gained: r.gained, usedDouble: r.usedDouble, earnedDouble: r.earnedDouble }); }
    if (result === 'chicken') sfx.play('mud'); else sfx.play(r?.usedDouble || r?.earnedDouble ? 'six' : 'hop');
    if (result !== 'chicken') {
      const newScore = score + 1;
      setScore(newScore);
      saveGameScore('truthdare', newScore, currentUser?.name || currentUser?.username || 'You', currentUser?.avatar);
      const savedBest = parseInt(localStorage.getItem(perUserKey('truthdare_best')) || '0', 10);
      if (newScore > savedBest) {
        localStorage.setItem(perUserKey('truthdare_best'), newScore.toString());
        pushClassicBest('truthdare', newScore);
        setBestScore(newScore);
      }
    }
    setTimeout(() => {
      setSelectedPlayer(null);
      setLanded(null);
      if (r?.scores.winner !== null && r?.scores.winner !== undefined) {
        sfx.play('win');
        confetti({ particleCount: 160, spread: 100, origin: { y: 0.6 } });
        setGameState('WINNER');
      } else setGameState('WHEEL');
    }, 400);
  };
  const nextTurn = () => finishTurn(cardType === 'TRUTH' ? 'truth' : 'dare');
  const playAgain = () => { setScores(newScores(players.length)); setLastTurn(null); setSelectedPlayer(null); setLanded(null); setGameState('WHEEL'); };

  return (
    <div className="flex flex-col h-full bg-[#0B0F19] text-white font-sans overflow-hidden select-none">
      
      {/* Shared Header */}
      <div className="flex items-center justify-between p-4 relative z-20 shrink-0 border-b border-white/5 bg-black/20">
        <button aria-label="Back" onClick={() => {
          if (gameState === 'WHEEL') setGameState('SETUP');
          else if (gameState === 'CHOICE') setGameState('WHEEL');
          else if (gameState === 'CARD') { setIsFlipped(false); setSelectedPlayer(null); setLanded(null); setGameState('WHEEL'); } // skipped: no points
          else if (gameState === 'WINNER') setGameState('SETUP');
          else if (['classic', 'together'].some((k) => new URLSearchParams(window.location.search).get(k) === '1')) navigate('/games/truthdare', { replace: true });
          else navigate(-1);
        }} className="min-w-11 min-h-11 inline-flex items-center justify-center p-2 -ml-2 text-white/70 hover:text-white transition">
          <ChevronLeft className="w-6 h-6" />
        </button>
        <div className="font-black text-xl tracking-wide flex items-center gap-2">
          <span className="text-blue-400">TRUTH</span> or <span className="text-red-400">DARE</span>
        </div>
        <button aria-label="Share" className="p-2 -mr-2 text-white/70 hover:text-white transition">
          <Share2 className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto w-full relative z-10 flex flex-col no-scrollbar">
        
        {/* === SETUP STATE === */}
        {gameState === 'SETUP' && (
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col px-4 py-6 max-w-lg mx-auto w-full">
            <h2 className="text-xl font-bold mb-4 flex items-center gap-2 text-white/90">
              <Users className="w-5 h-5" /> Add Players ({players.length}/8)
            </h2>
            
            <div className="flex gap-2 mb-6">
              <input
                type="text"
                value={newPlayerName}
                onChange={(e) => setNewPlayerName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addPlayer()}
                className="flex-1 bg-white/10 border border-white/20 rounded-xl px-4 py-3 text-white placeholder:text-white/40 focus:outline-none focus:border-indigo-500 transition-colors"
                placeholder="Enter player name..."
                maxLength={12}
                disabled={players.length >= 8}
              />
              <button aria-label="Add" 
                onClick={addPlayer}
                disabled={!newPlayerName.trim() || players.length >= 8}
                className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:bg-gray-600 text-white rounded-xl px-4 flex items-center justify-center transition-colors"
              >
                <Plus className="w-6 h-6" />
              </button>
            </div>

            <div className="flex flex-wrap gap-2 mb-8">
              {players.map(player => (
                <div key={player.id} className="bg-white/10 border border-white/10 pl-3 pr-2 py-1.5 rounded-full flex items-center gap-2 backdrop-blur-sm">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: player.color }} />
                  <span className="font-bold text-sm">{player.name}</span>
                  <button aria-label="Close" onClick={() => removePlayer(player.id)} className="p-1 hover:bg-white/20 rounded-full transition-colors">
                    <X className="w-3.5 h-3.5 text-white/60" />
                  </button>
                </div>
              ))}
              {players.length < 2 && (
                <div className="text-red-400 text-sm font-medium w-full mt-2 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" /> Need at least 2 players to start
                </div>
              )}
            </div>

            {bestScore > 0 && (
              <div className="flex items-center justify-center gap-1.5 text-amber-400 text-xs font-bold bg-white/5 border border-white/10 rounded-xl py-2 px-3 mb-6">
                <Trophy className="w-3.5 h-3.5 text-amber-400" /> PARTY BEST: {bestScore} prompts completed
              </div>
            )}

            {/* Jan 2027: the pack was picked on the Truth or Dare page; change it here without going back. */}
            <div className="mb-8" data-testid="tod-together-pack">
              <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-2xl px-4 py-3">
                <span className="text-2xl">{PACK_LABEL[selectedPack].emoji}</span>
                <span className="flex-1 min-w-0">
                  <span className="block text-xs text-white/50 font-bold">Questions</span>
                  <span className="block font-black truncate">{PACK_LABEL[selectedPack].label}</span>
                </span>
                <button type="button" onClick={() => setChangingPack((v) => !v)} aria-expanded={changingPack} className="min-h-11 px-4 rounded-xl bg-white/10 text-sm font-bold">
                  {changingPack ? 'Done' : 'Change'}
                </button>
              </div>
              {changingPack && (
                <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Question pack">
                  {packsFor(adult).map((pack) => (
                    <button key={pack} type="button" aria-pressed={selectedPack === pack}
                      onClick={() => { handlePackSelect(pack); if (pack !== 'spicy') setChangingPack(false); }}
                      className={`min-h-11 px-3 rounded-xl border text-sm font-bold ${selectedPack === pack ? 'border-indigo-400 bg-indigo-500/25' : 'border-white/10 bg-white/5'}`}>
                      {PACK_LABEL[pack].emoji} {PACK_LABEL[pack].label}
                    </button>
                  ))}
                </div>
              )}
              <p className="text-xs text-white/50 mt-2">
                {bankError ? (
                  <span className="text-red-300">Couldn't load the questions. <button type="button" onClick={fetchBank} className="underline font-bold">Try again</button></span>
                ) : !bank && selectedPack !== 'spicy' ? 'Loading the questions…' : `${deck.truths.length} truths · ${deck.dares.length} dares`}
              </p>
            </div>

            {/* Jan 2027: write your own truths and dares (saved on this phone only). */}
            <h2 className="text-xl font-bold mb-2 text-white/90">Your own questions</h2>
            <p className="text-xs text-white/50 mb-3">Saved on this phone only. Keep them fun and not explicit.</p>
            <div className="flex gap-2 mb-2" role="group" aria-label="Truth or dare">
              {(['truth', 'dare'] as const).map((k) => (
                <button key={k} type="button" aria-pressed={ownKind === k} onClick={() => setOwnKind(k)}
                  className={`min-h-11 px-4 rounded-xl text-sm font-bold border ${ownKind === k ? (k === 'truth' ? 'bg-blue-500/25 border-blue-400 text-white' : 'bg-red-500/25 border-red-400 text-white') : 'bg-white/5 border-white/10 text-white/60'}`}>
                  {k === 'truth' ? 'Truth' : 'Dare'}
                </button>
              ))}
            </div>
            <div className="flex gap-2 mb-1">
              <input
                type="text"
                value={ownDraft}
                onChange={(e) => { setOwnDraft(e.target.value.slice(0, OWN_MAX_LEN)); setOwnError(null); }}
                onKeyDown={(e) => e.key === 'Enter' && addOwn()}
                className="flex-1 bg-white/10 border border-white/20 rounded-xl px-4 py-3 text-white placeholder:text-white/40 focus:outline-none focus:border-indigo-500"
                placeholder={ownKind === 'truth' ? 'Write a truth question…' : 'Write a dare…'}
                aria-label={ownKind === 'truth' ? 'Your truth question' : 'Your dare'}
              />
              <button type="button" aria-label="Add your question" onClick={addOwn} disabled={!ownDraft.trim()}
                className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-xl px-4 flex items-center justify-center">
                <Plus className="w-6 h-6" />
              </button>
            </div>
            {ownError && <p className="text-xs text-red-300 mb-2" role="alert">{ownError}</p>}
            {(own.truths.length > 0 || own.dares.length > 0) && (
              <div className="mb-3 space-y-1.5">
                {(['truths', 'dares'] as const).flatMap((k) => own[k].map((q, i) => (
                  <div key={`${k}-${i}`} className="flex items-start gap-2 bg-white/5 border border-white/10 rounded-xl px-3 py-2">
                    <span className={`text-[10px] font-black mt-0.5 ${k === 'truths' ? 'text-blue-300' : 'text-red-300'}`}>{k === 'truths' ? 'TRUTH' : 'DARE'}</span>
                    <span className="flex-1 text-sm text-white/90">{q}</span>
                    <button type="button" aria-label="Remove this question" onClick={() => removeOwn(k, i)} className="min-w-8 min-h-8 flex items-center justify-center rounded-full hover:bg-white/10">
                      <X className="w-3.5 h-3.5 text-white/60" />
                    </button>
                  </div>
                )))}
                <label className="flex items-center gap-2 min-h-11 text-sm text-white/80">
                  <input type="checkbox" checked={useOwn} onChange={(e) => setUseOwn(e.target.checked)} className="w-4 h-4" />
                  Mix my questions into the deck
                </label>
              </div>
            )}
            <div className="mb-8" />

            <div className="mt-auto pt-4">
              <button 
                onClick={startGame}
                disabled={players.length < 2 || !deckReady}
                className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white py-4 rounded-xl font-black text-lg disabled:opacity-50 disabled:grayscale transition-all shadow-[0_0_20px_rgba(79,70,229,0.3)] active:scale-95"
              >
                Let's Play!
              </button>
            </div>
          </motion.div>
        )}

        {/* === WHEEL STATE === */}
        {gameState === 'WHEEL' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col flex-1 items-center max-w-lg mx-auto w-full p-4 relative">
            {/* Jan 2027: scores to play for — first to WIN_AT wins. */}
            <div className="w-full flex flex-wrap justify-center gap-1.5 mb-3" data-testid="tod-party-scores">
              {players.map((p, i) => {
                const sc = scores.players[i];
                return (
                  <div key={p.id} className={`flex items-center gap-1.5 rounded-full pl-2 pr-2.5 py-1 border text-xs font-bold ${selectedPlayer?.id === p.id ? 'border-amber-300 bg-amber-400/15' : 'border-white/10 bg-white/5'}`}>
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: p.color }} />
                    <span className="max-w-[80px] truncate">{p.name}</span>
                    <span className="text-amber-200 font-black">{sc?.score ?? 0}</span>
                    {sc && sc.streak >= 2 && <span title="Dares in a row">🔥{sc.streak}</span>}
                    {sc?.double && <span className="text-[10px] font-black text-fuchsia-200 bg-fuchsia-500/30 rounded px-1">2×</span>}
                  </div>
                );
              })}
            </div>
            <p className="text-white/50 text-[11px] mb-1">First to {WIN_AT} wins · truth +{PARTY_POINTS.truth} · dare +{PARTY_POINTS.dare} · chicken {PARTY_POINTS.chicken} · {DOUBLE_AFTER} dares in a row = Double Dare</p>
            {lastTurn && !isSpinning && !selectedPlayer && (
              <motion.p initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="text-sm font-bold text-center mb-1" role="status">
                {lastTurn.who} {lastTurn.gained > 0 ? `+${lastTurn.gained}` : lastTurn.gained < 0 ? `${lastTurn.gained}` : '±0'}
                {lastTurn.usedDouble ? ' · Double Dare!' : ''}{lastTurn.earnedDouble ? ' · 🔥 Double Dare earned: the next dare counts twice' : ''}
              </motion.p>
            )}
            <h2 className="text-2xl font-black mb-2 text-center bg-clip-text text-transparent bg-gradient-to-r from-amber-400 to-orange-500 pb-1">
              {isSpinning ? 'Round and round…' : selectedPlayer ? `${selectedPlayer.name}!` : 'Flick the wheel or tap Spin'}
            </h2>

            <div className="flex-1 flex flex-col items-center justify-center">
              <TodWheel names={players.map((p) => p.name)} colors={players.map((p) => p.color)} spin={spin} onLanded={onLanded}
                onFlick={(v) => spinWheel(v)} canFlick={!isSpinning && !selectedPlayer} winner={landed} startAt={restAt} />
            </div>

            <AnimatePresence>
              {selectedPlayer ? (
                <motion.div
                  initial={{ opacity: 0, y: 50, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  className="w-full mt-4 bg-white/10 backdrop-blur-md border border-white/20 p-5 rounded-3xl flex flex-col items-center shadow-2xl"
                >
                  <div className="text-3xl font-black mb-1" style={{ color: selectedPlayer.color }}>{selectedPlayer.name}'s turn!</div>
                  {scores.players[players.findIndex((p) => p.id === selectedPlayer.id)]?.double && <p className="text-xs font-bold text-fuchsia-200 mb-2">🔥 Double Dare ready: a dare counts {PARTY_POINTS.dare * 2}</p>}
                  <button
                    onClick={() => setGameState('CHOICE')}
                    className="w-full mt-2 bg-white text-black py-4 rounded-xl font-black text-lg active:scale-95 transition-transform"
                  >
                    Truth or Dare?
                  </button>
                </motion.div>
              ) : (
                <motion.button
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  onClick={() => spinWheel(0)}
                  disabled={isSpinning}
                  className="mt-4 px-12 py-5 rounded-full font-black text-2xl text-white shadow-[0_0_30px_rgba(251,191,36,0.35)] border-2 border-amber-300/60 disabled:opacity-50 transition-all active:scale-95 bg-gradient-to-r from-amber-500/30 to-pink-500/30 backdrop-blur-sm"
                >
                  SPIN
                </motion.button>
              )}
            </AnimatePresence>
          </motion.div>
        )}

        {/* === WINNER === */}
        {gameState === 'WINNER' && scores.winner !== null && (
          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col flex-1 items-center justify-center p-6 max-w-sm mx-auto w-full text-center" data-testid="tod-party-winner">
            <div className="text-6xl mb-2">🏆</div>
            <p className="text-white/60 font-bold">First to {WIN_AT}!</p>
            <p className="text-4xl font-black mb-6" style={{ color: players[scores.winner]?.color }}>{players[scores.winner]?.name} wins</p>
            <ol className="w-full space-y-1.5 mb-6 text-left">
              {ranking(scores).map((i, place) => (
                <li key={players[i]?.id ?? i} className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-xl px-3 py-2">
                  <span className="w-5 text-white/50 font-black">{place + 1}</span>
                  <span className="w-3 h-3 rounded-full" style={{ backgroundColor: players[i]?.color }} />
                  <span className="flex-1 font-bold truncate">{players[i]?.name}</span>
                  <span className="text-xs text-white/50">{scores.players[i].dares} dares · best streak {scores.players[i].best}</span>
                  <span className="font-black text-amber-200 w-8 text-right">{scores.players[i].score}</span>
                </li>
              ))}
            </ol>
            <button onClick={playAgain} className="w-full bg-white text-black py-4 rounded-xl font-black text-lg active:scale-95">Play again</button>
            <button onClick={() => setGameState('SETUP')} className="w-full mt-2 py-3 rounded-xl font-bold text-white/70 border border-white/15">Change players or pack</button>
          </motion.div>
        )}

        {/* === CHOICE STATE === */}
        {gameState === 'CHOICE' && selectedPlayer && (
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col flex-1 items-center justify-center p-6 max-w-sm mx-auto w-full">
            <h2 className="text-2xl font-bold mb-2 text-white/80">Decision time for</h2>
            <div className="text-5xl font-black mb-12 text-center" style={{ color: selectedPlayer.color }}>{selectedPlayer.name}</div>

            <div className="flex flex-col gap-6 w-full mt-4">
               <button 
                 onClick={() => selectChoice('TRUTH')}
                 className="group relative w-full rounded-3xl overflow-hidden shadow-[0_10px_40px_rgba(59,130,246,0.3)] transition-transform active:scale-95"
               >
                 <div className="absolute inset-0 bg-gradient-to-br from-blue-400 to-indigo-600" />
                 <div className="relative p-8 flex items-center justify-between">
                   <div className="text-5xl drop-shadow-md group-hover:scale-110 transition-transform">🤔</div>
                   <div className="text-4xl font-black tracking-widest mr-4">TRUTH</div>
                 </div>
               </button>

               <div className="text-center font-black text-white/30 text-xl w-full">OR</div>

               <button 
                 onClick={() => selectChoice('DARE')}
                 className="group relative w-full rounded-3xl overflow-hidden shadow-[0_10px_40px_rgba(239,68,68,0.3)] transition-transform active:scale-95"
               >
                 <div className="absolute inset-0 bg-gradient-to-br from-red-500 to-orange-500" />
                 <div className="relative p-8 flex items-center justify-between flex-row-reverse">
                   <div className="text-5xl drop-shadow-md group-hover:scale-110 transition-transform">💪</div>
                   <div className="text-4xl font-black tracking-widest ml-4 drop-shadow-md">DARE</div>
                 </div>
               </button>
            </div>
          </motion.div>
        )}

        {/* === CARD DISPLAY STATE === */}
        {gameState === 'CARD' && selectedPlayer && (
          <div className="flex flex-col flex-1 items-center justify-center p-6 max-w-sm mx-auto w-full [perspective:1000px]">
            <motion.div 
               className="w-full aspect-[3/4] relative [transform-style:preserve-3d]"
               animate={{ rotateY: isFlipped ? 180 : 0 }}
               transition={{ duration: 0.6, type: "spring", stiffness: 260, damping: 20 }}
            >
              {/* Card Front (hidden later) */}
              <div className="absolute inset-0 [backface-visibility:hidden] bg-gradient-to-br from-gray-800 to-gray-900 rounded-3xl border-4 border-white/10 flex items-center justify-center shadow-2xl">
                 <div className="text-white/30 text-8xl font-black font-serif">?</div>
              </div>

              {/* Card Back (Revealed side) */}
              <div className="absolute inset-0 [backface-visibility:hidden] rounded-3xl shadow-2xl overflow-hidden flex flex-col [transform:rotateY(180deg)]">
                 <div className={`absolute inset-0 bg-gradient-to-b ${cardType === 'TRUTH' ? 'from-blue-600 to-indigo-900' : 'from-red-600 to-orange-900'}`} />
                 
                 {/* Card Content */}
                 <div className="relative z-10 flex flex-col h-full p-8 text-center">
                    <div className="text-xl font-bold uppercase tracking-widest mb-4 opacity-80 pt-2 border-b border-white/20 pb-4">
                      {cardType}
                    </div>
                    
                    <div className="flex-1 flex flex-col items-center justify-center min-h-[200px]">
                      <div className="text-6xl mb-6 drop-shadow-lg">{cardType === 'TRUTH' ? '🤔' : '💪'}</div>
                      <h3 className="text-2xl sm:text-3xl font-black leading-tight drop-shadow-md">{currentPrompt}</h3>
                    </div>
                    
                    <div className="mt-8 font-bold opacity-60 flex items-center justify-center gap-2">
                       For <span style={{ color: selectedPlayer.color }} className="px-2 py-0.5 bg-black/30 rounded-md filter drop-shadow-sm">{selectedPlayer.name}</span>
                    </div>
                 </div>
              </div>
            </motion.div>

            <AnimatePresence>
              {isFlipped && (
                <motion.div 
                  initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}
                  className="w-full mt-10 space-y-3"
                >
                  <button 
                    onClick={nextTurn}
                    className="w-full bg-white text-black py-4 rounded-xl font-black text-lg active:scale-95 transition-transform shadow-[0_0_20px_rgba(255,255,255,0.2)]"
                  >
                    {cardType === 'TRUTH' ? `Answered ✓  +${PARTY_POINTS.truth}` : `Dare done ✓  +${PARTY_POINTS.dare * (scores.players[players.findIndex((p) => p.id === selectedPlayer.id)]?.double ? 2 : 1)}`}
                  </button>
                  {(
                    <button 
                      onClick={() => finishTurn('chicken')}
                      className="w-full bg-transparent border border-white/20 text-white/70 hover:bg-white/10 hover:text-white py-4 rounded-xl font-bold text-lg active:scale-95 transition-colors"
                    >
                      Chicken out 🐔  {PARTY_POINTS.chicken}
                    </button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

      </div>

      {/* Jan 2027: Spicy is 18+ by date of birth. */}
      <AnimatePresence>
        {spicyNotAdult && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-gray-900 border border-white/10 w-full max-w-sm rounded-3xl p-6 flex flex-col items-center text-center" role="dialog" aria-label="Spicy deck is 18+">
              <div className="text-3xl mb-3" aria-hidden="true">🌶️</div>
              <h2 className="text-xl font-black mb-2 text-white">Spicy is 18+</h2>
              <p className="text-white/70 mb-6 text-sm">The Spicy deck is for accounts that are 18 or over. Add your date of birth in your profile to use it.</p>
              <button type="button" onClick={() => setSpicyNotAdult(false)} className="w-full bg-white/10 hover:bg-white/20 text-white py-3.5 rounded-xl font-bold">OK</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Spicy Warning Modal */}
      <AnimatePresence>
        {showSpicyWarning && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, y: 20 }}
              className="bg-gray-900 border border-red-500/30 w-full max-w-sm rounded-3xl p-6 flex flex-col items-center text-center shadow-[0_0_50px_rgba(2ef4444,0.2)]"
            >
              <div className="w-16 h-16 bg-red-500/20 rounded-full flex items-center justify-center text-3xl mb-4">
                🌶️
              </div>
              <h2 className="text-2xl font-black mb-2 text-white">Spicy Deck</h2>
              <p className="text-white/70 mb-8">This deck contains mature content intended for adult audiences. Are you sure you want to proceed?</p>
              
              <div className="w-full space-y-3">
                <button 
                  onClick={confirmSpicy}
                  className="w-full bg-red-600 hover:bg-red-500 text-white py-3.5 rounded-xl font-bold flex items-center justify-center gap-2 active:scale-95 transition-all shadow-[0_0_15px_rgba(220,38,38,0.4)]"
                >
                  <ShieldCheck className="w-5 h-5" /> I'm 18+, let's go
                </button>
                <button 
                  onClick={() => setShowSpicyWarning(false)}
                  className="w-full bg-white/10 hover:bg-white/20 text-white py-3.5 rounded-xl font-bold active:scale-95 transition-all"
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
