/**
 * Shared Upstash Redis client for anything that needs storage durable
 * across serverless instances (Cloudflare Workers, Vercel functions) —
 * unlike src/lib/globalStore.ts's globalSingleton (in-memory, per-instance,
 * can vanish between two consecutive requests in production). Upstash talks
 * to Redis over HTTPS (fetch), so it works on Workers and Node alike.
 */
import { Redis } from '@upstash/redis';

function redisUrl(): string | undefined {
  return process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
}

function redisToken(): string | undefined {
  return process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
}

let client: Redis | null = null;

/**
 * Created on first use rather than at module load: on Cloudflare Workers,
 * environment variables/secrets are applied per request, so a client built
 * while modules are first evaluated could capture empty credentials.
 */
function getClient(): Redis {
  if (!client) client = new Redis({ url: redisUrl(), token: redisToken() });
  return client;
}

/** Same call surface as an Upstash `Redis` instance (redis.get, redis.hset, …), resolved lazily. */
export const redis: Redis = new Proxy({} as Redis, {
  get(_target, property) {
    const instance = getClient();
    const value = Reflect.get(instance, property, instance);
    return typeof value === 'function' ? value.bind(instance) : value;
  },
});

/**
 * True once either a direct Upstash integration's or the Vercel KV
 * integration's env vars are present. Callers that can tolerate degrading
 * to in-memory storage until this is configured should check this first —
 * see src/lib/admin/requests.ts and src/lib/checkout/inquiries.ts for the
 * pattern, which mirrors this codebase's existing "disabled until
 * configured" convention (src/lib/email/resend.ts, src/lib/sms/vonage.ts).
 */
export function isRedisConfigured(): boolean {
  return Boolean(redisUrl() && redisToken());
}
