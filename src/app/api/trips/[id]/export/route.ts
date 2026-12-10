import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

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
        "Content-Disposition": `attachment; filename="${trip.destination_slug || "roamio"}-itinerary.md"`,
      },
    });
  }

  if (format === "pdf") {
    const safeTitle = String(trip.title).replace(/[<>&"]/g, "");
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${safeTitle}</title><style>body{font-family:Georgia,serif;max-width:720px;margin:40px auto;padding:0 20px;color:#141418}h1{font-size:28px;margin-bottom:4px}h2{margin-top:24px;border-bottom:1px solid #ddd;padding-bottom:6px}li{margin:8px 0}</style></head><body><h1>${safeTitle}</h1><p>${String(trip.destination_name).replace(/[<>&"]/g, "")} · ${String(trip.pace)} · ${String(trip.budget_tier)}</p>${days
      .map((d) => {
        const items = [...(d.itinerary_items ?? [])]
          .sort((a, b) => a.position - b.position)
          .map(
            (i) =>
              `<li><strong>${String(i.place_name).replace(/[<>&"]/g, "")}</strong> — ${String(i.category)} (${i.duration_mins} mins)</li>`
          )
          .join("");
        return `<h2>Day ${d.day_number}</h2><ol>${items}</ol>`;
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
        "Content-Disposition": `attachment; filename="${trip.destination_slug || "roamio"}-itinerary.json"`,
      },
    }
  );
}
