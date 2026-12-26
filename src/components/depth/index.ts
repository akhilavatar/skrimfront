/**
 * 2.5D round 1 — the shared kit for flat views with depth (SVG and CSS, no
 * three.js, no WebGL). They show on every phone and laptop; on devices that
 * ask for less motion nothing moves by itself, but dragging and taps work.
 */
export { DepthCard, DepthLayer } from './DepthCard';
export { DepthDefs, depthFilter } from './DepthDefs';
export type { DepthFilter } from './DepthDefs';
export { PickButtons } from './PickButtons';
export type { PickItem } from './PickButtons';
export { SvgZodiacWheel, RASHI_TINTS } from './SvgZodiacWheel';
export type { WheelPlanet, SvgZodiacWheelProps } from './SvgZodiacWheel';
export { useDragTurn } from './useDragTurn';
export type { DragTurn } from './useDragTurn';
export { polar, ringSlice, shortestTurn, norm360 } from '../../lib/depth/svgMath';
