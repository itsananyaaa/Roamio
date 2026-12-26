import "server-only";
import { createHash } from "node:crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { Provenance } from "@/lib/types";

export const CACHE_TTL = {
  POIS: 7 * 24 * 60 * 60, // 7 days
  IMAGES: 7 * 24 * 60 * 60, // 7 days
  WIKIDATA: 7 * 24 * 60 * 60, // 7 days
  WEATHER: 3 * 60 * 60, // 3 hours
  GEOCODE: 24 * 60 * 60, // 24 hours
  ROUTES: 24 * 60 * 60, // 24 hours
} as const;

const MAX_MEMORY_ENTRIES = 250;

interface MemoryCacheEntry {
  payload: unknown;
  expiresAtMs: number;
  cachedAt: string;
}

const memoryCache = new Map<string, MemoryCacheEntry>();
const inFlight = new Map<string, Promise<CacheResult<unknown>>>();

function setMemoryCache(key: string, entry: MemoryCacheEntry): void {
  if (memoryCache.has(key)) {
    memoryCache.delete(key);
  }
  memoryCache.set(key, entry);
  while (memoryCache.size > MAX_MEMORY_ENTRIES) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey === undefined) break;
    memoryCache.delete(oldestKey);
  }
}

export function hashPart(input: string): string {
  return createHash("sha256").update(input).digest("hex").slice(0, 16);
}

export function buildCacheKey(namespace: string, ...parts: string[]): string {
  const joined = parts.map((p) => p.trim().toLowerCase()).join(":");
  return `${namespace}:v1:${hashPart(joined)}`;
}

export interface CacheResult<T> {
  value: T;
  provenance: Provenance;
  cachedAt?: string;
  stale: boolean;
}

export async function getOrFetch<T>(
  key: string,
  ttlSeconds: number,
  fetcher: () => Promise<{ value: T; provenance?: Provenance }>
): Promise<CacheResult<T>> {
  const nowMs = Date.now();
  const admin = createSupabaseAdminClient();

  let staleCandidate: { payload: T; cachedAt: string } | null = null;

  // 1. Check in-memory cache first
  const mem = memoryCache.get(key);
  if (mem) {
    if (mem.expiresAtMs > nowMs) {
      return {
        value: mem.payload as T,
        provenance: "cached",
        cachedAt: mem.cachedAt,
        stale: false,
      };
    }
    staleCandidate = {
      payload: mem.payload as T,
      cachedAt: mem.cachedAt,
    };
  }

  // 2. Check Supabase api_cache table (service_role)
  if (admin) {
    try {
      const { data } = await admin
        .from("api_cache")
        .select("payload, expires_at")
        .eq("cache_key", key)
        .maybeSingle();

      if (data) {
        const expMs = new Date(data.expires_at).getTime();
        if (expMs > nowMs) {
          memoryCache.set(key, {
            payload: data.payload,
            expiresAtMs: expMs,
            cachedAt: data.expires_at,
          });
          return {
            value: data.payload as T,
            provenance: "cached",
            cachedAt: data.expires_at,
            stale: false,
          };
        }
        staleCandidate = {
          payload: data.payload as T,
          cachedAt: data.expires_at,
        };
      }
    } catch {
      // Ignore cache read error and proceed to live fetch
    }
  }

  // 3. Deduplicate concurrent in-flight fetches for the same key
  const existingFlight = inFlight.get(key);
  if (existingFlight) {
    return (await existingFlight) as CacheResult<T>;
  }

  // 4. Execute live fetcher
  const fetchPromise = (async (): Promise<CacheResult<T>> => {
    try {
      const fresh = await fetcher();
      const expiresAtIso = new Date(nowMs + ttlSeconds * 1000).toISOString();
      const cachedAtIso = new Date(nowMs).toISOString();

      setMemoryCache(key, {
        payload: fresh.value,
        expiresAtMs: nowMs + ttlSeconds * 1000,
        cachedAt: cachedAtIso,
      });

      if (admin) {
        await admin
          .from("api_cache")
          .upsert(
            {
              cache_key: key,
              payload: fresh.value as Record<string, unknown>,
              expires_at: expiresAtIso,
            },
            { onConflict: "cache_key" }
          )
          .then(() => undefined, () => undefined);
      }

      return {
        value: fresh.value,
        provenance: fresh.provenance ?? "verified",
        stale: false,
      };
    } catch (err) {
      // 5. On failure, return stale cache if available
      if (staleCandidate) {
        return {
          value: staleCandidate.payload,
          provenance: "cached",
          cachedAt: staleCandidate.cachedAt,
          stale: true,
        };
      }
      throw err;
    } finally {
      inFlight.delete(key);
    }
  })();

  inFlight.set(key, fetchPromise as Promise<CacheResult<unknown>>);
  return fetchPromise;
}

export function clearMemoryCacheForTests(): void {
  memoryCache.clear();
  inFlight.clear();
}
