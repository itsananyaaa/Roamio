import "server-only";
import opening_hours from "opening_hours";
import { CACHE_TTL, buildCacheKey, getOrFetch } from "@/lib/cache";
import { fetchJson } from "@/lib/http";
import kyotoSeeds from "@/data/seed-pois/kyoto.json";
import lisbonSeeds from "@/data/seed-pois/lisbon.json";
import defaultSeeds from "@/data/seed-pois/default.json";
import type { NormalizedPoi, Provenance } from "@/lib/types";

export const HOURS_FALLBACK_LABEL = "Hours not listed — verify locally";

interface OverpassElement {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

interface OverpassResponse {
  elements?: OverpassElement[];
}

export function parseOsmOpeningHours(rawTag?: string): {
  openingHours: string;
  isOpeningHoursVerified: boolean;
} {
  if (!rawTag || !rawTag.trim()) {
    return {
      openingHours: HOURS_FALLBACK_LABEL,
      isOpeningHoursVerified: false,
    };
  }

  try {
    const oh = new opening_hours(rawTag.trim());
    const formatted = oh.prettifyValue();
    return {
      openingHours: formatted || rawTag.trim(),
      isOpeningHoursVerified: true,
    };
  } catch {
    return {
      openingHours: HOURS_FALLBACK_LABEL,
      isOpeningHoursVerified: false,
    };
  }
}

export function buildBbox(lat: number, lng: number, radiusKm = 5): {
  south: number;
  west: number;
  north: number;
  east: number;
} {
  const latDelta = radiusKm / 111.32;
  const lngDelta = radiusKm / (111.32 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
  return {
    south: Number((lat - latDelta).toFixed(4)),
    west: Number((lng - lngDelta).toFixed(4)),
    north: Number((lat + latDelta).toFixed(4)),
    east: Number((lng + lngDelta).toFixed(4)),
  };
}

function classifyOsmTags(tags: Record<string, string>): {
  category: string;
  isIndoor: boolean;
  durationMins: number;
  costTier: NormalizedPoi["estimatedCostTier"];
} {
  const tourism = tags.tourism;
  const amenity = tags.amenity;
  const leisure = tags.leisure;
  const historic = tags.historic;
  const natural = tags.natural;
  const shop = tags.shop;

  if (tourism === "museum" || tourism === "gallery") {
    return { category: "museum", isIndoor: true, durationMins: 95, costTier: "moderate" };
  }
  if (tourism === "viewpoint") {
    return { category: "viewpoint", isIndoor: false, durationMins: 40, costTier: "free" };
  }
  if (historic) {
    return { category: "culture", isIndoor: false, durationMins: 65, costTier: "shoestring" };
  }
  if (amenity === "cafe") {
    return { category: "cafe", isIndoor: true, durationMins: 50, costTier: "shoestring" };
  }
  if (amenity === "restaurant" || amenity === "bar" || amenity === "pub") {
    return { category: "food", isIndoor: true, durationMins: 75, costTier: "moderate" };
  }
  if (leisure === "park" || leisure === "garden" || natural) {
    return { category: "nature", isIndoor: false, durationMins: 65, costTier: "free" };
  }
  if (shop) {
    return { category: "markets", isIndoor: true, durationMins: 50, costTier: "shoestring" };
  }
  return { category: "culture", isIndoor: false, durationMins: 70, costTier: "shoestring" };
}

function mapWheelchair(tag?: string): NormalizedPoi["wheelchairAccessible"] {
  if (tag === "yes" || tag === "designated") return "yes";
  if (tag === "limited") return "limited";
  if (tag === "no") return "no";
  return "unknown";
}

export function buildOverpassQuery(
  bbox: { south: number; west: number; north: number; east: number },
  categories: string[]
): string {
  const b = `${bbox.south},${bbox.west},${bbox.north},${bbox.east}`;
  const wantAll = categories.length === 0;
  const has = (c: string) => wantAll || categories.includes(c);

  const clauses: string[] = [];
  if (has("museum") || has("culture") || has("art")) {
    clauses.push(`nwr["tourism"~"^(museum|gallery|attraction)$"](${b});`);
    clauses.push(`nwr["historic"](${b});`);
  }
  if (has("viewpoint") || has("photography") || has("adventure")) {
    clauses.push(`nwr["tourism"="viewpoint"](${b});`);
  }
  if (has("nature") || has("adventure")) {
    clauses.push(`nwr["leisure"~"^(park|garden)$"](${b});`);
    clauses.push(`nwr["natural"~"^(peak|waterfall|beach)$"](${b});`);
  }
  if (has("food") || has("cafe") || has("nightlife")) {
    clauses.push(`nwr["amenity"~"^(cafe|restaurant|bar|pub)$"](${b});`);
  }
  if (has("markets") || has("architecture")) {
    clauses.push(`nwr["shop"~"^(books|art|craft|bakery)$"](${b});`);
  }

  if (clauses.length === 0) {
    clauses.push(`nwr["tourism"~"^(museum|gallery|attraction|viewpoint)$"](${b});`);
    clauses.push(`nwr["amenity"~"^(cafe|restaurant)$"](${b});`);
  }

  return `[out:json][timeout:25];(${clauses.join("")});out center tags 80;`;
}

function loadSeedFallback(
  slug: string | undefined,
  centerLat: number,
  centerLng: number
): NormalizedPoi[] {
  if (slug === "kyoto") {
    return kyotoSeeds.map((s) => ({
      id: s.osmId,
      osmId: s.osmId,
      name: s.name,
      category: s.category,
      description: s.description,
      lat: s.lat,
      lng: s.lng,
      openingHours: s.openingHours,
      isOpeningHoursVerified: s.isOpeningHoursVerified,
      isIndoor: s.isIndoor,
      wheelchairAccessible: s.wheelchairAccessible as NormalizedPoi["wheelchairAccessible"],
      sitelinksCount: s.sitelinksCount,
      tagRichness: 4,
      estimatedDurationMins: s.estimatedDurationMins,
      estimatedCostTier: s.estimatedCostTier as NormalizedPoi["estimatedCostTier"],
      provenance: "offline-seed",
    }));
  }
  if (slug === "lisbon") {
    return lisbonSeeds.map((s) => ({
      id: s.osmId,
      osmId: s.osmId,
      name: s.name,
      category: s.category,
      description: s.description,
      lat: s.lat,
      lng: s.lng,
      openingHours: s.openingHours,
      isOpeningHoursVerified: s.isOpeningHoursVerified,
      isIndoor: s.isIndoor,
      wheelchairAccessible: s.wheelchairAccessible as NormalizedPoi["wheelchairAccessible"],
      sitelinksCount: s.sitelinksCount,
      tagRichness: 4,
      estimatedDurationMins: s.estimatedDurationMins,
      estimatedCostTier: s.estimatedCostTier as NormalizedPoi["estimatedCostTier"],
      provenance: "offline-seed",
    }));
  }

  return defaultSeeds.map((s, idx) => ({
    id: `${s.osmId}-${idx}`,
    osmId: `${s.osmId}-${idx}`,
    name: s.name,
    category: s.category,
    description: s.description,
    lat: Number((centerLat + s.latOffset).toFixed(5)),
    lng: Number((centerLng + s.lngOffset).toFixed(5)),
    openingHours: s.openingHours,
    isOpeningHoursVerified: s.isOpeningHoursVerified,
    isIndoor: s.isIndoor,
    wheelchairAccessible: s.wheelchairAccessible as NormalizedPoi["wheelchairAccessible"],
    sitelinksCount: s.sitelinksCount,
    tagRichness: 3,
    estimatedDurationMins: s.estimatedDurationMins,
    estimatedCostTier: s.estimatedCostTier as NormalizedPoi["estimatedCostTier"],
    provenance: "offline-seed",
  }));
}

export async function fetchPoisAround(params: {
  lat: number;
  lng: number;
  radiusKm?: number;
  categories?: string[];
  slug?: string;
}): Promise<{
  pois: NormalizedPoi[];
  provenance: Provenance;
  cachedAt?: string;
  warnings?: string[];
}> {
  const { lat, lng, radiusKm = 5, categories = [], slug } = params;
  const bbox = buildBbox(lat, lng, radiusKm);
  const catKey =
    categories.length > 0 ? [...categories].sort().join(",") : "all";
  const bboxStr = `${bbox.south},${bbox.west},${bbox.north},${bbox.east}`;
  const cacheKey = buildCacheKey("poi", bboxStr, catKey);

  try {
    const res = await getOrFetch<NormalizedPoi[]>(
      cacheKey,
      CACHE_TTL.POIS,
      async () => {
        const ql = buildOverpassQuery(bbox, categories);
        const data = await fetchJson<OverpassResponse>(
          "https://overpass-api.de/api/interpreter",
          {
            method: "POST",
            timeoutMs: 25000,
            maxRetries: 1,
            headers: {
              "Content-Type": "application/x-www-form-urlencoded",
            },
            body: `data=${encodeURIComponent(ql)}`,
          }
        );

        const elements = data.elements ?? [];
        const seenNames = new Set<string>();
        const normalized: NormalizedPoi[] = [];

        for (const el of elements) {
          const tags = el.tags ?? {};
          const name = tags["name:en"] || tags.name;
          if (!name) continue;
          const normKey = name.trim().toLowerCase();
          if (seenNames.has(normKey)) continue;
          seenNames.add(normKey);

          const pLat = el.lat ?? el.center?.lat;
          const pLng = el.lon ?? el.center?.lon;
          if (typeof pLat !== "number" || typeof pLng !== "number") continue;

          const cls = classifyOsmTags(tags);
          const hours = parseOsmOpeningHours(tags.opening_hours);
          const tagRichness = Object.keys(tags).length;

          normalized.push({
            id: `${el.type}/${el.id}`,
            osmId: `${el.type}/${el.id}`,
            name: name.trim(),
            category: cls.category,
            description:
              tags.description ||
              tags["description:en"] ||
              `${cls.category.charAt(0).toUpperCase() + cls.category.slice(1)} point of interest mapped on OpenStreetMap.`,
            lat: pLat,
            lng: pLng,
            openingHours: hours.openingHours,
            isOpeningHoursVerified: hours.isOpeningHoursVerified,
            isIndoor: cls.isIndoor,
            wheelchairAccessible: mapWheelchair(tags.wheelchair),
            wikipediaTitle: tags.wikipedia,
            wikidataId: tags.wikidata,
            sitelinksCount: tags.wikidata ? 15 : 4,
            tagRichness,
            estimatedDurationMins: cls.durationMins,
            estimatedCostTier: tags.fee === "no" ? "free" : cls.costTier,
            provenance: "verified",
          });
        }

        if (normalized.length === 0) {
          throw new Error("Overpass returned zero named POIs");
        }

        return { value: normalized, provenance: "verified" };
      }
    );

    return {
      pois: res.value,
      provenance: res.provenance,
      cachedAt: res.cachedAt,
      warnings: res.stale
        ? ["Overpass API unavailable; serving previously cached POIs."]
        : undefined,
    };
  } catch {
    const seeds = loadSeedFallback(slug, lat, lng);
    return {
      pois: seeds,
      provenance: "offline-seed",
      warnings: [
        "OpenStreetMap Overpass API unavailable; serving bundled seed POIs.",
      ],
    };
  }
}
