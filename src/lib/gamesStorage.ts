import { startGameSession, submitScore, getLeaderboard, CLIENT_GAME_ID_TO_REAL_TYPE, type LeaderboardEntry } from './gamesApi';
import { DEFAULT_AVATAR } from './defaultAvatar';

export interface GameScore {
  playerName: string;
  avatar?: string;
  score: number;
  timestamp: number;
  /** Real leaderboard rows only: the player's username, for opening their profile. */
  username?: string | null;
  /** Real leaderboard rows only: this row is the signed-in player. */
  isMe?: boolean;
}

const GAME_LABELS: Record<string, string> = {
  snake: 'Snake', lagori: 'Lagori', kancha: 'Kancha strike', quiz: 'Quiz',
  kabaddi: 'Kabaddi', ludo: 'Ludo', gillidanda: 'Gilli Danda',
  mafia: 'Mafia', tictactoe: 'Tic Tac Toe', snakesladders: 'Snakes & Ladders',
  truthdare: 'Truth or Dare', emoji: 'Emoji Guess', wordchain: 'Word Chain',
  bluffquiz: 'Bluff Quiz', bubbleshooter: 'Bubble Shooter', awaaz: 'Awaaz Uchhal', vanara: 'Vanara Veer', mitti: 'Mitti', teer: 'Swayamvar Teer', betaal: 'Vikram aur Betaal', vanik: 'Vanik', scambuster: 'UPI Scam Buster', gully: 'Gully Cricket Super Over', dharmakshetra: 'Dharmakshetra', sanjeevani: 'Sanjeevani', unbound: 'India Unbound', platestack: 'Shaadi Plate Stack', localtrain: 'Local Train Rush', bullettrain: 'Bullet Train Sprint', ghatroad: 'Ghat Road Rider', autowala: 'Auto Wala', gaadipark: 'Gaadi Park Karo', chaitapri: 'Chai Tapri Tycoon', indusseal: 'Indus Seal Decoder', gaganyaan: 'Gaganyaan Docking', chandrayaan: 'Chandrayaan Rover Run', bharat2047: 'Bharat 2047 City Builder',
};

/**
 * Saves a finished game's score on the server (a real one-time game
 * session → submit), which also awards real coins and Pulse points and
 * puts you on the real leaderboard. Returns your rank (1 = top), or 0.
 * Offline / server errors fall back to this device only.
 */
export async function saveGameScore(gameId: string, score: number, playerName: string, avatar?: string): Promise<number> {
  return (await saveGameScoreDetailed(gameId, score, playerName, avatar)).rank;
}

/** Tells the app a game score or level couldn't be saved online (a short notice is shown). */
export function notifyGameSaveFailed(): void {
  try { window.dispatchEvent(new Event('skrimchat_game_save_failed')); } catch { /* not in a browser */ }
}

/** Same as saveGameScore, plus the coins the server actually added and whether it was saved online. */
export async function saveGameScoreDetailed(
  gameId: string, score: number, playerName: string, avatar?: string,
): Promise<{ rank: number; coinsAwarded: number | null; savedOnline: boolean }> {
  const type = CLIENT_GAME_ID_TO_REAL_TYPE[gameId];
  if (!type) return { rank: saveGameScoreLocal(gameId, score, playerName, avatar), coinsAwarded: null, savedOnline: false };
  let coinsAwarded: number | null = null;
  try {
    const session = await startGameSession(type);
    const result = await submitScore(type, session.sessionToken, Math.max(0, Math.round(score)));
    if (result.ok === false) throw new Error(result.message);
    coinsAwarded = result.coinsAwarded;
    saveGameScoreLocal(gameId, score, playerName, avatar); // keep "your best" handy offline
  } catch (err) {
    console.warn('Score not saved on the server — kept on this device for now.', err);
    notifyGameSaveFailed();
    return { rank: saveGameScoreLocal(gameId, score, playerName, avatar), coinsAwarded: null, savedOnline: false };
  }
  try {
    const board = await getLeaderboard(type, { limit: 100 });
    const idx = board.findIndex(e => e.isMe);
    return { rank: idx >= 0 ? idx + 1 : 0, coinsAwarded, savedOnline: true };
  } catch {
    return { rank: 0, coinsAwarded, savedOnline: true };
  }
}

