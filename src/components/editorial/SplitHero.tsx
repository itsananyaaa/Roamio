"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Compass, Search } from "lucide-react";
import curatedData from "@/data/curated-destinations.json";
import { cn } from "@/lib/utils";

interface GeocodeCandidate {
  name: string;
  country?: string;
  region?: string;
  lat: number;
  lng: number;
  slug?: string;
}

export function SplitHero() {
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const [results, setResults] = React.useState<GeocodeCandidate[]>([]);
  const [isOpen, setIsOpen] = React.useState(false);

  const localMatches = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return curatedData.destinations.slice(0, 4);
    return curatedData.destinations.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.country.toLowerCase().includes(q) ||
        d.region.toLowerCase().includes(q)
    );
  }, [query]);

  React.useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/geocode?q=${encodeURIComponent(trimmed)}`
        );
        if (!res.ok) return;
        const json = await res.json();
        const items = json?.data?.results;
        if (Array.isArray(items) && items.length > 0) {
          setResults(items.slice(0, 5));
        }
      } catch {
        // Fallback to local curated matches silently when API is offline or not yet mounted
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [query]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      router.push("/explore");
      return;
    }
    const exactLocal = curatedData.destinations.find(
      (d) => d.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (exactLocal) {
      router.push(`/destinations/${exactLocal.slug}`);
      return;
    }
    if (results.length > 0) {
      const top = results[0];
      const slug = top.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
      router.push(
        `/destinations/${slug}?name=${encodeURIComponent(top.name)}&lat=${top.lat}&lng=${top.lng}`
      );
      return;
    }
    router.push(`/explore?q=${encodeURIComponent(trimmed)}`);
  };

  const displayList: GeocodeCandidate[] =
    query.trim().length >= 2 && results.length > 0
      ? results
      : localMatches.map((d) => ({
          name: d.name,
          country: d.country,
          region: d.region,
          lat: d.lat,
          lng: d.lng,
          slug: d.slug,
        }));

  return (
    <section
      aria-label="Roamio hero"
      className="relative min-h-[92vh] w-full overflow-hidden bg-[#0A0A0C] pt-28 pb-16 sm:pt-32 lg:pt-36"
    >
      {/* Full-bleed atmospheric backdrop */}
      <div className="pointer-events-none absolute inset-0">
        <Image
          src="/images/editorial/hero-highlands.jpg"
          alt="Traveler overlooking misty volcanic river valley at twilight"
          fill
          priority
          sizes="100vw"
          className="object-cover object-center opacity-80"
        />
        <div className="editorial-scrim absolute inset-0" />
        <div className="absolute inset-0 bg-[#0A0A0C]/35" />
      </div>

      <div className="relative z-10 mx-auto flex max-w-7xl flex-col justify-between px-4 sm:px-6 lg:px-10">
        {/* Top micro-index bar */}
        <div className="mb-8 flex items-center justify-between text-[#F4EFE6]/85">
          <span className="micro-label">Field Journal · Vol. 01</span>
          <span className="micro-label hidden sm:inline">
            Explore More · Plan Less · Roam Further
          </span>
        </div>

        {/* Asymmetric Split Headline flanking central film-still viewport */}
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-6">
          <div className="lg:col-span-3 text-left">
            <h1 className="font-display text-5xl font-normal leading-[0.95] tracking-tight text-[#F4EFE6] sm:text-6xl xl:text-7xl">
              <span className="italic font-normal text-[#F4EFE6]">Beyond</span>
              <br />
              <span>Places</span>
            </h1>
          </div>

          <div className="lg:col-span-6">
            <div className="mx-auto max-w-xl">
              <div className="mb-2 flex items-center justify-between text-[#F4EFE6]/85">
                <span className="micro-label">Travel Stories</span>
                <span className="micro-label">Journal</span>
              </div>

              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-sm border border-[rgba(244,239,230,0.22)] bg-[#141418] shadow-2xl">
                <Image
                  src="/images/editorial/hero-still.jpg"
                  alt="Braided glacial river winding through dark mossy highlands"
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 560px"
                  className="object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0C]/65 via-transparent to-[#0A0A0C]/20" />
                <span
                  aria-hidden="true"
                  className="absolute left-3 top-3 h-2 w-2 rounded-full bg-[#C9A96E]"
                />
                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between">
                  <span className="font-mono text-[11px] text-[#F4EFE6]/90">
                    64.1466° N · 21.9426° W
                  </span>
                  <span className="micro-label text-[#C9A96E]">
                    Free Open Data
                  </span>
                </div>
              </div>

              <div className="mt-2 flex items-center justify-between text-[#A8A095]">
                <span className="font-mono text-[11px]">01</span>
                <span className="micro-label text-[#F4EFE6]/85">
                  Real Journeys
                </span>
                <span className="font-mono text-[11px]">02</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-3 lg:text-right">
            <p
              aria-hidden="true"
              className="font-display text-5xl font-normal leading-[0.95] tracking-tight text-[#F4EFE6] sm:text-6xl xl:text-7xl"
            >
              <span className="italic font-normal text-[#F4EFE6]">Into</span>
              <br />
              <span>Moments</span>
            </p>
            <span className="sr-only">Into Moments</span>
          </div>
        </div>

        {/* Bottom bar: Global Search + Quick Destination Index */}
        <div className="mt-12 grid grid-cols-1 items-end gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7 relative">
            <form
              onSubmit={handleSearchSubmit}
              role="search"
              aria-label="Search global destinations"
              className="surface-glass flex flex-col gap-2 rounded-xl border border-[rgba(244,239,230,0.16)] p-2 sm:flex-row sm:items-center"
            >
              <label htmlFor="hero-destination-search" className="sr-only">
                Where do you want to wander?
              </label>
              <div className="flex flex-1 items-center gap-3 px-3">
                <Search
                  className="h-4 w-4 shrink-0 text-[#C9A96E]"
                  aria-hidden="true"
                />
                <input
                  id="hero-destination-search"
                  type="text"
                  value={query}
                  onFocus={() => setIsOpen(true)}
                  onBlur={() => setTimeout(() => setIsOpen(false), 180)}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setIsOpen(true);
                  }}
                  placeholder="Search a city, island, or valley (e.g. Kyoto, Lisbon, Oaxaca)..."
                  className="min-h-[44px] w-full bg-transparent text-sm text-[#F4EFE6] placeholder:text-[#A8A095] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#C9A96E] px-5 text-xs font-semibold tracking-[0.14em] uppercase text-[#0A0A0C] transition-colors hover:bg-[#d7ba84]"
              >
                <span>Discover</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </form>

            {isOpen && displayList.length > 0 ? (
              <div
                role="listbox"
                aria-label="Destination suggestions"
                className="surface-glass absolute left-0 right-0 top-full z-30 mt-2 rounded-xl border border-[rgba(244,239,230,0.16)] p-1.5 shadow-2xl"
              >
                {displayList.map((item, idx) => {
                  const slug =
                    item.slug ??
                    item.name
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, "-")
                      .replace(/(^-|-$)/g, "");
                  const href = item.slug
                    ? `/destinations/${slug}`
                    : `/destinations/${slug}?name=${encodeURIComponent(item.name)}&lat=${item.lat}&lng=${item.lng}`;
                  return (
                    <Link
                      key={`${item.name}-${idx}`}
                      href={href}
                      className="flex min-h-[44px] items-center justify-between rounded-lg px-3 py-2 text-sm text-[#F4EFE6] transition-colors hover:bg-[rgba(244,239,230,0.08)]"
                    >
                      <span className="flex items-center gap-2.5">
                        <Compass
                          className="h-3.5 w-3.5 text-[#C9A96E]"
                          aria-hidden="true"
                        />
                        <span>{item.name}</span>
                        {item.country ? (
                          <span className="text-xs text-[#A8A095]">
                            · {item.country}
                          </span>
                        ) : null}
                      </span>
                      <span className="font-mono text-[11px] text-[#A8A095]">
                        {item.lat.toFixed(2)}, {item.lng.toFixed(2)}
                      </span>
                    </Link>
                  );
                })}
              </div>
            ) : null}
          </div>

          <div className="lg:col-span-5 flex flex-col items-start lg:items-end justify-end">
            <div className="space-y-1.5 lg:text-right">
              <Link
                href="/explore"
                className="micro-label inline-flex items-center gap-2 text-[#C9A96E] hover:underline"
              >
                <span aria-hidden="true">•</span>
                <span>All Destinations</span>
              </Link>
              <ul className="flex flex-wrap gap-x-4 gap-y-1 lg:justify-end">
                {curatedData.destinations.slice(0, 4).map((d) => (
                  <li key={d.slug}>
                    <Link
                      href={`/destinations/${d.slug}`}
                      className={cn(
                        "micro-label inline-flex min-h-[32px] items-center text-[#F4EFE6]/80 transition-colors hover:text-[#C9A96E]"
                      )}
                    >
                      {d.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
