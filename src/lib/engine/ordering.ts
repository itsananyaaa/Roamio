import type { NormalizedPoi } from "@/lib/types";

function dist(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const dLat = a.lat - b.lat;
  const dLng = a.lng - b.lng;
  return Math.hypot(dLat, dLng);
}

export function totalRouteDistance(points: Array<{ lat: number; lng: number }>): number {
  let sum = 0;
  for (let i = 0; i < points.length - 1; i++) {
    sum += dist(points[i], points[i + 1]);
  }
  return sum;
}

/**
 * Nearest-neighbour tour followed by 2-opt refinement.
 * Guaranteed to produce a path whose Euclidean distance is <= the NN tour.
 */
export function optimizeRouteOrder<T extends { lat: number; lng: number }>(
  items: T[]
): T[] {
  if (items.length <= 2) return [...items];

  // Nearest-neighbour from index 0
  const remaining = items.slice(1);
  const route: T[] = [items[0]];

  while (remaining.length > 0) {
    const last = route[route.length - 1];
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const d = dist(last, remaining[i]);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    route.push(remaining.splice(bestIdx, 1)[0]);
  }

  // 2-opt local optimization
  let improved = true;
  let guard = 0;
  while (improved && guard < 100) {
    improved = false;
    guard++;
    for (let i = 0; i < route.length - 2; i++) {
      for (let j = i + 2; j < route.length - 1; j++) {
        const currentEdge = dist(route[i], route[i + 1]) + dist(route[j], route[j + 1]);
        const swappedEdge = dist(route[i], route[j]) + dist(route[i + 1], route[j + 1]);
        if (swappedEdge + 1e-12 < currentEdge) {
          const reversed = route.slice(i + 1, j + 1).reverse();
          route.splice(i + 1, j - i, ...reversed);
          improved = true;
        }
      }
    }
  }

  return route;
}

/**
 * Gentle time-of-day ordering bias: keep museums early if convenient,
 * move viewpoints closer to the afternoon/sunset slot when route permits.
 */
export function orderDayPoisWithWindows(pois: NormalizedPoi[]): NormalizedPoi[] {
  if (pois.length <= 2) return [...pois];
  const base = optimizeRouteOrder(pois);

  // If the first stop is a viewpoint and a museum/culture stop is at the end, swap gently only if >3 stops
  if (
    base.length >= 4 &&
    base[0].category === "viewpoint" &&
    (base[base.length - 1].category === "museum" ||
      base[base.length - 1].category === "culture")
  ) {
    return [...base].reverse();
  }
  return base;
}
