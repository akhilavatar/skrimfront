import { describe, expect, it } from "vitest";
import { decorationsFromSpark, filterCss, legacyFieldsFromDecorations } from "../sparkDecorations";

describe("Spark decorations (SPK-B01)", () => {
  it("sends what was drawn on a photo Spark and reads it back the same way", () => {
    const spark = {
      type: "image",
      textOverlay: { text: " Hi there ", position: { x: 30, y: 70 }, color: "purple" },
      imageFilter: { preset: "warm", brightness: 110, contrast: 100, saturation: 90 },
      taggedUsers: [{ username: "@asha_k", position: { x: 10, y: 20 } }],
      isChallenge: true,
      linkSticker: { url: "https://shop.example", label: "Shop" },
    };
    const d = decorationsFromSpark(spark)!;
    expect(d.textOverlay).toEqual({ text: "Hi there", x: 30, y: 70, color: "purple" });
    expect(d.tags).toEqual([{ username: "asha_k", x: 10, y: 20 }]);
    const back = legacyFieldsFromDecorations(d) as any;
    expect(back.textOverlay.position).toEqual({ x: 30, y: 70 });
    expect(back.taggedUsersPositions[0].username).toBe("@asha_k");
    expect(back.isChallenge).toBe(true);
    expect(back.linkSticker.url).toBe("https://shop.example");
    expect(filterCss(back.imageFilter)).toContain("sepia");
  });

  it("leaves out empty, default and unsafe parts", () => {
    expect(decorationsFromSpark({ type: "text", text: "hello" })).toBeUndefined();
    expect(decorationsFromSpark({ type: "image", imageFilter: { preset: "none", brightness: 100, contrast: 100, saturation: 100 } })).toBeUndefined();
    expect(decorationsFromSpark({ type: "image", linkSticker: { url: "javascript:alert(1)", label: "x" } })).toBeUndefined();
    expect(decorationsFromSpark({ type: "video", trim: { startS: 2, endS: 9 } })?.trim).toEqual({ startS: 2, endS: 9 });
    expect(decorationsFromSpark({ type: "image", addYoursChainId: "spark_123" })).toBeUndefined();
  });
});
