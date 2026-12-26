/**
 * 3D round V2 — turning a 360° spin by dragging (pure, tested). Dragging
 * across the whole picture turns the item once; frames wrap round.
 */
export function wrapIndex(i: number, n: number): number {
  if (n <= 0) return 0;
  return ((Math.round(i) % n) + n) % n;
}

/** Frame to show after dragging `dx` pixels from `start` across a picture `width` pixels wide. */
export function frameAfterDrag(start: number, dx: number, width: number, n: number): number {
  if (n <= 0 || !width) return 0;
  // Drag right = the item turns towards you from the left (earlier frames).
  return wrapIndex(start - (dx / width) * n, n);
}

/** Pinch zoom, kept between 1× and 3×. */
export function pinchScale(startScale: number, startDist: number, dist: number): number {
  if (!startDist) return startScale;
  return Math.max(1, Math.min(3, startScale * (dist / startDist)));
}
