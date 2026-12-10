"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { Compass, Search, SunMedium } from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { ProvenanceBadge } from "@/components/ui/ProvenanceBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/input";
import curatedData from "@/data/curated-destinations.json";
import { cn } from "@/lib/utils";

const REGIONS = ["All", "Europe", "Asia", "Africa", "North America"];
const BUDGETS = ["All", "shoestring", "moderate", "elevated"];
const INTERESTS = [
  "All",
  "culture",
  "nature",
  "food",
  "architecture",
  "adventure",
  "photography",
  "markets",
];

interface WeatherPreview {
  tempMinC: number;
  tempMaxC: number;
  condition: string;
}

export default function ExplorePage() {
  const [search, setSearch] = React.useState("");
  const [region, setRegion] = React.useState("All");
  const [budget, setBudget] = React.useState("All");
  const [interest, setInterest] = React.useState("All");
  const [weatherMap, setWeatherMap] = React.useState<
    Record<string, WeatherPreview>
  >({});

  React.useEffect(() => {
    let cancelled = false;
    async function loadPreviewWeather() {
      const subset = curatedData.destinations.slice(0, 4);
      await Promise.all(
        subset.map(async (dest) => {
          try {
            const res = await fetch(
              `/api/weather?lat=${dest.lat}&lng=${dest.lng}`
            );
            if (!res.ok) return;
            const json = await res.json();
            const first = json?.data?.days?.[0];
            if (first && !cancelled) {
              setWeatherMap((prev) => ({
                ...prev,
                [dest.slug]: {
                  tempMinC: first.tempMinC,
                  tempMaxC: first.tempMaxC,
                  condition: first.condition,
                },
              }));
            }
          } catch {
            // Silent degraded mode when offline
          }
        })
      );
    }
    loadPreviewWeather();
    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return curatedData.destinations.filter((d) => {
      if (region !== "All" && d.region !== region) return false;
      if (budget !== "All" && d.budgetTier !== budget) return false;
      if (interest !== "All" && !d.interests.includes(interest)) return false;
      if (
        q &&
        !d.name.toLowerCase().includes(q) &&
        !d.country.toLowerCase().includes(q) &&
        !d.tagline.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [search, region, budget, interest]);

  return (
    <PageShell>
      <div className="mx-auto max-w-7xl px-4 pt-32 pb-24 sm:px-6 lg:px-10">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="micro-label text-[#C9A96E]">Destination Index</p>
            <h1 className="mt-2 font-display text-4xl font-normal text-[#F4EFE6] sm:text-6xl">
              Explore <span className="italic">Everywhere</span>
            </h1>
            <p className="mt-2 max-w-xl text-sm text-[#A8A095]">
              Filter curated destinations by continent, budget tier, or
              interest, or search any city in the world.
            </p>
          </div>
          <div className="relative w-full max-w-md">
            <Search
              className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[#C9A96E]"
              aria-hidden="true"
            />
            <Input
              aria-label="Filter destinations"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by city, country, or mood..."
              className="pl-10"
            />
          </div>
        </div>

        {/* Filter bar */}
        <div className="mt-8 space-y-4 rounded-xl border border-[rgba(244,239,230,0.12)] bg-[#141418] p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="micro-label mr-2 text-[#A8A095]">Region:</span>
            {REGIONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRegion(r)}
                aria-pressed={region === r}
                className={cn(
                  "micro-label min-h-[38px] rounded-full border px-3.5 transition-colors",
                  region === r
                    ? "border-[#C9A96E] bg-[#C9A96E] text-[#0A0A0C] font-semibold"
                    : "border-[rgba(244,239,230,0.14)] text-[#F4EFE6]/80 hover:border-[#C9A96E]/60"
                )}
              >
                {r}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="micro-label mr-2 text-[#A8A095]">Budget:</span>
            {BUDGETS.map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setBudget(b)}
                aria-pressed={budget === b}
                className={cn(
                  "micro-label min-h-[38px] rounded-full border px-3.5 transition-colors",
                  budget === b
                    ? "border-[#C9A96E] bg-[#C9A96E] text-[#0A0A0C] font-semibold"
                    : "border-[rgba(244,239,230,0.14)] text-[#F4EFE6]/80 hover:border-[#C9A96E]/60"
                )}
              >
                {b}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="micro-label mr-2 text-[#A8A095]">Interest:</span>
            {INTERESTS.map((int) => (
              <button
                key={int}
                type="button"
                onClick={() => setInterest(int)}
                aria-pressed={interest === int}
                className={cn(
                  "micro-label min-h-[38px] rounded-full border px-3.5 transition-colors",
                  interest === int
                    ? "border-[#C9A96E] bg-[#C9A96E] text-[#0A0A0C] font-semibold"
                    : "border-[rgba(244,239,230,0.14)] text-[#F4EFE6]/80 hover:border-[#C9A96E]/60"
                )}
              >
                {int}
              </button>
            ))}
          </div>
        </div>

        {/* Results Grid */}
        {filtered.length === 0 ? (
          <div className="mt-12">
            <EmptyState
              title="No matching curated destinations"
              description="Reset the filters or jump directly into the Trip Planner to generate an itinerary for any city worldwide."
              actionLabel="Reset filters"
              onAction={() => {
                setSearch("");
                setRegion("All");
                setBudget("All");
                setInterest("All");
              }}
            />
          </div>
        ) : (
          <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {filtered.map((dest) => {
              const w = weatherMap[dest.slug];
              return (
                <Link
                  key={dest.slug}
                  href={`/destinations/${dest.slug}`}
                  className="group flex flex-col overflow-hidden rounded-xl border border-[rgba(244,239,230,0.12)] bg-[#141418] transition-colors hover:border-[#C9A96E]/60"
                >
                  <div className="relative aspect-[4/5] w-full overflow-hidden">
                    <Image
                      src={dest.image}
                      alt={`${dest.name}, ${dest.country}`}
                      fill
                      sizes="(max-width: 768px) 100vw, 300px"
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="editorial-scrim absolute inset-0" />
                    <div className="absolute top-3 left-3 flex items-center gap-1.5">
                      <span className="micro-label rounded-full bg-[#0A0A0C]/75 px-2.5 py-1 text-[#F4EFE6]">
                        {dest.region}
                      </span>
                    </div>
                    <div className="absolute bottom-3 left-3 right-3">
                      <p className="micro-label text-[#C9A96E]">
                        {dest.country}
                      </p>
                      <h2 className="font-display text-3xl text-[#F4EFE6]">
                        {dest.name}
                      </h2>
                    </div>
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-4 space-y-3">
                    <p className="text-sm leading-relaxed text-[#A8A095]">
                      {dest.tagline}
                    </p>
                    <div className="space-y-2 border-t border-[rgba(244,239,230,0.1)] pt-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-1.5 text-[#A8A095]">
                          <SunMedium className="h-3.5 w-3.5 text-[#C9A96E]" aria-hidden="true" />
                          {w ? `${w.tempMinC}–${w.tempMaxC}°C · ${w.condition}` : `Season: ${dest.bestTime}`}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs text-[#F4EFE6]">
                          {dest.perDayRange}
                        </span>
                        <ProvenanceBadge provenance="estimated" label={dest.budgetTier} />
                      </div>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        <div className="mt-12 flex items-center justify-between rounded-xl border border-[rgba(244,239,230,0.12)] bg-[#141418] p-6">
          <div className="flex items-center gap-3">
            <Compass className="h-5 w-5 text-[#C9A96E]" aria-hidden="true" />
            <p className="text-sm text-[#A8A095]">
              Have another city in mind? Generate a custom multi-day itinerary
              for any destination on Earth.
            </p>
          </div>
          <Link
            href="/planner"
            className="micro-label inline-flex min-h-[44px] shrink-0 items-center rounded-md bg-[#C9A96E] px-5 font-semibold text-[#0A0A0C] hover:bg-[#d7ba84]"
          >
            Open Planner
          </Link>
        </div>
      </div>
    </PageShell>
  );
}
