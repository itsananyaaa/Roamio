import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const uuidSchema = z.string().uuid();

const updateTripSchema = z
  .object({
    title: z.string().trim().min(1).max(160).optional(),
    isPublic: z.boolean().optional(),
    pace: z.enum(["relaxed", "balanced", "packed"]).optional(),
  })
  .strict();

export async function GET(
  _req: Request,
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
      { error: { code: "SUPABASE_UNCONFIGURED", message: "Trip lookup requires Supabase." } },
      { status: 503 }
    );
  }

  const { data: trip, error } = await supabase
    .from("trips")
    .select(
      `
      *,
      itinerary_days (
        *,
        itinerary_items (*)
      )
    `
    )
    .eq("id", id)
    .maybeSingle();

  if (error || !trip) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "Trip not found or inaccessible." } },
      { status: 404 }
    );
  }

  return NextResponse.json({
    data: { trip },
    meta: { provenance: "verified" },
  });
}

export async function PATCH(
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

  const parsed = updateTripSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: "Invalid update fields." } },
      { status: 400 }
    );
  }

  const patch: Record<string, unknown> = {};
  if (parsed.data.title !== undefined) patch.title = parsed.data.title;
  if (parsed.data.isPublic !== undefined) patch.is_public = parsed.data.isPublic;
  if (parsed.data.pace !== undefined) patch.pace = parsed.data.pace;

  const { data, error } = await supabase
    .from("trips")
    .update(patch)
    .eq("id", id)
    .eq("user_id", user.id)
    .select()
    .maybeSingle();

  if (error || !data) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "Trip not found or forbidden." } },
      { status: 404 }
    );
  }

  return NextResponse.json({
    data: { trip: data },
    meta: { provenance: "verified" },
  });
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

  const { error } = await supabase
    .from("trips")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    console.error("[api/trips/[id] DELETE] database error:", error.message);
    return NextResponse.json(
      { error: { code: "DB_ERROR", message: "Unable to delete trip." } },
      { status: 500 }
    );
  }

  return NextResponse.json({
    data: { deleted: true },
    meta: { provenance: "verified" },
  });
}
