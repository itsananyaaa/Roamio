import { NextResponse } from "next/server";
import { z } from "zod";
import { itineraryItemSchema } from "@/lib/schemas/api";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const uuidSchema = z.string().uuid();

const syncItemsSchema = z
  .object({
    days: z
      .array(
        z
          .object({
            dayNumber: z.number().int().min(1).max(14),
            items: z.array(itineraryItemSchema).max(25),
          })
          .strict()
      )
      .max(14),
  })
  .strict();

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json(
      { error: { code: "INVALID_ID", message: "Invalid trip identifier." } },
      { status: 400 }
    );
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: { code: "SUPABASE_UNCONFIGURED", message: "Supabase not configured." } },
      { status: 503 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Sign in required." } },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: { code: "INVALID_JSON", message: "Malformed JSON." } },
      { status: 400 }
    );
  }

  const parsed = syncItemsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: "Invalid itinerary items payload." } },
      { status: 400 }
    );
  }

  const { data: dayRows, error: dayErr } = await supabase
    .from("itinerary_days")
    .select("id, day_number")
    .eq("trip_id", id);

  if (dayErr || !dayRows || dayRows.length === 0) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "Trip days not found or unauthorized." } },
      { status: 404 }
    );
  }

  const dayMap = new Map<number, string>(
    dayRows.map((d) => [d.day_number, d.id])
  );

  for (const day of parsed.data.days) {
    const dayId = dayMap.get(day.dayNumber);
    if (!dayId) continue;

    await supabase.from("itinerary_items").delete().eq("day_id", dayId);
    if (day.items.length > 0) {
      await supabase.from("itinerary_items").insert(
        day.items.map((item, pos) => ({
          day_id: dayId,
          position: pos,
          place_name: item.placeName,
          category: item.category,
          description: item.description,
          lat: item.lat,
          lng: item.lng,
          osm_id: item.osmId,
          duration_mins: item.durationMins,
          opening_hours: item.openingHours,
          is_opening_hours_verified: item.openingHoursVerified,
          estimated_cost_tier: item.costTier,
          travel_mins_to_next: item.travelMinsToNext,
          is_travel_estimated: item.travelEstimated,
          notes: item.notes,
        }))
      );
    }
  }

  return NextResponse.json({
    data: { synced: true },
    meta: { provenance: "verified" },
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  return POST(request, context);
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json(
      { error: { code: "INVALID_ID", message: "Invalid trip identifier." } },
      { status: 400 }
    );
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: { code: "SUPABASE_UNCONFIGURED", message: "Supabase not configured." } },
      { status: 503 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Sign in required." } },
      { status: 401 }
    );
  }

  const { data: dayRows } = await supabase
    .from("itinerary_days")
    .select("id")
    .eq("trip_id", id);

  if (dayRows && dayRows.length > 0) {
    const ids = dayRows.map((d) => d.id);
    await supabase.from("itinerary_items").delete().in("day_id", ids);
  }

  return NextResponse.json({
    data: { cleared: true },
    meta: { provenance: "verified" },
  });
}
