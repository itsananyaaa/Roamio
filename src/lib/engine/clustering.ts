import type { NormalizedPoi } from "@/lib/types";

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sqDist(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const dLat = a.lat - b.lat;
  const dLng = a.lng - b.lng;
  return dLat * dLat + dLng * dLng;
}

/**
 * Deterministic k-means++ geographic clustering on (lat, lng) with
 * cluster-size balancing so each day receives a cohesive neighbourhood slice.
 */
export function kMeansClusterPois(
  pois: NormalizedPoi[],
  k: number,
  seed = 42
): NormalizedPoi[][] {
  const numClusters = Math.max(1, Math.min(k, pois.length));
  if (pois.length === 0) return Array.from({ length: Math.max(1, k) }, () => []);
  if (numClusters === 1) return [pois];

  const rng = mulberry32(seed);

  // 1. k-means++ initialization
  const centroids: Array<{ lat: number; lng: number }> = [];
  const firstIdx = Math.floor(rng() * pois.length);
  centroids.push({ lat: pois[firstIdx].lat, lng: pois[firstIdx].lng });

  while (centroids.length < numClusters) {
    const distances = pois.map((p) => {
      let minD = Infinity;
      for (const c of centroids) {
        const d = sqDist(p, c);
        if (d < minD) minD = d;
      }
      return minD;
    });

    const sum = distances.reduce((acc, d) => acc + d, 0);
    if (sum === 0) {
      const next = pois[centroids.length % pois.length];
      centroids.push({ lat: next.lat, lng: next.lng });
      continue;
    }

    let r = rng() * sum;
    let chosen = pois[0];
    for (let i = 0; i < pois.length; i++) {
      r -= distances[i];
      if (r <= 0) {
        chosen = pois[i];
        break;
      }
    }
    centroids.push({ lat: chosen.lat, lng: chosen.lng });
  }

  // 2. Lloyd iterations
  const assignments = new Array<number>(pois.length).fill(0);
  for (let iter = 0; iter < 15; iter++) {
    let changed = false;
    for (let i = 0; i < pois.length; i++) {
      let bestCluster = 0;
      let bestDist = Infinity;
      for (let c = 0; c < numClusters; c++) {
        const d = sqDist(pois[i], centroids[c]);
        if (d < bestDist) {
          bestDist = d;
          bestCluster = c;
        }
      }
      if (assignments[i] !== bestCluster) {
        assignments[i] = bestCluster;
        changed = true;
      }
    }

    for (let c = 0; c < numClusters; c++) {
      const members = pois.filter((_, idx) => assignments[idx] === c);
      if (members.length > 0) {
        centroids[c] = {
          lat: members.reduce((s, m) => s + m.lat, 0) / members.length,
          lng: members.reduce((s, m) => s + m.lng, 0) / members.length,
        };
      }
    }

    if (!changed) break;
  }

  // 3. Build clusters and balance sizes so no day is empty or overloaded
  const clusters: NormalizedPoi[][] = Array.from(
    { length: numClusters },
    () => []
  );
  pois.forEach((p, idx) => {
    clusters[assignments[idx]].push(p);
  });

  const targetMax = Math.ceil(pois.length / numClusters);
  const targetMin = Math.floor(pois.length / numClusters);

  // Move excess stops from oversized clusters to nearest undersized cluster
  for (let pass = 0; pass < pois.length; pass++) {
    const smallIdx = clusters.findIndex((c) => c.length < targetMin);
    const largeIdx = clusters.findIndex((c) => c.length > targetMax);
    const donorIdx =
      largeIdx !== -1
        ? largeIdx
        : clusters.findIndex((c) => c.length > targetMin + 1);

    if (smallIdx === -1 && largeIdx === -1) break;
    const recipientIdx =
      smallIdx !== -1
        ? smallIdx
        : clusters.findIndex((c) => c.length < targetMax);

    if (donorIdx === -1 || recipientIdx === -1 || donorIdx === recipientIdx) {
      break;
    }

    const donor = clusters[donorIdx];
    const recCenter = centroids[recipientIdx];
    let bestMemberIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < donor.length; i++) {
      const d = sqDist(donor[i], recCenter);
      if (d < bestDist) {
        bestDist = d;
        bestMemberIdx = i;
      }
    }
    const [moved] = donor.splice(bestMemberIdx, 1);
    if (moved) {
      clusters[recipientIdx].push(moved);
    }
  }

  // 4. Prune extreme geographic outliers (> 3.5x mean intra-cluster radius when cluster >= 4)
  return clusters.map((cluster) => {
    if (cluster.length < 4) return cluster;
    const cLat = cluster.reduce((s, p) => s + p.lat, 0) / cluster.length;
    const cLng = cluster.reduce((s, p) => s + p.lng, 0) / cluster.length;
    const dists = cluster.map((p) => Math.sqrt(sqDist(p, { lat: cLat, lng: cLng })));
    const mean = dists.reduce((s, d) => s + d, 0) / dists.length;
    if (mean === 0) return cluster;
    const filtered = cluster.filter((_, i) => dists[i] <= mean * 3.5);
    return filtered.length >= 2 ? filtered : cluster;
  });
}
