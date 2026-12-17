import "server-only";
import { fetchJson } from "@/lib/http";
import type { RouteLegEstimate } from "@/lib/types";

const EARTH_RADIUS_METERS = 6_371_000;

export function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_METERS * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export type TransportMode = "walking" | "transit" | "driving";

const SPEED_METERS_PER_MIN: Record<TransportMode, number> = {
  walking: 72, // ~4.3 km/h including urban crossings
  transit: 280, // ~16.8 km/h effective door-to-door urban transit
  driving: 450, // ~27 km/h urban driving
};

const DETOUR_FACTOR: Record<TransportMode, number> = {
  walking: 1.25,
  transit: 1.35,
  driving: 1.3,
};

export function estimateTravelFallback(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
  mode: TransportMode
): RouteLegEstimate {
  const straightMeters = haversineMeters(lat1, lng1, lat2, lng2);
  const adjustedMeters = Math.round(straightMeters * DETOUR_FACTOR[mode]);
  const mins = Math.max(
    1,
    Math.round(adjustedMeters / SPEED_METERS_PER_MIN[mode])
  );
  return {
    distanceMeters: adjustedMeters,
    durationMins: mins,
    isEstimated: true,
    provenance: "estimated",
  };
}

interface OsrmRouteResponse {
  code?: string;
  routes?: Array<{
    distance: number;
    duration: number;
    geometry?: { coordinates: Array<[number, number]> };
  }>;
}

interface OsrmTableResponse {
  code?: string;
  durations?: Array<Array<number | null>>;
  distances?: Array<Array<number | null>>;
}

function osrmProfile(mode: TransportMode): "foot" | "car" {
  return mode === "driving" ? "car" : "foot";
}

export async function getRouteLeg(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
  mode: TransportMode = "walking"
): Promise<RouteLegEstimate> {
  if (mode === "transit") {
    // OSRM demo server has no GTFS transit profile; derive via haversine transit heuristic
    return estimateTravelFallback(from.lat, from.lng, to.lat, to.lng, "transit");
  }

  const profile = osrmProfile(mode);
  const url = `https://router.project-osrm.org/route/v1/${profile}/${from.lng},${from.lat};${to.lng},${to.lat}?overview=simplified&geometries=geojson`;

  try {
    const data = await fetchJson<OsrmRouteResponse>(url, {
      timeoutMs: 6000,
      maxRetries: 1,
    });
    const route = data.routes?.[0];
    if (data.code === "Ok" && route) {
      return {
        distanceMeters: Math.round(route.distance),
        durationMins: Math.max(1, Math.round(route.duration / 60)),
        isEstimated: false,
        provenance: "verified",
        geometry: route.geometry?.coordinates,
      };
    }
  } catch {
    // Fall back to haversine
  }

  return estimateTravelFallback(from.lat, from.lng, to.lat, to.lng, mode);
}

/**
 * Batch travel durations for a sequence of stops in a day.
 * Uses OSRM /table when possible, falling back to haversine on timeout/error.
 */
export async function getSequentialLegTimes(
  points: Array<{ lat: number; lng: number }>,
  mode: TransportMode = "walking"
): Promise<Array<{ durationMins: number; isEstimated: boolean }>> {
  if (points.length <= 1) return [];

  if (mode !== "transit") {
    const profile = osrmProfile(mode);
    const coords = points.map((p) => `${p.lng},${p.lat}`).join(";");
    const url = `https://router.project-osrm.org/table/v1/${profile}/${coords}?annotations=duration`;

    try {
      const res = await fetchJson<OsrmTableResponse>(url, {
        timeoutMs: 4500,
        maxRetries: 0,
      });
      if (res.code === "Ok" && Array.isArray(res.durations)) {
        const legs: Array<{ durationMins: number; isEstimated: boolean }> = [];
        for (let i = 0; i < points.length - 1; i++) {
          const sec = res.durations[i]?.[i + 1];
          if (typeof sec === "number" && Number.isFinite(sec)) {
            legs.push({
              durationMins: Math.max(1, Math.round(sec / 60)),
              isEstimated: false,
            });
          } else {
            const fb = estimateTravelFallback(
              points[i].lat,
              points[i].lng,
              points[i + 1].lat,
              points[i + 1].lng,
              mode
            );
            legs.push({ durationMins: fb.durationMins, isEstimated: true });
          }
        }
        return legs;
      }
    } catch {
      // Fall back to haversine below
    }
  }

  return points.slice(0, -1).map((pt, i) => {
    const next = points[i + 1];
    const fb = estimateTravelFallback(pt.lat, pt.lng, next.lat, next.lng, mode);
    return { durationMins: fb.durationMins, isEstimated: true };
  });
}
