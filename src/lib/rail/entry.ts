/**
 * Skrim Rail — whether to show its entry points (sidebar row, Discover card).
 * On by default. Build with VITE_RAIL_ENABLED=false to hide it (and set
 * RAIL_ENABLED=false on the server). The screens themselves also ask the
 * server, so a direct link shows an honest "not switched on" page when the
 * server has it off.
 */
export function railEntryShown(): boolean {
  const v = String((import.meta as any).env?.VITE_RAIL_ENABLED ?? '').trim().toLowerCase();
  return v !== 'false' && v !== '0';
}
