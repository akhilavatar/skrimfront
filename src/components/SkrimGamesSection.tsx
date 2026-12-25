import { CreatorGamesShelf } from './creatorGames/CreatorGamesShelf';
import React, { useState, useEffect } from 'react';
import { WelcomeCard } from './WelcomeCard';
import { useNavigate } from 'react-router-dom';
import { Gamepad2, Trophy, Clock, X, Star, ChevronRight, Users, Play } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { getCoins } from '../lib/coinsWallet';
import { getMyBests, RealScoreGameType, CLIENT_GAME_ID_TO_REAL_TYPE as CLIENT_ID_TO_REAL_GAME_TYPE } from '../lib/gamesApi';
import * as bubbleProgress from '../lib/bubbleShooter/progress';
import * as snakeProgress from '../lib/snake/progress';
import * as lagoriProgress from '../lib/lagori/progress';
import * as kanchaProgress from '../lib/kancha/progress';
import * as gilliProgress from '../lib/gilli/progress';
import * as wordchainProgress from '../lib/wordchain/progress';
import * as snlProgress from '../lib/snl/progress';
import * as ludoProgress from '../lib/ludo/progress';
import * as tttProgress from '../lib/ttt/progress';
import * as quizProgress from '../lib/quiz/progress';
import * as emojiProgress from '../lib/emoji/progress';
import * as bluffProgress from '../lib/bluff/progress';
import * as todProgress from '../lib/truthdare/progress';
import type { Progress } from '../lib/levelProgress';
import { quickPlayPath, rememberLastGame, lastGame, pickQuickGame, FRIEND_GAMES } from '../lib/games/round11';

/**
 * Level games show "Level N · ★ stars" instead of a best score (one level's
 * score means little). N = the level you're on now. Never the total.
 */
const LEVEL_GAMES: Record<string, { cachedProgress: () => Progress; loadProgress: () => Promise<Progress> }> = {
  bubbleshooter: bubbleProgress, snake: snakeProgress, lagori: lagoriProgress, kancha: kanchaProgress, gilli: gilliProgress, wordchain: wordchainProgress, snakesladders: snlProgress, ludo: ludoProgress, tictactoe: tttProgress, quiz: quizProgress, emoji: emojiProgress, bluffquiz: bluffProgress, truthdare: todProgress,
};

/** Gilli Danda card art: a village ground, the danda swinging, the gilli flying off its pit along a dotted path, distance stakes. */
function GilliArt({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 150" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="gd-sky" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#7dd3fc" /><stop offset="1" stopColor="#e0f2fe" /></linearGradient>
        <linearGradient id="gd-mud" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#b07a45" /><stop offset="1" stopColor="#7c4a22" /></linearGradient>
        <linearGradient id="gd-dw" x1="0" x2="1"><stop offset="0" stopColor="#78350f" /><stop offset="0.5" stopColor="#d97706" /><stop offset="1" stopColor="#92400e" /></linearGradient>
        <linearGradient id="gd-gw" x1="0" x2="1"><stop offset="0" stopColor="#a16207" /><stop offset="0.5" stopColor="#fcd34d" /><stop offset="1" stopColor="#a16207" /></linearGradient>
        <radialGradient id="gd-sh" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#000" stopOpacity="0.35" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
      </defs>
      <rect x="0" y="0" width="220" height="80" fill="url(#gd-sky)" />
      <rect x="0" y="80" width="220" height="70" fill="url(#gd-mud)" />
      <circle cx="186" cy="26" r="13" fill="#fde68a" opacity="0.9" />
      <g fill="#3f6212" opacity="0.75"><ellipse cx="150" cy="78" rx="14" ry="10" /><ellipse cx="170" cy="76" rx="12" ry="11" /><ellipse cx="200" cy="79" rx="13" ry="9" /></g>
      <g fill="#fef3c7"><rect x="120" y="82" width="2" height="12" /><rect x="160" y="82" width="2" height="12" /><rect x="200" y="82" width="2" height="12" /></g>
      <ellipse cx="46" cy="118" rx="17" ry="4" fill="#2a1409" />
      <path d="M58 110 Q115 10 190 92" stroke="#fff" strokeWidth="2.6" strokeDasharray="1 7" strokeLinecap="round" fill="none" opacity="0.95" />
      <g opacity="0.5" stroke="#fff" strokeWidth="2" strokeLinecap="round" fill="none"><path d="M20 70 Q40 58 62 66" /><path d="M16 82 Q38 70 60 78" /></g>
      <g transform="rotate(-28 40 102)"><rect x="6" y="97" width="78" height="8" rx="4" fill="url(#gd-dw)" /><rect x="6" y="97" width="18" height="8" rx="4" fill="#451a03" opacity="0.55" /></g>
      <ellipse cx="104" cy="112" rx="10" ry="3" fill="url(#gd-sh)" />
      <g transform="rotate(-35 104 46)"><path d="M86 46 L94 41 L114 41 L122 46 L114 51 L94 51 Z" fill="url(#gd-gw)" stroke="#78350f" strokeWidth="1" /></g>
      <g stroke="#fff" strokeWidth="1.6" strokeLinecap="round" opacity="0.8"><path d="M80 58 L70 64" /><path d="M84 64 L76 70" /></g>
    </svg>
  );
}

/** Word Chain card art: glossy 3D letter blocks linked into a chain (W-O-R-D → D-A-Y), a glowing link and a burning fuse. */
function WordChainArt({ className = '' }: { className?: string }) {
  const block = (x: number, y: number, ch: string, c: string, d: string, rot = 0) => (
    <g key={x + ch + y} transform={`rotate(${rot} ${x + 13} ${y + 13})`}>
      <rect x={x + 2} y={y + 4} width="26" height="26" rx="5" fill="#000" opacity="0.28" />
      <rect x={x} y={y} width="26" height="26" rx="5" fill={c} />
      <path d={`M${x} ${y + 21} h26 v0 a5 5 0 0 1 -5 5 h-16 a5 5 0 0 1 -5 -5 z`} fill={d} />
      <rect x={x + 3} y={y + 2} width="20" height="4" rx="2" fill="#fff" opacity="0.3" />
      <text x={x + 13} y={y + 18.5} textAnchor="middle" fontFamily="system-ui, sans-serif" fontWeight="900" fontSize="15" fill="#fff">{ch}</text>
    </g>
  );
  return (
    <svg viewBox="0 0 220 150" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="wc-bg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#0f766e" /><stop offset="1" stopColor="#042f2e" /></linearGradient>
        <radialGradient id="wc-sp" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#fde047" /><stop offset="0.4" stopColor="#fb923c" /><stop offset="1" stopColor="#fb923c" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="220" height="150" fill="url(#wc-bg)" />
      <g fill="#fff" opacity="0.5"><circle cx="20" cy="18" r="1" /><circle cx="60" cy="10" r="1.2" /><circle cx="150" cy="14" r="1" /><circle cx="200" cy="30" r="1.3" /><circle cx="110" cy="8" r="0.9" /></g>
      <path d="M18 30 Q60 20 100 30 T150 28" stroke="#d6d3d1" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path d="M150 28 Q175 26 202 32" stroke="#1c1917" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <circle cx="150" cy="28" r="9" fill="url(#wc-sp)" />
      <g fill="#fde047"><circle cx="156" cy="20" r="1.3" /><circle cx="160" cy="27" r="1" /><circle cx="145" cy="19" r="1" /></g>
      {[['W', 22], ['O', 51], ['R', 80], ['D', 109]].map(([ch, x], i) => block(x as number, 52 + (i % 2) * 2, ch as string, ['#f59e0b', '#ef4444', '#f97316', '#eab308'][i], ['#b45309', '#b91c1c', '#c2410c', '#a16207'][i], i % 2 ? 3 : -3))}
      <path d="M122 82 Q130 95 128 104" stroke="#fde047" strokeWidth="3" fill="none" strokeLinecap="round" strokeDasharray="1 5" />
      {[['D', 115], ['A', 144], ['Y', 173]].map(([ch, x], i) => block(x as number, 104 - (i % 2) * 2, ch as string, ['#38bdf8', '#6366f1', '#0ea5e9'][i], ['#0369a1', '#4338ca', '#0369a1'][i], i % 2 ? -3 : 3))}
      <circle cx="128" cy="85" r="5" fill="#fde047" opacity="0.35" />
    </svg>
  );
}

