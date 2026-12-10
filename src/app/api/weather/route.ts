import { NextResponse } from "next/server";
import { weatherQuerySchema } from "@/lib/schemas/api";
import { getWeatherForTrip } from "@/lib/services/weather";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const parsed = weatherQuerySchema.safeParse({
    lat: searchParams.get("lat"),
    lng: searchParams.get("lng"),
    start: searchParams.get("start") || undefined,
    end: searchParams.get("end") || undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "INVALID_WEATHER_QUERY", message: "Provide valid lat, lng, and optional YYYY-MM-DD start/end dates." } },
      { status: 400 }
    );
  }

  const summary = await getWeatherForTrip({
    lat: parsed.data.lat,
    lng: parsed.data.lng,
    startDate: parsed.data.start,
    endDate: parsed.data.end,
  });

  return NextResponse.json({
    data: summary,
    meta: {
      provenance: summary.provenance,
      attribution: summary.attribution,
      warnings: summary.notice ? [summary.notice] : undefined,
    },
  });
}
