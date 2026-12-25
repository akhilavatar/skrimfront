/**
 * Skrim Rail — whether to show its entry points (sidebar row, Discover card).
 * Build setting VITE_RAIL_ENABLED=true; keep it off until RAIL_ENABLED is on
 * in the server too. The screens themselves also ask the server, so a direct
 * link shows an honest "not switched on" page either way.
 */
export function railEntryShown(): boolean {
  return (import.meta as any).env?.VITE_RAIL_ENABLED === 'true';
}