/** Snakes & Ladders card art: a tilted board in perspective with a striped snake, a wooden ladder, pawns and a die. */
function SnakesLaddersArt({ className = '' }: { className?: string }) {
  const cells = [];
  for (let r = 0; r < 6; r++) for (let c = 0; c < 8; c++) cells.push(<rect key={`${r}-${c}`} x={c * 25} y={r * 25} width="25" height="25" fill={(r + c) % 3 === 0 ? '#fde68a' : (r + c) % 2 ? '#bbf7d0' : '#fef3c7'} />);
  return (
    <svg viewBox="0 0 220 150" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="sl-bg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#14532d" /><stop offset="1" stopColor="#4d7c0f" /></linearGradient>
        <pattern id="sl-st" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="#16a34a" /><circle cx="5" cy="5" r="2.6" fill="#86efac" opacity="0.6" /></pattern>
      </defs>
      <rect width="220" height="150" fill="url(#sl-bg)" />
      <g transform="translate(18 28) skewX(-14) scale(1 0.78)">
        <rect x="-5" y="-5" width="210" height="160" rx="8" fill="#78350f" />
        {cells}
        <g stroke="#b45309" strokeWidth="4" strokeLinecap="round"><line x1="140" y1="140" x2="175" y2="20" /><line x1="156" y1="144" x2="191" y2="24" /></g>
        <g stroke="#f59e0b" strokeWidth="3">{[0, 1, 2, 3, 4, 5, 6].map((i) => <line key={i} x1={143 + i * 4.9} y1={130 - i * 17} x2={159 + i * 4.9} y2={134 - i * 17} />)}</g>
      </g>
      <path d="M44 42 C 80 50, 40 80, 78 92 S 70 128, 108 132" stroke="#14532d" strokeWidth="13" fill="none" strokeLinecap="round" opacity="0.35" transform="translate(3 4)" />
      <path d="M44 42 C 80 50, 40 80, 78 92 S 70 128, 108 132" stroke="url(#sl-st)" strokeWidth="12" fill="none" strokeLinecap="round" />
      <ellipse cx="42" cy="40" rx="11" ry="8" fill="#16a34a" />
      <circle cx="38" cy="37" r="2.6" fill="#fff" /><circle cx="46" cy="37" r="2.6" fill="#fff" /><circle cx="38.5" cy="37.5" r="1.2" fill="#111" /><circle cx="46.5" cy="37.5" r="1.2" fill="#111" />
      <path d="M42 47 l0 7 m0 0 l-2 3 m2 -3 l2 3" stroke="#dc2626" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <g><ellipse cx="128" cy="78" rx="7" ry="3" fill="#000" opacity="0.3" /><path d="M122 77 L128 58 L134 77 Z" fill="#ef4444" /><circle cx="128" cy="56" r="5" fill="#ef4444" /></g>
      <g><ellipse cx="98" cy="62" rx="6" ry="2.6" fill="#000" opacity="0.3" /><path d="M93 61 L98 45 L103 61 Z" fill="#3b82f6" /><circle cx="98" cy="43" r="4.2" fill="#3b82f6" /></g>
      <g transform="translate(176 92) rotate(-14)"><rect width="26" height="26" rx="5" fill="#fafafa" stroke="#d4d4d8" /><circle cx="7" cy="7" r="2.4" /><circle cx="19" cy="7" r="2.4" /><circle cx="13" cy="13" r="2.4" /><circle cx="7" cy="19" r="2.4" /><circle cx="19" cy="19" r="2.4" /></g>
    </svg>
  );
}

/** Tic Tac Toe card art: a neon grid on dark glass, glowing ⚡ crosses and 💜 rings, and a golden laser through the winning line. */
function TicTacToeArt({ className = '' }: { className?: string }) {
  const X = (x: number, y: number) => <g stroke="#22d3ee" strokeWidth="6" strokeLinecap="round" filter="url(#tt-glow)"><path d={`M${x - 11} ${y - 11} L${x + 11} ${y + 11} M${x + 11} ${y - 11} L${x - 11} ${y + 11}`} /></g>;
  const O = (x: number, y: number) => <circle cx={x} cy={y} r="12" fill="none" stroke="#c084fc" strokeWidth="6" filter="url(#tt-glow)" />;
  return (
    <svg viewBox="0 0 220 150" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="tt-bg" cx=".5" cy=".45" r=".8"><stop offset="0" stopColor="#1e3a8a" /><stop offset="1" stopColor="#070b14" /></radialGradient>
        <filter id="tt-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
      </defs>
      <rect width="220" height="150" fill="url(#tt-bg)" />
      {Array.from({ length: 24 }, (_, i) => <circle key={i} cx={(i * 53) % 220} cy={(i * 37) % 150} r={i % 3 ? 0.8 : 1.4} fill="#fff" opacity=".5" />)}
      <g stroke="#38bdf8" strokeWidth="3" strokeLinecap="round" filter="url(#tt-glow)" opacity=".85">
        <path d="M88 32 V128 M132 32 V128 M64 56 H156 M64 100 H156" />
      </g>
      {X(76, 44)}{O(110, 44)}{X(144, 44)}
      {O(76, 78)}{X(110, 78)}
      {O(144, 112)}{X(76, 112)}
      <path d="M144 44 L76 112" stroke="#fef08a" strokeWidth="5" strokeLinecap="round" filter="url(#tt-glow)" opacity=".95" />
      <circle cx="144" cy="44" r="5" fill="#fde047" filter="url(#tt-glow)" />
    </svg>
  );
}

/** Quiz Battle card art: a game-show stage — glowing podiums, spotlights, a big "?" screen and A–D answer tiles. */
function QuizArt({ className = '' }: { className?: string }) {
  const pod = (x: number, c: string, face: string, h: number) => (
    <g>
      <ellipse cx={x} cy={128} rx="17" ry="4" fill="rgba(0,0,0,.45)" />
      <rect x={x - 14} y={128 - h} width="28" height={h} rx="5" fill="#1b1830" stroke={c} strokeWidth="2" />
      <rect x={x - 15} y={126 - h} width="30" height="4" rx="2" fill={c} filter="url(#qz-glow)" />
      <text x={x} y={120 - h} fontSize="17" textAnchor="middle">{face}</text>
    </g>
  );
  return (
    <svg viewBox="0 0 220 150" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="qz-bg" cx=".5" cy=".2" r=".9"><stop offset="0" stopColor="#5b21b6" /><stop offset="1" stopColor="#0a0714" /></radialGradient>
        <linearGradient id="qz-beam" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".35" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
        <filter id="qz-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
      </defs>
      <rect width="220" height="150" fill="url(#qz-bg)" />
      <path d="M40 0 L70 0 L120 132 L60 132 Z" fill="url(#qz-beam)" />
      <path d="M150 0 L180 0 L170 132 L110 132 Z" fill="url(#qz-beam)" />
      <rect x="74" y="12" width="72" height="44" rx="6" fill="#1e1b4b" stroke="#c084fc" strokeWidth="2" filter="url(#qz-glow)" />
      <text x="110" y="47" fontSize="34" fontWeight="900" fill="#f0abfc" textAnchor="middle" filter="url(#qz-glow)">?</text>
      {[['A', 18, 62], ['B', 166, 62], ['C', 18, 84], ['D', 166, 84]].map(([l, x, y]) => (
        <g key={l as string}><rect x={x as number} y={y as number} width="36" height="16" rx="8" fill={l === 'B' ? '#22c55e' : 'rgba(255,255,255,.12)'} stroke="#fff" strokeOpacity=".3" /><text x={(x as number) + 18} y={(y as number) + 12} fontSize="10" fontWeight="900" fill="#fff" textAnchor="middle">{l as string}</text></g>
      ))}
      <ellipse cx="110" cy="132" rx="100" ry="10" fill="#7c3aed" opacity=".35" filter="url(#qz-glow)" />
      {pod(66, '#c084fc', '🤖', 26)}{pod(110, '#22d3ee', '😎', 36)}{pod(154, '#fb923c', '🦉', 22)}
      {Array.from({ length: 14 }, (_, i) => <rect key={i} x={(i * 41) % 220} y={(i * 23) % 70} width="3" height="6" rx="1" fill={['#f43f5e', '#facc15', '#22d3ee', '#a3e635'][i % 4]} transform={`rotate(${i * 37} ${(i * 41) % 220} ${(i * 23) % 70})`} />)}
    </svg>
  );
}

