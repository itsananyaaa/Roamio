import "server-only";
import sanitizeHtml from "sanitize-html";
import { CACHE_TTL, buildCacheKey, getOrFetch } from "@/lib/cache";
import { fetchJson } from "@/lib/http";
import type { Provenance } from "@/lib/types";

export interface WikiDestinationSummary {
  title: string;
  summary: string;
  url?: string;
  wikidataId?: string;
  sitelinksCount: number;
  provenance: Provenance;
}

interface WikipediaSummaryResponse {
  title?: string;
  extract?: string;
  extract_html?: string;
  wikibase_item?: string;
  content_urls?: {
    desktop?: { page?: string };
  };
}

interface WikidataEntityResponse {
  entities?: Record<
    string,
    {
      sitelinks?: Record<string, unknown>;
    }
  >;
}

export function sanitizeExternalText(input: string): string {
  return sanitizeHtml(input, {
    allowedTags: [],
    allowedAttributes: {},
  }).trim();
}

export async function getWikiSummary(
  placeName: string
): Promise<WikiDestinationSummary> {
  const cleanName = placeName.trim();
  const key = buildCacheKey("wiki:summary", cleanName);

  try {
    const res = await getOrFetch<WikiDestinationSummary>(
      key,
      CACHE_TTL.WIKIDATA,
      async () => {
        const encoded = encodeURIComponent(cleanName.replace(/\s+/g, "_"));
        const summaryUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encoded}`;
        const data = await fetchJson<WikipediaSummaryResponse>(summaryUrl, {
          timeoutMs: 7000,
        });

        const rawText = data.extract || data.extract_html || "";
        const sanitized = sanitizeExternalText(rawText);

        let sitelinksCount = 10;
        if (data.wikibase_item) {
          try {
            const wdUrl = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${encodeURIComponent(data.wikibase_item)}&props=sitelinks&format=json`;
            const wd = await fetchJson<WikidataEntityResponse>(wdUrl, {
              timeoutMs: 6000,
              maxRetries: 1,
            });
            const links = wd.entities?.[data.wikibase_item]?.sitelinks;
            if (links) {
              sitelinksCount = Object.keys(links).length;
            }
          } catch {
            // Keep default popularity count if Wikidata lookup times out
          }
        }

        return {
          value: {
            title: sanitizeExternalText(data.title || cleanName),
            summary:
              sanitized ||
              `Curated cultural and neighbourhood notes for ${cleanName}.`,
            url: data.content_urls?.desktop?.page,
            wikidataId: data.wikibase_item,
            sitelinksCount,
            provenance: "verified",
          },
          provenance: "verified",
        };
      }
    );

    return {
      ...res.value,
      provenance: res.stale ? "cached" : res.value.provenance,
    };
  } catch {
    return {
      title: cleanName,
      summary: `Explore ${cleanName}'s walkable quarters, independent cafés, and cultural landmarks using verified OpenStreetMap points of interest.`,
      sitelinksCount: 0,
      provenance: "offline-seed",
    };
  }
}
