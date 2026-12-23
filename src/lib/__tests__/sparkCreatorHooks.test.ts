import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * React needs the same hooks on every render. A hook placed below
 * `if (!isOpen) return null` in the Spark creator made it crash the moment
 * it opened (React error #310). Keep every hook above that line.
 */
describe("Spark creator hooks", () => {
  it("has no hook after its early return", () => {
    const src = readFileSync(resolve(__dirname, "../../components/SparkCreator.tsx"), "utf8").split("\n");
    const early = src.findIndex((l) => /^  if \(!isOpen\) return null;/.test(l));
    expect(early).toBeGreaterThan(0);
    const after = src.slice(early + 1).filter((l) => /^  \S/.test(l) && /\b(React\.)?use[A-Z]\w*\s*[<(]/.test(l));
    expect(after).toEqual([]);
  });
});