/** Emoji Guess card art: a glowing puzzle screen with an emoji clue, answer slots half filled and letter tiles below. */
function EmojiArt({ className = '' }: { className?: string }) {
  const slots = ['N', 'A', 'A', '', 'U'];
  const tiles = ['T', 'K', 'U', 'R', 'S', 'A'];
  return (
    <svg viewBox="0 0 220 150" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="em-bg" cx=".5" cy=".15" r=".95"><stop offset="0" stopColor="#be185d" /><stop offset=".55" stopColor="#7c2d12" /><stop offset="1" stopColor="#120a0c" /></radialGradient>
        <filter id="em-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        <linearGradient id="em-tile" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#fde68a" /><stop offset="1" stopColor="#f59e0b" /></linearGradient>
      </defs>
      <rect width="220" height="150" fill="url(#em-bg)" />
      {Array.from({ length: 9 }, (_, i) => <text key={i} x={(i * 53) % 220} y={14 + ((i * 29) % 60)} fontSize="11" opacity=".35" transform={`rotate(${i * 23 - 40} ${(i * 53) % 220} ${14 + ((i * 29) % 60)})`}>{['🎬', '🍿', '🎵', '🌶️', '⭐', '🏏', '🍛', '🎉', '💡'][i]}</text>)}
      <rect x="44" y="10" width="132" height="50" rx="10" fill="#1c0d14" stroke="#fbbf24" strokeWidth="2" filter="url(#em-glow)" />
      <text x="110" y="45" fontSize="26" textAnchor="middle">🕺🕺👢🔥</text>
      {slots.map((c, i) => (
        <g key={i}><rect x={58 + i * 21} y="68" width="18" height="22" rx="4" fill={c ? '#fff' : 'rgba(255,255,255,.14)'} stroke="#fff" strokeOpacity=".35" />
          <text x={67 + i * 21} y="84" fontSize="12" fontWeight="900" fill="#111" textAnchor="middle">{c}</text></g>
      ))}
      {tiles.map((c, i) => (
        <g key={i}><rect x={42 + i * 23} y="100" width="20" height="22" rx="5" fill="url(#em-tile)" stroke="#92400e" strokeWidth="1.5" />
          <text x={52 + i * 23} y="116" fontSize="12" fontWeight="900" fill="#111" textAnchor="middle">{c}</text></g>
      ))}
      <text x="190" y="140" fontSize="18" filter="url(#em-glow)">💡</text>
      <text x="14" y="140" fontSize="16">🤔</text>
    </svg>
  );
}

/** Bluff Quiz card art: a felt card table under a lamp, four answer cards fanned out — one glowing green (the truth), one stamped with a devil (a bluff). */
function BluffArt({ className = '' }: { className?: string }) {
  const cards = [{ t: 'Joey', x: 38, r: -14, c: '#f8fafc' }, { t: 'Kit', x: 78, r: -5, c: '#fde68a' }, { t: 'Pouch', x: 120, r: 5, c: '#22c55e' }, { t: 'Cub', x: 160, r: 14, c: '#f8fafc' }];
  return (
    <svg viewBox="0 0 220 150" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="bq-bg" cx=".5" cy=".1" r=".9"><stop offset="0" stopColor="#fbbf24" stopOpacity=".55" /><stop offset=".35" stopColor="#14532d" /><stop offset="1" stopColor="#04110a" /></radialGradient>
        <radialGradient id="bq-felt" cx=".5" cy=".4" r=".7"><stop offset="0" stopColor="#15803d" /><stop offset="1" stopColor="#052e16" /></radialGradient>
        <filter id="bq-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.5" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
      </defs>
      <rect width="220" height="150" fill="url(#bq-bg)" />
      <ellipse cx="110" cy="112" rx="104" ry="40" fill="#6b2f12" />
      <ellipse cx="110" cy="108" rx="96" ry="34" fill="url(#bq-felt)" />
      <path d="M96 0 L124 0 L132 14 L88 14 Z" fill="#1f2937" /><circle cx="110" cy="16" r="4" fill="#fff7d6" filter="url(#bq-glow)" />
      {cards.map((c, i) => (
        <g key={i} transform={`rotate(${c.r} ${c.x + 11} 110)`}>
          <rect x={c.x} y="62" width="26" height="38" rx="3" fill={c.c} stroke="#0f172a" strokeWidth="1.5" filter={i === 2 ? 'url(#bq-glow)' : undefined} />
          <text x={c.x + 13} y="84" fontSize="7" fontWeight="900" fill={i === 2 ? '#fff' : '#111827'} textAnchor="middle">{c.t}</text>
          {i === 1 && <text x={c.x + 13} y="96" fontSize="8" textAnchor="middle">😈</text>}
          {i === 2 && <text x={c.x + 13} y="96" fontSize="7" textAnchor="middle">✅</text>}
        </g>
      ))}
      <text x="18" y="40" fontSize="18">🤠</text><text x="186" y="40" fontSize="18">🧐</text><text x="100" y="146" fontSize="16">😎</text>
      <text x="58" y="34" fontSize="11" fontWeight="900" fill="#fde68a" filter="url(#bq-glow)">WHICH ONE IS TRUE?</text>
    </svg>
  );
}

/** Truth or Dare card art: a glass bottle spinning on a patterned rug under fairy lights, a blue TRUTH bubble and an orange DARE flame on either side. */
function TodArt({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 150" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="td-bg" cx=".5" cy=".3" r=".9"><stop offset="0" stopColor="#6d28d9" /><stop offset=".55" stopColor="#3b0764" /><stop offset="1" stopColor="#140a14" /></radialGradient>
        <linearGradient id="td-glass" x1="0" x2="1"><stop offset="0" stopColor="#4ade80" /><stop offset=".5" stopColor="#15803d" /><stop offset="1" stopColor="#14532d" /></linearGradient>
        <filter id="td-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.4" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
      </defs>
      <rect width="220" height="150" fill="url(#td-bg)" />
      <path d="M0 18 Q55 34 110 20 T220 22" stroke="#fde68a" strokeOpacity=".4" fill="none" />
      {Array.from({ length: 11 }, (_, i) => <circle key={i} cx={10 + i * 20} cy={22 + Math.sin(i) * 6} r="2.6" fill={['#f472b6', '#facc15', '#22d3ee', '#4ade80'][i % 4]} filter="url(#td-glow)" />)}
      <ellipse cx="110" cy="112" rx="88" ry="28" fill="#7c2d12" />
      <ellipse cx="110" cy="112" rx="70" ry="21" fill="#a855f7" opacity=".7" />
      <ellipse cx="110" cy="112" rx="48" ry="14" fill="#fde68a" opacity=".55" />
      <g transform="rotate(-28 110 104)">
        <rect x="84" y="96" width="44" height="17" rx="8" fill="url(#td-glass)" stroke="#bbf7d0" strokeWidth="1" />
        <path d="M128 99 L142 102 L142 107 L128 110 Z" fill="#16a34a" /><rect x="142" y="101.5" width="6" height="6" rx="1.5" fill="#facc15" />
        <rect x="96" y="99" width="16" height="11" rx="2" fill="#fef3c7" />
      </g>
      <path d="M70 100 A42 14 0 0 1 150 96" stroke="#fff" strokeOpacity=".5" strokeDasharray="3 4" fill="none" />
      <g filter="url(#td-glow)"><rect x="12" y="44" width="62" height="28" rx="12" fill="#0ea5e9" /><text x="43" y="63" fontSize="12" fontWeight="900" fill="#fff" textAnchor="middle">💬 TRUTH</text></g>
      <g filter="url(#td-glow)"><rect x="146" y="44" width="62" height="28" rx="12" fill="#f97316" /><text x="177" y="63" fontSize="12" fontWeight="900" fill="#fff" textAnchor="middle">🔥 DARE</text></g>
      <text x="22" y="140" fontSize="16">😜</text><text x="186" y="140" fontSize="16">🤪</text>
    </svg>
  );
}

