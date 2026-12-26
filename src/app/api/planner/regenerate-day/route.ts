import { NextResponse } from "next/server";

export const maxDuration = 30;
import { PACE_STOPS_PER_DAY } from "@/lib/engine/config";
import { orderDayPoisWithWindows } from "@/lib/engine/ordering";
import { scorePoi } from "@/lib/engine/scoring";
import { checkRateLimit, getClientIdentifier } from "@/lib/ratelimit";
import { regenerateDaySchema } from "@/lib/schemas/api";
import { fetchPoisAround } from "@/lib/services/pois";
import { getSequentialLegTimes } from "@/lib/services/routing";
import type { ItineraryItemDTO } from "@/lib/types";

export async function POST(request: Request) {
  const rl = checkRateLimit(`regen:${getClientIdentifier(request)}`, {
    capacity: 15,
    refillPerSecond: 0.3,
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

  const parsed = regenerateDaySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: "Invalid regenerate-day payload." } },
      { status: 400 }
    );
  }

  const { tripDraft, dayNumber, locked } = parsed.data;
  const targetDay = tripDraft.days.find((d) => d?.dayNumber === dayNumber);
  const existingItems: ItineraryItemDTO[] = Array.isArray(targetDay?.items)
    ? targetDay.items
    : [];

  const lockedItems = existingItems.filter((item) => locked.includes(item.id));
  const usedOsmIds = new Set<string>();
  for (const d of tripDraft.days) {
    if (!Array.isArray(d?.items)) continue;
    for (const it of d.items) {
      if (it?.osmId && (!lockedItems.some((l) => l.osmId === it.osmId) || d.dayNumber !== dayNumber)) {
        usedOsmIds.add(it.osmId);
      }
    }
  }

  const poiRes = await fetchPoisAround({
    lat: tripDraft.destination.lat,
    lng: tripDraft.destination.lng,
    radiusKm: 6,
    categories: tripDraft.interests,
    slug: tripDraft.destination.slug,
  });

  const targetTotal = PACE_STOPS_PER_DAY[tripDraft.pace];
  const neededNew = Math.max(1, targetTotal - lockedItems.length);

  const candidates = poiRes.pois
    .filter((p) => !usedOsmIds.has(p.osmId) && !lockedItems.some((l) => l.osmId === p.osmId))
    .map((poi) => ({
      poi,
      score: scorePoi(poi, {
        interests: tripDraft.interests,
        budgetTier: tripDraft.budgetTier,
        accessibilityNeeds: [],
      }),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, neededNew)
    .map((s) => s.poi);

  const orderedNew = orderDayPoisWithWindows(candidates);
  const newItems: ItineraryItemDTO[] = orderedNew.map((poi) => ({
    id: `${poi.osmId}-${Math.random().toString(36).slice(2, 7)}`,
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

  const combined = [...lockedItems, ...newItems];
  const legs = await getSequentialLegTimes(combined, tripDraft.transport);
  const withLegs = combined.map((item, idx) => ({
    ...item,
    travelMinsToNext: legs[idx]?.durationMins ?? null,
    travelEstimated: legs[idx]?.isEstimated ?? false,
  }));

  return NextResponse.json({
    data: {
      dayNumber,
      items: withLegs,
    },
    meta: { provenance: poiRes.provenance },
  });
}
