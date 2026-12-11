import { describe, expect, it } from "vitest";
import { kMeansClusterPois } from "@/lib/engine/clustering";
import {
  optimizeRouteOrder,
  totalRouteDistance,
} from "@/lib/engine/ordering";
import {
  computeFeedbackAdjustments,
  scorePoi,
} from "@/lib/engine/scoring";
import type { NormalizedPoi } from "@/lib/types";

function makePoi(
  id: string,
  lat: number,
  lng: number,
  overrides: Partial<NormalizedPoi> = {}
): NormalizedPoi {
  return {
    id,
    osmId: `node/${id}`,
    name: `Stop ${id}`,
    category: "culture",
    description: "",
    lat,
    lng,
    openingHours: "Hours not listed — verify locally",
    isOpeningHoursVerified: false,
    isIndoor: false,
    wheelchairAccessible: "unknown",
    sitelinksCount: 15,
    tagRichness: 4,
    estimatedDurationMins: 60,
    estimatedCostTier: "moderate",
    provenance: "verified",
    ...overrides,
  };
}

describe("Recommendation engine algorithms", () => {
  it("k-means++ clustering is deterministic, balanced, and groups nearby POIs", () => {
    const north = [
      makePoi("n1", 35.05, 135.75),
      makePoi("n2", 35.052, 135.753),
      makePoi("n3", 35.048, 135.748),
      makePoi("n4", 35.051, 135.751),
    ];
    const south = [
      makePoi("s1", 34.96, 135.77),
      makePoi("s2", 34.962, 135.773),
      makePoi("s3", 34.959, 135.768),
      makePoi("s4", 34.961, 135.771),
    ];
    const all = [...north, ...south];

    const run1 = kMeansClusterPois(all, 2, 2026);
    const run2 = kMeansClusterPois(all, 2, 2026);

    expect(run1).toEqual(run2);
    expect(run1).toHaveLength(2);
    expect(run1[0].length).toBe(4);
    expect(run1[1].length).toBe(4);

    // Each cluster should contain homogeneous regional stops
    const c0Prefixes = new Set(run1[0].map((p) => p.id[0]));
    expect(c0Prefixes.size).toBe(1);
  });

  it("NN + 2-opt tour is never worse than naive nearest-neighbour", () => {
    const stops = [
      makePoi("a", 35.0, 135.7),
      makePoi("b", 35.02, 135.72),
      makePoi("c", 35.0, 135.72),
      makePoi("d", 35.02, 135.7),
      makePoi("e", 35.01, 135.71),
    ];

    // Naive NN from index 0
    const remaining = stops.slice(1);
    const nn: NormalizedPoi[] = [stops[0]];
    while (remaining.length > 0) {
      const last = nn[nn.length - 1];
      let best = 0;
      let bestD = Infinity;
      for (let i = 0; i < remaining.length; i++) {
        const d = Math.hypot(last.lat - remaining[i].lat, last.lng - remaining[i].lng);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
      nn.push(remaining.splice(best, 1)[0]);
    }

    const optimized = optimizeRouteOrder(stops);
    expect(optimized).toHaveLength(stops.length);
    expect(totalRouteDistance(optimized)).toBeLessThanOrEqual(
      totalRouteDistance(nn) + 1e-12
    );
  });

  it("scoring weights favour matching interests, indoor on rainy days, and accessibility", () => {
    const museum = makePoi("m", 35.0, 135.7, {
      category: "museum",
      isIndoor: true,
      wheelchairAccessible: "yes",
      sitelinksCount: 35,
      estimatedCostTier: "shoestring",
    });
    const cliff = makePoi("c", 35.0, 135.7, {
      category: "viewpoint",
      isIndoor: false,
      wheelchairAccessible: "no",
      sitelinksCount: 5,
      estimatedCostTier: "elevated",
    });

    const ctx = {
      interests: ["museum"],
      budgetTier: "shoestring" as const,
      accessibilityNeeds: ["wheelchair"],
      weather: {
        date: "2026-12-11",
        tempMinC: 8,
        tempMaxC: 12,
        precipitationMm: 10,
        weatherCode: 63,
        condition: "Rain",
        isRainy: true,
        isLiveForecast: true,
      },
    };

    expect(scorePoi(museum, ctx)).toBeGreaterThan(scorePoi(cliff, ctx));
  });

  it("feedback adjustments clamp category deltas within [-0.3, +0.3]", () => {
    const positive = Array.from({ length: 10 }, () => ({
      category: "cafe",
      action: "saved" as const,
    }));
    const negative = Array.from({ length: 10 }, () => ({
      category: "museum",
      action: "skipped" as const,
    }));

    const adj = computeFeedbackAdjustments([...positive, ...negative]);
    expect(adj.cafe).toBe(0.3);
    expect(adj.museum).toBe(-0.3);
  });
});
