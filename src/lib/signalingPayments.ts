/**
 * src/lib/signalingPayments.ts
 *
 * Real Razorpay order creation + server-verified payment confirmation,
 * against skrimchat-signaling's `src/paymentsRegistry.ts` — POST
 * /payments/create-order and POST /payments/verify. Both routes are
 * `requireJwtAuth` (accessToken-only, same single checkpoint every other
 * authenticated signaling REST route uses — see deviceDirectory.ts), so
 * this follows that exact base-URL + auth-header pattern
 * (getSignalingHttpUrl() + `Authorization: Bearer <accessToken>`), NOT
 * apiClient (which targets config.apiBaseUrl, a separate, unconfirmed
 * third backend, and sends the ID token).
 *
 * Deliberately no client-fabricated fallback order on failure: a failed
 * create-order call throws, and callers must surface a real error state
 * (see PaymentModal.tsx/SharedPaymentModal.tsx's 'failed' phase) rather
 * than synthesizing a fake order id and proceeding — the whole point of
 * the real backend is that `verifyAndMarkPaid` rejects any order_id it
 * didn't itself create, so a fabricated order can never actually verify;
 * failing fast here is strictly better than failing later at verify time.
 */

import { getSignalingHttpUrl } from "./getSignalingUrl";
import { useAuthStore } from "../store/authStore";

function authHeaders(): Record<string, string> {
  const accessToken = useAuthStore.getState().accessToken;
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

async function parseJsonSafe(res: Response): Promise<any> {
  try {
    return await res.json();
  } catch {
    return {};
  }
}

export interface CreatedPaymentOrder {
  orderId: string;
  amount: number;
  currency: string;
  purchaseType: string;
  /** Razorpay's public "key id", handed back per-order by the server (config.razorpay.keyId) — not sourced from client config. */
  keyId: string;
}

/**
 * `amount` must be in the smallest currency unit (paise for INR) — this is
 * Razorpay's own contract, matched exactly by createOrderSchema server-side
 * (min 100 = ₹1, max 10,00,00,000 = ₹10,00,000). `purchaseType` must be
 * lowercase snake_case (createOrderSchema's regex) — e.g. "world_subscription",
 * "ad_campaign", "coin_pack".
 *
 * `referenceId` — required by the server whenever `purchaseType ===
 * 'world_subscription'` (createOrderSchema's `.refine`, Phase 14 gap-fix):
 * it's the target worldId, and hasValidWorldPayment can only match a paid
 * order back to a world join via (userId, 'world_subscription', worldId).
 * An order created without it for that purchaseType is rejected with a 400
 * before Razorpay Checkout ever opens. Optional for every other
 * purchaseType, unchanged.
 */
export async function createPaymentOrder(
  amount: number,
  currency: string,
  purchaseType: string,
  referenceId?: string
): Promise<CreatedPaymentOrder> {
  const res = await fetch(`${getSignalingHttpUrl()}/payments/create-order`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ amount, currency, purchaseType, ...(referenceId ? { referenceId } : {}) }),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data?.success) {
    const err = new Error(data?.error || `Could not start payment (HTTP ${res.status}).`) as Error & { code?: string };
    if (typeof data?.code === "string") err.code = data.code;
    throw err;
  }
  return {
    orderId: data.orderId,
    amount: data.amount,
    currency: data.currency,
    purchaseType: data.purchaseType,
    keyId: data.keyId,
  };
}

/**
 * Response shape of a successful POST /payments/verify. `coinsCredited`/
 * `balance` are only present for `purchaseType: "coin_pack"`;
 * `campaignActivated`/`campaign` are only present for
 * `purchaseType: "ad_campaign"` (see paymentsRegistry.ts's
 * `maybeActivateAdCampaignPurchase` — activation happens synchronously as
 * part of this same verify call, so a caller never needs to poll for it).
 */
export interface VerifyPaymentResult {
  success: true;
  coinsCredited?: number;
  balance?: unknown;
  campaignActivated?: boolean;
  campaign?: unknown;
  /** Medium round 10 (COI-B07): the server had already confirmed this payment. */
  alreadyVerified?: boolean;
}

export class VerifyPaymentError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "VerifyPaymentError";
    this.status = status;
  }
}

/**
 * Verifies a completed Razorpay checkout against the order created above.
 * Throws (with the server's own error message where available) on any
 * non-success outcome — order not found / already verified / invalid
 * signature / rate limited — so callers must treat anything other than a
 * clean resolve as "payment did not go through," never grant access on a
 * caught error.
 *
 * Returns the server's real response body (additive — previously
 * `Promise<void>`) so callers whose `purchaseType` grants something
 * server-side synchronously (coin credit, ad campaign activation) can read
 * the real outcome directly from this same round trip instead of guessing
 * or polling. Existing callers that don't need this can keep ignoring the
 * return value.
 */
export async function verifyPayment(
  razorpay_order_id: string,
  razorpay_payment_id: string,
  razorpay_signature: string
): Promise<VerifyPaymentResult> {
  const res = await fetch(`${getSignalingHttpUrl()}/payments/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ razorpay_order_id, razorpay_payment_id, razorpay_signature }),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data?.success) {
    throw new VerifyPaymentError(data?.error || `Payment verification failed (HTTP ${res.status}).`, res.status);
  }
  return data as VerifyPaymentResult;
}

/**
 * Medium round 10 (COI-B07): once Razorpay says the money was taken, a
 * failed confirmation must not read as "payment failed". This retries the
 * confirmation (the server treats a repeat of the same payment as already
 * done), treats 409 "order already paid" as done, and otherwise says the
 * money may have gone through so nobody pays twice.
 */
export const PAYMENT_UNCONFIRMED_MESSAGE =
  "Your payment may have gone through, but we couldn't confirm it yet. Please don't pay again. Check back in a few minutes; if it still isn't there, contact support.";

export async function verifyPaymentWithRetry(
  razorpay_order_id: string,
  razorpay_payment_id: string,
  razorpay_signature: string,
  attempts = 3
): Promise<VerifyPaymentResult> {
  let lastError: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await verifyPayment(razorpay_order_id, razorpay_payment_id, razorpay_signature);
    } catch (err) {
      lastError = err;
      if (err instanceof VerifyPaymentError) {
        if (err.status === 409) return { success: true, alreadyVerified: true };
        // A bad signature or a wrong order won't fix itself on retry.
        if (err.status >= 400 && err.status < 500 && err.status !== 429) break;
      }
      if (i < attempts - 1) await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
    }
  }
  console.error("Payment confirmation failed:", lastError);
  throw new Error(PAYMENT_UNCONFIRMED_MESSAGE);
}
