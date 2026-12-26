import { NextResponse } from "next/server";

export const maxDuration = 30;
import curatedData from "@/data/curated-destinations.json";
import { BUDGET_PER_DAY_ESTIMATES } from "@/lib/engine/config";
import { getDestinationImage } from "@/lib/services/images";
import { buildBbox, fetchPoisAround } from "@/lib/services/pois";
import { getWeatherForTrip } from "@/lib/services/weather";
import { getWikiSummary } from "@/lib/services/wiki";

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const { searchParams } = new URL(request.url);

  const curated = curatedData.destinations.find((d) => d.slug === slug);
  const queryName = searchParams.get("name")?.trim();
  const queryLat = Number(searchParams.get("lat"));
  const queryLng = Number(searchParams.get("lng"));

  const name =
    curated?.name ||
    queryName ||
    slug
      .split("-")
      .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
      .join(" ");

  const lat = curated?.lat ?? (Number.isFinite(queryLat) ? queryLat : 35.0116);
  const lng = curated?.lng ?? (Number.isFinite(queryLng) ? queryLng : 135.7681);

  const [wiki, hero, weather, poisRes] = await Promise.all([
    getWikiSummary(name),
    getDestinationImage(name),
    getWeatherForTrip({ lat, lng }),
    fetchPoisAround({ lat, lng, radiusKm: 5, slug }),
  ]);

  const pois = poisRes.pois;
  const topPois = pois
    .filter((p) => ["museum", "culture", "architecture", "nature"].includes(p.category))
    .slice(0, 6);
  const hiddenGems = pois
    .filter((p) => p.category === "viewpoint" || p.sitelinksCount < 20)
    .slice(0, 4);
  const food = pois
    .filter((p) => p.category === "food" || p.category === "cafe" || p.category === "markets")
    .slice(0, 5);

  const tier = (curated?.budgetTier ?? "moderate") as
    | "shoestring"
    | "moderate"
    | "elevated"
    | "luxury";

  return NextResponse.json({
    data: {
      slug,
      name,
      country: curated?.country ?? "Global",
      region: curated?.region ?? "World",
      overview: wiki.summary,
      wikiUrl: wiki.url,
      center: { lat, lng },
      bbox: buildBbox(lat, lng, 5),
      hero: {
        url: curated?.image ?? hero.url,
        credit: curated?.imageCredit ?? hero.credit,
        creditUrl: hero.creditUrl,
      },
      weather,
      topPois: topPois.length > 0 ? topPois : pois.slice(0, 6),
      hiddenGems: hiddenGems.length > 0 ? hiddenGems : pois.slice(2, 6),
      food,
      transport: [
        "Walkable historic core (OSRM pedestrian routing)",
        "Regional rail / municipal transit estimated from hub distance",
        "Check local transit passes at central stations",
      ],
      budgetEstimate: {
        tier,
        perDayRange: curated?.perDayRange ?? BUDGET_PER_DAY_ESTIMATES[tier],
        provenance: "estimated",
      },
      bestTime: curated?.bestTime ?? "Spring & Autumn shoulder months",
      tips: [
        "Opening hours without an OSM tag are flagged for local verification.",
        "Rainy forecast days automatically surface indoor museum & market alternatives.",
        "Use the Planner to cluster stops into walkable daily neighbourhoods.",
      ],
    },
    meta: {
      provenance: poisRes.provenance,
      warnings: poisRes.warnings,
    },
  });
}
