import { describe, expect, it, vi, afterEach } from "vitest";
import { clearMemoryCacheForTests } from "@/lib/cache";
import { getDayRoute } from "@/lib/services/routing";
import { getPoiImage } from "@/lib/services/images";

describe("day route geometry & POI image resolution", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    clearMemoryCacheForTests();
  });

  it("returns OSRM road geometry and per-leg distances when OSRM succeeds", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            code: "Ok",
            routes: [
              {
                distance: 1450,
                duration: 1080,
                geometry: {
                  coordinates: [
                    [135.7681, 35.0116],
                    [135.772, 35.009],
                    [135.7785, 35.0037],
                  ],
                },
                legs: [
                  { distance: 650, duration: 480 },
                  { distance: 800, duration: 600 },
                ],
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
    );

    const result = await getDayRoute(
      [
        { lat: 35.0116, lng: 135.7681 },
        { lat: 35.009, lng: 135.772 },
        { lat: 35.0037, lng: 135.7785 },
      ],
      "walking"
    );

    expect(result.routeSource).toBe("osrm");
    expect(result.geometry?.length).toBe(3);
    expect(result.totalDistanceMeters).toBe(1450);
    expect(result.legs).toHaveLength(2);
    expect(result.legs[0].isEstimated).toBe(false);
    expect(result.legs[0].distanceMeters).toBe(650);
    expect(result.legs[1].durationMins).toBe(10);
  });

  it("falls back cleanly to estimated straight-line legs when OSRM fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("OSRM timeout");
      })
    );

    const result = await getDayRoute(
      [
        { lat: 35.0116, lng: 135.7681 },
        { lat: 35.0037, lng: 135.7785 },
      ],
      "walking"
    );

    expect(result.routeSource).toBe("estimated");
    expect(result.geometry).toBeUndefined();
    expect(result.legs).toHaveLength(1);
    expect(result.legs[0].isEstimated).toBe(true);
    expect(result.totalDistanceMeters).toBeGreaterThan(0);
  });

  it("filters out invalid coordinates safely before routing", async () => {
    const result = await getDayRoute(
      [
        { lat: Number.NaN, lng: 135.7681 },
        { lat: 999, lng: 135.7785 },
      ],
      "walking"
    );

    expect(result.legs).toHaveLength(0);
    expect(result.geometry).toBeUndefined();
    expect(result.totalDistanceMeters).toBe(0);
  });

  it("returns null gracefully when POI image providers fail", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("{}", { status: 503 }))
    );

    const img = await getPoiImage({
      name: "Nonexistent Test Shrine",
      city: "Kyoto",
      category: "culture",
    });

    expect(img).toBeNull();
  });
});
