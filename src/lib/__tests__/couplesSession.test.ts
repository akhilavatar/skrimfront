import { describe, it, expect } from "vitest";
import { takeReadyMoves, couplesSessionPath, type MoveOrderState } from "../couplesGames/sessionHelpers";

describe("Couples round 2 — online moves", () => {
  it("hands the partner's moves over in order, skipping my own and repeats", () => {
    const st: MoveOrderState = { lastSeq: 0, pending: new Map() };
    expect(takeReadyMoves(st, [{ seq: 2, fromMe: false, move: "b" }])).toEqual([]);
    expect(takeReadyMoves(st, [{ seq: 1, fromMe: true, move: "a" }]).map((m) => m.move)).toEqual(["b"]);
    expect(takeReadyMoves(st, [{ seq: 2, fromMe: false, move: "b" }])).toEqual([]);
    expect(takeReadyMoves(st, [{ seq: 4, fromMe: false, move: "d" }, { seq: 3, fromMe: false, move: "c" }]).map((m) => m.move)).toEqual(["c", "d"]);
    expect(st.lastSeq).toBe(4);
  });
  it("opens a session's game in the right place", () => {
    expect(couplesSessionPath({ sessionId: "s1", kind: "creator", gameId: "g1", skrimId: null })).toBe("/games/c/g1?session=s1");
    expect(couplesSessionPath({ sessionId: "s2", kind: "skrim", gameId: null, skrimId: "knowme" })).toBe("/games/couples/knowme?session=s2");
  });
});
