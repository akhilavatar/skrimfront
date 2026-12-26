/**
 * src/lib/sparkDecorations.ts
 *
 * SPK-B01: what's drawn on a Spark (text on the photo, photo filter, video
 * trim, tagged people, Challenge, Add Yours, link and countdown stickers)
 * used to stay on the poster's phone. It's now sent with the Spark as
 * `decorations` and read back for every viewer. The server checks every
 * field and caps the size (validators/contentSchemas.ts sparkDecorationsSchema).
 */

import { cleanStickers3D, type Sticker3D } from "./three/stickerList";

export type FilterPreset = "none" | "vivid" | "fade" | "noir" | "warm" | "cool" | "glow";

export interface SparkDecorations {
  textOverlay?: { text: string; x: number; y: number; color: "white" | "black" | "purple" };
  filter?: { preset: FilterPreset; brightness: number; contrast: number; saturation: number };
  trim?: { startS: number; endS: number };
  tags?: { username: string; x: number; y: number }[];
  isChallenge?: boolean;
  addYoursPrompt?: string;
  addYoursChainId?: string;
  link?: { url: string; label: string };
  countdown?: { label: string; targetMs: number };
  /** Round 6 (SPK-I03): a question viewers answer (only the poster sees answers). */
  question?: { prompt: string; x?: number; y?: number };
  /** Round 6 (SPK-I03): a poll with 2 to 4 choices. */
  poll?: { question: string; options: string[]; x?: number; y?: number };
  /** 3D round S1: up to 3 of SkrimChat's own 3D stickers (see lib/three/stickerList.ts). */
  sticker3d?: Sticker3D[];
  /** 3D round S1/S2: a frame with depth around the Spark. */
  frame3d?: Frame3D;
}

/** 3D round S1/S2: frame styles (the server accepts the same list). */
export const FRAME_3D_IDS = ["neon", "gold", "festival", "polaroid"] as const;
export type Frame3D = (typeof FRAME_3D_IDS)[number];
export function isFrame3D(x: unknown): x is Frame3D {
  return typeof x === "string" && (FRAME_3D_IDS as readonly string[]).includes(x);
}

const PRESETS: FilterPreset[] = ["none", "vivid", "fade", "noir", "warm", "cool", "glow"];
const clamp = (n: unknown, lo: number, hi: number, dflt: number) => {
  const v = Number(n);
  return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : dflt;
};

/** The CSS filter for a saved photo filter (same look as the creator's preview). */
export function filterCss(f: SparkDecorations["filter"] | undefined | null): string | undefined {
  if (!f) return undefined;
  const preset: Record<FilterPreset, string> = {
    none: "",
    vivid: "saturate(1.8) contrast(1.1)",
    fade: "brightness(1.1) saturate(0.7) contrast(0.9)",
    noir: "grayscale(1) contrast(1.2)",
    warm: "sepia(0.4) saturate(1.3) brightness(1.05)",
    cool: "hue-rotate(20deg) saturate(1.2) brightness(0.95)",
    glow: "brightness(1.15) saturate(1.4) contrast(1.05)",
  };
  return [preset[f.preset] || "", `brightness(${f.brightness}%) contrast(${f.contrast}%) saturate(${f.saturation}%)`].filter(Boolean).join(" ");
}

