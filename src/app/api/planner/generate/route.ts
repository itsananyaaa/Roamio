import { NextResponse } from "next/server";

export const maxDuration = 30;
import { generateTripItinerary } from "@/lib/engine/planner";
import type { FeedbackEntry } from "@/lib/engine/scoring";
import { checkRateLimit, getClientIdentifier } from "@/lib/ratelimit";
import { plannerGenerateSchema } from "@/lib/schemas/api";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: { code: "INVALID_JSON", message: "Malformed JSON request body." } },
      { status: 400 }
    );
  }

  const parsed = plannerGenerateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message || "Invalid trip parameters.",
        },
      },
      { status: 400 }
    );
  }

  let userId: string | undefined;
  let feedbackEntries: FeedbackEntry[] = [];
  const supabase = await createSupabaseServerClient();
  if (supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      userId = user.id;
      const { data: fbRows } = await supabase
        .from("user_feedback")
        .select("category, action")
        .eq("user_id", user.id)
        .limit(100);
      if (Array.isArray(fbRows)) {
        feedbackEntries = fbRows as FeedbackEntry[];
      }
    }
  }

  const rl = checkRateLimit(`planner:${getClientIdentifier(request, userId)}`, {
    capacity: 12,
    refillPerSecond: 0.25,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      {
        error: {
          code: "RATE_LIMITED",
          message: "Planner rate limit reached. Please wait a moment.",
        },
      },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const result = await generateTripItinerary({
    ...parsed.data,
    feedbackEntries,
  });

  return NextResponse.json({
    data: { trip: result.trip },
    meta: {
      provenance: "verified",
      warnings: result.warnings.length > 0 ? result.warnings : undefined,
    },
  });
}
