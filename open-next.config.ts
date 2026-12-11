import { defineCloudflareConfig } from '@opennextjs/cloudflare';

// Default OpenNext-on-Cloudflare setup. No incremental cache is configured:
// store pages and API routes render per request, and durable app data
// (orders, stock, checkouts) lives in Upstash Redis — see src/lib/redis.ts.
export default defineCloudflareConfig();