/** Ludo card art: a tilted board with the four coloured yards, the home centre, glossy pawns and a die mid-roll. */
function LudoArt({ className = '' }: { className?: string }) {
  const yard = (x: number, y: number, c: string) => (
    <g>
      <rect x={x} y={y} width="36" height="36" rx="5" fill={c} />
      <rect x={x + 6} y={y + 6} width="24" height="24" rx="5" fill="#fff" />
      {[[13, 13], [23, 13], [13, 23], [23, 23]].map(([a, b], i) => <circle key={i} cx={x + a} cy={y + b} r="3.4" fill={c} opacity=".45" />)}
    </g>
  );
  const pawn = (x: number, y: number, c: string, d: string) => (
    <g>
      <ellipse cx={x} cy={y + 9} rx="7" ry="2.6" fill="rgba(0,0,0,.3)" />
      <path d={`M${x - 6} ${y + 8} Q${x} ${y + 11} ${x + 6} ${y + 8} L${x + 2.5} ${y - 2} L${x - 2.5} ${y - 2} Z`} fill={d} />
      <circle cx={x} cy={y - 4} r="5" fill={c} stroke="#fff" strokeWidth="1.2" />
      <circle cx={x - 1.6} cy={y - 5.6} r="1.4" fill="#fff" opacity=".8" />
    </g>
  );
  return (
    <svg viewBox="0 0 220 150" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="ld-bg" cx=".5" cy=".4" r=".8"><stop offset="0" stopColor="#fbbf24" /><stop offset="1" stopColor="#9a3412" /></radialGradient>
      </defs>
      <rect width="220" height="150" fill="url(#ld-bg)" />
      <g transform="translate(110 78) scale(1 .62) rotate(45) translate(-45 -45)">
        <rect x="-4" y="-4" width="98" height="98" rx="8" fill="#7c2d12" />
        <rect x="0" y="0" width="90" height="90" fill="#fffdf7" />
        {yard(0, 0, '#22c55e')}{yard(54, 0, '#facc15')}{yard(54, 54, '#3b82f6')}{yard(0, 54, '#ef4444')}
        <path d="M36 36 L54 36 L45 45 Z" fill="#facc15" /><path d="M54 36 L54 54 L45 45 Z" fill="#3b82f6" /><path d="M54 54 L36 54 L45 45 Z" fill="#ef4444" /><path d="M36 54 L36 36 L45 45 Z" fill="#22c55e" />
        {[0, 1, 2, 3, 4, 5].map((i) => <g key={i}><rect x="36" y={i * 6} width="6" height="6" fill="none" stroke="#cbd5e1" strokeWidth=".6" /><rect x="48" y={i * 6} width="6" height="6" fill="none" stroke="#cbd5e1" strokeWidth=".6" /><rect x="42" y={i * 6} width="6" height="6" fill={i ? '#facc15' : 'none'} stroke="#cbd5e1" strokeWidth=".6" /></g>)}
      </g>
      {pawn(70, 92, '#ef4444', '#991b1b')}{pawn(150, 62, '#3b82f6', '#1e3a8a')}{pawn(104, 50, '#facc15', '#a16207')}{pawn(126, 104, '#22c55e', '#166534')}
      <g transform="translate(168 104) rotate(-18)">
        <rect x="-13" y="-13" width="26" height="26" rx="6" fill="#fff" stroke="#e5e7eb" strokeWidth="1.5" />
        {[[-6, -6], [6, -6], [-6, 0], [6, 0], [-6, 6], [6, 6]].map(([a, b], i) => <circle key={i} cx={a} cy={b} r="2.3" fill="#111" />)}
      </g>
      <text x="38" y="30" fontSize="16" fontWeight="900" fill="#fff" opacity=".9">6!</text>
    </svg>
  );
}

/** Kancha card art: glass golis with coloured swirls in a circle scratched in the mud, the blue striker and its aim dots. */
function KanchaArt({ className = '' }: { className?: string }) {
  const golis: [number, number, string][] = [[88, 56, '#ef4444'], [116, 50, '#22c55e'], [140, 62, '#f59e0b'], [104, 76, '#a855f7'], [132, 82, '#ec4899'], [160, 46, '#14b8a6'], [190, 102, '#3b82f6']];
  return (
    <svg viewBox="0 0 220 150" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="kg-gl" cx="0.35" cy="0.3" r="0.75"><stop offset="0" stopColor="#ffffff" stopOpacity="0.95" /><stop offset="0.25" stopColor="#e0f2fe" stopOpacity="0.55" /><stop offset="1" stopColor="#bae6fd" stopOpacity="0.25" /></radialGradient>
        <radialGradient id="kg-sh" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#000" stopOpacity="0.35" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
        <radialGradient id="kg-st" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stopColor="#fff" /><stop offset="0.3" stopColor="#93c5fd" /><stop offset="1" stopColor="#1d4ed8" /></radialGradient>
      </defs>
      <g fill="#3b1d0a" opacity="0.3"><circle cx="20" cy="20" r="1.5" /><circle cx="200" cy="30" r="2" /><circle cx="180" cy="130" r="1.5" /><circle cx="30" cy="120" r="2" /><circle cx="120" cy="12" r="1.2" /></g>
      <ellipse cx="112" cy="66" rx="72" ry="40" fill="none" stroke="#3b1d0a" strokeWidth="3.5" opacity="0.8" />
      <ellipse cx="112" cy="68" rx="72" ry="40" fill="none" stroke="#f5d9b0" strokeWidth="1.2" opacity="0.5" />
      {golis.map(([x, y, c], i) => (
        <g key={i}>
          <ellipse cx={x} cy={y + 9} rx="11" ry="4" fill="url(#kg-sh)" />
          <circle cx={x} cy={y} r="9.5" fill={c} opacity="0.25" />
          <path d={`M${x - 6} ${y + 4} Q${x} ${y - 9} ${x + 6} ${y + 4}`} stroke={c} strokeWidth="3.2" fill="none" />
          <path d={`M${x - 5} ${y - 3} Q${x + 1} ${y + 7} ${x + 6} ${y - 4}`} stroke={c} strokeWidth="2.2" fill="none" opacity="0.8" />
          <circle cx={x} cy={y} r="9.5" fill="url(#kg-gl)" stroke="#fff" strokeOpacity="0.55" strokeWidth="0.8" />
          <circle cx={x - 3.5} cy={y - 3.8} r="2.2" fill="#fff" opacity="0.95" />
        </g>
      ))}
      <g fill="#fff" opacity="0.9"><circle cx="95" cy="112" r="2.2" /><circle cx="99" cy="102" r="2" /><circle cx="103" cy="92" r="1.8" /><circle cx="107" cy="83" r="1.6" /></g>
      <ellipse cx="90" cy="134" rx="15" ry="5" fill="url(#kg-sh)" />
      <circle cx="90" cy="124" r="13" fill="url(#kg-st)" stroke="#fff" strokeOpacity="0.5" />
      <path d="M80 122 Q90 114 100 126" stroke="#fff" strokeWidth="2.4" fill="none" opacity="0.85" />
      <circle cx="85" cy="118" r="3.2" fill="#fff" opacity="0.9" />
    </svg>
  );
}

