import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildCacheKey,
  clearMemoryCacheForTests,
  getOrFetch,
} from "@/lib/cache";

describe("server cache & in-flight deduplication", () => {
  beforeEach(() => {
    clearMemoryCacheForTests();
  });

  it("deduplicates concurrent in-flight fetches for the same key", async () => {
    let calls = 0;
    const key = buildCacheKey("poi", "35.01,135.76", "culture");

    const fetcher = async () => {
      calls += 1;
      await new Promise((r) => setTimeout(r, 40));
      return { value: { count: 42 }, provenance: "verified" as const };
    };

    const [a, b, c] = await Promise.all([
      getOrFetch(key, 60, fetcher),
      getOrFetch(key, 60, fetcher),
      getOrFetch(key, 60, fetcher),
    ]);

    expect(calls).toBe(1);
    expect(a.value.count).toBe(42);
    expect(b.value.count).toBe(42);
    expect(c.value.count).toBe(42);
  });

  it("serves warm memory cache on subsequent requests without re-fetching", async () => {
    const fetcher = vi.fn(async () => ({
      value: { ok: true },
      provenance: "verified" as const,
    }));
    const key = buildCacheKey("weather", "35.01", "135.77", "now", "7d");

    const first = await getOrFetch(key, 300, fetcher);
    const second = await getOrFetch(key, 300, fetcher);

    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(first.provenance).toBe("verified");
    expect(second.provenance).toBe("cached");
  });

  it("returns distinct cache keys for different coordinates or radii", () => {
    const k1 = buildCacheKey("poi", "35.00,135.70,35.05,135.80", "all");
    const k2 = buildCacheKey("poi", "38.70,-9.16,38.75,-9.11", "all");
    const k3 = buildCacheKey("poi", "35.00,135.70,35.05,135.80", "food");

    expect(k1).not.toBe(k2);
    expect(k1).not.toBe(k3);
  });
});
