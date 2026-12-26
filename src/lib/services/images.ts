import "server-only";
import { CACHE_TTL, buildCacheKey, getOrFetch } from "@/lib/cache";
import { fetchJson } from "@/lib/http";
import type { ImageAttribution } from "@/lib/types";

interface UnsplashResponse {
  results?: Array<{
    urls?: { regular?: string };
    user?: { name?: string; links?: { html?: string } };
  }>;
}

interface PexelsResponse {
  photos?: Array<{
    src?: { large?: string; landscape?: string };
    photographer?: string;
    photographer_url?: string;
  }>;
}

interface CommonsResponse {
  query?: {
    pages?: Record<
      string,
      {
        imageinfo?: Array<{
          thumburl?: string;
          url?: string;
          descriptionurl?: string;
          extmetadata?: {
            Artist?: { value?: string };
            LicenseShortName?: { value?: string };
          };
        }>;
      }
    >;
  };
}

const LOCAL_FALLBACK_IMAGES: Record<string, string> = {
  kyoto: "/images/editorial/dest-kyoto.jpg",
  lisbon: "/images/editorial/dest-lisbon.jpg",
  lofoten: "/images/editorial/dest-lofoten.jpg",
  marrakech: "/images/editorial/dest-marrakech.jpg",
  dolomites: "/images/editorial/dest-dolomites.jpg",
  oaxaca: "/images/editorial/dest-oaxaca.jpg",
  reykjavik: "/images/editorial/hero-still.jpg",
  tbilisi: "/images/editorial/hero-highlands.jpg",
};

function getLocalFallback(query: string): ImageAttribution {
  const lower = query.toLowerCase();
  const matchKey = Object.keys(LOCAL_FALLBACK_IMAGES).find((k) =>
    lower.includes(k)
  );
  return {
    url: matchKey
      ? LOCAL_FALLBACK_IMAGES[matchKey]
      : "/images/editorial/hero-highlands.jpg",
    credit: "Roamio Editorial Archive",
    source: "local",
    provenance: "offline-seed",
  };
}

