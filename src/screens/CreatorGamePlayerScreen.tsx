import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ChevronLeft, Loader2, Flag, Heart, Share2, Trophy, Users } from 'lucide-react';
import { GameLeaderboardSheet } from '../components/creatorGames/GameLeaderboardSheet';
import { PulseSendSheet } from '../components/PulseSheets';
import { ReportGameSheet } from '../components/creatorGames/ReportGameSheet';
import { useHideBottomTabs } from '../store/bottomTabsStore';
import { getSignalingHttpUrl } from '../lib/getSignalingUrl';
import {
  getCreatorGame, startCreatorGamePlay, endCreatorGamePlay, likeCreatorGame, creatorGameLink,
  type CreatorGame, CreatorGamesApiError, playsOnline,
} from '../lib/creatorGamesApi';
import { useCouplesSession } from '../lib/couplesGames/useCouplesSession';
import { partnerName } from '../lib/couplesGames/couplesApi';
import { PartnerPickerSheet } from '../components/couplesGames/PartnerPickerSheet';
import { resolvePlayUrl, sandboxFor, parseGameMessage, startModeFor, type PlayMode } from '../lib/creatorGames/player';

/**
 * Creator round 5: plays a creator-made game.
 *
 * The game runs in a locked frame (see lib/creatorGames/player.ts): it
 * can't see your account, chats or contacts, open other pages, or submit
 * forms. It can only send its score back with the Skrim games script.
 * Scores come from the game itself, so they only go on that game's own
 * leaderboard and never earn coins.
 *
 * The owner can open their game before it's approved, to test it; nobody
 * else can, and the owner's own plays and scores never count.
 */
