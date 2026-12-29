/**
 * Counts premium requests per token per month. The in-memory store lives in
 * one server instance only, so it is a best-effort cap. When a Redis REST
 * store is configured (Upstash from the Vercel Marketplace: the
 * KV_REST_API_* or UPSTASH_REDIS_REST_* variables), the count is shared by
 * every instance and the cap holds.
 */
export interface UsageStore {
  /** Adds one to the count for `key` and returns the new count. */
  increment(key: string, ttlSeconds: number): Promise<number>;
}

export class MemoryUsageStore implements UsageStore {
  private counts = new Map<string, { count: number; expiresAt: number }>();

  async increment(key: string, ttlSeconds: number, now = Date.now()): Promise<number> {
    const current = this.counts.get(key);
    const entry = current && current.expiresAt > now ? current : { count: 0, expiresAt: now + ttlSeconds * 1000 };
    entry.count += 1;
    this.counts.set(key, entry);
    if (this.counts.size > 10_000) this.prune(now);
    return entry.count;
  }

  private prune(now: number) {
    for (const [key, entry] of this.counts) if (entry.expiresAt <= now) this.counts.delete(key);
  }
}

/**
 * Shared count in Redis over the Upstash REST API, with plain fetch (no SDK).
 * One pipeline call: INCR, then EXPIRE with NX so only the first request of
 * the month sets the expiry. Any failure throws, and the caller refuses the
 * request rather than letting it through uncounted.
 */
export class RedisRestUsageStore implements UsageStore {
  constructor(private url: string, private token: string, private fetchImpl: typeof fetch = (input, init) => fetch(input, init)) {}

  async increment(key: string, ttlSeconds: number): Promise<number> {
    const res = await this.fetchImpl(`${this.url.replace(/\/+$/, '')}/pipeline`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify([['INCR', key], ['EXPIRE', key, String(ttlSeconds), 'NX']]),
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) throw new Error(`usage store responded ${res.status}`);
    const out = await res.json() as Array<{ result?: unknown; error?: string }>;
    const count = Array.isArray(out) ? out[0]?.result : undefined;
    if (typeof count !== 'number') throw new Error('usage store gave no count');
    return count;
  }
}

/** Picks the shared Redis store when its URL and token are set, else memory. */
export function storeFromEnv(env: Record<string, string | undefined> = process.env): UsageStore {
  const url = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL;
  const token = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token && /^https:\/\//.test(url)) return new RedisRestUsageStore(url, token);
  return new MemoryUsageStore();
}

let store: UsageStore | undefined;
export const usageStore = () => (store ??= storeFromEnv());
export const setUsageStore = (next: UsageStore) => { store = next; };
/** True when the count is shared across server instances. */
export const usageStoreIsShared = () => usageStore() instanceof RedisRestUsageStore;

/** Key for a token's count in the current UTC month, e.g. `premium:abc:2026-11`. */
export const monthlyKey = (tokenId: string, now = new Date()) =>
  `premium:${tokenId}:${now.toISOString().slice(0, 7)}`;

/** Keeps a monthly count a little past the end of the longest month. */
export const MONTH_TTL_SECONDS = 32 * 24 * 60 * 60;