export async function getDestinationImage(
  query: string
): Promise<ImageAttribution> {
  const clean = query.trim();
  const key = buildCacheKey("image", clean);

  try {
    const res = await getOrFetch<ImageAttribution>(
      key,
      CACHE_TTL.IMAGES,
      async () => {
        // 1. Unsplash (server key only)
        const unsplashKey = process.env.UNSPLASH_ACCESS_KEY;
        if (unsplashKey) {
          try {
            const url = `https://api.unsplash.com/search/photos?query=${encodeURIComponent(clean + " travel landscape")}&per_page=1&orientation=landscape`;
            const data = await fetchJson<UnsplashResponse>(url, {
              timeoutMs: 6500,
              maxRetries: 0,
              headers: {
                Authorization: `Client-ID ${unsplashKey}`,
              },
            });
            const photo = data.results?.[0];
            if (photo?.urls?.regular) {
              const profileLink = photo.user?.links?.html
                ? `${photo.user.links.html}?utm_source=roamio&utm_medium=referral`
                : "https://unsplash.com/?utm_source=roamio&utm_medium=referral";
              return {
                value: {
                  url: photo.urls.regular,
                  credit: `${photo.user?.name || "Photographer"} · Unsplash`,
                  creditUrl: profileLink,
                  source: "unsplash",
                  provenance: "verified",
                },
                provenance: "verified",
              };
            }
          } catch {
            // Cascade to Pexels on 429 or failure
          }
        }

        // 2. Pexels (server key only)
        const pexelsKey = process.env.PEXELS_API_KEY;
        if (pexelsKey) {
          try {
            const url = `https://api.pexels.com/v1/search?query=${encodeURIComponent(clean)}&per_page=1&orientation=landscape`;
            const data = await fetchJson<PexelsResponse>(url, {
              timeoutMs: 6500,
              maxRetries: 0,
              headers: {
                Authorization: pexelsKey,
              },
            });
            const photo = data.photos?.[0];
            const src = photo?.src?.landscape || photo?.src?.large;
            if (src) {
              return {
                value: {
                  url: src,
                  credit: `${photo?.photographer || "Photographer"} · Pexels`,
                  creditUrl: photo?.photographer_url || "https://www.pexels.com/",
                  source: "pexels",
                  provenance: "verified",
                },
                provenance: "verified",
              };
            }
          } catch {
            // Cascade to Wikimedia Commons
          }
        }

        // 3. Wikimedia Commons (free, no key)
        try {
          const commonsUrl = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=4&gsrsearch=${encodeURIComponent(clean + " landscape")}&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=1200&format=json`;
          const data = await fetchJson<CommonsResponse>(commonsUrl, {
            timeoutMs: 6500,
            maxRetries: 1,
          });
          const pages = Object.values(data.query?.pages ?? {});
          for (const page of pages) {
            const info = page.imageinfo?.[0];
            const src = info?.thumburl || info?.url;
            if (src && /\.(jpg|jpeg|png|webp)/i.test(src)) {
              const artistRaw = info?.extmetadata?.Artist?.value ?? "";
              const artist = artistRaw.replace(/<[^>]+>/g, "").trim() || "Wikimedia Commons contributor";
              const license = info?.extmetadata?.LicenseShortName?.value ?? "CC";
              return {
                value: {
                  url: src,
                  credit: `${artist} · Wikimedia Commons (${license})`,
                  creditUrl: info?.descriptionurl,
                  source: "commons",
                  provenance: "verified",
                },
                provenance: "verified",
              };
            }
          }
        } catch {
          // Cascade to local editorial placeholder
        }

        // 4. Local editorial placeholder
        const local = getLocalFallback(clean);
        return {
          value: local,
          provenance: "offline-seed",
        };
      }
    );

    return res.value;
  } catch {
    return getLocalFallback(clean);
  }
}

/**
 * Resolve a lightweight thumbnail for an individual itinerary POI.
 * Prioritizes Unsplash -> Pexels -> Wikimedia Commons (specific POI + city),
 * returning a null URL marker only via source:"local" fallback when no
 * specific photograph is found so the UI can show a category placeholder.
 */
export async function getPoiImage(params: {
  name: string;
  city?: string;
  category?: string;
}): Promise<ImageAttribution | null> {
  const cleanName = params.name.trim();
  const cleanCity = (params.city ?? "").trim();
  if (!cleanName) return null;

  const query = cleanCity ? `${cleanName} ${cleanCity}` : cleanName;
  const key = buildCacheKey("poi-img", query);

  try {
    const res = await getOrFetch<ImageAttribution | null>(
      key,
      CACHE_TTL.IMAGES,
      async () => {
        // 1. Unsplash (server key only)
        const unsplashKey = process.env.UNSPLASH_ACCESS_KEY;
        if (unsplashKey) {
          try {
            const url = `https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&per_page=1&orientation=landscape`;
            const data = await fetchJson<UnsplashResponse>(url, {
              timeoutMs: 4500,
              maxRetries: 0,
              headers: {
                Authorization: `Client-ID ${unsplashKey}`,
              },
            });
            const photo = data.results?.[0];
            if (photo?.urls?.regular) {
              const profileLink = photo.user?.links?.html
                ? `${photo.user.links.html}?utm_source=roamio&utm_medium=referral`
                : "https://unsplash.com/?utm_source=roamio&utm_medium=referral";
              return {
                value: {
                  url: photo.urls.regular,
                  credit: `${photo.user?.name || "Photographer"} · Unsplash`,
                  creditUrl: profileLink,
                  source: "unsplash",
                  provenance: "verified",
                },
                provenance: "verified",
              };
            }
          } catch {
            // Cascade to Pexels
          }
        }

        // 2. Pexels (server key only)
        const pexelsKey = process.env.PEXELS_API_KEY;
        if (pexelsKey) {
          try {
            const url = `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=1&orientation=landscape`;
            const data = await fetchJson<PexelsResponse>(url, {
              timeoutMs: 4500,
              maxRetries: 0,
              headers: {
                Authorization: pexelsKey,
              },
            });
            const photo = data.photos?.[0];
            const src = photo?.src?.landscape || photo?.src?.large;
            if (src) {
              return {
                value: {
                  url: src,
                  credit: `${photo?.photographer || "Photographer"} · Pexels`,
                  creditUrl: photo?.photographer_url || "https://www.pexels.com/",
                  source: "pexels",
                  provenance: "verified",
                },
                provenance: "verified",
              };
            }
          } catch {
            // Cascade to Wikimedia Commons
          }
        }

        // 3. Wikimedia Commons (free, no key) — compact 640px thumbnails
        try {
          const commonsUrl = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=4&gsrsearch=${encodeURIComponent(query)}&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=640&format=json`;
          const data = await fetchJson<CommonsResponse>(commonsUrl, {
            timeoutMs: 4500,
            maxRetries: 0,
          });
          const pages = Object.values(data.query?.pages ?? {});
          for (const page of pages) {
            const info = page.imageinfo?.[0];
            const src = info?.thumburl || info?.url;
            if (src && /\.(jpg|jpeg|png|webp)/i.test(src)) {
              const artistRaw = info?.extmetadata?.Artist?.value ?? "";
              const artist =
                artistRaw.replace(/<[^>]+>/g, "").trim() ||
                "Wikimedia Commons contributor";
              const license = info?.extmetadata?.LicenseShortName?.value ?? "CC";
              return {
                value: {
                  url: src,
                  credit: `${artist} · Wikimedia Commons (${license})`,
                  creditUrl: info?.descriptionurl,
                  source: "commons",
                  provenance: "verified",
                },
                provenance: "verified",
              };
            }
          }
        } catch {
          // Fall through to null so UI renders category placeholder
        }

        return { value: null, provenance: "offline-seed" };
      }
    );

    return res.value;
  } catch {
    return null;
  }
}
