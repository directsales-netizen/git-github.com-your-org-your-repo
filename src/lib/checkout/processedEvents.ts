import { globalSingleton } from '@/lib/globalStore';
import { redis, isRedisConfigured } from '@/lib/redis';

// Stripe and PayPal deliver webhooks at-least-once — this makes fulfillment
// idempotent against redelivery of the same event. Durable (Redis) in
// production so a retry landing on a different serverless instance can't
// fulfill the same payment twice; in-memory only as a local-dev fallback.
const PROCESSED = globalSingleton('processedStripeEvents', (): Set<string> => new Set());

/** Providers retry for at most a few days; 30 days is a generous ceiling. */
const PROCESSED_TTL_SECONDS = 60 * 60 * 24 * 30;

function processedKey(eventId: string): string {
  return `webhook:processed:${eventId}`;
}

export async function hasProcessedEvent(eventId: string): Promise<boolean> {
  if (isRedisConfigured()) {
    return (await redis.exists(processedKey(eventId))) === 1;
  }
  return PROCESSED.has(eventId);
}

export async function markEventProcessed(eventId: string): Promise<void> {
  if (isRedisConfigured()) {
    await redis.set(processedKey(eventId), 1, { ex: PROCESSED_TTL_SECONDS });
    return;
  }
  PROCESSED.add(eventId);
}

/**
 * Atomically claims an event for processing. Returns true only for the first
 * caller — two concurrent deliveries of the same event (e.g. a PayPal capture
 * response and its webhook arriving together) can't both fulfill it.
 */
export async function claimEvent(eventId: string): Promise<boolean> {
  if (isRedisConfigured()) {
    const result = await redis.set(processedKey(eventId), 1, { nx: true, ex: PROCESSED_TTL_SECONDS });
    return result === 'OK';
  }
  if (PROCESSED.has(eventId)) return false;
  PROCESSED.add(eventId);
  return true;
}

/** Undoes claimEvent() when processing fails, so a later retry can try again instead of the payment silently never being fulfilled. */
export async function releaseEvent(eventId: string): Promise<void> {
  if (isRedisConfigured()) {
    await redis.del(processedKey(eventId));
    return;
  }
  PROCESSED.delete(eventId);
}

/** Runs `fulfill` at most once per key, across concurrent requests and instances. Releases the claim if `fulfill` throws. */
export async function fulfillOnce(eventId: string, fulfill: () => Promise<void>): Promise<boolean> {
  if (!(await claimEvent(eventId))) return false;
  try {
    await fulfill();
    return true;
  } catch (error) {
    await releaseEvent(eventId);
    throw error;
  }
}
