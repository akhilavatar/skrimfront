/**
 * India Unbound — making a device safe (district 10). A device has five
 * coloured wires; the plotters' notebook (found in the case) gives a legend
 * of shapes to colours, and the device's panel shows three shapes. Cut the
 * three wires in that order. A wrong cut makes the device lock itself, and
 * the bomb squad has to come and take over, which costs time. Nothing ever
 * goes off, and nobody is ever hurt: this is a race against the clock.
 */
import { hash, rng, shuffle } from '../rng';

export const WIRE_COLOURS = ['red', 'blue', 'green', 'yellow', 'white', 'black'] as const;
export type WireColour = (typeof WIRE_COLOURS)[number];
export const SHAPES = ['▲', '●', '■', '◆', '★', '✚'] as const;
export interface DefusePuzzle { wires: WireColour[]; legend: { shape: string; colour: WireColour }[]; code: string[]; answer: number[] }

export function defusePuzzle(seed: number, device: number): DefusePuzzle {
  const r = rng(hash(`defuse:${device}`) ^ seed);
  const wires = shuffle(r, [...WIRE_COLOURS]).slice(0, 5) as WireColour[];
  const shapes = shuffle(r, [...SHAPES]);
  const legend = shuffle(r, [...WIRE_COLOURS]).map((colour, i) => ({ shape: shapes[i], colour }));
  const order = shuffle(r, [0, 1, 2, 3, 4]).slice(0, 3);
  const code = order.map((i) => legend.find((l) => l.colour === wires[i])!.shape);
  return { wires, legend, code, answer: order };
}
/** Seconds a device gives you before the bomb squad has to take over. */
export const DEVICE_SECONDS = 90;
