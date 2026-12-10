import { NextResponse } from "next/server";
import { reverseQuerySchema } from "@/lib/schemas/api";
import { reverseGeocode } from "@/lib/services/geocode";

export async function GET(request: Request) {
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
