import "server-only";
import { BUDGET_PER_DAY_ESTIMATES, PACE_STOPS_PER_DAY } from "@/lib/engine/config";
import { kMeansClusterPois } from "@/lib/engine/clustering";
import { orderDayPoisWithWindows } from "@/lib/engine/ordering";
import {
  computeFeedbackAdjustments,
  scorePoi,
  type FeedbackEntry,
} from "@/lib/engine/scoring";
import { fetchPoisAround } from "@/lib/services/pois";
import {
  getDayRoute,
  getSequentialLegTimes,
  type DayRouteResult,
  type TransportMode,
} from "@/lib/services/routing";
import { getWeatherForTrip } from "@/lib/services/weather";
import type {
  ItineraryDayDTO,
  ItineraryItemDTO,
  NormalizedPoi,
  TripDraftDTO,
  WeatherDay,
} from "@/lib/types";

export interface GenerateTripInput {
  destination: {
    name: string;
    lat: number;
    lng: number;
    slug: string;
  };
  startDate?: string;
  endDate?: string;
  durationDays?: number;
  durationHours?: number;
  travelers: number;
  budget: {
    tier: "shoestring" | "moderate" | "elevated" | "luxury";
    currency: string;
  };
  style: string;
  interests: string[];
  pace: "relaxed" | "balanced" | "packed";
  transport: TransportMode;
  dietary: string[];
  accessibility: string[];
  feedbackEntries?: FeedbackEntry[];
}

