/**
 * Palm reading (palmistry round P2, Jan 2027): finds the hand on the phone and
 * measures it. Uses Google's MediaPipe Hand Landmarker (Apache-2.0). The model
 * file and Wasm engine are served by this app, so nothing is fetched from
 * outside and localhost behaves like the cloud. This module is only imported
 * by the palm screen, so the ~20 MB engine loads only for people who open it.
 *
 * The photo never leaves the phone: we measure and return three ratios.
 */
import { HandLandmarker, type HandLandmarkerResult, type Landmark } from '@mediapipe/tasks-vision';
import wasmLoaderPath from '@mediapipe/tasks-vision/wasm/vision_wasm_internal.js?url';
import wasmBinaryPath from '@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm?url';

export interface PalmMeasures {
  /** Palm length / palm width. */
  palmRatio: number;
  /** Middle finger length / palm length. */
  fingerRatio: number;
  /** Index finger length / ring finger length. */
  indexRing: number;
}

export interface HandFound {
  measures: PalmMeasures;
  /** Which hand the model thinks it sees (the person's own left or right). */
  side: 'left' | 'right' | null;
  /** The 21 points, 0–1 across and down the picture, for drawing the outline. */
  points: Array<{ x: number; y: number }>;
}

let landmarker: Promise<HandLandmarker> | null = null;

function getLandmarker(): Promise<HandLandmarker> {
  if (!landmarker) {
    landmarker = HandLandmarker.createFromOptions(
      { wasmLoaderPath, wasmBinaryPath },
      {
        baseOptions: { modelAssetPath: '/mediapipe/hand_landmarker.task', delegate: 'CPU' },
        runningMode: 'IMAGE',
        numHands: 1,
        minHandDetectionConfidence: 0.5,
      },
    ).catch((e) => {
      landmarker = null;
      throw e;
    });
  }
  return landmarker;
}

const dist = (a: Landmark, b: Landmark) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const path = (pts: Landmark[], ids: number[]) => ids.slice(1).reduce((s, id, i) => s + dist(pts[ids[i]], pts[id]), 0);
const round = (n: number) => Math.round(n * 1000) / 1000;

/**
 * Measure from the model's 3D points (metres, so the angle of the phone matters
 * less). The knuckle points sit inside the edge of the hand, so the width
 * between index and little-finger knuckles is widened by a quarter to match
 * the traditional across-the-palm measure.
 */
export function measuresFrom(world: Landmark[]): PalmMeasures {
  const palmLength = dist(world[0], world[9]);
  const palmWidth = dist(world[5], world[17]) * 1.25;
  const middle = path(world, [9, 10, 11, 12]);
  const index = path(world, [5, 6, 7, 8]);
  const ring = path(world, [13, 14, 15, 16]);
  return { palmRatio: round(palmLength / palmWidth), fingerRatio: round(middle / palmLength), indexRing: round(index / ring) };
}

/** Find one hand in a photo or camera frame; null when no hand is seen. */
export async function findHand(image: HTMLCanvasElement | HTMLImageElement | ImageBitmap): Promise<HandFound | null> {
  const lm = await getLandmarker();
  const r: HandLandmarkerResult = lm.detect(image);
  const world = r.worldLandmarks?.[0];
  const pts = r.landmarks?.[0];
  if (!world || !pts || world.length < 21) return null;
  const label = r.handedness?.[0]?.[0]?.categoryName?.toLowerCase();
  return {
    measures: measuresFrom(world),
    side: label === 'left' || label === 'right' ? label : null,
    points: pts.map((p) => ({ x: p.x, y: p.y })),
  };
}

/** Finger-bone pairs for drawing the found hand over the photo. */
export const HAND_LINES: Array<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17],
];
