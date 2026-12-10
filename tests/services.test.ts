import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearMemoryCacheForTests, getOrFetch } from "@/lib/cache";
import { searchPlaces, reverseGeocode } from "@/lib/services/geocode";
import { getDestinationImage } from "@/lib/services/images";
import {
  HOURS_FALLBACK_LABEL,
  fetchPoisAround,
  parseOsmOpeningHours,
} from "@/lib/services/pois";
import { getRouteLeg, haversineMeters } from "@/lib/services/routing";
import { getWeatherForTrip } from "@/lib/services/weather";
import { getWikiSummary, sanitizeExternalText } from "@/lib/services/wiki";

describe("Phase 4 free-tier service integrations & fallbacks", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    clearMemoryCacheForTests();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.unstubAllGlobals();
  });

  it("OSRM timeout/failure falls back to haversine estimate with isEstimated:true", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("Request timed out"))
    );

    const leg = await getRouteLeg(
      { lat: 35.0116, lng: 135.7681 },
      { lat: 35.0216, lng: 135.7781 },
      "walking"
    );

    expect(leg.isEstimated).toBe(true);
    expect(leg.provenance).toBe("estimated");
    expect(leg.durationMins).toBeGreaterThan(0);
    expect(haversineMeters(35.0116, 135.7681, 35.0216, 135.7781)).toBeGreaterThan(1000);
  });

  it("Image cascade handles Unsplash 429 -> Pexels -> Commons -> local placeholder", async () => {
    process.env.UNSPLASH_ACCESS_KEY = "test-unsplash";
    process.env.PEXELS_API_KEY = "test-pexels";

    // Case 1: Unsplash 429 -> Pexels succeeds
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("rate limited", { status: 429 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            photos: [
              {
                src: { landscape: "https://images.pexels.com/photos/123/test.jpg" },
                photographer: "A. Lens",
                photographer_url: "https://www.pexels.com/@lens",
              },
            ],
          }),
          { status: 200 }
        )
      );
    vi.stubGlobal("fetch", fetchMock);

    const pexelsRes = await getDestinationImage("Oaxaca");
    expect(pexelsRes.source).toBe("pexels");
    expect(pexelsRes.credit).toContain("A. Lens");

    // Case 2: Unsplash 429 + Pexels 500 + Commons fails -> local placeholder
    clearMemoryCacheForTests();
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(new Response("rate limited", { status: 429 }))
        .mockResolvedValueOnce(new Response("error", { status: 500 }))
        .mockRejectedValueOnce(new Error("Commons down"))
    );

    const fallbackRes = await getDestinationImage("Kyoto");
    expect(fallbackRes.source).toBe("local");
    expect(fallbackRes.provenance).toBe("offline-seed");
    expect(fallbackRes.url).toBe("/images/editorial/dest-kyoto.jpg");
  });

  it("Overpass failure falls back to stale cache if present, else bundled seed POIs", async () => {
    // 1. Seeded offline fallback when no cache exists and Overpass fails
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Overpass 504")));
    const seedRes = await fetchPoisAround({
      lat: 35.0116,
      lng: 135.7681,
      slug: "kyoto",
    });
    expect(seedRes.provenance).toBe("offline-seed");
    expect(seedRes.pois.length).toBeGreaterThan(3);

    // 2. Cache TTL + stale fallback test
    let calls = 0;
    const key = "poi:v1:stale-test";
    const first = await getOrFetch(key, 0.001, async () => {
      calls++;
      return { value: ["cached-poi"], provenance: "verified" };
    });
    expect(first.value).toEqual(["cached-poi"]);

    await new Promise((r) => setTimeout(r, 15));
    const stale = await getOrFetch(key, 10, async () => {
      calls++;
      throw new Error("Upstream failed");
    });
    expect(calls).toBe(2);
    expect(stale.stale).toBe(true);
    expect(stale.provenance).toBe("cached");
    expect(stale.value).toEqual(["cached-poi"]);
  });

  it("Parses valid OSM opening_hours and flags invalid/missing tags honestly", () => {
    const valid = parseOsmOpeningHours("Mo-Fr 09:00-17:00");
    expect(valid.isOpeningHoursVerified).toBe(true);

    const missing = parseOsmOpeningHours(undefined);
    expect(missing.isOpeningHoursVerified).toBe(false);
    expect(missing.openingHours).toBe(HOURS_FALLBACK_LABEL);

    const invalid = parseOsmOpeningHours("open sometimes maybe");
    expect(invalid.isOpeningHoursVerified).toBe(false);
    expect(invalid.openingHours).toBe(HOURS_FALLBACK_LABEL);
  });

  it("Weather enforces 16-day forecast horizon and credits Open-Meteo CC BY 4.0", async () => {
    const farFuture = new Date(Date.now() + 45 * 86_400_000)
      .toISOString()
      .slice(0, 10);
    const farRes = await getWeatherForTrip({
      lat: 35.0116,
      lng: 135.7681,
      startDate: farFuture,
    });
    expect(farRes.provenance).toBe("estimated");
    expect(farRes.notice).toContain("16 days");

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            daily: {
              time: ["2026-12-11"],
              temperature_2m_min: [7],
              temperature_2m_max: [14],
              precipitation_sum: [5.2],
              weathercode: [61],
            },
          }),
          { status: 200 }
        )
      )
    );
    const liveRes = await getWeatherForTrip({ lat: 35.0116, lng: 135.7681 });
    expect(liveRes.provenance).toBe("verified");
    expect(liveRes.attribution).toContain("CC BY 4.0");
    expect(liveRes.days[0]?.isRainy).toBe(true);
  });

  it("Wiki service sanitizes injected HTML scripts cleanly", async () => {
    expect(
      sanitizeExternalText('<script>alert("xss")</script><p>Kyoto <b>temple</b></p>')
    ).toBe("Kyoto temple");

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            title: "Kyoto<script>bad()</script>",
            extract_html: "<p>Former imperial capital.<img src=x onerror=alert(1)></p>",
            wikibase_item: "Q34600",
          }),
          { status: 200 }
        )
      ).mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            entities: { Q34600: { sitelinks: { enwiki: {}, jawiki: {} } } },
          }),
          { status: 200 }
        )
      )
    );

    const wiki = await getWikiSummary("Kyoto");
    expect(wiki.summary).toBe("Former imperial capital.");
    expect(wiki.title).toBe("Kyoto");
    expect(wiki.sitelinksCount).toBe(2);
  });

  it("Geocode falls back to curated seed when Photon and Nominatim fail", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Network error")));
    const res = await searchPlaces("Lisbon");
    expect(res.provenance).toBe("offline-seed");
    expect(res.results[0]?.name).toBe("Lisbon");

    const rev = await reverseGeocode(38.7223, -9.1393);
    expect(rev.provenance).toBe("estimated");
  });
});
