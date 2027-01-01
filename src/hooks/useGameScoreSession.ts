import { useCallback, useRef, useState } from "react";
import { startGameSession, submitScore, RealScoreGameType } from "../lib/gamesApi";
import { notifyGameSaveFailed } from "../lib/gamesStorage";

export type ScoreSaveState = "idle" | "saving" | "saved" | "failed";

/**
 * Shared real-session wiring for Discover's two real-score-backed games
 * (Snake, Emoji Guess) — see gamesApi.ts's doc comment. `beginSession()`
 * is called right as gameplay starts and fires POST /games/:gameType/start
 * in the background (never blocks the game from starting); the returned
 * token is held via a Promise ref so `submitFinalScore` can await it
 * regardless of whether the start call already resolved by the time the
 * game ends. `submitFinalScore` is the single call site for
 * POST /games/:gameType/submit-score.
 *
 * `canRetry` is only true for a genuine network/server failure (thrown
 * GamesApiError) where the session token was never actually consumed —
 * an honest, EXPECTED rejection (expired/already-used/invalid session)
 * has nothing a retry could fix, since that exact playthrough's proof-of-
 * play window has already closed.
 */
export function useGameScoreSession(gameType: RealScoreGameType) {
  const sessionPromiseRef = useRef<Promise<string | null> | null>(null);
  const tokenConsumedRef = useRef(false);
  const [saveState, setSaveState] = useState<ScoreSaveState>("idle");
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [coinsAwarded, setCoinsAwarded] = useState<number | null>(null);
  const [canRetry, setCanRetry] = useState(false);

  const beginSession = useCallback(() => {
    setSaveState("idle");
    setSaveMessage(null);
    setCoinsAwarded(null);
    setCanRetry(false);
    tokenConsumedRef.current = false;
    sessionPromiseRef.current = startGameSession(gameType)
      .then((session) => session.sessionToken)
      .catch((err) => {
        console.warn(`[Games] Failed to start a real ${gameType} session — this run's score may not be saved.`, err);
        return null;
      });
  }, [gameType]);

  const levelInfoRef = useRef<{ level: number; won: boolean; pack?: string } | undefined>(undefined);
  const submitFinalScore = useCallback(
    async (score: number, levelInfo?: { level: number; won: boolean; pack?: string }) => {
      levelInfoRef.current = levelInfo;
      setSaveState("saving");
      setSaveMessage(null);
      setCanRetry(false);
      const token = await sessionPromiseRef.current;
      if (!token) {
        setSaveState("failed");
        setSaveMessage("Couldn't start a real game session for this run — your score wasn't saved to the leaderboard.");
        return;
      }
      try {
        const result = await submitScore(gameType, token, score, levelInfo);
        if (result.ok === false) {
          tokenConsumedRef.current = true;
          setSaveState("failed");
          setSaveMessage(result.message);
          return;
        }
        tokenConsumedRef.current = true;
        setSaveState("saved");
        setCoinsAwarded(result.coinsAwarded);
      } catch (err: any) {
        setSaveState("failed");
        notifyGameSaveFailed();
        setSaveMessage(err?.message || "Couldn't save your score — check your connection and try again.");
        setCanRetry(!tokenConsumedRef.current);
      }
    },
    [gameType],
  );

  const retry = useCallback(
    (score: number) => {
      if (!canRetry) return;
      submitFinalScore(score, levelInfoRef.current);
    },
    [canRetry, submitFinalScore],
  );

  return { beginSession, submitFinalScore, saveState, saveMessage, coinsAwarded, canRetry, retry };
}
