import { NextResponse } from "next/server";
import { z } from "zod";
import { itineraryItemSchema } from "@/lib/schemas/api";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const createTripSchema = z
  .object({
    title: z.string().trim().min(1).max(160),
    destination: z
      .object({
        name: z.string().trim().min(1).max(120),
        slug: z.string().trim().min(1).max(120),
        lat: z.number().min(-90).max(90),
        lng: z.number().min(-180).max(180),
      })
      .strict(),
    startDate: z.string().optional(),
    endDate: z.string().optional(),
    travelers: z.number().int().min(1).max(20).default(2),
    budget: z
      .object({
        tier: z.enum(["shoestring", "moderate", "elevated", "luxury"]),
        currency: z.string().trim().min(3).max(5).default("USD"),
      })
      .strict(),
    style: z.string().trim().max(60).default("cultural"),
    pace: z.enum(["relaxed", "balanced", "packed"]).default("balanced"),
    isPublic: z.boolean().default(false),
    days: z
      .array(
        z
          .object({
            dayNumber: z.number().int().min(1).max(14),
            date: z.string().optional(),
            theme: z.string().max(160).optional(),
            weather: z.record(z.string(), z.unknown()).optional(),
            items: z.array(itineraryItemSchema).max(25),
          })
          .strict()
      )
      .max(14),
  })
  .strict();

export async function GET() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { data: { trips: [] }, meta: { provenance: "offline-seed" } },
      { status: 200 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Sign in to list saved trips." } },
      { status: 401 }
    );
  }

  const { data, error } = await supabase
    .from("trips")
    .select("*")
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false });

  if (error) {
    console.error("[api/trips GET] database error:", error.message);
    return NextResponse.json(
      { error: { code: "DB_ERROR", message: "Unable to load saved trips." } },
      { status: 500 }
    );
  }

  return NextResponse.json({
    data: { trips: data ?? [] },
    meta: { provenance: "verified" },
  });
}

export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: { code: "SUPABASE_UNCONFIGURED", message: "Saving trips requires Supabase configuration." } },
      { status: 503 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Sign in to save this trip." } },
      { status: 401 }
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

  const parsed = createTripSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: parsed.error.issues[0]?.message || "Invalid trip payload." } },
      { status: 400 }
    );
  }

  const payload = parsed.data;
  const { data: trip, error: tripErr } = await supabase
    .from("trips")
    .insert({
      user_id: user.id,
      title: payload.title,
      destination_name: payload.destination.name,
      destination_slug: payload.destination.slug,
      center_lat: payload.destination.lat,
      center_lng: payload.destination.lng,
      start_date: payload.startDate || null,
      end_date: payload.endDate || null,
      travelers_count: payload.travelers,
      budget_tier: payload.budget.tier,
      currency: payload.budget.currency,
      travel_style: payload.style,
      pace: payload.pace,
      is_public: payload.isPublic,
    })
    .select()
    .single();

  if (tripErr || !trip) {
    if (tripErr) console.error("[api/trips POST] database error:", tripErr.message);
    return NextResponse.json(
      { error: { code: "DB_ERROR", message: "Failed to save trip." } },
      { status: 500 }
    );
  }

  for (const day of payload.days) {
    const { data: dayRow, error: dayErr } = await supabase
      .from("itinerary_days")
      .insert({
        trip_id: trip.id,
        day_number: day.dayNumber,
        date: day.date || null,
        theme_title: day.theme || null,
        weather_snapshot: day.weather ?? null,
      })
      .select()
      .single();

    if (dayErr || !dayRow) continue;

    if (day.items.length > 0) {
      await supabase.from("itinerary_items").insert(
        day.items.map((item, idx) => ({
          day_id: dayRow.id,
          position: idx,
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

  return NextResponse.json(
    { data: { trip }, meta: { provenance: "verified" } },
    { status: 201 }
  );
}
