import { describe, it, expect } from "vitest";
import { resolvePlayUrl, sandboxFor, parseGameMessage, startModeFor } from "../creatorGames/player";

const SERVER = "http://localhost:4000";
const APP = "http://localhost:8080";

describe("Creator round 5 — game player", () => {
  it("opens local files from the server and production files from their own domain", () => {
    expect(resolvePlayUrl("/creator-games-files/g/v/index.html", SERVER)).toBe("http://localhost:4000/creator-games-files/g/v/index.html");
    expect(resolvePlayUrl("https://games.example.com/g/v/index.html", SERVER)).toBe("https://games.example.com/g/v/index.html");
    expect(resolvePlayUrl("http://evil.example.com/x.html", SERVER)).toBeNull();
    expect(resolvePlayUrl("javascript:alert(1)", SERVER)).toBeNull();
    expect(resolvePlayUrl("/other/path", SERVER)).toBeNull();
  });
  it("never lets a game act as the app or the server", () => {
    expect(sandboxFor("http://localhost:4000/creator-games-files/g/v/index.html", APP, SERVER)).toBe("allow-scripts allow-pointer-lock");
    expect(sandboxFor("https://app.example.com/x/index.html", "https://app.example.com", "https://api.example.com")).toBe("allow-scripts allow-pointer-lock");
    expect(sandboxFor("https://api.example.com/x/index.html", "https://app.example.com", "https://api.example.com")).toBe("allow-scripts allow-pointer-lock");
    expect(sandboxFor("https://games.example.com/g/v/index.html", "https://app.example.com", "https://api.example.com")).toBe("allow-scripts allow-pointer-lock allow-same-origin");
    for (const s of [sandboxFor("https://games.example.com/i.html", APP, SERVER)]) {
      expect(s).not.toContain("allow-top-navigation");
      expect(s).not.toContain("allow-popups");
      expect(s).not.toContain("allow-forms");
    }
  });
  it("reads only well-formed game messages", () => {
    expect(parseGameMessage({ skrimGame: 1, type: "ready" })).toEqual({ type: "ready" });
    expect(parseGameMessage({ skrimGame: 1, type: "score", score: 42 })).toEqual({ type: "score", score: 42 });
    expect(parseGameMessage({ skrimGame: 1, type: "gameOver" })).toEqual({ type: "gameOver", score: null });
    expect(parseGameMessage({ skrimGame: 1, type: "score", score: -1 })).toBeNull();
    expect(parseGameMessage({ skrimGame: 1, type: "score", score: 1.5 })).toBeNull();
    expect(parseGameMessage({ skrimGame: 1, type: "score", score: 2e9 })).toBeNull();
    expect(parseGameMessage({ skrimGame: 1, type: "navigate", url: "x" })).toBeNull();
    expect(parseGameMessage({ type: "score", score: 1 })).toBeNull();
    expect(parseGameMessage("score:5")).toBeNull();
  });
});

import { creatorGameLink, categoryEmoji, CREATOR_GAME_CATEGORIES } from "../creatorGamesApi";

describe("Creator round 7 — games in Discover", () => {
  it("builds a link that opens the game in the app", () => {
    expect(creatorGameLink("abc-123", "https://skrim.example")).toBe("https://skrim.example/games/c/abc-123");
    expect(creatorGameLink("a/b", "https://skrim.example")).toBe("https://skrim.example/games/c/a%2Fb");
  });
  it("has a picture for every category the server knows", () => {
    // Jan 2027: the same kinds as Discover's Games filters, in that order.
    expect(CREATOR_GAME_CATEGORIES.map((c) => c.id)).toEqual(["indian", "classic", "social", "couples", "puzzle"]);
    expect(categoryEmoji("puzzle")).toBe("🧩");
    expect(categoryEmoji("nope")).toBe("🎮");
  });
});

import { gameStatusLabel, MAX_GAME_ZIP_BYTES, creatorGamesErrorMessage, SERVER_MISSING_GAMES_MESSAGE } from "../creatorGamesApi";

describe("Creator round 8 — your games", () => {
  it("names every game state in plain words", () => {
    expect(gameStatusLabel("draft").text).toBe("Not uploaded yet");
    expect(gameStatusLabel("in_review").text).toBe("Waiting for review");
    expect(gameStatusLabel("live")).toEqual({ text: "Live in Discover", tone: "green" });
    expect(gameStatusLabel("rejected").text).toBe("Needs a change");
    expect(gameStatusLabel("hidden").tone).toBe("red");
  });
  it("matches the server's 50 MB zip limit", () => {
    expect(MAX_GAME_ZIP_BYTES).toBe(50 * 1024 * 1024);
  });
  it("says plainly when the server has no creator games yet", () => {
    const general404 = { success: false, error: { code: "NOT_FOUND", message: "Not found.", requestId: "r" } };
    expect(creatorGamesErrorMessage(404, general404, "x")).toBe(SERVER_MISSING_GAMES_MESSAGE);
    expect(creatorGamesErrorMessage(404, { success: false, error: "Game not found." }, "x")).toBe("Game not found.");
    expect(creatorGamesErrorMessage(500, {}, "fallback")).toBe("fallback");
  });
});

import { gradientFor, CATEGORY_GRADIENTS } from "../../components/creatorGames/CreatorGameArt";

describe("creator round 10: game cards", () => {
  it("has a colour for every kind of game, and a fallback", () => {
    for (const c of CREATOR_GAME_CATEGORIES) expect(CATEGORY_GRADIENTS[c.id]).toBeTruthy();
    expect(gradientFor("made-up")).toBe(CATEGORY_GRADIENTS.other);
  });
  it("resolves a local cover against the server address", () => {
    expect(resolvePlayUrl("/creator-games-files/g/v/cover.png", "http://localhost:4000")).toBe("http://localhost:4000/creator-games-files/g/v/cover.png");
  });
  it("Couples round 1: reads passPhone and picks how a game starts", () => {
    expect(parseGameMessage({ skrimGame: 1, type: "passPhone" })).toEqual({ type: "passPhone", text: null });
    expect(parseGameMessage({ skrimGame: 1, type: "passPhone", text: "  Your   turn, Priya " })).toEqual({ type: "passPhone", text: "Your turn, Priya" });
    expect((parseGameMessage({ skrimGame: 1, type: "passPhone", text: "x".repeat(200) }) as any).text).toHaveLength(80);
    expect(startModeFor("none", false)).toBe("solo");
    expect(startModeFor(undefined, true)).toBe("solo");
    expect(startModeFor("same_phone", false)).toBe("same_phone");
    expect(startModeFor("both", false)).toBe("same_phone");
    expect(startModeFor("both", true)).toBe("online");
    expect(startModeFor("same_phone", true)).toBe("same_phone");
  });
  it("Couples round 2: reads moves, refusing ones that are too big", () => {
    expect(parseGameMessage({ skrimGame: 1, type: "move", move: { pick: 2 } })).toEqual({ type: "move", move: { pick: 2 } });
    expect(parseGameMessage({ skrimGame: 1, type: "move" })).toEqual({ type: "move", move: null });
    expect(parseGameMessage({ skrimGame: 1, type: "move", move: "x".repeat(9000) })).toBeNull();
  });
});
