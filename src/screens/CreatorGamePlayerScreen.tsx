import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, Loader2, Flag } from 'lucide-react';
import { ReportGameSheet } from '../components/creatorGames/ReportGameSheet';
import { useHideBottomTabs } from '../store/bottomTabsStore';
import { getSignalingHttpUrl } from '../lib/getSignalingUrl';
import {
  getCreatorGame, startCreatorGamePlay, endCreatorGamePlay,
  type CreatorGame, CreatorGamesApiError,
} from '../lib/creatorGamesApi';
import { resolvePlayUrl, sandboxFor, parseGameMessage } from '../lib/creatorGames/player';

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
  useHideBottomTabs(true);

  const [game, setGame] = useState<CreatorGame | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [testMode, setTestMode] = useState(false);
  const [best, setBest] = useState<number | null>(null);
  const [lastScore, setLastScore] = useState<number | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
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
          {testMode ? (
            <p className="text-[11px] text-amber-300">Test: only you can see this until it's approved</p>
          ) : best !== null ? (
            <p className="text-[11px] text-neon-blue">Your best: {best.toLocaleString()}</p>
          ) : lastScore !== null ? (
            <p className="text-[11px] text-gray-400">Score: {lastScore.toLocaleString()}</p>
          ) : null}
        </div>
        {/* Creator round 6: anyone but the owner can report a live game. */}
        {game && !game.isOwner && game.status === 'live' && (
          <button type="button" aria-label="Report this game" onClick={() => setReportOpen(true)} className="w-11 h-11 rounded-full flex items-center justify-center text-gray-400 hover:bg-white/10">
            <Flag className="w-5 h-5" />
          </button>
        )}
      </header>
      {reportOpen && game && <ReportGameSheet gameId={game.gameId} title={game.title} onClose={() => setReportOpen(false)} />}

      <div className="flex-1 min-h-0 flex items-center justify-center bg-black">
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
