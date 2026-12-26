import { NextResponse } from "next/server";
import { checkRateLimit, getClientIdentifier } from "@/lib/ratelimit";
import { reverseQuerySchema } from "@/lib/schemas/api";
import { reverseGeocode } from "@/lib/services/geocode";

export async function GET(request: Request) {
  const rl = checkRateLimit(`reverse:${getClientIdentifier(request)}`, {
    capacity: 20,
    refillPerSecond: 1,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: { code: "RATE_LIMITED", message: "Too many reverse geocode requests." } },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const { searchParams } = new URL(request.url);
  const parsed = reverseQuerySchema.safeParse({
    lat: searchParams.get("lat"),
    lng: searchParams.get("lng"),
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "INVALID_COORDS", message: "Valid lat and lng query parameters are required." } },
      { status: 400 }
    );
  }

  const res = await reverseGeocode(parsed.data.lat, parsed.data.lng);
  return NextResponse.json({
    data: { place: res.place },
    meta: {
      provenance: res.provenance,
      cachedAt: res.cachedAt,
    },
  });
}
