/**
 * src/lib/promoteApi.ts
 *
 * Real Promote/Ads backend — skrimchat-signaling's `src/promoteRegistry.ts`
 * / `src/services/promoteService.ts` (`ad_campaigns` table), confirmed by
 * reading both directly, plus `src/validators/promoteSchemas.ts` for exact
 * field shapes. Mirrors calendarApi.ts's/userProfileApi.ts's conventions:
 * `getSignalingHttpUrl()` for the base URL, an access-token
 * `Authorization: Bearer` header (requireJwtAuth on every route), a typed
 * error class, no localStorage fallback.
 *
 * Reuses skrimchat-signaling's EXISTING real Razorpay infrastructure
 * (POST /payments/create-order + POST /payments/verify, signalingPayments.ts)
 * for the `razorpay` payment method — POST /ad-campaigns/:id/pay with
 * `paymentMethod: "razorpay"` only ever creates the order server-side;
 * activation happens later via the existing verify call (see
 * paymentsRegistry.ts's `maybeActivateAdCampaignPurchase`, wired to
 * `purchaseType: "ad_campaign"`). `skrim_coins` debits + activates in one
 * synchronous call — no separate verify step for that path.
 *
 * IMPORTANT — no ad-serving/analytics system exists anywhere in this
 * backend. `AdCampaignRow` below is the REAL, complete shape of a
 * campaign row — there is no impressions/engagements/spend/audience-
 * reached/placement data anywhere to fetch. Any UI consuming this must
 * not fabricate those numbers.
 */

import { getSignalingHttpUrl } from "./getSignalingUrl";
import { useAuthStore } from "../store/authStore";
import type { AdTargeting } from "./mock/monetizationMockData";

function authHeaders(): Record<string, string> {
  const accessToken = useAuthStore.getState().accessToken;
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

export class PromoteApiError extends Error {
  code:
    | "not_found"
    | "forbidden"
    | "not_eligible"
    | "insufficient_coins"
    | "age_check"
    | "conflict"
    | "invalid"
    | "network"
    | "rate_limited"
    | "unknown";
  /** Only present when code === "insufficient_coins" (POST /ad-campaigns/:id/pay's 402 response). */
  coinsNeeded?: number;
  /** Medium round 10 (PRO-B12): your real coin balance, on the same 402. */
  coinsBalance?: number;
  constructor(message: string, code: PromoteApiError["code"], coinsNeeded?: number, coinsBalance?: number) {
    super(message);
    this.code = code;
    this.coinsBalance = coinsBalance;
    this.coinsNeeded = coinsNeeded;
  }
}

function requireBaseUrl(): string {
  const baseUrl = getSignalingHttpUrl();
  if (!baseUrl) {
    throw new PromoteApiError("Promote isn't configured on this device yet (no signaling server URL).", "network");
  }
  return baseUrl;
}

async function parseJson(res: Response): Promise<any> {
  return res.json().catch(() => ({}));
}

/** Maps an HTTP status + the server's own machine-readable `code` (when present) onto PromoteApiError's code union. */
function errorFromResponse(res: Response, data: any): PromoteApiError {
  // Creator round 3: ads are a money tool and need an 18+ date of birth.
  if (data?.code === "AGE_CHECK_NEEDED" || data?.reason === "AGE_CHECK_NEEDED") {
    return new PromoteApiError(data?.error || "Add your date of birth to use ads.", "age_check");
  }
  if (data?.code === "NOT_ELIGIBLE") {
    return new PromoteApiError(data?.error || "You're not eligible to create ad campaigns yet.", "not_eligible");
  }
  if (data?.code === "INSUFFICIENT_COINS") {
    return new PromoteApiError(data?.error || "Not enough Skrim Coins to cover this campaign.", "insufficient_coins", data?.coinsNeeded, typeof data?.balance === "number" ? data.balance : undefined);
  }
  if (res.status === 404) return new PromoteApiError(data?.error || "Not found.", "not_found");
  if (res.status === 403) return new PromoteApiError(data?.error || "Forbidden.", "forbidden");
  if (res.status === 409) return new PromoteApiError(data?.error || "Conflict.", "conflict");
  if (res.status === 400) return new PromoteApiError(data?.error || "Invalid request.", "invalid");
  if (res.status === 429) return new PromoteApiError(data?.error || "Too many requests. Try again later.", "rate_limited");
  return new PromoteApiError(data?.error || `Request failed (HTTP ${res.status}).`, "unknown");
}

export type AdReachScope = "radius" | "city" | "state" | "country" | "worldwide";
export type AdFormat = "video" | "post" | "story" | "carousel";
export type AdGoal = "clicks" | "calls" | "whatsapp" | "followers" | "boost";
export type AdGender = "all" | "male" | "female";
export type AdDeviceTarget = "all" | "android" | "ios";
export type AdContentType = "pulse_post" | "spark" | "vibe";
export type AdCampaignStatus = "pending_payment" | "pending_start" | "active" | "paused" | "completed" | "cancelled";
export type AdPaymentMethod = "razorpay" | "skrim_coins";

export interface TargetingFields {
  reachScope: AdReachScope;
  country?: string;
  state?: string;
  city?: string;
  ageMin?: number;
  ageMax?: number;
  gender?: AdGender;
  interests?: string[];
  languages?: string[];
}

/**
 * Maps this app's UI targeting shape (monetizationMockData.ts's AdTargeting
 * — StepTargeting.tsx/StepBudget.tsx/PromoteScreen.tsx all share it) onto
 * the real POST /promote/estimate-reach + POST /ad-campaigns body shape.
 * Omits empty/null fields rather than sending them as `null` — the
 * server's zod schema treats them as optional-but-not-nullable, so an
 * explicit `null` would fail validation where omitting the key succeeds.
 * Single source of truth so the live reach estimate and the final campaign
 * creation call can never silently target something different.
 */
export function buildTargetingFields(targeting: AdTargeting): TargetingFields {
  const fields: TargetingFields = {
    reachScope: targeting.scope,
    ageMin: targeting.ageMin,
    ageMax: targeting.ageMax,
    gender: targeting.gender,
  };
  if (targeting.country) fields.country = targeting.country;
  if (targeting.state) fields.state = targeting.state;
  if (targeting.city) fields.city = targeting.city;
  if (targeting.interests.length > 0) fields.interests = targeting.interests;
  if (targeting.languages.length > 0) fields.languages = targeting.languages;
  return fields;
}

export interface EligibilityResult {
  eligible: boolean;
  reason?: string;
  /** Creator round 3: which step is missing. */
  code?: "NEEDS_POST" | "AGE_CHECK_NEEDED";
}

/** GET /promote/eligibility — real, server-side eligibility check (has published at least one real Pulse post/Spark/Vibe). No client-side role/isCreator flag exists anywhere in this app — this call is the only real source of truth. */
export async function checkEligibility(): Promise<EligibilityResult> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/promote/eligibility`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) throw errorFromResponse(res, data);
  return { eligible: !!data.eligible, reason: data.reason, code: data.code === "NEEDS_POST" || data.code === "AGE_CHECK_NEEDED" ? data.code : undefined };
}

export interface ReachEstimate {
  min: number;
  max: number;
}

/** POST /promote/estimate-reach — a real COUNT(*) against real accounts (±15% band), not a fabricated multiplier chain. */
export async function estimateReach(targeting: TargetingFields): Promise<ReachEstimate> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/promote/estimate-reach`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(targeting),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) throw errorFromResponse(res, data);
  return { min: data.estimatedReach?.min ?? 0, max: data.estimatedReach?.max ?? 0 };
}

