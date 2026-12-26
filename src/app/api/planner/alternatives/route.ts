import { NextResponse } from "next/server";

export const maxDuration = 30;
import { scorePoi } from "@/lib/engine/scoring";
import { checkRateLimit, getClientIdentifier } from "@/lib/ratelimit";
import { alternativesSchema } from "@/lib/schemas/api";
import { fetchPoisAround } from "@/lib/services/pois";
import { haversineMeters } from "@/lib/services/routing";

export async function POST(request: Request) {
  const rl = checkRateLimit(`alt:${getClientIdentifier(request)}`, {
    capacity: 20,
    refillPerSecond: 0.5,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: { code: "RATE_LIMITED", message: "Rate limit exceeded." } },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: { code: "INVALID_JSON", message: "Malformed JSON body." } },
      { status: 400 }
    );
  }

  const parsed = alternativesSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: "Invalid alternatives payload." } },
      { status: 400 }
    );
  }

  const { item, tripContext } = parsed.data;
  const exclude = new Set(tripContext.excludeOsmIds);

  const poiRes = await fetchPoisAround({
    lat: item.lat,
    lng: item.lng,
    radiusKm: 3.5,
    categories: [item.category],
  });

  const alternatives = poiRes.pois
    .filter((p) => !exclude.has(p.osmId) && p.name.toLowerCase() !== item.placeName.toLowerCase())
    .map((p) => {
      const distM = haversineMeters(item.lat, item.lng, p.lat, p.lng);
      const s = scorePoi(p, {
        interests: [item.category],
        budgetTier: tripContext.budgetTier,
        accessibilityNeeds: [],
      });
      return { poi: p, rank: s - distM / 8000 };
    })
    .sort((a, b) => b.rank - a.rank)
    .slice(0, 5)
    .map(({ poi }) => ({
      id: `${poi.osmId}-${Math.random().toString(36).slice(2, 6)}`,
      placeName: poi.name,
      category: poi.category,
      description: poi.description,
      lat: poi.lat,
      lng: poi.lng,
      osmId: poi.osmId,
      durationMins: poi.estimatedDurationMins,
      openingHours: poi.openingHours,
      openingHoursVerified: poi.isOpeningHoursVerified,
      costTier: poi.estimatedCostTier,
      travelMinsToNext: null,
      travelEstimated: true,
      notes: "",
      isIndoor: poi.isIndoor,
      wheelchairAccessible: poi.wheelchairAccessible,
      provenance: poi.provenance,
    }));

  return NextResponse.json({
    data: { alternatives },
    meta: { provenance: poiRes.provenance },
  });
}
