/**
 * Improvement round 5 (CALL-I04, CALL-I06): small helpers for live cards and
 * the go-live check.
 */

/** Categories offered as quick filter chips on the Live screen. */
export const LIVE_CATEGORIES = ["Music", "Gaming", "Talk", "Study", "Cooking", "Fitness", "Art", "Tech"] as const;

/** "Starts in 2h 5m", "Starts in 4m", "Starting now". */
export function countdownLabel(scheduledAt: string | null | undefined, now: number = Date.now()): string {
  if (!scheduledAt) return "Scheduled";
  const at = Date.parse(scheduledAt);
  if (!Number.isFinite(at)) return "Scheduled";
  const mins = Math.ceil((at - now) / 60_000);
  if (mins <= 0) return "Starting now";
  if (mins < 60) return `Starts in ${mins}m`;
  const hours = Math.floor(mins / 60);
  const rest = mins % 60;
  if (hours < 24) return rest ? `Starts in ${hours}h ${rest}m` : `Starts in ${hours}h`;
  const days = Math.floor(hours / 24);
  return `Starts in ${days}d ${hours % 24}h`;
}

/** "No one watching yet", "1 watching", "1.2K watching". */
export function viewerLabel(count: number | null | undefined): string {
  const n = Math.max(0, Math.floor(count ?? 0));
  if (n === 0) return "No one watching yet";
  if (n < 1000) return `${n} watching`;
  if (n < 1_000_000) return `${(n / 1000).toFixed(n < 10_000 ? 1 : 0).replace(/\.0$/, "")}K watching`;
  return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M watching`;
}

/** The link that opens a live in the app. */
export function liveShareLink(origin: string, roomId: string): string {
  return `${origin.replace(/\/$/, "")}/live?room=${encodeURIComponent(roomId)}`;
}

/** The card title: the stream's own title, else "Name's live". */
export function liveTitle(s: { metadata?: { title?: string } | null; host_name?: string | null }): string {
  return s.metadata?.title?.trim() || (s.host_name ? `${s.host_name}'s live` : "Live stream");
}
