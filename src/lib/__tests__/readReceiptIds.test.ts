import { describe, expect, it } from "vitest";
import { readReceiptIds } from "../readReceiptIds";

describe("readReceiptIds", () => {
  it("reads a batched receipt and an older single one", () => {
    expect([...readReceiptIds({ messageId: "c", messageIds: ["a", "b", "c"] })].sort()).toEqual(["a", "b", "c"]);
    expect([...readReceiptIds({ messageId: "x" })]).toEqual(["x"]);
  });
  it("ignores junk and caps the list", () => {
    expect(readReceiptIds(null).size).toBe(0);
    expect(readReceiptIds({ messageIds: [1, null, "ok"] })).toEqual(new Set(["ok"]));
    expect(readReceiptIds({ messageIds: Array.from({ length: 900 }, (_, i) => `m${i}`) }).size).toBe(500);
  });
});