function addDaysIso(startIso: string, offset: number): string {
  const d = new Date(`${startIso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}

function resolveDayCount(input: GenerateTripInput): {
  startDate: string;
  endDate: string;
  numDays: number;
} {
  const start =
    input.startDate || new Date().toISOString().slice(0, 10);
  if (input.durationDays) {
    return {
      startDate: start,
      endDate: addDaysIso(start, input.durationDays - 1),
      numDays: input.durationDays,
    };
  }
  if (input.endDate && input.endDate >= start) {
    const diff =
      Math.round(
        (new Date(`${input.endDate}T00:00:00Z`).getTime() -
          new Date(`${start}T00:00:00Z`).getTime()) /
          86_400_000
      ) + 1;
    const clamped = Math.max(1, Math.min(14, diff));
    return {
      startDate: start,
      endDate: input.endDate,
      numDays: clamped,
    };
  }
  return {
    startDate: start,
    endDate: addDaysIso(start, 2),
    numDays: 3,
  };
}

function poiToItem(
  poi: NormalizedPoi,
  travelMinsToNext: number | null,
  travelEstimated: boolean,
  accessibilityNeeds: string[],
  distanceMetersToNext: number | null = null
): ItineraryItemDTO {
  const notesParts: string[] = [];
  if (
    accessibilityNeeds.length > 0 &&
    poi.wheelchairAccessible === "unknown"
  ) {
    notesParts.push("Accessibility tag not listed on OSM — verify step-free access.");
  }
  return {
    id: `${poi.osmId}-${Math.random().toString(36).slice(2, 7)}`,
    placeName: poi.name,
    category: poi.category,
    description: poi.description,
    lat: poi.lat,
    lng: poi.lng,
    osmId: poi.osmId,
    durationMins: poi.estimatedDurationMins,
    openingHours: poi.openingHours,
    openingHoursVerified: poi.isOpeningHoursVerified,
    costTier: poi.estimatedCostTier,
    travelMinsToNext,
    travelEstimated,
    distanceMetersToNext,
    notes: notesParts.join(" "),
    isIndoor: poi.isIndoor,
    wheelchairAccessible: poi.wheelchairAccessible,
    provenance: poi.provenance,
  };
}

function deriveDayTheme(items: ItineraryItemDTO[], dayNumber: number): string {
  if (items.length === 0) return `Day ${dayNumber} · Free Exploration`;
  const counts = new Map<string, number>();
  for (const item of items) {
    counts.set(item.category, (counts.get(item.category) ?? 0) + 1);
  }
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const labels: Record<string, string> = {
    museum: "Galleries & Living History",
    culture: "Heritage Quarters & Landmarks",
    food: "Markets & Local Kitchens",
    cafe: "Roasteries & Slow Streets",
    nature: "Parks, Trails & Open Air",
    viewpoint: "Scenic Terraces & Skylines",
    architecture: "Design & Built Heritage",
    markets: "Artisans & Covered Arcades",
  };
  return `Day ${dayNumber} · ${labels[top || ""] ?? "Curated Neighbourhood Walk"}`;
}

export async function generateTripItinerary(
  input: GenerateTripInput
): Promise<{
  trip: TripDraftDTO;
  warnings: string[];
}> {
  const { startDate, endDate, numDays } = resolveDayCount(input);
  const stopsPerDay = PACE_STOPS_PER_DAY[input.pace];
  const warnings: string[] = [];

  const [poiSettled, weatherSettled] = await Promise.allSettled([
    fetchPoisAround({
      lat: input.destination.lat,
      lng: input.destination.lng,
      radiusKm: numDays >= 4 ? 7 : 5,
      categories: input.interests,
      slug: input.destination.slug,
    }),
    getWeatherForTrip({
      lat: input.destination.lat,
      lng: input.destination.lng,
      startDate,
      endDate,
    }),
  ]);

  const poiResult =
    poiSettled.status === "fulfilled"
      ? poiSettled.value
      : {
          pois: [],
          provenance: "offline-seed" as const,
          warnings: ["POI discovery timed out; please retry."],
        };

  const weatherSummary =
    weatherSettled.status === "fulfilled"
      ? weatherSettled.value
      : {
          days: [],
          notice:
            "Live weather forecast temporarily unavailable — itinerary generated without forecast data.",
          attribution: "Weather data by Open-Meteo.com (CC BY 4.0)",
          provenance: "estimated" as const,
        };

  if (poiResult.warnings) warnings.push(...poiResult.warnings);
  if (weatherSummary.notice) warnings.push(weatherSummary.notice);

  const feedbackAdj = computeFeedbackAdjustments(input.feedbackEntries ?? []);

  const primaryWeather: WeatherDay | null = weatherSummary.days[0] ?? null;
  const scored = poiResult.pois
    .map((poi) => ({
      poi,
      score: scorePoi(poi, {
        interests: input.interests,
        budgetTier: input.budget.tier,
        accessibilityNeeds: input.accessibility,
        weather: primaryWeather,
        categoryAdjustments: feedbackAdj,
      }),
    }))
    .sort((a, b) => b.score - a.score);

  const needed = Math.min(scored.length, numDays * stopsPerDay);
  const selected = scored.slice(0, needed).map((s) => s.poi);
  const indoorPool = scored
    .filter((s) => s.poi.isIndoor)
    .map((s) => s.poi);

  const clusters = kMeansClusterPois(selected, numDays, 2026);
  const orderedPerDay = Array.from({ length: numDays }, (_, i) =>
    orderDayPoisWithWindows(clusters[i] ?? [])
  );
  const routeSettled = await Promise.allSettled(
    orderedPerDay.map((ordered) => getDayRoute(ordered, input.transport))
  );

  const days: ItineraryDayDTO[] = [];

  for (let i = 0; i < numDays; i++) {
    const dayWeather = weatherSummary.days[i] ?? null;
    const ordered = orderedPerDay[i];
    const settled = routeSettled[i];
    const dayRoute: DayRouteResult =
      settled && settled.status === "fulfilled"
        ? settled.value
        : {
            legs: [],
            geometry: undefined,
            routeSource: "estimated",
            totalDistanceMeters: 0,
          };

    const items = ordered.map((poi, idx) => {
      const leg = dayRoute.legs[idx];
      return poiToItem(
        poi,
        leg ? leg.durationMins : null,
        leg ? leg.isEstimated : false,
        input.accessibility,
        leg ? leg.distanceMeters : null
      );
    });

    const usedIds = new Set(ordered.map((o) => o.osmId));
    const indoorAlts = indoorPool
      .filter((p) => !usedIds.has(p.osmId))
      .slice(0, 2)
      .map((p) => poiToItem(p, null, true, input.accessibility));

    days.push({
      dayNumber: i + 1,
      date: addDaysIso(startDate, i),
      theme: deriveDayTheme(items, i + 1),
      weather: dayWeather,
      items,
      indoorAlternatives: indoorAlts,
      routeGeometry: dayRoute.geometry,
      routeSource: dayRoute.routeSource,
      routeDistanceMeters: dayRoute.totalDistanceMeters,
    });
  }

  return {
    trip: {
      id: `draft-${Date.now()}`,
      title: `${input.destination.name} · ${numDays} ${numDays === 1 ? "Day" : "Days"}`,
      destination: input.destination,
      startDate,
      endDate,
      travelers: input.travelers,
      budget: {
        tier: input.budget.tier,
        currency: input.budget.currency,
        estimatedPerDay: BUDGET_PER_DAY_ESTIMATES[input.budget.tier],
      },
      style: input.style,
      pace: input.pace,
      transport: input.transport,
      days,
      warnings,
    },
    warnings,
  };
}

export async function generateNearbyMiniItineraries(params: {
  lat: number;
  lng: number;
  placeLabel: string;
  minutesAvailable: number;
  radiusMode: "walkable" | "transit" | "wide";
  interests: string[];
  budget: "shoestring" | "moderate" | "elevated" | "luxury";
  activityType: "any" | "indoor" | "outdoor" | "food" | "culture";
}) {
  const radiusKm =
    params.radiusMode === "walkable" ? 2.2 : params.radiusMode === "transit" ? 5 : 8;

  const [poiRes, weather] = await Promise.all([
    fetchPoisAround({
      lat: params.lat,
      lng: params.lng,
      radiusKm,
      categories: params.interests,
    }),
    getWeatherForTrip({ lat: params.lat, lng: params.lng }),
  ]);

  const todayWeather = weather.days[0] ?? null;

  let pool = poiRes.pois;
  if (params.activityType === "indoor") pool = pool.filter((p) => p.isIndoor);
  if (params.activityType === "outdoor") pool = pool.filter((p) => !p.isIndoor);
  if (params.activityType === "food") {
    pool = pool.filter((p) => p.category === "food" || p.category === "cafe");
  }
  if (params.activityType === "culture") {
    pool = pool.filter(
      (p) => p.category === "museum" || p.category === "culture" || p.category === "architecture"
    );
  }
  if (pool.length < 3) pool = poiRes.pois;

  const scored = pool
    .map((poi) => ({
      poi,
      score: scorePoi(poi, {
        interests: params.interests,
        budgetTier: params.budget,
        accessibilityNeeds: [],
        weather: todayWeather,
      }),
    }))
    .sort((a, b) => b.score - a.score)
    .map((s) => s.poi);

  const stopsCount = Math.max(2, Math.min(4, Math.floor(params.minutesAvailable / 65)));

  const buildLoop = async (title: string, subset: NormalizedPoi[]) => {
    const ordered = orderDayPoisWithWindows(subset);
    const legs = await getSequentialLegTimes(ordered, "walking");
    const items = ordered.map((p, idx) =>
      poiToItem(p, legs[idx]?.durationMins ?? null, legs[idx]?.isEstimated ?? true, [])
    );
    const totalMins = items.reduce(
      (sum, it) => sum + Math.min(60, it.durationMins) + (it.travelMinsToNext ?? 0),
      0
    );
    return {
      id: title.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      title,
      estimatedMinutes: Math.min(params.minutesAvailable, totalMins),
      items,
    };
  };

  const questA = await buildLoop(
    `Quick Loop around ${params.placeLabel}`,
    scored.slice(0, stopsCount)
  );
  const questB = await buildLoop(
    todayWeather?.isRainy ? "Rain-Proof Cultural Detour" : "Golden Hour & Café Trail",
    scored.slice(stopsCount, stopsCount * 2).length >= 2
      ? scored.slice(stopsCount, stopsCount * 2)
      : scored.slice(1, 1 + stopsCount)
  );

  return {
    quests: [questA, questB],
    weather: todayWeather,
    weatherAttribution: weather.attribution,
    provenance: poiRes.provenance,
    warnings: [
      ...(poiRes.warnings ?? []),
      ...(weather.notice ? [weather.notice] : []),
    ],
  };
}