/** Bubble Shooter card art: glossy 3D bubbles with designs, a cannon and the aim line (same look as the game). */
function BubbleArt({ className = '' }: { className?: string }) {
  const balls: [number, number, string, string][] = [
    [38, 26, '#ef4444', '🦚'], [62, 26, '#3b82f6', '🐘'], [86, 26, '#22c55e', '🐅'], [110, 26, '#facc15', '🐒'],
    [50, 47, '#3b82f6', 'A'], [74, 47, '#a855f7', '7'], [98, 47, '#ef4444', '🛕'],
    [62, 68, '#22c55e', 'GOA'],
  ];
  return (
    <svg viewBox="0 0 150 140" className={className} aria-hidden="true">
      <defs>
        {balls.map(([, , c], i) => (
          <radialGradient key={i} id={`bb-${i}`} cx="0.35" cy="0.3" r="0.8">
            <stop offset="0" stopColor="#ffffff" stopOpacity="0.95" />
            <stop offset="0.28" stopColor={c} />
            <stop offset="1" stopColor={c} stopOpacity="0.85" />
          </radialGradient>
        ))}
        <linearGradient id="bb-barrel" x1="0" x2="1"><stop offset="0" stopColor="#334155" /><stop offset="0.5" stopColor="#94a3b8" /><stop offset="1" stopColor="#334155" /></linearGradient>
      </defs>
      {balls.map(([x, y, , label], i) => (
        <g key={i}>
          <circle cx={x} cy={y + 1.5} r="11.5" fill="#000" opacity="0.25" />
          <circle cx={x} cy={y} r="11.5" fill={`url(#bb-${i})`} stroke="#ffffff" strokeOpacity="0.35" strokeWidth="1" />
          <text x={x} y={y + (label.length > 2 ? 2.5 : 3.5)} textAnchor="middle" fontSize={label.length > 2 ? 6.5 : label.length === 2 ? 8 : 10} fontWeight="900" fill="#ffffff" stroke="rgba(0,0,0,0.35)" strokeWidth="0.6">{label}</text>
        </g>
      ))}
      {/* aim line bouncing off the wall */}
      <path d="M75 116 L118 82 L96 60" stroke="#ffffff" strokeOpacity="0.85" strokeWidth="2.2" strokeDasharray="1 5" strokeLinecap="round" fill="none" />
      {/* cannon */}
      <g transform="rotate(48 75 120)"><rect x="70" y="98" width="10" height="20" rx="3" fill="url(#bb-barrel)" /></g>
      <circle cx="75" cy="122" r="11" fill="#334155" stroke="#22d3ee" strokeWidth="2.5" />
      <circle cx="75" cy="122" r="7" fill="url(#bb-1)" />
    </svg>
  );
}

