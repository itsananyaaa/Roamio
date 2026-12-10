"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowUpRight,
  Calendar,
  CloudRain,
  Compass,
  Sun,
  Train,
  Utensils,
  Wallet,
} from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { DynamicMap } from "@/components/map/DynamicMap";
import { ProvenanceBadge } from "@/components/ui/ProvenanceBadge";
import { SkeletonCard } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/ErrorState";
import type { NormalizedPoi, Provenance, WeatherSummary } from "@/lib/types";

interface DestinationData {
  slug: string;
  name: string;
  country: string;
  region: string;
  overview: string;
  wikiUrl?: string;
  center: { lat: number; lng: number };
  hero: { url: string; credit: string; creditUrl?: string };
  weather: WeatherSummary;
  topPois: NormalizedPoi[];
  hiddenGems: NormalizedPoi[];
  food: NormalizedPoi[];
  transport: string[];
  budgetEstimate: {
    tier: string;
    perDayRange: string;
    provenance: Provenance;
  };
  bestTime: string;
  tips: string[];
}

export function DestinationClient({
  slug,
  queryName,
  queryLat,
  queryLng,
}: {
  slug: string;
  queryName?: string;
  queryLat?: string;
  queryLng?: string;
}) {
  const [data, setData] = React.useState<DestinationData | null>(null);
  const [provenance, setProvenance] = React.useState<Provenance>("verified");
  const [error, setError] = React.useState<string | null>(null);
  const [selectedPoiId, setSelectedPoiId] = React.useState<string | null>(null);

  const [reloadTick, setReloadTick] = React.useState(0);

  const load = React.useCallback(() => {
    setError(null);
    setReloadTick((t) => t + 1);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    async function fetchDestination() {
      try {
        const qs = new URLSearchParams();
        if (queryName) qs.set("name", queryName);
        if (queryLat) qs.set("lat", queryLat);
        if (queryLng) qs.set("lng", queryLng);
        const qStr = qs.toString() ? `?${qs.toString()}` : "";
        const res = await fetch(
          `/api/destinations/${encodeURIComponent(slug)}${qStr}`
        );
        if (!res.ok) {
          throw new Error(`Failed to load destination (${res.status})`);
        }
        const json = await res.json();
        if (!cancelled) {
          setData(json.data);
          setProvenance(json.meta?.provenance ?? "verified");
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Could not load destination data."
          );
        }
      }
    }
    fetchDestination();
    return () => {
      cancelled = true;
    };
  }, [slug, queryName, queryLat, queryLng, reloadTick]);

  if (error) {
    return (
      <PageShell>
        <div className="mx-auto max-w-3xl px-4 pt-36 pb-24">
          <ErrorState message={error} onRetry={load} />
        </div>
      </PageShell>
    );
  }

  if (!data) {
    return (
      <PageShell>
        <div className="mx-auto max-w-7xl px-4 pt-32 pb-24 space-y-6">
          <SkeletonCard />
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </div>
        </div>
      </PageShell>
    );
  }

  const mapMarkers = [...data.topPois, ...data.hiddenGems].slice(0, 10).map((p, i) => ({
    id: p.id,
    label: p.name,
    lat: p.lat,
    lng: p.lng,
    index: i + 1,
    category: p.category,
  }));

  const planHref = `/planner?destination=${encodeURIComponent(data.name)}&slug=${encodeURIComponent(data.slug)}&lat=${data.center.lat}&lng=${data.center.lng}`;

  return (
    <PageShell>
      {/* Cinematic Hero */}
      <section className="relative min-h-[68vh] w-full overflow-hidden bg-[#0A0A0C] pt-32 pb-16">
        <Image
          src={data.hero.url}
          alt={`${data.name}, ${data.country}`}
          fill
          priority
          sizes="100vw"
          className="object-cover opacity-75"
        />
        <div className="editorial-scrim absolute inset-0" />

        <div className="relative z-10 mx-auto flex max-w-7xl flex-col justify-end px-4 pt-28 sm:px-6 lg:px-10">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="micro-label text-[#C9A96E]">
              {data.region} · {data.country}
            </span>
            <ProvenanceBadge provenance={provenance} />
          </div>
          <h1 className="mt-3 font-display text-5xl font-normal text-[#F4EFE6] sm:text-7xl">
            {data.name}
          </h1>
          <p className="mt-3 font-mono text-xs text-[#A8A095]">
            {data.center.lat.toFixed(4)}° N · {data.center.lng.toFixed(4)}° E
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link
              href={planHref}
              className="micro-label inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#C9A96E] px-6 font-semibold text-[#0A0A0C] transition-colors hover:bg-[#d7ba84]"
            >
              <span>Plan a Trip Here</span>
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href={`/nearby?place=${encodeURIComponent(data.name)}&lat=${data.center.lat}&lng=${data.center.lng}`}
              className="micro-label inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[rgba(244,239,230,0.22)] bg-[#141418]/75 px-5 text-[#F4EFE6] hover:border-[#C9A96E]"
            >
              <Compass className="h-4 w-4 text-[#C9A96E]" aria-hidden="true" />
              <span>1–6h Sidequests</span>
            </Link>
          </div>

          <p className="mt-6 text-[11px] text-[#A8A095]">
            Photo: {data.hero.credit}
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-10 space-y-16">
        {/* Overview & Budget / Best Time */}
        <section className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between">
              <p className="micro-label text-[#C9A96E]">Field Overview</p>
              <ProvenanceBadge provenance="verified" label="Wikidata / OSM" />
            </div>
            <p className="text-base leading-relaxed text-[#F4EFE6]/90">
              {data.overview}
            </p>
            {data.wikiUrl ? (
              <a
                href={data.wikiUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="micro-label inline-flex items-center gap-1 text-[#C9A96E] hover:underline"
              >
                <span>Read Wikipedia Article</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            ) : null}
          </div>

          <div className="lg:col-span-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-[rgba(244,239,230,0.12)] bg-[#141418] p-5 space-y-2">
              <div className="flex items-center justify-between">
                <Wallet className="h-4 w-4 text-[#C9A96E]" aria-hidden="true" />
                <ProvenanceBadge provenance="estimated" />
              </div>
              <p className="micro-label text-[#A8A095]">Daily Budget</p>
              <p className="font-mono text-lg text-[#F4EFE6]">
                {data.budgetEstimate.perDayRange}
              </p>
              <p className="text-xs capitalize text-[#A8A095]">
                Tier: {data.budgetEstimate.tier}
              </p>
            </div>

            <div className="rounded-xl border border-[rgba(244,239,230,0.12)] bg-[#141418] p-5 space-y-2">
              <Calendar className="h-4 w-4 text-[#C9A96E]" aria-hidden="true" />
              <p className="micro-label text-[#A8A095]">Best Window</p>
              <p className="font-display text-2xl text-[#F4EFE6]">
                {data.bestTime}
              </p>
              <p className="text-xs text-[#A8A095]">Shoulder clarity &amp; weather</p>
            </div>
          </div>
        </section>

        {/* 7-Day Forecast */}
        <section aria-labelledby="weather-heading" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="micro-label text-[#C9A96E]">Atmospheric Outlook</p>
              <h2
                id="weather-heading"
                className="mt-1 font-display text-3xl text-[#F4EFE6]"
              >
                7-Day Forecast
              </h2>
            </div>
            <ProvenanceBadge
              provenance={data.weather.provenance}
              label={
                data.weather.provenance === "verified"
                  ? "Open-Meteo (CC BY 4.0)"
                  : "Forecast Fallback"
              }
            />
          </div>

          {data.weather.notice ? (
            <p className="text-xs text-[#A8A095]">{data.weather.notice}</p>
          ) : null}

          {data.weather.days.length > 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
              {data.weather.days.slice(0, 7).map((day) => (
                <div
                  key={day.date}
                  className="rounded-xl border border-[rgba(244,239,230,0.12)] bg-[#141418] p-3.5 space-y-1.5"
                >
                  <p className="font-mono text-[11px] text-[#A8A095]">
                    {day.date}
                  </p>
                  <div className="flex items-center gap-1.5 text-sm text-[#F4EFE6]">
                    {day.isRainy ? (
                      <CloudRain className="h-4 w-4 text-[#7A8B7B]" aria-hidden="true" />
                    ) : (
                      <Sun className="h-4 w-4 text-[#C9A96E]" aria-hidden="true" />
                    )}
                    <span className="truncate text-xs">{day.condition}</span>
                  </div>
                  <p className="font-mono text-sm font-medium text-[#F4EFE6]">
                    {day.tempMinC}° / {day.tempMaxC}°C
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="rounded-xl border border-[rgba(244,239,230,0.12)] bg-[#141418] p-4 text-sm text-[#A8A095]">
              Live weather forecast unavailable right now; check conditions before
              travel.
            </p>
          )}
        </section>

        {/* MapLibre Neighbourhood Map + Attractions */}
        <section className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-3xl text-[#F4EFE6]">
                Neighbourhood Landmarks
              </h2>
              <ProvenanceBadge provenance={provenance} />
            </div>
            <div className="space-y-3">
              {data.topPois.map((poi, idx) => (
                <button
                  key={poi.id}
                  type="button"
                  onClick={() => setSelectedPoiId(poi.id)}
                  className={`w-full rounded-xl border p-4 text-left transition-colors ${
                    selectedPoiId === poi.id
                      ? "border-[#C9A96E] bg-[#1b1b21]"
                      : "border-[rgba(244,239,230,0.12)] bg-[#141418] hover:border-[#C9A96E]/50"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#C9A96E] font-mono text-xs font-bold text-[#0A0A0C]">
                        {idx + 1}
                      </span>
                      <h3 className="font-display text-xl text-[#F4EFE6]">
                        {poi.name}
                      </h3>
                    </div>
                    <span className="micro-label text-[#C9A96E]">
                      {poi.category}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-[#A8A095]">
                    {poi.description}
                  </p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-3 font-mono text-[11px] text-[#A8A095]">
                    <span>{poi.openingHours}</span>
                    <ProvenanceBadge
                      provenance={poi.isOpeningHoursVerified ? "verified" : "estimated"}
                      label={poi.isOpeningHoursVerified ? "OSM Hours" : "Unverified Hours"}
                    />
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="sticky top-28 h-[480px]">
              <DynamicMap
                center={data.center}
                markers={mapMarkers}
                selectedId={selectedPoiId}
                onSelectMarker={setSelectedPoiId}
                showRoute={false}
              />
            </div>
          </div>
        </section>

        {/* Hidden Gems, Food & Getting Around */}
        <section className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="rounded-xl border border-[rgba(244,239,230,0.12)] bg-[#141418] p-6 space-y-4">
            <p className="micro-label text-[#C9A96E]">Hidden Corners</p>
            <ul className="space-y-3 text-sm">
              {data.hiddenGems.map((g) => (
                <li key={g.id} className="border-b border-[rgba(244,239,230,0.08)] pb-2.5 last:border-none">
                  <p className="font-medium text-[#F4EFE6]">{g.name}</p>
                  <p className="text-xs text-[#A8A095]">{g.description}</p>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-[rgba(244,239,230,0.12)] bg-[#141418] p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#C9A96E]">
              <Utensils className="h-4 w-4" aria-hidden="true" />
              <p className="micro-label">Markets &amp; Tables</p>
            </div>
            <ul className="space-y-3 text-sm">
              {data.food.length > 0 ? (
                data.food.map((f) => (
                  <li key={f.id} className="border-b border-[rgba(244,239,230,0.08)] pb-2.5 last:border-none">
                    <p className="font-medium text-[#F4EFE6]">{f.name}</p>
                    <p className="font-mono text-[11px] text-[#A8A095]">
                      {f.openingHours}
                    </p>
                  </li>
                ))
              ) : (
                <li className="text-xs text-[#A8A095]">
                  Local restaurants and bakeries load live inside the Planner.
                </li>
              )}
            </ul>
          </div>

          <div className="rounded-xl border border-[rgba(244,239,230,0.12)] bg-[#141418] p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#C9A96E]">
              <Train className="h-4 w-4" aria-hidden="true" />
              <p className="micro-label">Transport &amp; Field Notes</p>
            </div>
            <ul className="space-y-2.5 text-xs leading-relaxed text-[#A8A095]">
              {data.transport.map((t) => (
                <li key={t}>• {t}</li>
              ))}
              {data.tips.map((tip) => (
                <li key={tip}>• {tip}</li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </PageShell>
  );
}
