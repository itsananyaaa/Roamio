"use client";

import * as React from "react";
import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { z } from "zod";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Compass,
  Loader2,
  MapPin,
  Sparkles,
  Users,
} from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { ProvenanceBadge } from "@/components/ui/ProvenanceBadge";
import { ErrorState } from "@/components/ui/ErrorState";
import { saveGuestTripDraft } from "@/lib/auth/draftStorage";
import { BUDGET_PER_DAY_ESTIMATES } from "@/lib/engine/config";
import { isSupabaseConfigured } from "@/lib/supabase/browser";
import curatedData from "@/data/curated-destinations.json";
import { cn } from "@/lib/utils";
import type { PlaceCandidate, TripDraftDTO } from "@/lib/types";

const step1Schema = z.object({
  name: z.string().trim().min(2, "Choose or search a destination."),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  slug: z.string().trim().min(1),
});

const step2Schema = z.object({
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid start date."),
  durationDays: z.number().int().min(1).max(14),
  travelers: z.number().int().min(1).max(20),
});

const step3Schema = z.object({
  style: z.string().min(1),
  budgetTier: z.enum(["shoestring", "moderate", "elevated", "luxury"]),
  currency: z.string().min(3).max(5),
  pace: z.enum(["relaxed", "balanced", "packed"]),
  transport: z.enum(["walking", "transit", "driving"]),
});

const PROGRESS_STAGES = [
  "Discovering places…",
  "Organising your route…",
  "Building your itinerary…",
];

const INTEREST_OPTIONS = [
  { id: "culture", label: "Heritage & Temples" },
  { id: "museum", label: "Museums & Galleries" },
  { id: "food", label: "Local Kitchens" },
  { id: "cafe", label: "Roasteries & Tea" },
  { id: "nature", label: "Parks & Trails" },
  { id: "viewpoint", label: "Scenic Viewpoints" },
  { id: "architecture", label: "Architecture" },
  { id: "markets", label: "Markets & Craft" },
];

const ACCESSIBILITY_OPTIONS = [
  { id: "wheelchair", label: "Wheelchair / step-free preference" },
  { id: "low-walking", label: "Minimal incline & shorter walks" },
];

const DIETARY_OPTIONS = [
  { id: "vegetarian", label: "Vegetarian friendly" },
  { id: "vegan", label: "Plant-based options" },
  { id: "halal", label: "Halal aware" },
];

function PlannerWizardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const initialDestName = searchParams.get("destination") || "";
  const matchedCurated = curatedData.destinations.find(
    (d) =>
      d.slug === searchParams.get("slug") ||
      d.name.toLowerCase() === initialDestName.toLowerCase() ||
      d.slug === initialDestName.toLowerCase()
  );

  const [step, setStep] = React.useState(1);
  const [stepError, setStepError] = React.useState<string | null>(null);

  // Step 1
  const [searchQuery, setSearchQuery] = React.useState(
    matchedCurated?.name || initialDestName
  );
  const [destination, setDestination] = React.useState<{
    name: string;
    slug: string;
    lat: number;
    lng: number;
  } | null>(() => {
    if (matchedCurated) {
      return {
        name: matchedCurated.name,
        slug: matchedCurated.slug,
        lat: matchedCurated.lat,
        lng: matchedCurated.lng,
      };
    }
    const qLat = Number(searchParams.get("lat"));
    const qLng = Number(searchParams.get("lng"));
    if (initialDestName && Number.isFinite(qLat) && Number.isFinite(qLng)) {
      return {
        name: initialDestName,
        slug:
          searchParams.get("slug") ||
          initialDestName.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        lat: qLat,
        lng: qLng,
      };
    }
    return null;
  });
  const [candidates, setCandidates] = React.useState<PlaceCandidate[]>([]);
  const [searching, setSearching] = React.useState(false);

  // Step 2
  const [startDate, setStartDate] = React.useState("2026-12-15");
  const [durationDays, setDurationDays] = React.useState(3);
  const [travelers, setTravelers] = React.useState(2);
  const [transport, setTransport] = React.useState<"walking" | "transit" | "driving">("walking");

  // Step 3
  const [style, setStyle] = React.useState(
    searchParams.get("style") || "cultural"
  );
  const [budgetTier, setBudgetTier] = React.useState<
    "shoestring" | "moderate" | "elevated" | "luxury"
  >("moderate");
  const [currency, setCurrency] = React.useState("USD");
  const [pace, setPace] = React.useState<"relaxed" | "balanced" | "packed">(
    (searchParams.get("pace") as "relaxed" | "balanced" | "packed") || "balanced"
  );

  // Step 4
  const [interests, setInterests] = React.useState<string[]>([
    "culture",
    "food",
    "viewpoint",
  ]);
  const [accessibility, setAccessibility] = React.useState<string[]>([]);
  const [dietary, setDietary] = React.useState<string[]>([]);

  // Generation state
  const [generating, setGenerating] = React.useState(false);
  const generatingRef = React.useRef(false);
  const [progressIdx, setProgressIdx] = React.useState(0);
  const [genError, setGenError] = React.useState<string | null>(null);

  // Debounced Photon autocomplete on Step 1
  React.useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2 || destination?.name.toLowerCase() === q.toLowerCase()) {
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`);
        if (!res.ok) return;
        const json = await res.json();
        setCandidates(json?.data?.results ?? []);
      } catch {
        // Fallback handled gracefully
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery, destination?.name]);

  React.useEffect(() => {
    if (!generating) return;
    const interval = setInterval(() => {
      setProgressIdx((p) => (p + 1) % PROGRESS_STAGES.length);
    }, 1100);
    return () => clearInterval(interval);
  }, [generating]);

  const toggleItem = (
    list: string[],
    setList: React.Dispatch<React.SetStateAction<string[]>>,
    val: string
  ) => {
    setList((prev) =>
      prev.includes(val) ? prev.filter((item) => item !== val) : [...prev, val]
    );
  };

  const handleNext = () => {
    setStepError(null);
    if (step === 1) {
      const check = step1Schema.safeParse(destination);
      if (!check.success) {
        setStepError(
          "Please select a destination from search suggestions or curated picks."
        );
        return;
      }
    }
    if (step === 2) {
      const check = step2Schema.safeParse({
        startDate,
        durationDays,
        travelers,
      });
      if (!check.success) {
        setStepError(check.error.issues[0]?.message || "Invalid dates.");
        return;
      }
    }
    if (step === 3) {
      const check = step3Schema.safeParse({
        style,
        budgetTier,
        currency,
        pace,
        transport,
      });
      if (!check.success) {
        setStepError("Please choose your style, budget, and pace.");
        return;
      }
    }
    setStep((s) => Math.min(4, s + 1));
  };

  const handleGenerate = async () => {
    if (generatingRef.current) return;
    if (!destination) {
      setStep(1);
      setStepError("Select a destination first.");
      return;
    }

    generatingRef.current = true;
    setGenError(null);
    setGenerating(true);
    setProgressIdx(0);

    try {
      const res = await fetch("/api/planner/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          destination,
          startDate,
          durationDays,
          travelers,
          budget: { tier: budgetTier, currency },
          style,
          interests,
          pace,
          transport,
          dietary,
          accessibility,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json?.data?.trip) {
        throw new Error(
          json?.error?.message || "Could not generate itinerary."
        );
      }

      const trip: TripDraftDTO = json.data.trip;
      saveGuestTripDraft({
        id: trip.id,
        title: trip.title,
        destination: trip.destination,
        startDate: trip.startDate,
        endDate: trip.endDate,
        travelers: trip.travelers,
        budgetTier: trip.budget.tier,
        currency: trip.budget.currency,
        style: trip.style,
        pace: trip.pace,
        days: trip.days,
        createdAt: new Date().toISOString(),
      });
      // Also store full TripDraftDTO for immediate workspace hydration
      window.sessionStorage.setItem(
        "roamio:active_draft_full",
        JSON.stringify(trip)
      );

      // Only attempt DB persistence if Supabase is configured (avoids wasted guest round-trip)
      if (isSupabaseConfigured()) {
        try {
          const saveRes = await fetch("/api/trips", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              title: trip.title,
              destination: trip.destination,
              startDate: trip.startDate,
              endDate: trip.endDate,
              travelers: trip.travelers,
              budget: { tier: trip.budget.tier, currency: trip.budget.currency },
              style: trip.style,
              pace: trip.pace,
              isPublic: false,
              days: trip.days.map((d) => ({
                dayNumber: d.dayNumber,
                date: d.date,
                theme: d.theme,
                weather: d.weather,
                items: d.items,
              })),
            }),
          });

          if (saveRes.ok) {
            const savedJson = await saveRes.json();
            const savedId = savedJson?.data?.trip?.id;
            if (savedId) {
              router.push(`/trips/${savedId}`);
              return;
            }
          }
        } catch {
          // Proceed cleanly to session draft on network failure
        }
      }

      router.push("/trips/draft");
    } catch (err) {
      setGenError(
        err instanceof Error ? err.message : "Itinerary generation failed."
      );
    } finally {
      generatingRef.current = false;
      setGenerating(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 pt-32 pb-24 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="micro-label text-[#C9A96E]">
            Deterministic Geospatial Engine
          </p>
          <h1 className="mt-2 font-display text-4xl font-normal text-[#F4EFE6] sm:text-5xl">
            Craft Your <span className="italic">Itinerary</span>
          </h1>
        </div>
        <span className="font-mono text-xs text-[#A8A095]">
          Step {step} of 4
        </span>
      </div>

      {/* Step progress bar */}
      <div className="mb-8 grid grid-cols-4 gap-2">
        {["Destination", "Dates & Pace", "Style & Budget", "Interests"].map(
          (label, idx) => {
            const sNum = idx + 1;
            const active = sNum === step;
            const done = sNum < step;
            return (
              <button
                key={label}
                type="button"
                onClick={() => {
                  if (done) setStep(sNum);
                }}
                disabled={!done && !active}
                className={cn(
                  "rounded-lg border px-3 py-2.5 text-left transition-colors",
                  active
                    ? "border-[#C9A96E] bg-[#141418] text-[#F4EFE6]"
                    : done
                      ? "border-[#7A8B7B]/60 bg-[#141418]/70 text-[#A8A095] hover:text-[#F4EFE6]"
                      : "border-[rgba(244,239,230,0.08)] bg-[#141418]/40 text-[#A8A095]/50"
                )}
              >
                <p className="font-mono text-[10px] text-[#C9A96E]">
                  0{sNum}
                </p>
                <p className="mt-0.5 truncate text-xs font-medium">{label}</p>
              </button>
            );
          }
        )}
      </div>

      {genError ? (
        <div className="mb-6">
          <ErrorState
            title="Could not build itinerary"
            message={genError}
            onRetry={handleGenerate}
          />
        </div>
      ) : null}

      <div className="rounded-2xl border border-[rgba(244,239,230,0.12)] bg-[#141418] p-6 sm:p-8">
        {generating ? (
          <div className="flex flex-col items-center justify-center py-16 text-center space-y-5">
            <Loader2
              className="h-10 w-10 animate-spin text-[#C9A96E]"
              aria-hidden="true"
            />
            <div>
              <p className="font-display text-3xl text-[#F4EFE6]">
                {PROGRESS_STAGES[progressIdx]}
              </p>
              <p className="mt-2 text-sm text-[#A8A095]">
                Clustering OpenStreetMap landmarks with k-means++ and verifying
                forecast windows for {destination?.name}.
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* STEP 1: DESTINATION */}
            {step === 1 ? (
              <div className="space-y-6">
                <div>
                  <h2 className="font-display text-3xl text-[#F4EFE6]">
                    Where are you heading?
                  </h2>
                  <p className="mt-1 text-sm text-[#A8A095]">
                    Search any city worldwide via Photon or start from a curated
                    destination.
                  </p>
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="planner-dest-input"
                    className="micro-label block text-[#A8A095]"
                  >
                    Destination Search
                  </label>
                  <Input
                    id="planner-dest-input"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      if (
                        destination &&
                        e.target.value.trim().toLowerCase() !==
                          destination.name.toLowerCase()
                      ) {
                        setDestination(null);
                      }
                    }}
                    placeholder="Type a city (e.g. Kyoto, Lisbon, Oaxaca)..."
                  />
                  {searching ? (
                    <p className="text-xs text-[#A8A095]">
                      Searching Photon geocoder...
                    </p>
                  ) : null}
                </div>

                {candidates.length > 0 ? (
                  <div className="space-y-1.5 rounded-xl border border-[rgba(244,239,230,0.12)] bg-[#0A0A0C] p-2">
                    <p className="micro-label px-2 py-1 text-[#A8A095]">
                      Search Results
                    </p>
                    {candidates.map((c, idx) => {
                      const slug = c.name
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, "-")
                        .replace(/(^-|-$)/g, "");
                      const isPicked =
                        destination?.name === c.name &&
                        Math.abs(destination.lat - c.lat) < 0.01;
                      return (
                        <button
                          key={`${c.name}-${idx}`}
                          type="button"
                          onClick={() => {
                            setDestination({
                              name: c.name,
                              slug,
                              lat: c.lat,
                              lng: c.lng,
                            });
                            setSearchQuery(c.name);
                            setCandidates([]);
                          }}
                          className={cn(
                            "flex min-h-[44px] w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors",
                            isPicked
                              ? "bg-[#C9A96E] text-[#0A0A0C] font-semibold"
                              : "text-[#F4EFE6] hover:bg-[rgba(244,239,230,0.08)]"
                          )}
                        >
                          <span className="flex items-center gap-2">
                            <MapPin className="h-4 w-4 text-[#C9A96E]" aria-hidden="true" />
                            <span>
                              {c.name}
                              {c.country ? ` · ${c.country}` : ""}
                            </span>
                          </span>
                          <span className="font-mono text-[11px] opacity-75">
                            {c.lat.toFixed(2)}, {c.lng.toFixed(2)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : null}

                <div>
                  <p className="micro-label mb-3 text-[#A8A095]">
                    Curated Quick Picks
                  </p>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {curatedData.destinations.slice(0, 8).map((d) => {
                      const active = destination?.slug === d.slug;
                      return (
                        <button
                          key={d.slug}
                          type="button"
                          onClick={() => {
                            setDestination({
                              name: d.name,
                              slug: d.slug,
                              lat: d.lat,
                              lng: d.lng,
                            });
                            setSearchQuery(d.name);
                            setCandidates([]);
                          }}
                          className={cn(
                            "min-h-[48px] rounded-xl border px-3 py-2.5 text-left transition-colors",
                            active
                              ? "border-[#C9A96E] bg-[#C9A96E]/15 text-[#F4EFE6]"
                              : "border-[rgba(244,239,230,0.12)] bg-[#0A0A0C] text-[#A8A095] hover:border-[#C9A96E]/50 hover:text-[#F4EFE6]"
                          )}
                        >
                          <p className="font-display text-lg text-[#F4EFE6]">
                            {d.name}
                          </p>
                          <p className="text-[11px]">{d.country}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {destination ? (
                  <div className="flex items-center justify-between rounded-lg border border-[#7A8B7B]/40 bg-[#7A8B7B]/10 px-4 py-3 text-sm">
                    <span className="flex items-center gap-2 text-[#F4EFE6]">
                      <Compass className="h-4 w-4 text-[#C9A96E]" aria-hidden="true" />
                      Selected: <strong>{destination.name}</strong>
                    </span>
                    <span className="font-mono text-xs text-[#A8A095]">
                      {destination.lat.toFixed(3)}, {destination.lng.toFixed(3)}
                    </span>
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* STEP 2: DATES & TRAVELERS */}
            {step === 2 ? (
              <div className="space-y-6">
                <div>
                  <h2 className="font-display text-3xl text-[#F4EFE6]">
                    When &amp; how long?
                  </h2>
                  <p className="mt-1 text-sm text-[#A8A095]">
                    Dates within 16 days include live Open-Meteo daily forecasts.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div className="space-y-2">
                    <label
                      htmlFor="planner-start-date"
                      className="micro-label flex items-center gap-1.5 text-[#A8A095]"
                    >
                      <Calendar className="h-3.5 w-3.5 text-[#C9A96E]" aria-hidden="true" />
                      <span>Start Date</span>
                    </label>
                    <Input
                      id="planner-start-date"
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                    />
                  </div>

                  <div className="space-y-2">
                    <label
                      htmlFor="planner-travelers"
                      className="micro-label flex items-center gap-1.5 text-[#A8A095]"
                    >
                      <Users className="h-3.5 w-3.5 text-[#C9A96E]" aria-hidden="true" />
                      <span>Travelers</span>
                    </label>
                    <Input
                      id="planner-travelers"
                      type="number"
                      min={1}
                      max={20}
                      value={travelers}
                      onChange={(e) =>
                        setTravelers(Math.max(1, Number(e.target.value) || 1))
                      }
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="micro-label text-[#A8A095]">
                      Trip Duration
                    </span>
                    <span className="font-mono text-sm text-[#C9A96E]">
                      {durationDays} {durationDays === 1 ? "Day" : "Days"}
                    </span>
                  </div>
                  <Slider
                    aria-label="Trip duration in days"
                    min={1}
                    max={10}
                    step={1}
                    value={[durationDays]}
                    onValueChange={([val]) => setDurationDays(val ?? 3)}
                  />
                </div>

                <div className="space-y-2">
                  <p className="micro-label text-[#A8A095]">
                    Primary Movement Mode
                  </p>
                  <div className="grid grid-cols-3 gap-3">
                    {(["walking", "transit", "driving"] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setTransport(m)}
                        aria-pressed={transport === m}
                        className={cn(
                          "micro-label min-h-[44px] rounded-lg border px-3 capitalize transition-colors",
                          transport === m
                            ? "border-[#C9A96E] bg-[#C9A96E] text-[#0A0A0C] font-semibold"
                            : "border-[rgba(244,239,230,0.14)] bg-[#0A0A0C] text-[#F4EFE6]"
                        )}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}

            {/* STEP 3: STYLE, BUDGET & PACE */}
            {step === 3 ? (
              <div className="space-y-6">
                <div>
                  <h2 className="font-display text-3xl text-[#F4EFE6]">
                    Shape the rhythm
                  </h2>
                  <p className="mt-1 text-sm text-[#A8A095]">
                    Choose daily stop density and estimated budget tier.
                  </p>
                </div>

                <div className="space-y-2">
                  <p className="micro-label text-[#A8A095]">Daily Pace</p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {[
                      { id: "relaxed", title: "Relaxed", desc: "2–3 stops / day" },
                      { id: "balanced", title: "Balanced", desc: "4–5 stops / day" },
                      { id: "packed", title: "Packed", desc: "6–7 stops / day" },
                    ].map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() =>
                          setPace(p.id as "relaxed" | "balanced" | "packed")
                        }
                        aria-pressed={pace === p.id}
                        className={cn(
                          "rounded-xl border p-4 text-left transition-colors",
                          pace === p.id
                            ? "border-[#C9A96E] bg-[#C9A96E]/15"
                            : "border-[rgba(244,239,230,0.12)] bg-[#0A0A0C]"
                        )}
                      >
                        <p className="font-display text-xl text-[#F4EFE6]">
                          {p.title}
                        </p>
                        <p className="mt-1 font-mono text-xs text-[#A8A095]">
                          {p.desc}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="micro-label text-[#A8A095]">Budget Tier</p>
                    <ProvenanceBadge provenance="estimated" />
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {(
                      ["shoestring", "moderate", "elevated", "luxury"] as const
                    ).map((tier) => (
                      <button
                        key={tier}
                        type="button"
                        onClick={() => setBudgetTier(tier)}
                        aria-pressed={budgetTier === tier}
                        className={cn(
                          "rounded-xl border p-3.5 text-left transition-colors",
                          budgetTier === tier
                            ? "border-[#C9A96E] bg-[#C9A96E]/15"
                            : "border-[rgba(244,239,230,0.12)] bg-[#0A0A0C]"
                        )}
                      >
                        <p className="micro-label text-[#F4EFE6]">{tier}</p>
                        <p className="mt-1 font-mono text-[11px] text-[#A8A095]">
                          {BUDGET_PER_DAY_ESTIMATES[tier]}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <label
                      htmlFor="planner-style"
                      className="micro-label block text-[#A8A095]"
                    >
                      Travel Style
                    </label>
                    <select
                      id="planner-style"
                      value={style}
                      onChange={(e) => setStyle(e.target.value)}
                      className="min-h-[44px] w-full rounded-md border border-[rgba(244,239,230,0.16)] bg-[#0A0A0C] px-3 text-sm text-[#F4EFE6]"
                    >
                      <option value="cultural">Cultural &amp; Historic</option>
                      <option value="slow">Slow &amp; Restorative</option>
                      <option value="outdoors">Outdoors &amp; Trails</option>
                      <option value="foodie">Culinary &amp; Markets</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label
                      htmlFor="planner-currency"
                      className="micro-label block text-[#A8A095]"
                    >
                      Display Currency
                    </label>
                    <select
                      id="planner-currency"
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                      className="min-h-[44px] w-full rounded-md border border-[rgba(244,239,230,0.16)] bg-[#0A0A0C] px-3 text-sm text-[#F4EFE6]"
                    >
                      <option value="USD">USD ($)</option>
                      <option value="EUR">EUR (€)</option>
                      <option value="GBP">GBP (£)</option>
                      <option value="JPY">JPY (¥)</option>
                    </select>
                  </div>
                </div>
              </div>
            ) : null}

            {/* STEP 4: INTERESTS & ACCESSIBILITY */}
            {step === 4 ? (
              <div className="space-y-6">
                <div>
                  <h2 className="font-display text-3xl text-[#F4EFE6]">
                    Curate your focus
                  </h2>
                  <p className="mt-1 text-sm text-[#A8A095]">
                    Our transparent scoring model weights matching OSM tags,
                    Wikidata prominence, weather, and accessibility tags.
                  </p>
                </div>

                <div className="space-y-2">
                  <p className="micro-label text-[#A8A095]">Interests</p>
                  <div className="flex flex-wrap gap-2">
                    {INTEREST_OPTIONS.map((opt) => {
                      const active = interests.includes(opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            toggleItem(interests, setInterests, opt.id)
                          }
                          className={cn(
                            "micro-label min-h-[42px] rounded-full border px-4 transition-colors",
                            active
                              ? "border-[#C9A96E] bg-[#C9A96E] text-[#0A0A0C] font-semibold"
                              : "border-[rgba(244,239,230,0.14)] bg-[#0A0A0C] text-[#F4EFE6]"
                          )}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div className="space-y-2">
                    <p className="micro-label text-[#A8A095]">Accessibility</p>
                    <div className="space-y-2">
                      {ACCESSIBILITY_OPTIONS.map((opt) => {
                        const active = accessibility.includes(opt.id);
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() =>
                              toggleItem(accessibility, setAccessibility, opt.id)
                            }
                            className={cn(
                              "flex min-h-[44px] w-full items-center justify-between rounded-lg border px-3.5 text-left text-xs transition-colors",
                              active
                                ? "border-[#7A8B7B] bg-[#7A8B7B]/20 text-[#F4EFE6]"
                                : "border-[rgba(244,239,230,0.12)] bg-[#0A0A0C] text-[#A8A095]"
                            )}
                          >
                            <span>{opt.label}</span>
                            <span>{active ? "Selected" : "Optional"}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="micro-label text-[#A8A095]">Dietary Notes</p>
                    <div className="space-y-2">
                      {DIETARY_OPTIONS.map((opt) => {
                        const active = dietary.includes(opt.id);
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => toggleItem(dietary, setDietary, opt.id)}
                            className={cn(
                              "flex min-h-[44px] w-full items-center justify-between rounded-lg border px-3.5 text-left text-xs transition-colors",
                              active
                                ? "border-[#7A8B7B] bg-[#7A8B7B]/20 text-[#F4EFE6]"
                                : "border-[rgba(244,239,230,0.12)] bg-[#0A0A0C] text-[#A8A095]"
                            )}
                          >
                            <span>{opt.label}</span>
                            <span>{active ? "Selected" : "Optional"}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            ) : null}

            {stepError ? (
              <p role="alert" className="mt-4 text-sm text-red-300">
                {stepError}
              </p>
            ) : null}

            {/* Footer Navigation */}
            <div className="mt-8 flex items-center justify-between border-t border-[rgba(244,239,230,0.12)] pt-6">
              <Button
                type="button"
                variant="secondary"
                disabled={step === 1}
                onClick={() => {
                  setStepError(null);
                  setStep((s) => Math.max(1, s - 1));
                }}
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Back</span>
              </Button>

              {step < 4 ? (
                <Button type="button" onClick={handleNext}>
                  <span>Continue</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              ) : (
                <Button type="button" onClick={handleGenerate}>
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>Generate Itinerary</span>
                </Button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function PlannerPage() {
  return (
    <PageShell>
      <Suspense
        fallback={
          <div className="mx-auto max-w-4xl px-4 pt-36 pb-24 text-sm text-[#A8A095]">
            Loading Trip Planner...
          </div>
        }
      >
        <PlannerWizardContent />
      </Suspense>
    </PageShell>
  );
}
