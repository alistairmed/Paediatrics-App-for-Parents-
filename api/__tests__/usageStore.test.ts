import { describe, test, expect, vi } from 'vitest';
import { MemoryUsageStore, RedisRestUsageStore, storeFromEnv } from '../_lib/usageStore';

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body }) as Response;

describe('RedisRestUsageStore', () => {
  test('sends INCR then EXPIRE NX in one pipeline call and returns the count', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(ok([{ result: 4 }, { result: 0 }]));
    const store = new RedisRestUsageStore('https://example.upstash.io/', 'tok', fetchImpl as any);
    expect(await store.increment('premium:abc:2026-12', 99)).toBe(4);
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe('https://example.upstash.io/pipeline');
    expect(init.headers.Authorization).toBe('Bearer tok');
    expect(JSON.parse(init.body)).toEqual([['INCR', 'premium:abc:2026-12'], ['EXPIRE', 'premium:abc:2026-12', '99', 'NX']]);
  });

  test('throws on an HTTP error or a missing count, so the caller can fail closed', async () => {
    const bad = new RedisRestUsageStore('https://x', 't', vi.fn().mockResolvedValue({ ok: false, status: 500 }) as any);
    await expect(bad.increment('k', 1)).rejects.toThrow();
    const odd = new RedisRestUsageStore('https://x', 't', vi.fn().mockResolvedValue(ok([{ error: 'WRONGTYPE' }])) as any);
    await expect(odd.increment('k', 1)).rejects.toThrow();
  });
});

describe('storeFromEnv', () => {
  test('uses memory when nothing is set', () => {
    expect(storeFromEnv({})).toBeInstanceOf(MemoryUsageStore);
  });
  test('uses Redis with the Marketplace KV_ names or the UPSTASH_ names', () => {
    expect(storeFromEnv({ KV_REST_API_URL: 'https://a', KV_REST_API_TOKEN: 't' })).toBeInstanceOf(RedisRestUsageStore);
    expect(storeFromEnv({ UPSTASH_REDIS_REST_URL: 'https://a', UPSTASH_REDIS_REST_TOKEN: 't' })).toBeInstanceOf(RedisRestUsageStore);
  });
  test('ignores a URL without its token, or one that is not https', () => {
    expect(storeFromEnv({ KV_REST_API_URL: 'https://a' })).toBeInstanceOf(MemoryUsageStore);
    expect(storeFromEnv({ KV_REST_API_URL: 'http://a', KV_REST_API_TOKEN: 't' })).toBeInstanceOf(MemoryUsageStore);
  });
});
