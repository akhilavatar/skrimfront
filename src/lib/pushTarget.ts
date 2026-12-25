/** Skrim Rail round 16 — where a tapped phone push opens (kept apart so it can be tested alone). */
/** Where a tapped push should open. Pure, so it can be tested. */
export function pushTarget(data: Record<string, string> | undefined): string {
  const train = data?.railTrain;
  if (train && /^[A-Z0-9]{1,8}$/i.test(train)) return `/rail/train/${encodeURIComponent(train.toUpperCase())}`;
  return '/signal';
}
