import "server-only";
import { CACHE_TTL, buildCacheKey, getOrFetch } from "@/lib/cache";
import { enqueueNominatim, fetchJson } from "@/lib/http";
import curatedData from "@/data/curated-destinations.json";
import type { PlaceCandidate, Provenance } from "@/lib/types";

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    name?: string;
    city?: string;
    state?: string;
    country?: string;
    osm_id?: number;
    osm_type?: string;
    osm_value?: string;
  };
}

interface PhotonResponse {
  features?: PhotonFeature[];
}

interface NominatimItem {
  display_name?: string;
  lat?: string;
  lon?: string;
  osm_id?: number;
  osm_type?: string;
  type?: string;
  address?: {
    city?: string;
    town?: string;
    village?: string;
    state?: string;
    country?: string;
    suburb?: string;
    neighbourhood?: string;
  };
}

export async function searchPlaces(query: string): Promise<{
  results: PlaceCandidate[];
  provenance: Provenance;
  cachedAt?: string;
  warnings?: string[];
}> {
  const clean = query.trim();
  const key = buildCacheKey("geocode:search", clean);

  try {
    const res = await getOrFetch<PlaceCandidate[]>(
      key,
      CACHE_TTL.GEOCODE,
      async () => {
        // Primary: Photon (Komoot)
        try {
          const photonUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(clean)}&limit=6&lang=en`;
          const data = await fetchJson<PhotonResponse>(photonUrl, {
            timeoutMs: 6500,
          });
          const features = data.features ?? [];
          if (features.length > 0) {
            const mapped: PlaceCandidate[] = features
              .filter(
                (f) =>
                  Array.isArray(f.geometry?.coordinates) &&
                  f.geometry!.coordinates!.length >= 2
              )
              .map((f) => {
                const [lng, lat] = f.geometry!.coordinates!;
                const p = f.properties ?? {};
                return {
                  name: p.name || p.city || clean,
                  region: p.state || p.city,
                  country: p.country,
                  lat,
                  lng,
                  osmId:
                    p.osm_type && p.osm_id
                      ? `${p.osm_type}/${p.osm_id}`
                      : undefined,
                  type: p.osm_value,
                  provenance: "verified",
                };
              });
            if (mapped.length > 0) {
              return { value: mapped, provenance: "verified" };
            }
          }
        } catch {
          // Fall back to Nominatim search
        }

        // Secondary fallback: Nominatim (1 req/s rate-limited)
        const nomUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(clean)}&format=jsonv2&addressdetails=1&limit=6`;
        const nomData = await enqueueNominatim(() =>
          fetchJson<NominatimItem[]>(nomUrl, { timeoutMs: 8000 })
        );
        const mappedNom: PlaceCandidate[] = (nomData ?? [])
          .filter((n) => n.lat && n.lon)
          .map((n) => {
            const addr = n.address ?? {};
            const primaryName =
              addr.city ||
              addr.town ||
              addr.village ||
              n.display_name?.split(",")[0] ||
              clean;
            return {
              name: primaryName,
              region: addr.state,
              country: addr.country,
              lat: Number(n.lat),
              lng: Number(n.lon),
              osmId:
                n.osm_type && n.osm_id
                  ? `${n.osm_type}/${n.osm_id}`
                  : undefined,
              type: n.type,
              provenance: "verified",
            };
          });

        return { value: mappedNom, provenance: "verified" };
      }
    );

    return {
      results: res.value,
      provenance: res.provenance,
      cachedAt: res.cachedAt,
      warnings: res.stale
        ? ["Geocoding provider temporarily unavailable; serving cached results."]
        : undefined,
    };
  } catch {
    // Offline/curated seed fallback
    const q = clean.toLowerCase();
    const fallback = curatedData.destinations
      .filter(
        (d) =>
          d.name.toLowerCase().includes(q) ||
          d.country.toLowerCase().includes(q) ||
          d.region.toLowerCase().includes(q)
      )
      .map((d) => ({
        name: d.name,
        region: d.region,
        country: d.country,
        lat: d.lat,
        lng: d.lng,
        type: "city",
        provenance: "offline-seed" as const,
      }));

    return {
      results: fallback,
      provenance: "offline-seed",
      warnings: [
        "Geocoding services unavailable; showing matching curated destinations.",
      ],
    };
  }
}

export async function reverseGeocode(
  lat: number,
  lng: number
): Promise<{
  place: PlaceCandidate;
  provenance: Provenance;
  cachedAt?: string;
}> {
  const roundedLat = lat.toFixed(4);
  const roundedLng = lng.toFixed(4);
  const key = buildCacheKey("geocode:reverse", roundedLat, roundedLng);

  try {
    const res = await getOrFetch<PlaceCandidate>(
      key,
      CACHE_TTL.GEOCODE,
      async () => {
        const nomUrl = `https://nominatim.openstreetmap.org/reverse?lat=${roundedLat}&lon=${roundedLng}&format=jsonv2&addressdetails=1`;
        const data = await enqueueNominatim(() =>
          fetchJson<NominatimItem>(nomUrl, { timeoutMs: 8000 })
        );
        const addr = data.address ?? {};
        const name =
          addr.neighbourhood ||
          addr.suburb ||
          addr.city ||
          addr.town ||
          addr.village ||
          data.display_name?.split(",")[0] ||
          `${roundedLat}, ${roundedLng}`;

        return {
          value: {
            name,
            region: addr.city || addr.state,
            country: addr.country,
            lat,
            lng,
            osmId:
              data.osm_type && data.osm_id
                ? `${data.osm_type}/${data.osm_id}`
                : undefined,
            type: data.type,
            provenance: "verified",
          },
          provenance: "verified",
        };
      }
    );

    return {
      place: res.value,
      provenance: res.provenance,
      cachedAt: res.cachedAt,
    };
  } catch {
    return {
      place: {
        name: `Coordinates (${roundedLat}, ${roundedLng})`,
        lat,
        lng,
        provenance: "estimated",
      },
      provenance: "estimated",
    };
  }
}