export function saveGameScoreLocal(gameId: string, score: number, playerName: string, avatar?: string): number {
  const key = `skrimgames_scores`;
  const all = JSON.parse(localStorage.getItem(key) || "{}");

  if (!all[gameId]) {
    all[gameId] = [];
  }

  all[gameId].push({
    playerName,
    avatar: avatar || DEFAULT_AVATAR,
    score,
    timestamp: Date.now()
  });

  // Keep top 100 per game:
  all[gameId] = all[gameId]
    .sort((a: GameScore, b: GameScore) => b.score - a.score)
    .slice(0, 100);

  localStorage.setItem(key, JSON.stringify(all));

  // (Coins are awarded by the server when the score is submitted — no
  // device-only coins here any more.)

  // Return the new rank
  const newRank = all[gameId].findIndex((s: GameScore) => s.score === score && s.playerName === playerName && s.timestamp >= Date.now() - 1000) + 1;
  return newRank;
}

/** The real leaderboard for one game (best score per player). */
export async function getGameScores(gameId: string): Promise<GameScore[]> {
  const type = CLIENT_GAME_ID_TO_REAL_TYPE[gameId];
  if (!type) return getGameScoresLocal(gameId);
  try {
    return (await getLeaderboard(type, { limit: 50 })).map(toGameScore);
  } catch {
    return getGameScoresLocal(gameId);
  }
}

const toGameScore = (e: LeaderboardEntry): GameScore => ({
  playerName: e.displayName || (e.username ? `@${e.username}` : 'Player'),
  avatar: e.avatarUrl || DEFAULT_AVATAR,
  score: e.score,
  timestamp: new Date(e.achievedAt).getTime() || Date.now(),
});

export function getGameScoresLocal(gameId: string): GameScore[] {
  const key = `skrimgames_scores`;
  const all = JSON.parse(localStorage.getItem(key) || "{}");
  return all[gameId] || [];
}

/** Real leaderboards for every game, keyed by the app's game id. */
export async function getAllScores(): Promise<Record<string, GameScore[]>> {
  const ids = ['snake', 'emoji', 'gilli', 'kancha', 'lagori', 'ludo', 'snakesladders', 'tictactoe', 'quiz', 'wordchain', 'bluff', 'bubble', 'truthdare'];
  const out: Record<string, GameScore[]> = {};
  await Promise.all(ids.map(async id => {
    try { out[id] = (await getLeaderboard(CLIENT_GAME_ID_TO_REAL_TYPE[id], { limit: 50 })).map(toGameScore); }
    catch { out[id] = getGameScoresLocal(id); }
  }));
  return out;
}

export function getAllScoresLocal(): Record<string, GameScore[]> {
  const key = `skrimgames_scores`;
  return JSON.parse(localStorage.getItem(key) || "{}");
}

// Generate dummy scores if empty
/**
 * Used to fill empty leaderboards with made-up players (Alex, Sam, Jordan…).
 * Leaderboards are real now — this only clears those old fake entries.
 */
export const initializeDummyScores = () => {
  try {
    const key = 'skrimgames_scores';
    const fake = new Set(['Alex', 'Sam', 'Jordan', 'Taylor', 'Casey', 'Morgan', 'Riley', 'Charlie', 'Skyler', 'Blake']);
    const all = JSON.parse(localStorage.getItem(key) || '{}');
    for (const g of Object.keys(all)) all[g] = (all[g] || []).filter((x: any) => !fake.has(x?.playerName));
    localStorage.setItem(key, JSON.stringify(all));
  } catch { /* ignore */ }
};
