import { NextResponse } from 'next/server';
import { globalSingleton } from '@/lib/globalStore';
import { redis, isRedisConfigured } from '@/lib/redis';

export interface PendingCheckoutItem {
  productId: string;
  title: string;
  price: number;
  quantity: number;
}

export interface PendingCheckout {
  email: string;
  name: string;
  items: PendingCheckoutItem[];
  shippingAddress: {
    line1: string;
    line2?: string;
    city: string;
    state: string;
    zip: string;
  };
  subtotal: number;
  createdAt: string;
  /** Set only when this Stripe session was created via purchase-inquiry approval, so the webhook can flip the originating PurchaseInquiry to 'converted'. */
  sourceInquiryId?: string;
  /** Optional customer-entered order note from the checkout page, surfaced to admin activity log on fulfillment. */
  notes?: string;
  /**
   * Which payment rail created this — stamped onto the resulting order so
   * admin refunds know which provider API to call. Deliberately no
   * `providerReference` field here: for PayPal, the only id known when this
   * is stashed is the Order ID (the map key), but refunds need the *capture*
   * id, which only exists after capture succeeds. Fulfillment always passes
   * the real, final reference explicitly (see fulfillPendingCheckout in
   * src/app/api/webhooks/stripe/route.ts) rather than trusting a stashed one.
   */
  paymentProvider: 'stripe' | 'paypal';
  /** Captured once at checkout-creation time — carried through to the order record for the fraud review queue. */
  clientIp?: string;
  phone?: string;
}

/**
 * Bridges "checkout created" to "webhook confirms payment" — no order exists
 * until the webhook fires, so a browser tab closed before payment never
 * creates a phantom order.
 *
 * This MUST be durable in production: the request that creates the checkout
 * and the webhook that confirms payment usually run on different serverless
 * instances with no shared memory. When the webhook can't find the pending
 * checkout it skips fulfillment — the customer is charged but no order is
 * created. So: Redis when configured (see src/lib/redis.ts), in-memory only
 * as a local-dev fallback. Checkout routes refuse to start a payment in
 * production without Redis — see requireDurableCheckoutStorage().
 */
const PENDING = globalSingleton('pendingCheckouts', (): Map<string, PendingCheckout> => new Map());

/** Abandoned checkouts expire on their own; 7 days comfortably covers async payment methods and webhook retries. */
const PENDING_TTL_SECONDS = 60 * 60 * 24 * 7;

function pendingKey(id: string): string {
  return `checkout:pending:${id}`;
}

export async function stashPendingCheckout(checkoutId: string, checkout: PendingCheckout): Promise<void> {
  if (isRedisConfigured()) {
    await redis.set(pendingKey(checkoutId), checkout, { ex: PENDING_TTL_SECONDS });
    return;
  }
  console.warn('[checkout/pending] Redis is not configured — pending checkouts are in memory only. See src/lib/redis.ts.');
  PENDING.set(checkoutId, checkout);
}

export async function getPendingCheckout(checkoutId: string): Promise<PendingCheckout | null> {
  if (isRedisConfigured()) {
    return (await redis.get<PendingCheckout>(pendingKey(checkoutId))) ?? null;
  }
  return PENDING.get(checkoutId) ?? null;
}

export async function deletePendingCheckout(checkoutId: string): Promise<void> {
  if (isRedisConfigured()) {
    await redis.del(pendingKey(checkoutId));
    return;
  }
  PENDING.delete(checkoutId);
}

/**
 * Called by every route that starts a payment, before contacting Stripe or
 * PayPal. In production, without Redis the payment confirmation can't find
 * this checkout and the customer would be charged with no order created —
 * so refuse to start the payment at all. Local dev keeps the in-memory
 * fallback (a single long-lived process, where memory is shared).
 */
export function requireDurableCheckoutStorage(): NextResponse | null {
  if (isRedisConfigured() || process.env.NODE_ENV !== 'production') return null;
  console.error('[checkout] Refusing to start a payment: Redis is not configured, so the order could be lost after the customer pays. Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN.');
  return NextResponse.json({ error: 'Checkout is temporarily unavailable. Please try again later or contact us.' }, { status: 503 });
}
