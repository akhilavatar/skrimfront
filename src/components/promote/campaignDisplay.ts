// Shared display helpers for real AdCampaignRow data (promoteApi.ts),
// used by both PromoteHome.tsx and CampaignDashboard.tsx so the two lists
// never drift on how a real campaign's status/cost/dates are labeled.
//
// IMPORTANT: there is no ad-serving/analytics system anywhere in
// skrimchat-signaling's real Promote backend — AdCampaignRow has no
// impressions/engagements/spend/audience-reached/placement fields at all.
// Nothing here fabricates those numbers; UI that used to show them (the
// old mock Campaign shape) simply has nothing real to show in their place.

import { AdCampaignRow, AdCampaignStatus } from '../../lib/promoteApi';
import { SCOPE_LABELS } from '../../lib/mock/monetizationMockData';

export const STATUS_META: Record<AdCampaignStatus, { label: string; className: string; dot?: boolean }> = {
  active: { label: '🟢 Active', className: 'text-green-400 bg-green-500/10 border-green-500/20', dot: true },
  pending_start: { label: '🕐 Scheduled', className: 'text-neon-blue bg-neon-blue/10 border-neon-blue/20' },
  pending_payment: { label: '⏳ Awaiting payment', className: 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20' },
  paused: { label: '⏸ Paused', className: 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20' },
  completed: { label: '✓ Completed', className: 'text-gray-400 bg-white/5 border-white/10' },
  cancelled: { label: '✕ Cancelled', className: 'text-red-400 bg-red-500/10 border-red-500/20' },
};

export function campaignLocationLabel(c: AdCampaignRow): string {
  const scopeLabel = SCOPE_LABELS[c.reachScope];
  if (c.reachScope === 'worldwide') return scopeLabel;
  const parts = [c.targetCity, c.targetState, c.targetCountry].filter(Boolean);
  return parts.length > 0 ? `${scopeLabel} · ${parts[0]}` : scopeLabel;
}

export function campaignTotalRupees(c: AdCampaignRow): number {
  return Math.round(c.totalPaise / 100);
}

/** Real elapsed/total days from the campaign's own real startDate/endDate — never fabricated. */
export function campaignDayProgress(c: AdCampaignRow): { daysTotal: number; daysElapsed: number; daysLeft: number } {
  const start = new Date(c.startDate);
  const end = new Date(c.endDate);
  const today = new Date();
  const dayMs = 1000 * 60 * 60 * 24;
  const daysTotal = Math.max(1, Math.round((end.getTime() - start.getTime()) / dayMs) + 1);
  const elapsedRaw = Math.round((today.getTime() - start.getTime()) / dayMs);
  const daysElapsed = Math.min(daysTotal, Math.max(0, elapsedRaw));
  const daysLeft = Math.max(0, daysTotal - daysElapsed);
  return { daysTotal, daysElapsed, daysLeft };
}

export function campaignFormatLabel(c: AdCampaignRow): string {
  return c.format.charAt(0).toUpperCase() + c.format.slice(1);
}