/** Builds the decorations to send from the creator's Spark object. Leaves out anything empty or unsafe. */
export function decorationsFromSpark(spark: any): SparkDecorations | undefined {
  const d: SparkDecorations = {};
  const isImage = spark?.type === "image";
  const isVideo = spark?.type === "video";
  const ov = spark?.textOverlay;
  if (isImage && ov && String(ov.text || "").trim()) {
    d.textOverlay = {
      text: String(ov.text).trim().slice(0, 200),
      x: clamp(ov.position?.x, 0, 100, 50),
      y: clamp(ov.position?.y, 0, 100, 50),
      color: ov.color === "black" ? "black" : ov.color === "purple" ? "purple" : "white",
    };
  }
  const f = spark?.imageFilter;
  if (isImage && f) {
    const filter = {
      preset: (PRESETS.includes(f.preset) ? f.preset : "none") as FilterPreset,
      brightness: clamp(f.brightness, 50, 150, 100),
      contrast: clamp(f.contrast, 50, 150, 100),
      saturation: clamp(f.saturation, 0, 200, 100),
    };
    if (filter.preset !== "none" || filter.brightness !== 100 || filter.contrast !== 100 || filter.saturation !== 100) d.filter = filter;
  }
  const t = spark?.trim;
  if (isVideo && t && Number(t.endS) > Number(t.startS)) {
    d.trim = { startS: clamp(t.startS, 0, 600, 0), endS: clamp(t.endS, 0, 600, 0) };
  }
  if (isImage && Array.isArray(spark?.taggedUsers)) {
    const tags = spark.taggedUsers
      .filter((u: any) => u && typeof u === "object" && u.username)
      .map((u: any) => ({ username: String(u.username).replace(/^@/, ""), x: clamp(u.position?.x, 0, 100, 50), y: clamp(u.position?.y, 0, 100, 50) }))
      .filter((u: any) => /^[A-Za-z0-9_.]{1,40}$/.test(u.username))
      .slice(0, 20);
    if (tags.length) d.tags = tags;
  }
  if (spark?.isChallenge) d.isChallenge = true;
  if (spark?.addYoursPrompt && String(spark.addYoursPrompt).trim()) d.addYoursPrompt = String(spark.addYoursPrompt).trim().slice(0, 150);
  if (spark?.addYoursChainId && !String(spark.addYoursChainId).startsWith("spark_")) d.addYoursChainId = String(spark.addYoursChainId).slice(0, 200);
  const link = spark?.linkSticker;
  if (link?.url && /^https:\/\//i.test(String(link.url).trim())) d.link = { url: String(link.url).trim().slice(0, 2048), label: String(link.label || "").trim().slice(0, 60) };
  const cd = spark?.countdownSticker;
  if (cd && Number.isFinite(Number(cd.targetMs)) && Number(cd.targetMs) > 0) d.countdown = { label: String(cd.label || "").trim().slice(0, 60), targetMs: Math.round(Number(cd.targetMs)) };
  const q = spark?.questionSticker;
  if (q && String(q.prompt || "").trim()) d.question = { prompt: String(q.prompt).trim().slice(0, 120) };
  const poll = spark?.pollSticker;
  if (poll && String(poll.question || "").trim() && Array.isArray(poll.options)) {
    const options = poll.options.map((o: unknown) => String(o ?? "").trim().slice(0, 40)).filter(Boolean).slice(0, 4);
    if (options.length >= 2) d.poll = { question: String(poll.question).trim().slice(0, 120), options };
  }
  // 3D round S1/S2: 3D stickers and the frame.
  const st3 = cleanStickers3D(spark?.stickers3d);
  if (st3.length) d.sticker3d = st3;
  if (isFrame3D(spark?.frame3d)) d.frame3d = spark.frame3d;
  return Object.keys(d).length ? d : undefined;
}

/** The fields SparkViewer already reads, filled from saved decorations. */
export function legacyFieldsFromDecorations(d: SparkDecorations | null | undefined): Record<string, unknown> {
  if (!d) return {};
  return {
    ...(d.textOverlay ? { textOverlay: { text: d.textOverlay.text, color: d.textOverlay.color, position: { x: d.textOverlay.x, y: d.textOverlay.y } } } : {}),
    ...(d.filter ? { imageFilter: d.filter } : {}),
    ...(d.trim ? { trim: d.trim } : {}),
    ...(d.tags?.length ? { taggedUsersPositions: d.tags.map((t) => ({ username: `@${t.username}`, position: { x: t.x, y: t.y } })) } : {}),
    ...(d.isChallenge ? { isChallenge: true, challengeText: "Try this challenge!" } : {}),
    ...(d.addYoursPrompt ? { addYoursPrompt: d.addYoursPrompt } : {}),
    ...(d.addYoursChainId ? { addYoursChainId: d.addYoursChainId } : {}),
    ...(d.link ? { linkSticker: { url: d.link.url, label: d.link.label || "Tap to view" } } : {}),
    ...(d.countdown ? { countdownSticker: { label: d.countdown.label || "Countdown", targetMs: d.countdown.targetMs } } : {}),
    ...(d.question ? { questionSticker: { prompt: d.question.prompt } } : {}),
    ...(d.poll ? { pollSticker: { question: d.poll.question, options: d.poll.options } } : {}),
    ...(d.sticker3d?.length ? { stickers3d: cleanStickers3D(d.sticker3d) } : {}),
    ...(isFrame3D(d.frame3d) ? { frame3d: d.frame3d } : {}),
  };
}
