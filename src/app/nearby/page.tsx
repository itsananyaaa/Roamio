"use client";

import * as React from "react";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  Clock,
  CloudRain,
  Compass,
  LocateFixed,
  MapPin,
  Sparkles,
  Sun,
} from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { DynamicMap } from "@/components/map/DynamicMap";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { ProvenanceBadge } from "@/components/ui/ProvenanceBadge";
import { ErrorState } from "@/components/ui/ErrorState";
import { SkeletonItinerary } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { ItineraryItemDTO, Provenance, WeatherDay } from "@/lib/types";

interface SideQuest {
  id: string;
  title: string;
  estimatedMinutes: number;
  items: ItineraryItemDTO[];
}

interface NearbyResponseData {
  center: { lat: number; lng: number; label: string };
  quests: SideQuest[];
  weather: WeatherDay | null;
  weatherAttribution: string;
  provenance: Provenance;
}

const INTERESTS = ["culture", "food", "cafe", "nature", "viewpoint", "museum"];

function NearbyContent() {
  const searchParams = useSearchParams();
  const initialPlace = searchParams.get("place") || "";
  const initialLat = Number(searchParams.get("lat"));
  const initialLng = Number(searchParams.get("lng"));

  const [manualPlace, setManualPlace] = React.useState(initialPlace);
  const [coords, setCoords] = React.useState<{ lat: number; lng: number } | null>(
    Number.isFinite(initialLat) &&
      Number.isFinite(initialLng) &&
      searchParams.get("lat")
      ? { lat: initialLat, lng: initialLng }
      : null
  );
  const [minutesAvailable, setMinutesAvailable] = React.useState(150);
  const [radiusMode, setRadiusMode] = React.useState<
    "walkable" | "transit" | "wide"
  >("walkable");
  const [activityType, setActivityType] = React.useState<
    "any" | "indoor" | "outdoor" | "food" | "culture"
  >("any");
  const [budget, setBudget] = React.useState<
    "shoestring" | "moderate" | "elevated" | "luxury"
  >("moderate");
  const [interests, setInterests] = React.useState<string[]>(["culture", "cafe"]);

  const [geoStatus, setGeoStatus] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<NearbyResponseData | null>(null);
  const [selectedQuestIdx, setSelectedQuestIdx] = React.useState(0);
  const [selectedStopId, setSelectedStopId] = React.useState<string | null>(
    null
  );

  // IMPORTANT: Never invoke navigator.geolocation automatically on load.
  // Only triggered explicitly when user clicks "Use my location".
  const handleUseMyLocation = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoStatus(
        "Geolocation is not supported by this browser. Enter a neighbourhood below."
      );
      return;
    }
    setGeoStatus("Requesting browser location permission...");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setCoords({ lat, lng });
        setGeoStatus(
          `Locked to ${lat.toFixed(4)}, ${lng.toFixed(4)}`
        );
        try {
          const rev = await fetch(`/api/reverse?lat=${lat}&lng=${lng}`);
          if (rev.ok) {
            const json = await rev.json();
            const label = json?.data?.place?.name;
            if (label) setManualPlace(label);
          }
        } catch {
          // Keep numeric coords if reverse geocode fails
        }
      },
      (err) => {
        setGeoStatus(
          err.message ||
            "Location permission declined. Type your neighbourhood or city below instead."
        );
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  const handleFindQuests = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError(null);
    if (!coords && !manualPlace.trim()) {
      setError(
        "Click 'Use my location' or enter a city/neighbourhood to generate side quests."
      );
      return;
    }

    setLoading(true);
    try {
      const payload =
        coords && (!manualPlace.trim() || geoStatus?.startsWith("Locked"))
          ? {
              lat: coords.lat,
              lng: coords.lng,
              manualPlace: manualPlace.trim() || undefined,
              minutesAvailable,
              radiusMode,
              interests,
              budget,
              activityType,
            }
          : {
              manualPlace: manualPlace.trim(),
              minutesAvailable,
              radiusMode,
              interests,
              budget,
              activityType,
            };

      const res = await fetch("/api/nearby", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || "Failed to generate side quests.");
      }
      setResult(json.data);
      setSelectedQuestIdx(0);
      setSelectedStopId(json.data?.quests?.[0]?.items?.[0]?.id ?? null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not generate nearby quests."
      );
    } finally {
      setLoading(false);
    }
  };

  const toggleInterest = (tag: string) => {
    setInterests((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const activeQuest = result?.quests[selectedQuestIdx];
  const mapMarkers = (activeQuest?.items ?? []).map((it, idx) => ({
    id: it.id,
    label: it.placeName,
    lat: it.lat,
    lng: it.lng,
    index: idx + 1,
    category: it.category,
  }));

  return (
    <div className="mx-auto max-w-7xl px-4 pt-32 pb-24 sm:px-6 lg:px-10">
      <div className="max-w-2xl">
        <p className="micro-label text-[#C9A96E]">
          Spontaneous Exploration · Sidequest Mode
        </p>
        <h1 className="mt-2 font-display text-4xl font-normal text-[#F4EFE6] sm:text-6xl">
          Turn Free Time Into <span className="italic">Motion</span>
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#A8A095]">
          Have 1 to 6 hours open? Pick a neighbourhood manually or share your
          coordinates on demand—Roamio never requests location access until you
          explicitly click below.
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Controls Panel */}
        <form
          onSubmit={handleFindQuests}
          className="lg:col-span-5 space-y-6 rounded-2xl border border-[rgba(244,239,230,0.12)] bg-[#141418] p-6"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="micro-label text-[#A8A095]">Starting Point</span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleUseMyLocation}
              >
                <LocateFixed className="h-3.5 w-3.5 text-[#C9A96E]" aria-hidden="true" />
                <span>Use my location</span>
              </Button>
            </div>
            <p className="text-[11px] text-[#A8A095]">
              Opt-in only: coordinates stay strictly in your request to find
              nearby OpenStreetMap stops and live weather.
            </p>
            {geoStatus ? (
              <p className="font-mono text-[11px] text-[#C9A96E]">
                {geoStatus}
              </p>
            ) : null}

            <div className="relative">
              <MapPin
                className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-[#A8A095]"
                aria-hidden="true"
              />
              <Input
                aria-label="Neighbourhood or city name"
                value={manualPlace}
                onChange={(e) => {
                  setManualPlace(e.target.value);
                  setCoords(null);
                }}
                placeholder="Or enter city / area (e.g. Alfama Lisbon, Kyoto)"
                className="pl-9"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="micro-label flex items-center gap-1.5 text-[#A8A095]">
                <Clock className="h-3.5 w-3.5 text-[#C9A96E]" aria-hidden="true" />
                <span>Time Available</span>
              </span>
              <span className="font-mono text-sm text-[#C9A96E]">
                {(minutesAvailable / 60).toFixed(1)} hrs ({minutesAvailable}m)
              </span>
            </div>
            <Slider
              aria-label="Time available in minutes"
              min={60}
              max={360}
              step={30}
              value={[minutesAvailable]}
              onValueChange={([val]) => setMinutesAvailable(val ?? 150)}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="nearby-radius"
                className="micro-label block text-[#A8A095]"
              >
                Radius
              </label>
              <select
                id="nearby-radius"
                value={radiusMode}
                onChange={(e) =>
                  setRadiusMode(
                    e.target.value as "walkable" | "transit" | "wide"
                  )
                }
                className="min-h-[44px] w-full rounded-md border border-[rgba(244,239,230,0.16)] bg-[#0A0A0C] px-3 text-sm text-[#F4EFE6]"
              >
                <option value="walkable">Walkable (~2 km)</option>
                <option value="transit">Short Transit (~5 km)</option>
                <option value="wide">Wide City (~8 km)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="nearby-activity"
                className="micro-label block text-[#A8A095]"
              >
                Vibe / Weather Filter
              </label>
              <select
                id="nearby-activity"
                value={activityType}
                onChange={(e) =>
                  setActivityType(
                    e.target.value as
                      | "any"
                      | "indoor"
                      | "outdoor"
                      | "food"
                      | "culture"
                  )
                }
                className="min-h-[44px] w-full rounded-md border border-[rgba(244,239,230,0.16)] bg-[#0A0A0C] px-3 text-sm text-[#F4EFE6]"
              >
                <option value="any">Weather-Adaptive</option>
                <option value="outdoor">Outdoors &amp; Walks</option>
                <option value="indoor">Indoor Refuge</option>
                <option value="food">Food &amp; Coffee</option>
                <option value="culture">Culture &amp; Art</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <span className="micro-label block text-[#A8A095]">
              Budget Preference
            </span>
            <div className="grid grid-cols-4 gap-2">
              {(["shoestring", "moderate", "elevated", "luxury"] as const).map(
                (b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setBudget(b)}
                    aria-pressed={budget === b}
                    className={cn(
                      "micro-label min-h-[38px] rounded-md border px-2 text-[10px] transition-colors",
                      budget === b
                        ? "border-[#C9A96E] bg-[#C9A96E] text-[#0A0A0C] font-semibold"
                        : "border-[rgba(244,239,230,0.12)] bg-[#0A0A0C] text-[#A8A095]"
                    )}
                  >
                    {b}
                  </button>
                )
              )}
            </div>
          </div>

          <div className="space-y-2">
            <span className="micro-label block text-[#A8A095]">Interests</span>
            <div className="flex flex-wrap gap-2">
              {INTERESTS.map((tag) => {
                const active = interests.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleInterest(tag)}
                    className={cn(
                      "micro-label min-h-[38px] rounded-full border px-3.5 transition-colors",
                      active
                        ? "border-[#C9A96E] bg-[#C9A96E] text-[#0A0A0C] font-semibold"
                        : "border-[rgba(244,239,230,0.14)] bg-[#0A0A0C] text-[#F4EFE6]"
                    )}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>

          <Button type="submit" disabled={loading} className="w-full">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>
              {loading ? "Building walking loops..." : "Find Side Quests"}
            </span>
          </Button>
        </form>

        {/* Results & Map Preview */}
        <div className="lg:col-span-7 space-y-6">
          {error ? <ErrorState message={error} onRetry={handleFindQuests} /> : null}

          {loading ? <SkeletonItinerary /> : null}

          {!loading && !result && !error ? (
            <div className="flex h-full min-h-[380px] flex-col items-center justify-center rounded-2xl border border-dashed border-[rgba(244,239,230,0.16)] bg-[#141418]/50 p-8 text-center">
              <Compass
                className="h-9 w-9 text-[#C9A96E]"
                aria-hidden="true"
              />
              <h2 className="mt-4 font-display text-3xl text-[#F4EFE6]">
                Ready for a detour
              </h2>
              <p className="mt-2 max-w-md text-sm text-[#A8A095]">
                Set your available window and area on the left to generate
                weather-aware 1–6 hour walking loops.
              </p>
            </div>
          ) : null}

          {!loading && result ? (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[rgba(244,239,230,0.12)] bg-[#141418] p-4">
                <div>
                  <p className="micro-label text-[#C9A96E]">
                    {result.center.label}
                  </p>
                  {result.weather ? (
                    <p className="mt-1 flex items-center gap-2 text-xs text-[#F4EFE6]">
                      {result.weather.isRainy ? (
                        <CloudRain className="h-4 w-4 text-[#7A8B7B]" aria-hidden="true" />
                      ) : (
                        <Sun className="h-4 w-4 text-[#C9A96E]" aria-hidden="true" />
                      )}
                      <span>
                        {result.weather.condition} · {result.weather.tempMinC}°–
                        {result.weather.tempMaxC}°C
                      </span>
                    </p>
                  ) : null}
                </div>
                <ProvenanceBadge provenance={result.provenance} />
              </div>

              {/* Quest Selector Tabs */}
              <div className="flex flex-wrap gap-2">
                {result.quests.map((q, idx) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => {
                      setSelectedQuestIdx(idx);
                      setSelectedStopId(q.items[0]?.id ?? null);
                    }}
                    className={cn(
                      "rounded-xl border px-4 py-2.5 text-left transition-colors",
                      selectedQuestIdx === idx
                        ? "border-[#C9A96E] bg-[#C9A96E]/15 text-[#F4EFE6]"
                        : "border-[rgba(244,239,230,0.12)] bg-[#141418] text-[#A8A095]"
                    )}
                  >
                    <p className="font-display text-lg text-[#F4EFE6]">
                      {q.title}
                    </p>
                    <p className="font-mono text-[11px] text-[#C9A96E]">
                      ~{q.estimatedMinutes} mins · {q.items.length} stops
                    </p>
                  </button>
                ))}
              </div>

              {/* Walking Route Preview Map */}
              <div className="h-[320px]">
                <DynamicMap
                  center={result.center}
                  markers={mapMarkers}
                  selectedId={selectedStopId}
                  onSelectMarker={setSelectedStopId}
                  zoom={14}
                />
              </div>

              {/* Stops in Selected Quest */}
              <div className="space-y-3">
                {(activeQuest?.items ?? []).map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedStopId(item.id)}
                    className={cn(
                      "w-full rounded-xl border p-4 text-left transition-colors",
                      selectedStopId === item.id
                        ? "border-[#C9A96E] bg-[#1a1a20]"
                        : "border-[rgba(244,239,230,0.12)] bg-[#141418]"
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#C9A96E] font-mono text-xs font-bold text-[#0A0A0C]">
                          {idx + 1}
                        </span>
                        <h3 className="font-display text-xl text-[#F4EFE6]">
                          {item.placeName}
                        </h3>
                      </div>
                      <ProvenanceBadge provenance={item.provenance} />
                    </div>
                    <p className="mt-2 text-xs text-[#A8A095]">
                      {item.description}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-3 font-mono text-[11px] text-[#A8A095]">
                      <span>~{item.durationMins}m</span>
                      <span>{item.openingHours}</span>
                      {item.travelMinsToNext ? (
                        <span className="text-[#C9A96E]">
                          → {item.travelMinsToNext}m walk to next
                        </span>
                      ) : null}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default function NearbyPage() {
  return (
    <PageShell>
      <Suspense
        fallback={
          <div className="mx-auto max-w-7xl px-4 pt-32 pb-24">
            <SkeletonItinerary />
          </div>
        }
      >
        <NearbyContent />
      </Suspense>
    </PageShell>
  );
}
