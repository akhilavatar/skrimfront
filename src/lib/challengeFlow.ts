import { recordGameChallengeResult } from './gameChallengesApi';

/**
 * Maps the game ids used in AVAILABLE_GAMES / chat challenge messages
 * to the actual route slugs registered in App.tsx. These don't all match
 * 1:1 (e.g. "tic_tac_toe" -> "/games/tictactoe"), which is why challenge
 * accept needs this table instead of guessing the path from the id.
 */
export const GAME_ROUTES: Record<string, string> = {
  snake: '/games/snake',
  tic_tac_toe: '/games/tictactoe',
  emoji_guess: '/games/emoji',
  quiz: '/games/quiz',
  snakes_ladders: '/games/snakesladders',
};

export interface ChallengeContext {
  chatId: string;
  messageId: string;
  scoreToBeat: number;
  opponentName: string;
  isChallenger: boolean;
  /** Present only for the three real, server-authoritative multiplayer games (tic_tac_toe/snakes_ladders/quiz_battle) — the real room id from POST /multiplayer/from-challenge/:challengeId, letting the game screen attach directly instead of going through matchmaking. Absent for every other game (solo score-verified, or no real backend at all). */
  roomId?: string;
  /** The real challenge id, when the challenge went through the server — used to record the result there so both players see it. */
  challengeId?: string;
}

/** Build the URL for a game screen, carrying challenge context as query params. */
export function buildChallengeGameUrl(gameId: string, ctx: ChallengeContext): string | null {
  const route = GAME_ROUTES[gameId];
  if (!route) return null;
  const params = new URLSearchParams({
    challenge: '1',
    chatId: ctx.chatId,
    messageId: ctx.messageId,
    scoreToBeat: String(ctx.scoreToBeat || 0),
    opponent: ctx.opponentName,
    asChallenger: ctx.isChallenger ? '1' : '0',
  });
  if (ctx.roomId) params.set('roomId', ctx.roomId);
  if (ctx.challengeId) params.set('challengeId', ctx.challengeId);
  return `${route}?${params.toString()}`;
}

/** Read challenge context (if any) from the current URL's search params. */
export function readChallengeContext(searchParams: URLSearchParams): ChallengeContext | null {
  if (searchParams.get('challenge') !== '1') return null;
  const chatId = searchParams.get('chatId');
  const messageId = searchParams.get('messageId');
  if (!chatId || !messageId) return null;
  return {
    chatId,
    messageId,
    scoreToBeat: Number(searchParams.get('scoreToBeat') || 0),
    opponentName: searchParams.get('opponent') || 'Opponent',
    isChallenger: searchParams.get('asChallenger') === '1',
    roomId: searchParams.get('roomId') || undefined,
    challengeId: searchParams.get('challengeId') || undefined,
  };
}

/**
 * Call this from a game screen's "game over" point when challenge context
 * is present. For a challenge that went through the server, it asks the
 * server to record the result; the server works out the winner from its
 * own records (the finished match, or the real submitted scores) and sends
 * the same result card to both players. `myScore` and `resultKind` are
 * kept for the call sites but no longer decide anything.
 *
 * A score game's own score submission can still be on its way when this
 * runs, so a "play a round first" answer is retried a few times.
 */
export function reportChallengeResult(ctx: ChallengeContext, _myScore?: number, _resultKind?: 'won' | 'lost' | 'draw') {
  if (!ctx.challengeId) return;
  const challengeId = ctx.challengeId;
  void (async () => {
    for (let attempt = 0; attempt < 4; attempt++) {
      const r = await recordGameChallengeResult(challengeId);
      if (r.ok === true || r.reason !== 'conflict') return;
      await new Promise((resolve) => setTimeout(resolve, 1500 * (attempt + 1)));
    }
  })();
}
