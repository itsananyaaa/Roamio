import { NextResponse } from "next/server";
import { checkRateLimit, getClientIdentifier } from "@/lib/ratelimit";
import { geocodeQuerySchema } from "@/lib/schemas/api";
import { searchPlaces } from "@/lib/services/geocode";

export async function GET(request: Request) {
  const rl = checkRateLimit(`geocode:${getClientIdentifier(request)}`, {
    capacity: 30,
    refillPerSecond: 1,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: { code: "RATE_LIMITED", message: "Too many search requests." } },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const { searchParams } = new URL(request.url);
  const parsed = geocodeQuerySchema.safeParse({
    q: searchParams.get("q") ?? "",
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "INVALID_QUERY", message: "Provide a search query q (1–120 chars)." } },
      { status: 400 }
    );
  }

  const res = await searchPlaces(parsed.data.q);
  return NextResponse.json({
    data: { results: res.results },
    meta: {
      provenance: res.provenance,
      cachedAt: res.cachedAt,
      warnings: res.warnings,
    },
  });
}
