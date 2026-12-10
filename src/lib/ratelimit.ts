import "server-only";

/**
 * In-memory token-bucket rate limiter per IP or user identifier.
 * For multi-region/serverless production scale beyond single-instance memory,
 * back this interface with a free-tier Upstash Redis or Postgres sliding window.
 */

interface Bucket {
  tokens: number;
  lastRefillMs: number;
}

const buckets = new Map<string, Bucket>();

export interface RateLimitConfig {
  capacity: number;
  refillPerSecond: number;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
  remaining: number;
}

export function checkRateLimit(
  key: string,
  config: RateLimitConfig = { capacity: 20, refillPerSecond: 0.5 }
): RateLimitResult {
  const now = Date.now();
  const existing = buckets.get(key) ?? {
    tokens: config.capacity,
    lastRefillMs: now,
  };

  const elapsedSeconds = Math.max(0, (now - existing.lastRefillMs) / 1000);
  const replenished = Math.min(
    config.capacity,
    existing.tokens + elapsedSeconds * config.refillPerSecond
  );

  if (replenished < 1) {
    const needed = 1 - replenished;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil(needed / config.refillPerSecond)
    );
    buckets.set(key, { tokens: replenished, lastRefillMs: now });
    return {
      allowed: false,
      retryAfterSeconds,
      remaining: 0,
    };
  }

  const remaining = replenished - 1;
  buckets.set(key, { tokens: remaining, lastRefillMs: now });
  return {
    allowed: true,
    retryAfterSeconds: 0,
    remaining: Math.floor(remaining),
  };
}

export function getClientIdentifier(request: Request, userId?: string): string {
  if (userId) return `user:${userId}`;
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || "127.0.0.1";
  return `ip:${ip}`;
}
