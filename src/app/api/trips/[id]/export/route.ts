import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const uuidSchema = z.string().uuid();

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeFilenameSlug(slug: unknown): string {
  const cleaned = String(slug ?? "roamio").replace(/[^a-zA-Z0-9_-]/g, "");
  return cleaned || "roamio";
}

interface ExportDayRow {
  day_number: number;
  date?: string;
  theme_title?: string;
  itinerary_items?: Array<{
    position: number;
    place_name: string;
    category: string;
    duration_mins: number;
    opening_hours?: string;
    estimated_cost_tier?: string;
    travel_mins_to_next?: number | null;
  }>;
}

export async function GET(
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
  const { searchParams } = new URL(request.url);
  const format = searchParams.get("format") || "json";

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: { code: "SUPABASE_UNCONFIGURED", message: "Export requires Supabase." } },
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
      { error: { code: "NOT_FOUND", message: "Trip not found." } },
      { status: 404 }
    );
  }

  const days = ((trip.itinerary_days ?? []) as ExportDayRow[]).sort(
    (a, b) => a.day_number - b.day_number
  );

  if (format === "md") {
    const lines = [
      `# ${trip.title}`,
      `Destination: ${trip.destination_name} (${trip.center_lat}, ${trip.center_lng})`,
      `Budget tier: ${trip.budget_tier} · Pace: ${trip.pace}`,
      "",
    ];
    for (const day of days) {
      lines.push(`## ${day.theme_title || `Day ${day.day_number}`}${day.date ? ` (${day.date})` : ""}`);
      const items = [...(day.itinerary_items ?? [])].sort((a, b) => a.position - b.position);
      for (const item of items) {
        lines.push(
          `- **${item.place_name}** (${item.category}) · ${item.duration_mins}m · ${item.opening_hours || "Hours not listed"}`
        );
      }
      lines.push("");
    }
    return new NextResponse(lines.join("\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="${safeFilenameSlug(trip.destination_slug)}-itinerary.md"`,
      },
    });
  }

  if (format === "pdf") {
    const safeTitle = escapeHtml(trip.title);
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${safeTitle}</title><style>body{font-family:Georgia,serif;max-width:720px;margin:40px auto;padding:0 20px;color:#141418}h1{font-size:28px;margin-bottom:4px}h2{margin-top:24px;border-bottom:1px solid #ddd;padding-bottom:6px}li{margin:8px 0}</style></head><body><h1>${safeTitle}</h1><p>${escapeHtml(trip.destination_name)} · ${escapeHtml(trip.pace)} · ${escapeHtml(trip.budget_tier)}</p>${days
      .map((d) => {
        const items = [...(d.itinerary_items ?? [])]
          .sort((a, b) => a.position - b.position)
          .map(
            (i) =>
              `<li><strong>${escapeHtml(i.place_name)}</strong> — ${escapeHtml(i.category)} (${Number(i.duration_mins) || 0} mins)</li>`
          )
          .join("");
        return `<h2>Day ${Number(d.day_number) || 0}</h2><ol>${items}</ol>`;
      })
      .join("")}<script>window.print && window.print();</script></body></html>`;

    return new NextResponse(html, {
      status: 200,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  }

  return NextResponse.json(
    { data: { trip }, meta: { provenance: "verified" } },
    {
      status: 200,
      headers: {
        "Content-Disposition": `attachment; filename="${safeFilenameSlug(trip.destination_slug)}-itinerary.json"`,
      },
    }
  );
}
