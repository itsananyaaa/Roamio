"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Sparkles } from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { SplitHero } from "@/components/editorial/SplitHero";
import { PolaroidFan } from "@/components/editorial/PolaroidFan";
import { ScrapbookCollage } from "@/components/editorial/ScrapbookCollage";
import { TravelAccordion } from "@/components/editorial/TravelAccordion";
import { FlipCard } from "@/components/cards/FlipCard";
import { ProvenanceBadge } from "@/components/ui/ProvenanceBadge";
import curatedData from "@/data/curated-destinations.json";
import { cn } from "@/lib/utils";

const INTEREST_FILTERS = [
  { id: "all", label: "All Curations" },
  { id: "culture", label: "Culture & Heritage" },
  { id: "nature", label: "Wilderness & Trails" },
  { id: "food", label: "Local Kitchens" },
  { id: "architecture", label: "Architecture" },
];

export default function DiscoverPage() {
  const [selectedInterest, setSelectedInterest] = React.useState("all");

  const filteredDestinations = React.useMemo(() => {
    if (selectedInterest === "all") return curatedData.destinations;
    return curatedData.destinations.filter((d) =>
      d.interests.includes(selectedInterest)
    );
  }, [selectedInterest]);

  return (
    <PageShell>
      {/* 1. Split-Axis Editorial Hero */}
      <SplitHero />

      {/* 2. Destinations Worth Wandering — Polaroid Fan & Numbered Index */}
      <PolaroidFan />

      {/* 3. Scrapbook Collage — Go Somewhere That Stays With You */}
      <ScrapbookCollage />

      {/* 4. 4-Column Travel Style Accordion */}
      <TravelAccordion />

      {/* 5. Hidden Corners of the World — 3D FlipCards */}
      <section
        aria-labelledby="hidden-gems-heading"
        className="border-t border-[rgba(244,239,230,0.08)] bg-[#0A0A0C] py-20 sm:py-28"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="micro-label text-[#C9A96E]">
                Interactive Field Cards
              </p>
              <h2
                id="hidden-gems-heading"
                className="mt-2 font-display text-4xl font-normal text-[#F4EFE6] sm:text-5xl"
              >
                Hidden Corners of the <span className="italic">World</span>
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <ProvenanceBadge provenance="offline-seed" />
              <ProvenanceBadge provenance="estimated" label="Heuristic Cost" />
            </div>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {curatedData.hiddenGems.map((gem) => (
              <FlipCard key={gem.id} {...gem} />
            ))}
          </div>
        </div>
      </section>

      {/* 6. Curated Collections & Interest Filter */}
      <section
        aria-labelledby="collections-heading"
        className="border-t border-[rgba(244,239,230,0.08)] bg-[#0A0A0C] py-20"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="micro-label text-[#C9A96E]">
                Somewhere You&apos;ve Never Been
              </p>
              <h2
                id="collections-heading"
                className="mt-2 font-display text-4xl font-normal text-[#F4EFE6] sm:text-5xl"
              >
                The Art of <span className="italic">Travelling</span>
              </h2>
            </div>

            <div
              role="group"
              aria-label="Filter destinations by interest"
              className="flex flex-wrap gap-2"
            >
              {INTEREST_FILTERS.map((filter) => {
                const active = selectedInterest === filter.id;
                return (
                  <button
                    key={filter.id}
                    type="button"
                    onClick={() => setSelectedInterest(filter.id)}
                    aria-pressed={active}
                    className={cn(
                      "micro-label min-h-[44px] rounded-full border px-4 transition-colors",
                      active
                        ? "border-[#C9A96E] bg-[#C9A96E] text-[#0A0A0C] font-semibold"
                        : "border-[rgba(244,239,230,0.16)] bg-[#141418] text-[#F4EFE6]/85 hover:border-[#C9A96E]/60"
                    )}
                  >
                    {filter.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {filteredDestinations.map((dest) => (
              <Link
                key={dest.slug}
                href={`/destinations/${dest.slug}`}
                className="group overflow-hidden rounded-xl border border-[rgba(244,239,230,0.12)] bg-[#141418] transition-colors hover:border-[#C9A96E]/60"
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
                  <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between">
                    <div>
                      <p className="micro-label text-[#C9A96E]">
                        {dest.country}
                      </p>
                      <h3 className="font-display text-2xl text-[#F4EFE6]">
                        {dest.name}
                      </h3>
                    </div>
                    <span className="font-mono text-xs text-[#F4EFE6]/85">
                      {dest.perDayRange}
                    </span>
                  </div>
                </div>
                <div className="p-4 space-y-2.5">
                  <p className="line-clamp-2 text-sm text-[#A8A095]">
                    {dest.tagline}
                  </p>
                  <div className="flex items-center justify-between pt-1">
                    <span className="font-mono text-[11px] text-[#A8A095]">
                      Best: {dest.bestTime}
                    </span>
                    <ProvenanceBadge provenance="estimated" label={dest.budgetTier} />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Pinned Note Closing CTA */}
      <section
        aria-labelledby="plan-journey-heading"
        className="relative overflow-hidden border-t border-[rgba(244,239,230,0.1)] bg-[#0A0A0C] py-24 sm:py-32"
      >
        <div className="pointer-events-none absolute inset-0">
          <Image
            src="/images/editorial/hero-highlands.jpg"
            alt="Mountain ridge at twilight"
            fill
            sizes="100vw"
            className="object-cover opacity-35"
          />
          <div className="editorial-scrim absolute inset-0" />
        </div>

        <div className="relative z-10 mx-auto max-w-3xl px-4 text-center sm:px-6">
          <h2
            id="plan-journey-heading"
            className="font-display text-4xl font-normal text-[#F4EFE6] sm:text-6xl"
          >
            Plan a <span className="italic">Journey</span>
          </h2>

          {/* Tactile Pinned Note Card */}
          <div className="relative mx-auto mt-10 max-w-md rounded-sm bg-[#F4EFE6] px-8 py-10 text-[#141418] shadow-2xl">
            {/* Pinhead */}
            <div
              aria-hidden="true"
              className="mx-auto -mt-14 mb-5 flex h-7 w-7 items-center justify-center rounded-full bg-[#b92b27] shadow-lg ring-4 ring-[#F4EFE6]/20"
            >
              <span className="h-2 w-2 rounded-full bg-white/70" />
            </div>

            <p className="font-mono text-xs font-medium uppercase tracking-[0.14em] text-[#2b2926]">
              Tell us your window, pace, and curiosities. We&apos;ll cluster
              the days and route the walks.
            </p>
            <p className="mt-4 font-display text-xl italic text-[#555]">
              Ready when you are.
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
              <Link
                href="/planner"
                className="micro-label inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-[#0A0A0C] px-6 font-semibold text-[#F4EFE6] transition-colors hover:bg-[#1f1f26]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#C9A96E]" aria-hidden="true" />
                <span>Start Planning</span>
              </Link>
              <Link
                href="/nearby"
                className="micro-label inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-md border border-[#141418]/25 px-5 font-semibold text-[#141418] transition-colors hover:border-[#141418]"
              >
                <span>Nearby Quest</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PageShell>
  );
}
