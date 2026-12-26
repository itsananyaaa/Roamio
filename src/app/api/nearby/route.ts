import { NextResponse } from "next/server";

export const maxDuration = 30;
import { generateNearbyMiniItineraries } from "@/lib/engine/planner";
import { checkRateLimit, getClientIdentifier } from "@/lib/ratelimit";
import { nearbySchema } from "@/lib/schemas/api";
import { searchPlaces } from "@/lib/services/geocode";

export async function POST(request: Request) {
  const rl = checkRateLimit(`nearby:${getClientIdentifier(request)}`, {
    capacity: 15,
    refillPerSecond: 0.3,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: { code: "RATE_LIMITED", message: "Too many nearby requests." } },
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

  const parsed = nearbySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message || "Invalid nearby request.",
        },
      },
      { status: 400 }
    );
  }

  let lat = parsed.data.lat;
  let lng = parsed.data.lng;
  let placeLabel = parsed.data.manualPlace || "Your Location";

  if (lat === undefined || lng === undefined) {
    const geo = await searchPlaces(parsed.data.manualPlace!);
    const first = geo.results[0];
    if (!first) {
      return NextResponse.json(
        {
          error: {
            code: "PLACE_NOT_FOUND",
            message: "Could not locate that neighbourhood. Try a nearby city or landmark.",
          },
        },
        { status: 404 }
      );
    }
    lat = first.lat;
    lng = first.lng;
    placeLabel = first.name;
  }

  const result = await generateNearbyMiniItineraries({
    lat,
    lng,
    placeLabel,
    minutesAvailable: parsed.data.minutesAvailable,
    radiusMode: parsed.data.radiusMode,
    interests: parsed.data.interests,
    budget: parsed.data.budget,
    activityType: parsed.data.activityType,
  });

  return NextResponse.json({
    data: {
      center: { lat, lng, label: placeLabel },
      ...result,
    },
    meta: {
      provenance: result.provenance,
      attribution: result.weatherAttribution,
      warnings: result.warnings.length > 0 ? result.warnings : undefined,
    },
  });
}
