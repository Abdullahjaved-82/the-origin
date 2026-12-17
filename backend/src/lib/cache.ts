import { Redis } from "@upstash/redis";
import { env } from "../config/env.js";

/**
 * Upstash Redis cache with a strict "fail open" policy for reads.
 *
 * - If UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN are unset in
 *   development, caching is disabled and every call reports a miss.
 * - In production, env validation guarantees both credentials exist, so Redis
 *   is never silently bypassed. Runtime request errors still degrade to a cache
 *   miss so the API stays available, and are logged without leaking secrets.
 */
export const PRODUCT_CACHE_TTL_SECONDS = 60;

const KEY_PREFIX = "the-origin";

export const cacheKeys = {
  // Ignore old stock-derived limits while retaining the products:* invalidation pattern.
  productList: (): string => `${KEY_PREFIX}:products:v3:list`,
  productBySlug: (slug: string): string => `${KEY_PREFIX}:products:v3:slug:${slug}`,
} as const;

let client: Redis | null = null;
let cacheEnabled = false;

/** True when an Upstash Redis client is configured and usable. */
export function isCacheEnabled(): boolean {
  return cacheEnabled;
}

/**
 * Initialise the Upstash Redis REST client. Called once during startup.
 * Never throws: a cache outage must not prevent the API from serving traffic.
 */
export function initCache(): void {
  if (!env.UPSTASH_REDIS_REST_URL || !env.UPSTASH_REDIS_REST_TOKEN) {
    // Safe in development only; production is blocked during env validation.
    console.warn(
      "[cache] UPSTASH_REDIS_REST_URL/TOKEN not set — caching disabled (development bypass)."
    );
    cacheEnabled = false;
    return;
  }

  client = new Redis({
    url: env.UPSTASH_REDIS_REST_URL,
    token: env.UPSTASH_REDIS_REST_TOKEN,
  });

  cacheEnabled = true;
  console.info("[cache] Upstash Redis configured — caching enabled.");
}

/** Read a cached value. Returns null on miss, disabled cache, or any error. */
export async function cacheGet<T>(key: string): Promise<T | null> {
  if (!client || !cacheEnabled) return null;

  try {
    const value = await client.get<T>(key);
    return value ?? null;
  } catch (error) {
    console.error(
      `[cache] get failed for "${key}": ${(error as Error).message}`
    );
    return null;
  }
}

/** Write a value with a TTL in seconds. Errors are swallowed and logged. */
export async function cacheSet(
  key: string,
  value: unknown,
  ttlSeconds: number = PRODUCT_CACHE_TTL_SECONDS
): Promise<void> {
  if (!client || !cacheEnabled) return;

  try {
    await client.set(key, value, { ex: ttlSeconds });
  } catch (error) {
    console.error(
      `[cache] set failed for "${key}": ${(error as Error).message}`
    );
  }
}

/**
 * Invalidate a set of keys. Exposed now so future admin mutations can call it
 * without restructuring the cache layer.
 */
export async function cacheInvalidate(keys: string[]): Promise<void> {
  if (!client || !cacheEnabled || keys.length === 0) return;

  try {
    await client.del(...keys);
  } catch (error) {
    console.error(`[cache] invalidate failed: ${(error as Error).message}`);
  }
}

/** Invalidate everything product-related (list plus any single-product keys). */
export async function invalidateProductCache(): Promise<void> {
  if (!client || !cacheEnabled) return;

  try {
    const pattern = `${KEY_PREFIX}:products:*`;
    const keys: string[] = [];
    let cursor: string = "0";

    do {
      const result: [string, string[]] = await client.scan(cursor, {
        match: pattern,
        count: 100,
      });
      cursor = result[0];
      for (const key of result[1]) keys.push(key);
    } while (cursor !== "0");

    if (keys.length > 0) await client.del(...keys);
  } catch (error) {
    console.error(
      `[cache] product invalidation failed: ${(error as Error).message}`
    );
  }
}

/** Reset the client reference during shutdown (REST client has no open socket). */
export async function closeCache(): Promise<void> {
  client = null;
  cacheEnabled = false;
}