/** Lagori card art: a tower of 7 flat stones with a tennis ball flying at it (same look as the game). */
function LagoriArt({ className = '' }: { className?: string }) {
  const stones = [
    { w: 92, c: '#7b736b' }, { w: 84, c: '#8b8178' }, { w: 76, c: '#6b625a' }, { w: 68, c: '#857a6e' },
    { w: 60, c: '#9a8f84' }, { w: 52, c: '#736a61' }, { w: 44, c: '#8f857a' },
  ];
  const cx = 74, base = 118, h = 15;
  return (
    <svg viewBox="0 0 160 140" className={className} aria-hidden="true">
      <defs>
        {stones.map((st, i) => (
          <linearGradient key={i} id={`lg-st-${i}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffffff" stopOpacity="0.45" />
            <stop offset="0.45" stopColor={st.c} stopOpacity="0" />
            <stop offset="1" stopColor="#000000" stopOpacity="0.35" />
          </linearGradient>
        ))}
        <radialGradient id="lg-ball" cx="0.35" cy="0.35" r="0.75">
          <stop offset="0" stopColor="#fef9c3" />
          <stop offset="0.45" stopColor="#d9f99d" />
          <stop offset="1" stopColor="#84cc16" />
        </radialGradient>
      </defs>
      {/* chalk circle + shadow */}
      <ellipse cx={cx} cy={base + 4} rx="62" ry="11" fill="none" stroke="#ffffff" strokeOpacity="0.6" strokeWidth="2" strokeDasharray="6 5" />
      <ellipse cx={cx + 3} cy={base + 2} rx="48" ry="7" fill="#000000" opacity="0.28" />
      {/* the tower: biggest at the bottom */}
      {stones.map((st, i) => {
        const y = base - h / 2 - i * h * 0.86;
        const wob = ((i * 37) % 7) - 3;
        return (
          <g key={i}>
            <ellipse cx={cx + wob * 0.4} cy={y} rx={st.w / 2} ry={h / 2} fill={st.c} stroke="#000000" strokeOpacity="0.45" strokeWidth="1.2" />
            <ellipse cx={cx + wob * 0.4} cy={y} rx={st.w / 2} ry={h / 2} fill={`url(#lg-st-${i})`} />
            <ellipse cx={cx + wob * 0.4 - st.w * 0.15} cy={y - h * 0.2} rx={st.w * 0.2} ry={h * 0.12} fill="#ffffff" opacity="0.25" />
          </g>
        );
      })}
      {/* the ball flying in */}
      <g>
        <path d="M150 30 Q 138 34 128 40" stroke="#ffffff" strokeOpacity="0.7" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        <path d="M152 40 Q 142 42 133 47" stroke="#ffffff" strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" fill="none" />
        <circle cx="122" cy="46" r="11" fill="url(#lg-ball)" />
        <path d="M113 42 Q 118 46 113 51" stroke="#ffffff" strokeWidth="1.6" fill="none" opacity="0.9" />
        <path d="M131 41 Q 126 46 131 51" stroke="#ffffff" strokeWidth="1.6" fill="none" opacity="0.9" />
      </g>
    </svg>
  );
}

// Inline SVG game logos — no external image files needed
const GAME_ART: Record<string, { emoji: string; bg: string }> = {
  gilli:        { emoji: "🪵", bg: "from-sky-400 via-sky-200 to-amber-700" },
  lagori:       { emoji: "🪨", bg: "from-orange-500 via-red-400 to-pink-400" },
  kancha:       { emoji: "🔵", bg: "from-amber-900 via-amber-700 to-orange-500" },
  snake:        { emoji: "🐍", bg: "from-green-600 via-emerald-500 to-lime-400" },
  tictactoe:    { emoji: "⭕", bg: "from-cyan-600 via-teal-500 to-sky-400" },
  ludo:         { emoji: "🎲", bg: "from-yellow-500 via-amber-400 to-orange-300" },
  snakesladders:{ emoji: "🪜", bg: "from-lime-700 via-green-600 to-emerald-900" },
  truthdare:    { emoji: "🔥", bg: "from-pink-600 via-fuchsia-500 to-purple-400" },
  quiz:         { emoji: "🧠", bg: "from-purple-600 via-violet-500 to-indigo-400" },
  emoji:        { emoji: "😂", bg: "from-indigo-600 via-blue-500 to-violet-400" },
  wordchain:    { emoji: "🔤", bg: "from-teal-700 via-teal-600 to-emerald-900" },
  bluffquiz:    { emoji: "🃏", bg: "from-orange-700 via-amber-600 to-yellow-500" },
  bubbleshooter:{ emoji: "🫧", bg: "from-cyan-600 via-sky-500 to-blue-400" },
  awaaz:        { emoji: "🐔", bg: "from-amber-500 via-orange-400 to-yellow-300" },
  vanara:       { emoji: "🐒", bg: "from-green-500 via-emerald-400 to-lime-300" },
  mitti:        { emoji: "🌱", bg: "from-amber-700 via-lime-500 to-green-300" },
  teer:         { emoji: "🏹", bg: "from-sky-600 via-cyan-500 to-amber-300" },
  betaal:       { emoji: "🌙", bg: "from-indigo-900 via-violet-700 to-amber-200" },
  vanik:        { emoji: "🐂", bg: "from-amber-800 via-orange-500 to-yellow-300" },
  scambuster:   { emoji: "🛡️", bg: "from-sky-800 via-blue-600 to-red-400" },
  gully:        { emoji: "🏏", bg: "from-amber-700 via-orange-500 to-sky-400" },
  dharmakshetra: { emoji: "🪷", bg: "from-red-800 via-amber-600 to-yellow-300" },
  sanjeevani:   { emoji: "🌿", bg: "from-emerald-900 via-lime-700 to-amber-300" },
  unbound:      { emoji: "🕵️", bg: "from-slate-900 via-red-800 to-amber-500" },
  platestack:   { emoji: "🍛", bg: "from-rose-500 via-amber-400 to-yellow-200" },
  localtrain:   { emoji: "🚆", bg: "from-violet-600 via-sky-500 to-emerald-300" },
  bullettrain:  { emoji: "🚄", bg: "from-sky-700 via-sky-400 to-slate-100" },
  ghatroad:     { emoji: "🏍️", bg: "from-lime-700 via-emerald-500 to-sky-200" },
  autowala:     { emoji: "🛺", bg: "from-green-700 via-yellow-400 to-amber-100" },
  gaadipark:    { emoji: "🚗", bg: "from-orange-700 via-orange-400 to-stone-200" },
  chaitapri:    { emoji: "☕", bg: "from-amber-900 via-amber-600 to-orange-100" },
  indusseal:    { emoji: "🏺", bg: "from-orange-900 via-orange-700 to-amber-200" },
  gaganyaan:    { emoji: "🛰️", bg: "from-slate-950 via-indigo-900 to-orange-500" },
  chandrayaan:  { emoji: "🌕", bg: "from-black via-zinc-700 to-amber-500" },
  bharat2047:   { emoji: "🏙️", bg: "from-sky-500 via-emerald-500 to-orange-400" },
};

const CATEGORIES = [
  { id: "all", label: "🎯 All" },
  { id: "indian", label: "🏏 Indian" },
  { id: "classic", label: "🕹️ Classic" },
  { id: "social", label: "👥 Social" },
];

const GAMES = [
  { id: "awaaz",         title: "Awaaz Uchhal",    category: "indian",   mode: "Solo · Shout to jump" },
  { id: "vanara",        title: "Vanara Veer",     category: "indian",   mode: "Solo · Jump, swing, lathi" },
  { id: "mitti",         title: "Mitti",           category: "indian",   mode: "Solo · Grow a living farm" },
  { id: "teer",          title: "Swayamvar Teer",  category: "indian",   mode: "Solo · Hit the fish's eye" },
  { id: "betaal",        title: "Vikram aur Betaal", category: "indian", mode: "Solo · One riddle every night" },
  { id: "vanik",         title: "Vanik",           category: "indian",   mode: "Solo · Grow a trading house" },
  { id: "scambuster",    title: "UPI Scam Buster", category: "indian",   mode: "Solo · Spot the fake in 30 seconds" },
  { id: "gully",         title: "Gully Cricket Super Over", category: "indian", mode: "Solo · Six balls, one target" },
  { id: "dharmakshetra", title: "Dharmakshetra", category: "indian", mode: "Solo · Fight with the Pandavas · 12+" },
  { id: "sanjeevani", title: "Sanjeevani: Bharat Reborn", category: "indian", mode: "Solo · Rescue people, rebuild India · 16+" },
  { id: "unbound", title: "India Unbound", category: "indian", mode: "Solo · Crime Branch cases · fighting, blood · 18+" },
  { id: "platestack", title: "Shaadi Plate Stack", category: "indian", mode: "Solo · stack a wedding buffet plate, carry it to your table" },
  { id: "localtrain", title: "Local Train Rush", category: "indian", mode: "Solo · get into a packed train before the doors close, kindly" },
  { id: "bullettrain", title: "Bullet Train Sprint", category: "indian", mode: "Solo · drive a high-speed train, stop exactly at the mark" },
  { id: "ghatroad", title: "Ghat Road Rider", category: "indian", mode: "Solo · ride mountain roads safely, helmet on, keep left" },
  { id: "autowala", title: "Auto Wala", category: "indian", mode: "Solo · drive an auto, take the fair way, meter always on" },
  { id: "gaadipark", title: "Gaadi Park Karo", category: "indian", mode: "Solo · park in tight spots without a scratch" },
  { id: "chaitapri", title: "Chai Tapri Tycoon", category: "indian", mode: "Solo · serve the rush at your tea stall, grow a chain" },
  { id: "indusseal", title: "Indus Seal Decoder", category: "indian", mode: "Solo · a logic puzzle of clay seals, one every day" },
  { id: "gaganyaan", title: "Gaganyaan Docking", category: "indian", mode: "Solo · dock a crew capsule gently at a space station" },
  { id: "chandrayaan", title: "Chandrayaan Rover Run", category: "indian", mode: "Solo · drive a Moon rover, pick up samples, get home" },
  { id: "bharat2047", title: "Bharat 2047 City Builder", category: "indian", mode: "Solo · plan a clean, green city of the future" },
  { id: "gilli",         title: "Gilli Danda",     category: "indian",   mode: "Solo · Level Up" },
  { id: "lagori",        title: "Lagori",           category: "indian",   mode: "Solo · Level Up" },
  { id: "kancha",        title: "Kancha Strike",    category: "indian",   mode: "Solo · Level Up" },
  { id: "snake",         title: "Snake",            category: "classic",  mode: "Solo · Level Up" },
  { id: "tictactoe",     title: "Tic Tac Toe",      category: "classic",  mode: "Levels · Online" },
  { id: "ludo",          title: "Ludo",             category: "classic",  mode: "Levels · Online" },
  { id: "snakesladders", title: "Snakes & Ladders", category: "classic",  mode: "Levels · Online" },
  { id: "truthdare",     title: "Truth or Dare",    category: "social",   mode: "Levels · Online" },
  { id: "quiz",          title: "Quiz Battle",      category: "social",   mode: "Levels · Online" },
  { id: "emoji",         title: "Emoji Guess",      category: "social",   mode: "Levels · Online" },
  { id: "wordchain",     title: "Word Chain",       category: "social",   mode: "Levels · Online" },
  { id: "bluffquiz",     title: "Bluff Quiz",       category: "social",   mode: "Levels · Online" },
  { id: "bubbleshooter", title: "Bubble Shooter",   category: "classic",  mode: "Solo · Level Up" },
];


export function SkrimGamesSection() {
  const navigate = useNavigate();
  const [activeCategory, setActiveCategory] = useState("all");
  const [coins, setCoins] = useState(0);
  const [showCoinsInfo, setShowCoinsInfo] = useState(() => {
    try { return !localStorage.getItem('skrimchat_coins_info_seen'); } catch { return true; }
  });
  // Real personal-best scores for every game (server, one request — see
  // gamesApi.ts's getMyBests). A game that's missing here has no real score
  // yet and shows an honest empty state, never a made-up number.
  // (Fix Nov 2026: this used to know only Snake and Emoji Guess, and the
  // other 13 games' "missing" score was treated as a real one — calling
  // .toLocaleString() on it crashed the whole Games tab.)
  const [realBestScores, setRealBestScores] = useState<Partial<Record<RealScoreGameType, number>>>({});
  const bestFor = (type: RealScoreGameType | undefined): number | null => {
    if (!type) return null;
    const v = realBestScores[type];
    return typeof v === 'number' && Number.isFinite(v) ? v : null;
  };

  useEffect(() => {
    const refresh = async () => {
      const bal = await getCoins();
      setCoins(bal);
    };
    refresh();
    window.addEventListener('skrimchat_coins_updated', refresh);
    return () => window.removeEventListener('skrimchat_coins_updated', refresh);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const refreshBests = () => {
      getMyBests()
        .then((bests) => {
          if (!cancelled) setRealBestScores(bests);
        })
        .catch((err) => console.warn('[Games] Failed to load real personal bests', err));
    };
    refreshBests();
    window.addEventListener('skrimchat_game_score_submitted', refreshBests);
    return () => {
      cancelled = true;
      window.removeEventListener('skrimchat_game_score_submitted', refreshBests);
    };
  }, []);

  // Level progress for the level games (cached on the phone first, then the server)
  const [levels, setLevels] = useState<Record<string, Progress>>(() =>
    Object.fromEntries(Object.entries(LEVEL_GAMES).map(([id, g]) => [id, g.cachedProgress()])));
  useEffect(() => {
    let cancelled = false;
    for (const [id, g] of Object.entries(LEVEL_GAMES)) {
      g.loadProgress().then((p) => { if (!cancelled) setLevels((old) => ({ ...old, [id]: p })); }).catch(() => {});
    }
    return () => { cancelled = true; };
  }, []);
  // Improvements round 11 (GAM-I01): one tap into a game. Level games open
  // their next level and start by themselves (no map, no second START).
  const nextLevelOf = (id: string): number | null => (LEVEL_GAMES[id] ? (levels[id]?.highestLevel ?? 0) + 1 : null);
  const playGame = (id: string) => { rememberLastGame(id); navigate(quickPlayPath(id, nextLevelOf(id))); };
  const recentId = lastGame();
  const quickId = pickQuickGame(recentId, GAMES.map(g => g.id));
  const friendId = recentId && FRIEND_GAMES[recentId] ? recentId : 'tictactoe';
  const titleOf = (id: string) => GAMES.find(g => g.id === id)?.title ?? 'Game';

  const levelLine = (id: string): string | null => {
    const p = levels[id];
    if (!LEVEL_GAMES[id] || !p || p.highestLevel <= 0) return null;
    return `Level ${(p.highestLevel + 1).toLocaleString('en-IN')} · ★ ${p.totalStars.toLocaleString('en-IN')}`;
  };

  const dismissCoinsInfo = () => {
    setShowCoinsInfo(false);
    try { localStorage.setItem('skrimchat_coins_info_seen', 'true'); } catch {}
  };

  const filteredGames = React.useMemo(() => {
    if (activeCategory === "all") return GAMES;
    return GAMES.filter(g => g.category === activeCategory);
  }, [activeCategory]);

  return (
    <div className="relative min-h-[80vh] w-full rounded-3xl overflow-hidden bg-skrim-surface-5 border border-white/10 mb-8 pt-4 pb-12">
      {/* Background Effects */}
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-purple-600/10 blur-[100px] animate-pulse" style={{ animationDuration: '4s' }} />
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-cyan-600/10 blur-[100px] animate-pulse" style={{ animationDuration: '6s' }} />
        <div className="absolute top-[40%] right-[20%] w-[30%] h-[30%] rounded-full bg-pink-600/10 blur-[100px] animate-pulse" style={{ animationDuration: '5s' }} />
        
        {/* Subtle grid pattern */}
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0MCIgaGVpZ2h0PSI0MCI+CjxyZWN0IHdpZHRoPSI0MCIgaGVpZ2h0PSI0MCIgZmlsbD0idHJhbnNwYXJlbnQiIC8+CjxwYXRoIGQ9Ik0wIDBoNDB2NDBIMHoiIGZpbGw9Im5vbmUiIC8+CjxwYXRoIGQ9Ik0wIDAuNWg0ME0wIDQwLjVoNDBNMC41IDB2NDBNNDAuNSAwdi00MCIgc3Ryb2tlPSJyZ2JhKDI1NSwyNTUsMjU1LDAuMDMpIiBzdHJva2Utd2lkdGg9IjEiIC8+Cjwvc3ZnPg==')] opacity-50" />
      </div>

      <div className="relative z-10 px-4 md:px-6">
        {/* Page Header */}
        <div className="flex items-center justify-between mt-2 mb-8">
          <div>
            <h2 className="text-2xl md:text-3xl font-black italic tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-neon-blue to-neon-purple flex items-center gap-2 drop-shadow-[0_0_15px_rgba(176,38,255,0.4)]">
              <Gamepad2 className="w-8 h-8 text-neon-blue" />
              SkrimGames
            </h2>
            <p className="text-white/60 text-sm font-medium animate-pulse">"Play. Win. Repeat." ⚡</p>
          </div>
          <div className="flex flex-col items-end gap-1.5">
            <button
              onClick={() => navigate('/promote')}
              className="flex items-center gap-2 bg-gradient-to-r from-yellow-500/20 to-orange-500/20 border border-yellow-500/30 px-3 py-1.5 rounded-xl hover:border-yellow-500/50 transition-colors"
              title="Tap to redeem coins for ad budget in Promote"
            >
              <span className="text-base leading-none">🪙</span>
              <span className="text-yellow-400 font-bold text-sm tracking-tight">{coins.toLocaleString()}</span>
            </button>
            <button
              onClick={() => navigate('/games/leaderboard')}
              className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/5 border border-white/10 hover:border-neon-blue/50 transition-colors"
              title="View the real leaderboard"
            >
              <Trophy className="w-3.5 h-3.5 text-neon-blue" />
              <span className="text-white font-bold text-xs">Leaderboard</span>
            </button>
          </div>
        </div>

        {/* Coins explainer — only shown until dismissed, so the "how do
            coins work" question doesn't need to be asked twice. */}
        <AnimatePresence>
          {showCoinsInfo && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97 }}
              className="relative w-full bg-gradient-to-r from-yellow-500/10 to-orange-500/10 border border-yellow-500/25 rounded-2xl p-3 mb-6 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-yellow-500/20 flex items-center justify-center shrink-0 text-base">🪙</div>
                <p className="text-yellow-100/90 text-xs leading-snug">
                  Score points in any game to earn <span className="font-bold text-yellow-300">Skrim Coins</span> — redeem them as ad budget to promote your posts in <span className="font-bold">Promote</span>. 100,000 coins = ₹1.
                </p>
              </div>
              <button aria-label="Close" onClick={dismissCoinsInfo} className="shrink-0 text-yellow-200/50 hover:text-yellow-200">
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Creator round 7: games made by SkrimChat creators (approved ones only). */}
        <CreatorGamesShelf />

        {/* Improvements round 11 (GAM-I01): Play-now shelf */}
        <div className="grid grid-cols-3 gap-2 mb-6" role="group" aria-label="Play now">
          <button
            onClick={() => recentId ? playGame(recentId) : playGame(quickId)}
            className="min-h-14 rounded-2xl bg-neon-blue/15 border border-neon-blue/40 text-white text-xs font-bold flex flex-col items-center justify-center gap-0.5 px-2 active:scale-95"
          >
            <Play className="w-4 h-4 fill-current text-neon-blue" />
            <span className="truncate max-w-full">{recentId ? `Continue ${titleOf(recentId)}` : 'Continue'}</span>
          </button>
          <button
            onClick={() => playGame(quickId)}
            className="min-h-14 rounded-2xl bg-white/5 border border-white/10 text-white text-xs font-bold flex flex-col items-center justify-center gap-0.5 px-2 active:scale-95"
          >
            <span aria-hidden="true">⚡</span>
            <span>Quick play</span>
          </button>
          <button
            onClick={() => { rememberLastGame(friendId); navigate(FRIEND_GAMES[friendId]); }}
            className="min-h-14 rounded-2xl bg-white/5 border border-white/10 text-white text-xs font-bold flex flex-col items-center justify-center gap-0.5 px-2 active:scale-95"
          >
            <Users className="w-4 h-4" />
            <span>Play with friend</span>
          </button>
        </div>

        {/* Continue Playing */}
        <div className="mb-8">
          <h3 className="text-white font-bold mb-4 flex items-center gap-2">
            <Clock className="w-4 h-4 text-neon-blue" />
            Continue Playing
          </h3>
          {(() => {
            // Only games you have really played (a real, server-saved best
            // score). Replaces a hardcoded list with invented progress.
            // Level games count as played once you've cleared a level.
            const played = GAMES
              .map(game => ({ game, best: bestFor(CLIENT_ID_TO_REAL_GAME_TYPE[game.id]), level: levelLine(game.id) }))
              .filter((x) => (LEVEL_GAMES[x.game.id] ? x.level !== null : x.best !== null));
            if (played.length === 0) {
              return (
                <WelcomeCard
                  compact
                  title="You haven't played yet"
                  message="Pick a game below to start. Your best scores will show up here."
                />
              );
            }
            return (
              <div className="flex gap-4 overflow-x-auto no-scrollbar pb-4 -mx-4 px-4 md:mx-0 md:px-0">
                {played.map(({ game, best, level }) => (
                  <div key={game.id} className="shrink-0 w-[160px] bg-white/5 border border-white/10 p-3 rounded-2xl hover:border-white/30 transition-colors group cursor-pointer">
                    <h4 className="text-white font-bold text-sm tracking-tight mb-1 truncate">{game.title}</h4>
                    <div className="text-neon-blue text-xs font-mono font-medium mb-3">{level ?? `Best: ${(best ?? 0).toLocaleString()}`}</div>
                    <button
                      onClick={() => playGame(game.id)}
                      className="w-full py-1.5 rounded-lg bg-white/10 group-hover:bg-neon-blue group-hover:text-black text-white font-bold text-xs transition-colors flex items-center justify-center gap-1"
                    >
                      Play again <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            );
          })()}
        </div>

        {/* Categories */}
        <div className="flex gap-2.5 overflow-x-auto no-scrollbar -mx-4 px-4 md:mx-0 md:px-0 pb-2 mb-6">
          {CATEGORIES.map(category => (
            <button
              key={category.id}
              onClick={() => setActiveCategory(category.id)}
              aria-pressed={activeCategory === category.id}
              className={`chip whitespace-nowrap font-bold text-sm transition-all ${
                activeCategory === category.id ? 'chip-selected' : 'hover:bg-white/15'
              }`}
            >
              {category.label}
            </button>
          ))}
        </div>

        {/* Game Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          <AnimatePresence mode="popLayout">
            {filteredGames.map((game, idx) => (
              <motion.div
                layout
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ duration: 0.2, delay: idx * 0.05 }}
                key={game.id}
                className="bg-[#12121C] border border-white/5 rounded-2xl overflow-hidden group hover:border-neon-blue/50 hover:shadow-[0_0_20px_rgba(0,240,255,0.15)] transition-all cursor-pointer flex flex-col"
              >
                {/* Game Art Container */}
                <div className={`w-full h-[120px] md:h-[140px] bg-gradient-to-br ${GAME_ART[game.id]?.bg ?? 'from-purple-600 to-indigo-800'} relative overflow-hidden flex items-center justify-center`}>
                   {game.id === 'bubbleshooter' ? (
                     <>
                       <div className="absolute inset-0 flex items-center justify-center opacity-40 blur-xl pointer-events-none select-none">
                         <BubbleArt className="w-[150px] h-[140px]" />
                       </div>
                       <motion.div
                         className="relative z-10 select-none drop-shadow-2xl"
                         animate={{ y: [-3, 3, -3] }}
                         transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
                       >
                         <BubbleArt className="w-[118px] h-[110px] md:w-[136px] md:h-[127px]" />
                       </motion.div>
                     </>
                   ) : game.id === 'gilli' ? (
                     <GilliArt className="absolute inset-0 w-full h-full" />
                   ) : game.id === 'wordchain' ? (
                     <WordChainArt className="absolute inset-0 w-full h-full" />
                   ) : game.id === 'snakesladders' ? (
                     <SnakesLaddersArt className="absolute inset-0 w-full h-full" />
                   ) : game.id === 'ludo' ? (
                     <LudoArt className="absolute inset-0 w-full h-full" />
                   ) : game.id === 'tictactoe' ? (
                     <TicTacToeArt className="absolute inset-0 w-full h-full" />
                   ) : game.id === 'quiz' ? (
                     <QuizArt className="absolute inset-0 w-full h-full" />
                   ) : game.id === 'emoji' ? (
                     <EmojiArt className="absolute inset-0 w-full h-full" />
                   ) : game.id === 'bluffquiz' ? (
                     <BluffArt className="absolute inset-0 w-full h-full" />
                   ) : game.id === 'truthdare' ? (
                     <TodArt className="absolute inset-0 w-full h-full" />
                   ) : game.id === 'kancha' ? (
                     <motion.div
                       className="relative z-10 select-none drop-shadow-xl"
                       animate={{ y: [-2, 2, -2] }}
                       transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
                     >
                       <KanchaArt className="w-[176px] h-[120px] md:w-[205px] md:h-[140px]" />
                     </motion.div>
                   ) : game.id === 'lagori' ? (
                     <>
                       <div className="absolute inset-0 flex items-center justify-center opacity-40 blur-xl pointer-events-none select-none">
                         <LagoriArt className="w-[150px] h-[130px]" />
                       </div>
                       <motion.div
                         className="relative z-10 select-none drop-shadow-2xl"
                         animate={{ y: [-3, 3, -3] }}
                         transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
                       >
                         <LagoriArt className="w-[118px] h-[104px] md:w-[136px] md:h-[120px]" />
                       </motion.div>
                     </>
                   ) : (
                     <>
                       {/* Blurred glow layer */}
                       <div className="absolute inset-0 flex items-center justify-center opacity-40 blur-xl pointer-events-none select-none text-[90px]">
                         {GAME_ART[game.id]?.emoji}
                       </div>
                       {/* Main emoji */}
                       <motion.div
                         className="text-[64px] md:text-[72px] relative z-10 select-none drop-shadow-2xl"
                         animate={{ y: [-4, 4, -4], rotate: [-3, 3, -3] }}
                         transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
                       >
                         {GAME_ART[game.id]?.emoji}
                       </motion.div>
                     </>
                   )}
                </div>

                <div className="p-3.5 flex-1 flex flex-col">
                  <h3 className="text-white font-bold text-sm tracking-tight mb-1.5">{game.title}</h3>
                  <div className="flex flex-col gap-1 mb-3">
                    <span className="text-xs font-extrabold text-cyan-400 bg-cyan-500/10 border border-cyan-500/20 px-1.5 py-0.5 rounded-md w-fit">
                      {game.mode}
                    </span>
                  </div>
                  
                  <div className="mt-auto">
                    {/* Real, server-saved personal best — left out
                        (never a made-up number) until you've really scored. */}
                    {LEVEL_GAMES[game.id] ? (
                      levelLine(game.id) !== null && (
                        <div className="text-yellow-300 text-xs font-bold uppercase tracking-wider mb-2">
                          🏆 {levelLine(game.id)}
                        </div>
                      )
                    ) : bestFor(CLIENT_ID_TO_REAL_GAME_TYPE[game.id]) !== null && (
                      <div className="text-white/70 text-xs font-medium uppercase tracking-wider mb-2">
                        🏆 Your Best: {bestFor(CLIENT_ID_TO_REAL_GAME_TYPE[game.id])!.toLocaleString()}
                      </div>
                    )}
                    <button
                      onClick={() => playGame(game.id)}
                      className="w-full bg-white/5 group-hover:bg-neon-blue text-white group-hover:text-black border border-white/10 group-hover:border-neon-blue min-h-11 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" /> Play Now
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

function FlameIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>
    </svg>
  );
}