export default function CreatorGamePlayerScreen() {
  const { gameId = '' } = useParams();
  const navigate = useNavigate();
  // Couples round 2: ?session= plays online with your partner.
  const [params] = useSearchParams();
  const sessionId = params.get('session');
  const [pickPartner, setPickPartner] = useState(false);
  useHideBottomTabs(true);

  const [game, setGame] = useState<CreatorGame | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [testMode, setTestMode] = useState(false);
  const [best, setBest] = useState<number | null>(null);
  const [lastScore, setLastScore] = useState<number | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  // Creator round 7: likes, leaderboard, sharing.
  const [boardOpen, setBoardOpen] = useState(false);
  const [chatShareOpen, setChatShareOpen] = useState(false);
  const [shareMenu, setShareMenu] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [liked, setLiked] = useState(false);
  const [likes, setLikes] = useState(0);
  useEffect(() => { if (game) { setLiked(!!game.likedByMe); setLikes(game.likes); } }, [game]);
  const toggleLike = async () => {
    if (!game) return;
    const next = !liked;
    setLiked(next);
    setLikes((n) => Math.max(0, n + (next ? 1 : -1)));
    try {
      const r = await likeCreatorGame(game.gameId, next);
      setLiked(r.likedByMe);
      setLikes(r.likes);
    } catch {
      setLiked(!next);
      setLikes((n) => Math.max(0, n + (next ? -1 : 1)));
    }
  };
  const shareLink = game ? creatorGameLink(game.gameId) : '';
  const shareOut = async () => {
    if (!game) return;
    setShareMenu(false);
    const text = `Play "${game.title}" on SkrimChat`;
    if (navigator.share) {
      try { await navigator.share({ title: game.title, text, url: shareLink }); return; } catch { /* closed */ return; }
    }
    try { await navigator.clipboard.writeText(`${text} ${shareLink}`); setNotice('Link copied.'); } catch { setNotice("Couldn't copy the link."); }
  };
  // Couples round 1: two people on one phone. The game asks to pass the phone
  // (SkrimGames.passPhone); the app covers the game until the partner taps
  // "I'm ready", so the other person's answers stay hidden.
  const [passText, setPassText] = useState<string | null | undefined>(undefined);
  const playMode: PlayMode = startModeFor(game?.twoPlayer, !!sessionId);
  const playModeRef = useRef<PlayMode>('solo');
  playModeRef.current = playMode;
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const postToGame = useCallback((message: Record<string, unknown>) => {
    iframeRef.current?.contentWindow?.postMessage({ skrimGame: 1, ...message }, '*');
  }, []);

  // Couples round 2: the online session. Partner moves go into the game in order.
  const couples = useCouplesSession(playMode === 'online' ? sessionId : null, (move, seq) => postToGame({ type: 'move', move, seq }));
  const couplesRef = useRef(couples);
  couplesRef.current = couples;
  const frameReadyRef = useRef(false);
  const startedRef = useRef(false);
  // Tell the game how it's played: at once on one phone or alone, online only once both are in.
  const maybeStart = useCallback(() => {
    if (!frameReadyRef.current || startedRef.current) return;
    if (playModeRef.current === 'online') {
      const c = couplesRef.current;
      if (c.status !== 'playing' || !c.session) return;
      startedRef.current = true;
      postToGame({ type: 'start', mode: 'online', seat: c.session.seat });
      postToGame({ type: 'partner', event: 'joined' });
      return;
    }
    startedRef.current = true;
    postToGame({ type: 'start', mode: playModeRef.current, seat: 0 });
  }, [postToGame]);
  useEffect(() => {
    if (couples.status === 'playing') maybeStart();
    if ((couples.status === 'ended' || couples.status === 'declined') && startedRef.current) postToGame({ type: 'partner', event: 'left' });
  }, [couples.status, maybeStart, postToGame]);
  const playIdRef = useRef<string | null>(null);
  const topScoreRef = useRef<number | null>(null);
  const endedRef = useRef(false);

  const serverBase = getSignalingHttpUrl() || null;

  useEffect(() => {
    let active = true;
    setError(null);
    getCreatorGame(gameId)
      .then((g) => { if (active) setGame(g); })
      .catch((e) => {
        if (!active) return;
        setError(e instanceof CreatorGamesApiError && e.status === 404 ? "This game isn't available." : (e?.message || "Couldn't load this game."));
      });
    return () => { active = false; };
  }, [gameId]);

  // The live version for everyone; for the owner of a game not live yet, the newest version (a test).
  const rawUrl = useMemo(() => {
    if (!game) return null;
    if (game.playUrl) return game.playUrl;
    if (game.isOwner && game.versions && game.versions.length > 0) {
      const testable = game.versions.find((v) => v.status !== 'superseded') ?? game.versions[0];
      return testable.playUrl;
    }
    return null;
  }, [game]);
  const frameUrl = rawUrl ? resolvePlayUrl(rawUrl, serverBase) : null;
  const sandbox = frameUrl ? sandboxFor(frameUrl, window.location.origin, serverBase) : '';

  const finish = (score: number | null) => {
    const playId = playIdRef.current;
    if (!playId || endedRef.current) return;
    endedRef.current = true;
    endCreatorGamePlay(playId, score)
      .then((r) => { if (r.bestScore !== null) setBest(r.bestScore); })
      .catch(() => { /* a lost score isn't worth an error on screen */ });
  };

  // Start a play once there's something to open.
  useEffect(() => {
    if (!game || !frameUrl) return;
    let active = true;
    startCreatorGamePlay(game.gameId)
      .then((p) => { if (active) { playIdRef.current = p.playId; endedRef.current = false; setTestMode(p.testMode); } })
      .catch(() => { /* the game still plays; it just isn't counted */ });
    return () => {
      active = false;
      finish(topScoreRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game?.gameId, frameUrl]);

  // Messages from the game. Only our own frame counts; everything else is ignored.
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!iframeRef.current || event.source !== iframeRef.current.contentWindow) return;
      const msg = parseGameMessage(event.data);
      if (!msg) return;
      if (msg.type === 'ready') {
        // Couples round 1: tell the game which way it's being played.
        frameReadyRef.current = true;
        maybeStart();
        return;
      }
      if (msg.type === 'move') {
        // Couples round 2: a move for the partner's phone.
        if (playModeRef.current === 'online' && couplesRef.current.status === 'playing') void couplesRef.current.send(msg.move);
        return;
      }
      if (msg.type === 'passPhone') {
        if (playModeRef.current === 'same_phone') setPassText(msg.text);
        return;
      }
      if (msg.type === 'score' || (msg.type === 'gameOver' && msg.score !== null)) {
        const s = msg.score as number;
        setLastScore(s);
        topScoreRef.current = topScoreRef.current === null ? s : Math.max(topScoreRef.current, s);
      }
      if (msg.type === 'gameOver') {
        finish(topScoreRef.current);
        // A new round in the same game is a new play.
        topScoreRef.current = null;
        if (game) {
          startCreatorGamePlay(game.gameId)
            .then((p) => { playIdRef.current = p.playId; endedRef.current = false; })
            .catch(() => {});
        }
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game?.gameId]);

  // Pause the game when the app goes to the background.
  useEffect(() => {
    const onVisibility = () => {
      const target = iframeRef.current?.contentWindow;
      if (!target) return;
      target.postMessage({ skrimGame: 1, type: document.hidden ? 'pause' : 'resume' }, '*');
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  const portrait = game?.orientation === 'portrait';

  return (
    <div className="w-full h-full flex flex-col bg-black text-white overflow-hidden" data-testid="creator-game-player">
      <header className="flex items-center gap-2 px-3 h-14 border-b border-white/10 shrink-0">
        <button type="button" aria-label="Back" onClick={() => navigate(-1)} className="w-11 h-11 rounded-full flex items-center justify-center hover:bg-white/10">
          <ChevronLeft className="w-6 h-6" />
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="font-bold text-sm truncate">{game?.title ?? 'Game'}</h1>
          {game?.creator && !testMode && (
            <p className="text-[11px] text-gray-400 truncate">by {game.creator.displayName || (game.creator.username ? `@${game.creator.username}` : 'a creator')}</p>
          )}
          {playMode === 'same_phone' && <p className="text-[11px] text-pink-200">2 players on this phone</p>}
          {playMode === 'online' && couples.session && <p className="text-[11px] text-pink-200 truncate">Online with {partnerName(couples.session.partner)}</p>}
          {testMode ? (
            <p className="text-[11px] text-amber-300">Test: only you can see this until it's approved</p>
          ) : best !== null ? (
            <p className="text-[11px] text-neon-blue">Your best: {best.toLocaleString()}</p>
          ) : lastScore !== null ? (
            <p className="text-[11px] text-gray-400">Score: {lastScore.toLocaleString()}</p>
          ) : null}
        </div>
        {game && game.status === 'live' && (
          <>
            <button type="button" aria-label={liked ? 'Unlike' : 'Like'} aria-pressed={liked} onClick={toggleLike} className="min-w-11 h-11 px-2 rounded-full flex items-center justify-center gap-1 hover:bg-white/10">
              <Heart className={`w-5 h-5 ${liked ? 'fill-neon-pink text-neon-pink' : 'text-gray-300'}`} />
              <span className="text-xs text-gray-300">{likes.toLocaleString()}</span>
            </button>
            <button type="button" aria-label="Leaderboard" onClick={() => setBoardOpen(true)} className="w-11 h-11 rounded-full flex items-center justify-center text-gray-300 hover:bg-white/10">
              <Trophy className="w-5 h-5" />
            </button>
            <div className="relative">
              <button type="button" aria-label="Share" aria-expanded={shareMenu} onClick={() => setShareMenu((v) => !v)} className="w-11 h-11 rounded-full flex items-center justify-center text-gray-300 hover:bg-white/10">
                <Share2 className="w-5 h-5" />
              </button>
              {shareMenu && (
                <div className="absolute right-0 top-full mt-1 z-50 w-44 rounded-xl bg-skrim-surface-2 border border-white/10 overflow-hidden">
                  <button type="button" onClick={() => { setShareMenu(false); setChatShareOpen(true); }} className="w-full text-left px-4 min-h-11 text-sm text-gray-200 hover:bg-white/5">Send to a chat</button>
                  <button type="button" onClick={shareOut} className="w-full text-left px-4 min-h-11 text-sm text-gray-200 hover:bg-white/5">Share link</button>
                </div>
              )}
            </div>
          </>
        )}
        {/* Couples round 2: invite your partner from your chats. */}
        {game && game.status === 'live' && playsOnline(game.twoPlayer) && !sessionId && (
          <button type="button" aria-label="Play with your partner online" onClick={() => setPickPartner(true)} className="w-11 h-11 rounded-full flex items-center justify-center text-pink-300 hover:bg-white/10">
            <Users className="w-5 h-5" />
          </button>
        )}
        {playMode === 'online' && (couples.status === 'playing' || couples.status === 'invited') && (
          <button type="button" onClick={() => { void couples.leave(); navigate(-1); }} className="min-h-11 px-3 rounded-full text-xs font-bold text-gray-300 hover:bg-white/10">
            {couples.status === 'invited' && couples.session?.seat === 0 ? 'Cancel' : 'Leave'}
          </button>
        )}
        {/* Creator round 6: anyone but the owner can report a live game. */}
        {game && !game.isOwner && game.status === 'live' && (
          <button type="button" aria-label="Report this game" onClick={() => setReportOpen(true)} className="w-11 h-11 rounded-full flex items-center justify-center text-gray-400 hover:bg-white/10">
            <Flag className="w-5 h-5" />
          </button>
        )}
      </header>
      {pickPartner && game && <PartnerPickerSheet gameRef={game.gameId} title={game.title} onClose={() => setPickPartner(false)} />}
      {reportOpen && game && <ReportGameSheet gameId={game.gameId} title={game.title} onClose={() => setReportOpen(false)} />}
      {boardOpen && game && <GameLeaderboardSheet gameId={game.gameId} title={game.title} onClose={() => setBoardOpen(false)} />}
      {game && (
        <PulseSendSheet
          isOpen={chatShareOpen}
          onClose={() => setChatShareOpen(false)}
          post={{ id: `creator_game_${game.gameId}`, caption: game.title }}
          linkShare={{ url: shareLink, message: `Play "${game.title}" on SkrimChat\n${shareLink}`, title: 'Share game 🎮' }}
          onShareComplete={(_t, message) => setNotice(message || null)}
        />
      )}
      {notice && <p className="text-[11px] text-neon-blue text-center py-1" role="status">{notice}</p>}

      <div className="relative flex-1 min-h-0 flex items-center justify-center bg-black">
        {playMode === 'online' && couples.status !== 'playing' && (
          <div className="absolute inset-0 z-30 bg-black/95 flex flex-col items-center justify-center gap-4 px-8 text-center" role="status">
            {couples.error && !couples.session ? (
              <p className="text-sm text-gray-300">{couples.error}</p>
            ) : !couples.session ? (
              <Loader2 className="w-8 h-8 animate-spin text-pink-400" aria-label="Loading" />
            ) : couples.status === 'invited' && couples.session.seat === 0 ? (
              <>
                <span className="text-5xl" aria-hidden="true">⏳</span>
                <p className="text-lg font-black">Waiting for {partnerName(couples.session.partner)} to join</p>
                <p className="text-xs text-gray-400">They got an invite. The game starts as soon as they join.</p>
              </>
            ) : couples.status === 'invited' ? (
              <>
                <span className="text-5xl" aria-hidden="true">💌</span>
                <p className="text-lg font-black">{partnerName(couples.session.partner)} invited you to play</p>
                {couples.error && <p className="text-xs text-red-300" role="alert">{couples.error}</p>}
                <button type="button" onClick={() => void couples.accept()} className="min-h-12 px-8 rounded-2xl bg-pink-500 text-white font-bold">Join</button>
              </>
            ) : (
              <>
                <span className="text-5xl" aria-hidden="true">👋</span>
                <p className="text-lg font-black">{couples.status === 'declined' ? `${partnerName(couples.session.partner)} can't play right now` : 'This game has ended'}</p>
                <button type="button" onClick={() => navigate(-1)} className="min-h-12 px-6 rounded-2xl bg-white/10 font-bold">Go back</button>
              </>
            )}
          </div>
        )}
        {passText !== undefined && (
          <div className="absolute inset-0 z-20 bg-black/95 flex flex-col items-center justify-center gap-4 px-8 text-center" role="dialog" aria-label="Pass the phone">
            <span className="text-5xl" aria-hidden="true">📱💞</span>
            <p className="text-lg font-black">Pass the phone to your partner</p>
            {passText && <p className="text-sm text-gray-300">{passText}</p>}
            <button
              type="button"
              onClick={() => { setPassText(undefined); iframeRef.current?.contentWindow?.postMessage({ skrimGame: 1, type: 'passed' }, '*'); }}
              className="min-h-12 px-8 rounded-2xl bg-pink-500 text-white font-bold"
            >
              I'm ready
            </button>
          </div>
        )}
        {error ? (
          <div className="text-center px-8">
            <p className="text-sm text-gray-300">{error}</p>
            <button type="button" onClick={() => navigate('/discover')} className="mt-4 min-h-11 px-5 rounded-xl bg-white/10 font-bold text-sm">Back to Discover</button>
          </div>
        ) : !game ? (
          <Loader2 className="w-8 h-8 animate-spin text-neon-purple" aria-label="Loading game" />
        ) : !frameUrl ? (
          <p className="text-sm text-gray-300 px-8 text-center">
            {game.isOwner ? 'Upload a version of your game to try it here.' : "This game isn't available."}
          </p>
        ) : (
          <iframe
            ref={iframeRef}
            key={frameUrl}
            title={game.title}
            src={frameUrl}
            sandbox={sandbox}
            allow="fullscreen; autoplay; gamepad"
            referrerPolicy="no-referrer"
            className={`border-0 bg-black ${portrait ? 'h-full aspect-[9/16] max-w-full' : 'w-full h-full'}`}
          />
        )}
      </div>

      <p className="text-[10px] text-gray-500 text-center px-4 py-2 shrink-0">
        Made by a SkrimChat creator. Scores come from the game and don't earn coins.
      </p>
    </div>
  );
}
