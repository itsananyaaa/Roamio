import { NextResponse } from "next/server";
import { feedbackSchema } from "@/lib/schemas/api";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: { code: "SUPABASE_UNCONFIGURED", message: "Feedback persistence requires Supabase." } },
      { status: 503 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Sign in to record recommendation feedback." } },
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

  const parsed = feedbackSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: "Invalid feedback payload." } },
      { status: 400 }
    );
  }

  const { error } = await supabase.from("user_feedback").insert({
    user_id: user.id,
    osm_id: parsed.data.osmId ?? null,
    category: parsed.data.category,
    action: parsed.data.action,
  });

  if (error) {
    console.error("[api/feedback POST] database error:", error.message);
    return NextResponse.json(
      { error: { code: "DB_ERROR", message: "Unable to record feedback." } },
      { status: 500 }
    );
  }

  return NextResponse.json(
    { data: { recorded: true }, meta: { provenance: "verified" } },
    { status: 201 }
  );
}