/** Verbatim server field names — including the typo'd `basCostPaise` (not `baseCostPaise`), confirmed against promoteService.ts's real AdCost interface. */
export interface AdCost {
  reachScope: AdReachScope;
  durationDays: number;
  pricePerDayPaise: number;
  basCostPaise: number;
  gstPercent: number;
  gstPaise: number;
  totalPaise: number;
}

/** POST /promote/calculate-cost — real, server-computed flat-rate pricing + GST. Never trust a client-computed total for the actual charge — this is the authoritative number. */
export async function calculateCost(reachScope: AdReachScope, durationDays: number): Promise<AdCost> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/promote/calculate-cost`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ reachScope, durationDays }),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) throw errorFromResponse(res, data);
  return data.cost;
}

export interface AdCampaignRow {
  id: string;
  creatorUserId: string;
  format: AdFormat;
  contentType: AdContentType | null;
  contentId: string | null;
  creativeUrl: string | null;
  headline: string | null;
  ctaText: string | null;
  goal: AdGoal;
  destinationValue: string | null;
  reachScope: AdReachScope;
  targetCountry: string | null;
  targetState: string | null;
  targetCity: string | null;
  ageMin: number;
  ageMax: number;
  gender: AdGender;
  interests: string[];
  languages: string[];
  deviceTarget: AdDeviceTarget;
  frequencyCapPerDay: number;
  durationDays: number;
  basCostPaise: number;
  gstPaise: number;
  totalPaise: number;
  startDate: string;
  endDate: string;
  status: AdCampaignStatus;
  createdAt: string;
}

export interface CreateCampaignInput extends TargetingFields {
  format: AdFormat;
  /** Exactly one of (contentType + contentId) or creativeUrl must be provided — never both, never neither. */
  contentType?: AdContentType;
  contentId?: string;
  creativeUrl?: string;
  headline?: string;
  ctaText?: string;
  goal: AdGoal;
  destinationValue?: string;
  deviceTarget?: AdDeviceTarget;
  frequencyCapPerDay?: number;
  startDate: string; // ISO yyyy-mm-dd
  endDate: string; // ISO yyyy-mm-dd
}

export interface CreateCampaignResult {
  campaignId: string;
  amountDuePaise: number;
  breakdown: { baseCostPaise: number; gstPaise: number; totalPaise: number };
  campaign: AdCampaignRow;
}

/**
 * POST /ad-campaigns — creates a campaign in `pending_payment` status.
 * Real, server-side eligibility + (if contentType/contentId given) content-
 * ownership re-checks happen here — throws PromoteApiError with code
 * "not_eligible" (403) or "not_found"/"forbidden" (content) on rejection.
 */
export async function createCampaign(input: CreateCampaignInput): Promise<CreateCampaignResult> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/ad-campaigns`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(input),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) throw errorFromResponse(res, data);
  return {
    campaignId: data.campaignId,
    amountDuePaise: data.amountDuePaise,
    breakdown: data.breakdown,
    campaign: data.campaign,
  };
}

