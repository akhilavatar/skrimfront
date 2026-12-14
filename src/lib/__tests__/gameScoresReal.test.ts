import { describe, expect, it, vi, beforeEach } from "vitest";

const g = vi.hoisted(() => ({
  startGameSession: vi.fn(async (type: string) => ({ sessionToken: `tok-${type}`, gameType: type })),
  submitScore: vi.fn(async () => ({ ok: true, coinsAwarded: 12 })),
  getLeaderboard: vi.fn(async () => [
    { rank: 1, isMe: false, displayName: "Kancha Queen", username: "kq", avatarUrl: null, score: 950, achievedAt: new Date().toISOString(), hasProfile: true },
    { rank: 2, isMe: true, displayName: null, username: "me", avatarUrl: null, score: 120, achievedAt: new Date().toISOString(), hasProfile: true },
  ]),
}));
vi.mock("../gamesApi", async () => ({ ...(await vi.importActual<any>("../gamesApi")), ...g }));
vi.mock("../../store/authStore", () => ({ useAuthStore: { getState: () => ({ user: { id: "id-me" } }) } }));
const store: Record<string, string> = {};
(globalThis as any).localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; }, removeItem: (k: string) => { delete store[k]; } };

import { saveGameScore, getGameScores, initializeDummyScores } from "../gamesStorage";

describe("game scores are real", () => {
  beforeEach(() => vi.clearAllMocks());

  it("a desi game's score goes through a real session and returns your real rank", async () => {
    const rank = await saveGameScore("gillidanda", 120, "Me");
    expect(g.startGameSession).toHaveBeenCalledWith("gilli");
    expect(g.submitScore).toHaveBeenCalledWith("gilli", "tok-gilli", 120);
    expect(rank).toBe(2);
  });

  it("leaderboards show real players, not made-up ones", async () => {
    const board = await getGameScores("kancha");
    expect(board.map(b => b.playerName)).toEqual(["Kancha Queen", "@me"]);
    store["skrimgames_scores"] = JSON.stringify({ snake: [{ playerName: "Alex", score: 4000 }, { playerName: "Me", score: 10 }] });
    initializeDummyScores();
    expect(JSON.parse(store["skrimgames_scores"]).snake.map((x: any) => x.playerName)).toEqual(["Me"]);
  });
});