/** GET /ad-campaigns — the caller's own campaigns, newest first. */
export async function listCampaigns(): Promise<AdCampaignRow[]> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/ad-campaigns`, { headers: { ...authHeaders() } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) throw errorFromResponse(res, data);
  return Array.isArray(data.campaigns) ? data.campaigns : [];
}

export interface PayCampaignRazorpayResult {
  paymentMethod: "razorpay";
  orderId: string;
  amount: number;
  currency: string;
  keyId: string;
}

export interface PayCampaignCoinsResult {
  paymentMethod: "skrim_coins";
  coinsDebited: number;
  balance: { balance: number } | number | Record<string, unknown>;
  campaign: AdCampaignRow;
}

export type PayCampaignResult = PayCampaignRazorpayResult | PayCampaignCoinsResult;

/**
 * POST /ad-campaigns/:id/pay.
 * - "razorpay": only creates a real, server-persisted order — the campaign
 *   is NOT activated yet. Activation happens later, when the resulting
 *   Razorpay checkout is completed and verified via
 *   signalingPayments.ts's verifyPayment() (see that route's
 *   `maybeActivateAdCampaignPurchase`).
 * - "skrim_coins": debits real coins and activates the campaign
 *   synchronously, in this same call — `result.campaign.status` is already
 *   real (`active`/`pending_start`) by the time this resolves.
 * Throws PromoteApiError with code "insufficient_coins" (+ `coinsNeeded`)
 * for a real 402, "conflict" for an already-paid/no-longer-pending
 * campaign, "not_found" for an unknown/foreign campaign id.
 */
export async function payForCampaign(campaignId: string, paymentMethod: AdPaymentMethod): Promise<PayCampaignResult> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/ad-campaigns/${encodeURIComponent(campaignId)}/pay`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ paymentMethod }),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) throw errorFromResponse(res, data);
  if (data.paymentMethod === "skrim_coins") {
    return { paymentMethod: "skrim_coins", coinsDebited: data.coinsDebited, balance: data.balance, campaign: data.campaign };
  }
  return { paymentMethod: "razorpay", orderId: data.orderId, amount: data.amount, currency: data.currency, keyId: data.keyId };
}

/** POST /ad-campaigns/:id/pause — owner-only, active→paused only (409 otherwise). */
export async function pauseCampaign(campaignId: string): Promise<AdCampaignRow> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/ad-campaigns/${encodeURIComponent(campaignId)}/pause`, {
    method: "POST",
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) throw errorFromResponse(res, data);
  return data.campaign;
}

/** POST /ad-campaigns/:id/resume — owner-only, paused→active|pending_start only (409 otherwise). */
export async function resumeCampaign(campaignId: string): Promise<AdCampaignRow> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/ad-campaigns/${encodeURIComponent(campaignId)}/resume`, {
    method: "POST",
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) throw errorFromResponse(res, data);
  return data.campaign;
}

/** Medium round 10 (PRO-B08): real impressions and clicks for one campaign. */
export interface CampaignStats {
  campaignId: string;
  status: AdCampaignStatus;
  totalImpressions: number;
  totalClicks: number;
  ctrPercent: number;
  perDay: { date: string; impressions: number; clicks: number }[];
}

/** GET /ad-campaigns/:id/dashboard — owner-only (404 for anyone else). */
export async function getCampaignStats(campaignId: string): Promise<CampaignStats> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/ad-campaigns/${encodeURIComponent(campaignId)}/dashboard`, {
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) throw errorFromResponse(res, data);
  return data.dashboard;
}
