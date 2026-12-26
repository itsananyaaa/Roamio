"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import {
  CloudRain,
  Download,
  FileText,
  Map as MapIcon,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Sun,
} from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { DynamicMap } from "@/components/map/DynamicMap";
import { getDayColor, type MapDayRoute, type MapStopMarker } from "@/components/map/RoamioMap";
import { SortableStopCard } from "@/components/trips/SortableStopCard";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ProvenanceBadge } from "@/components/ui/ProvenanceBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { SkeletonItinerary } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { saveGuestTripDraft } from "@/lib/auth/draftStorage";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { cn } from "@/lib/utils";
import type { ItineraryDayDTO, ItineraryItemDTO, TripDraftDTO } from "@/lib/types";

function haversineMins(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  const meters = 2 * 6_371_000 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return Math.max(2, Math.round((meters * 1.25) / 72));
}

function recomputeDayTravelTimes(day: ItineraryDayDTO): ItineraryDayDTO {
  const items = day.items.map((item, idx) => {
    const next = day.items[idx + 1];
    if (!next) {
      return { ...item, travelMinsToNext: null, distanceMetersToNext: null };
    }
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const dLat = toRad(next.lat - item.lat);
    const dLng = toRad(next.lng - item.lng);
    const h =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(item.lat)) *
        Math.cos(toRad(next.lat)) *
        Math.sin(dLng / 2) ** 2;
    const meters = Math.round(
      2 * 6_371_000 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)) * 1.25
    );
    return {
      ...item,
      travelMinsToNext: haversineMins(item, next),
      distanceMetersToNext: meters,
      travelEstimated: true,
    };
  });
  return {
    ...day,
    items,
    routeGeometry: undefined,
    routeSource: "estimated",
    routeDistanceMeters: items.reduce(
      (s, it) => s + (it.distanceMetersToNext ?? 0),
      0
    ),
  };
}

function computeArrivalTimes(items: ItineraryItemDTO[]): string[] {
  let cursorMins = 9 * 60 + 30; // 09:30 typical start (est.)
  return items.map((item) => {
    const hh = String(Math.floor(cursorMins / 60) % 24).padStart(2, "0");
    const mm = String(cursorMins % 60).padStart(2, "0");
    cursorMins += (item.durationMins || 60) + (item.travelMinsToNext ?? 0);
    return `${hh}:${mm}`;
  });
}

export function ItineraryWorkspace({ tripId }: { tripId: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [trip, setTrip] = React.useState<TripDraftDTO | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [isSavedDbTrip, setIsSavedDbTrip] = React.useState(false);

  const [activeDayNum, setActiveDayNum] = React.useState(1);
  const [mapScope, setMapScope] = React.useState<"day" | "all">("day");
  const [selectedStopId, setSelectedStopId] = React.useState<string | null>(null);
  const [mobileView, setMobileView] = React.useState<"timeline" | "map">("timeline");
  const [lockedIds, setLockedIds] = React.useState<string[]>([]);
  const [liveAnnouncement, setLiveAnnouncement] = React.useState("");
  const [draggingId, setDraggingId] = React.useState<string | null>(null);

  // Modals
  const [altTarget, setAltTarget] = React.useState<{
    dayNumber: number;
    item: ItineraryItemDTO;
  } | null>(null);
  const [alternatives, setAlternatives] = React.useState<ItineraryItemDTO[]>([]);
  const [loadingAlts, setLoadingAlts] = React.useState(false);

  const [addModalDay, setAddModalDay] = React.useState<number | null>(null);
  const [customName, setCustomName] = React.useState("");
  const [customCategory, setCustomCategory] = React.useState("culture");
  const [customDuration, setCustomDuration] = React.useState(60);
  const [regeneratingDay, setRegeneratingDay] = React.useState<number | null>(
    null
  );

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  // Hydrate either from sessionStorage ('draft') or DB (/api/trips/[id])
  React.useEffect(() => {
    let cancelled = false;
    async function loadTrip() {
      setLoading(true);
      setError(null);
      try {
        if (tripId === "draft") {
          const fullRaw = window.sessionStorage.getItem(
            "roamio:active_draft_full"
          );
          if (fullRaw) {
            const parsed = JSON.parse(fullRaw) as TripDraftDTO;
            if (!cancelled) {
              setTrip(parsed);
              setIsSavedDbTrip(false);
              setLoading(false);
            }
            return;
          }
          throw new Error(
            "No active draft found in this session. Generate a new trip in the Planner."
          );
        }

        const res = await fetch(`/api/trips/${encodeURIComponent(tripId)}`);
        if (!res.ok) {
          throw new Error("Could not load saved trip (sign in or check permissions).");
        }
        const json = await res.json();
        const row = json?.data?.trip;
        if (!row) throw new Error("Trip not found.");

        const days: ItineraryDayDTO[] = (row.itinerary_days ?? [])
          .sort(
            (a: { day_number: number }, b: { day_number: number }) =>
              a.day_number - b.day_number
          )
          .map(
            (d: {
              day_number: number;
              date?: string;
              theme_title?: string;
              weather_snapshot?: ItineraryDayDTO["weather"];
              itinerary_items?: Array<{
                id: string;
                position: number;
                place_name: string;
                category: string;
                description?: string;
                lat: number;
                lng: number;
                osm_id?: string;
                duration_mins: number;
                opening_hours?: string;
                is_opening_hours_verified?: boolean;
                estimated_cost_tier?: string;
                travel_mins_to_next?: number | null;
                is_travel_estimated?: boolean;
                notes?: string;
              }>;
            }) => ({
              dayNumber: d.day_number,
              date: d.date ?? "",
              theme: d.theme_title ?? `Day ${d.day_number}`,
              weather: d.weather_snapshot ?? null,
              indoorAlternatives: [],
              items: (d.itinerary_items ?? [])
                .sort((a, b) => a.position - b.position)
                .map((it) => ({
                  id: it.id,
                  placeName: it.place_name,
                  category: it.category,
                  description: it.description ?? "",
                  lat: it.lat,
                  lng: it.lng,
                  osmId: it.osm_id ?? "custom",
                  durationMins: it.duration_mins,
                  openingHours: it.opening_hours ?? "Hours not listed — verify locally",
                  openingHoursVerified: Boolean(it.is_opening_hours_verified),
                  costTier: it.estimated_cost_tier ?? "moderate",
                  travelMinsToNext: it.travel_mins_to_next ?? null,
                  travelEstimated: it.is_travel_estimated ?? true,
                  notes: it.notes ?? "",
                  isIndoor: false,
                  wheelchairAccessible: "unknown" as const,
                  provenance: "verified" as const,
                })),
            })
          );

        if (!cancelled) {
          setTrip({
            id: row.id,
            title: row.title,
            destination: {
              name: row.destination_name,
              slug: row.destination_slug,
              lat: row.center_lat,
              lng: row.center_lng,
            },
            startDate: row.start_date ?? "",
            endDate: row.end_date ?? "",
            travelers: row.travelers_count,
            budget: { tier: row.budget_tier, currency: row.currency },
            style: row.travel_style,
            pace: row.pace,
            transport: "walking",
            days,
            isPublic: row.is_public,
          });
          setIsSavedDbTrip(true);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load trip.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadTrip();
    return () => {
      cancelled = true;
    };
  }, [tripId]);

  // Debounced persistence & session draft update with optimistic rollback on DB error
  const syncTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const commitTripUpdate = React.useCallback(
    (updater: (prev: TripDraftDTO) => TripDraftDTO) => {
      setTrip((prev) => {
        if (!prev) return prev;
        const previousSnapshot = prev;
        const next = updater(prev);

        if (typeof window !== "undefined") {
          window.sessionStorage.setItem(
            "roamio:active_draft_full",
            JSON.stringify(next)
          );
          saveGuestTripDraft({
            id: next.id,
            title: next.title,
            destination: next.destination,
            startDate: next.startDate,
            endDate: next.endDate,
            travelers: next.travelers,
            budgetTier: next.budget.tier,
            currency: next.budget.currency,
            style: next.style,
            pace: next.pace,
            days: next.days,
            createdAt: new Date().toISOString(),
          });
        }

        if (isSavedDbTrip) {
          if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
          syncTimerRef.current = setTimeout(async () => {
            try {
              const res = await fetch(
                `/api/trips/${encodeURIComponent(next.id)}/items`,
                {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    days: next.days.map((d) => ({
                      dayNumber: d.dayNumber,
                      items: d.items,
                    })),
                  }),
                }
              );
              if (!res.ok) throw new Error("Failed to sync changes");
            } catch {
              setTrip(previousSnapshot);
              toast({
                title: "Could not save change",
                description: "Reverted to last saved state.",
                variant: "error",
              });
            }
          }, 600);
        }

        return next;
      });
    },
    [isSavedDbTrip, toast]
  );

  const findDayByItemId = (days: ItineraryDayDTO[], itemId: string) =>
    days.find((d) => d.items.some((it) => it.id === itemId));

  const handleDragStart = (event: DragStartEvent) => {
    setDraggingId(String(event.active.id));
    setLiveAnnouncement("Picked up itinerary stop.");
  };

  const handleDragOver = (event: DragOverEvent) => {
    if (!trip || !event.over) return;
    const activeId = String(event.active.id);
    const overId = String(event.over.id);

    const sourceDay = findDayByItemId(trip.days, activeId);
    const targetDay =
      findDayByItemId(trip.days, overId) ??
      trip.days.find((d) => `day-${d.dayNumber}` === overId);

    if (!sourceDay || !targetDay || sourceDay.dayNumber === targetDay.dayNumber) {
      return;
    }

    commitTripUpdate((prev) => {
      const sDay = prev.days.find((d) => d.dayNumber === sourceDay.dayNumber);
      const tDay = prev.days.find((d) => d.dayNumber === targetDay.dayNumber);
      if (!sDay || !tDay) return prev;
      const moving = sDay.items.find((i) => i.id === activeId);
      if (!moving) return prev;

      const nextDays = prev.days.map((d) => {
        if (d.dayNumber === sDay.dayNumber) {
          return recomputeDayTravelTimes({
            ...d,
            items: d.items.filter((i) => i.id !== activeId),
          });
        }
        if (d.dayNumber === tDay.dayNumber) {
          const overIdx = d.items.findIndex((i) => i.id === overId);
          const nextItems = [...d.items];
          if (overIdx >= 0) nextItems.splice(overIdx, 0, moving);
          else nextItems.push(moving);
          return recomputeDayTravelTimes({ ...d, items: nextItems });
        }
        return d;
      });

      setLiveAnnouncement(
        `Moved ${moving.placeName} to Day ${targetDay.dayNumber}.`
      );
      return { ...prev, days: nextDays };
    });
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setDraggingId(null);
    if (!trip || !event.over) return;
    const activeId = String(event.active.id);
    const overId = String(event.over.id);
    if (activeId === overId) return;

    const day = findDayByItemId(trip.days, activeId);
    const overDay = findDayByItemId(trip.days, overId);
    if (!day || !overDay || day.dayNumber !== overDay.dayNumber) return;

    const oldIdx = day.items.findIndex((i) => i.id === activeId);
    const newIdx = day.items.findIndex((i) => i.id === overId);
    if (oldIdx === -1 || newIdx === -1) return;

    commitTripUpdate((prev) => ({
      ...prev,
      days: prev.days.map((d) =>
        d.dayNumber === day.dayNumber
          ? recomputeDayTravelTimes({
              ...d,
              items: arrayMove(d.items, oldIdx, newIdx),
            })
          : d
      ),
    }));

    setLiveAnnouncement(
      `Reordered ${day.items[oldIdx]?.placeName} to position ${newIdx + 1} on Day ${day.dayNumber}.`
    );
  };

  const handleSelectMarker = (stopId: string) => {
    setSelectedStopId(stopId);
    const el = document.getElementById(`stop-card-${stopId}`);
    el?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  const recordFeedback = async (
    item: ItineraryItemDTO,
    action: "accepted" | "skipped" | "replaced" | "saved"
  ) => {
    try {
      await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          osmId: item.osmId,
          category: item.category,
          action,
        }),
      });
    } catch {
      // Non-blocking feedback
    }
  };

  const handleSavePlace = async (item: ItineraryItemDTO) => {
    if (!trip) return;
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        await supabase.from("saved_places").insert({
          user_id: user.id,
          place_name: item.placeName,
          destination_slug: trip.destination.slug,
          category: item.category,
          lat: item.lat,
          lng: item.lng,
          osm_id: item.osmId,
        });
      }
    }
    recordFeedback(item, "saved");
    toast({
      title: "Place bookmarked",
      description: `${item.placeName} saved to your field collection.`,
      variant: "success",
    });
  };

  const handleRequestAlternatives = async (
    dayNumber: number,
    item: ItineraryItemDTO
  ) => {
    if (!trip) return;
    setAltTarget({ dayNumber, item });
    setLoadingAlts(true);
    setAlternatives([]);
    try {
      const excludeOsmIds = trip.days.flatMap((d) =>
        d.items.map((i) => i.osmId)
      );
      const res = await fetch("/api/planner/alternatives", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          item: {
            id: item.id,
            placeName: item.placeName,
            category: item.category,
            lat: item.lat,
            lng: item.lng,
          },
          tripContext: {
            destinationName: trip.destination.name,
            excludeOsmIds,
            budgetTier: trip.budget.tier,
          },
        }),
      });
      const json = await res.json();
      setAlternatives(json?.data?.alternatives ?? []);
    } catch {
      toast({
        title: "Could not load alternatives",
        variant: "error",
      });
    } finally {
      setLoadingAlts(false);
    }
  };

  const handleReplaceWithAlternative = (replacement: ItineraryItemDTO) => {
    if (!altTarget) return;
    recordFeedback(altTarget.item, "replaced");
    recordFeedback(replacement, "accepted");
    commitTripUpdate((prev) => ({
      ...prev,
      days: prev.days.map((d) =>
        d.dayNumber === altTarget.dayNumber
          ? recomputeDayTravelTimes({
              ...d,
              items: d.items.map((it) =>
                it.id === altTarget.item.id ? replacement : it
              ),
            })
          : d
      ),
    }));
    setLiveAnnouncement(
      `Replaced ${altTarget.item.placeName} with ${replacement.placeName}.`
    );
    setAltTarget(null);
  };

  const handleRegenerateDay = async (dayNumber: number) => {
    if (!trip) return;
    setRegeneratingDay(dayNumber);
    try {
      const res = await fetch("/api/planner/regenerate-day", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tripDraft: {
            destination: trip.destination,
            pace: trip.pace,
            transport: trip.transport,
            budgetTier: trip.budget.tier,
            interests: [],
            days: trip.days,
          },
          dayNumber,
          locked: lockedIds,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message || "Failed");
      const freshItems: ItineraryItemDTO[] = json?.data?.items ?? [];
      commitTripUpdate((prev) => ({
        ...prev,
        days: prev.days.map((d) =>
          d.dayNumber === dayNumber
            ? recomputeDayTravelTimes({ ...d, items: freshItems })
            : d
        ),
      }));
      setLiveAnnouncement(`Refreshed Day ${dayNumber} keeping locked stops.`);
    } catch {
      toast({
        title: "Could not regenerate day",
        variant: "error",
      });
    } finally {
      setRegeneratingDay(null);
    }
  };

  const handleAddCustomStop = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trip || addModalDay === null || !customName.trim()) return;
    const newStop: ItineraryItemDTO = {
      id: `custom-${Date.now()}`,
      placeName: customName.trim(),
      category: customCategory,
      description: "Custom stop added to your itinerary.",
      lat: trip.destination.lat + (Math.random() - 0.5) * 0.015,
      lng: trip.destination.lng + (Math.random() - 0.5) * 0.015,
      osmId: `custom/${Date.now()}`,
      durationMins: customDuration,
      openingHours: "Hours not listed — verify locally",
      openingHoursVerified: false,
      costTier: "moderate",
      travelMinsToNext: null,
      travelEstimated: true,
      notes: "Custom entry",
      isIndoor: false,
      wheelchairAccessible: "unknown",
      provenance: "estimated",
    };

    commitTripUpdate((prev) => ({
      ...prev,
      days: prev.days.map((d) =>
        d.dayNumber === addModalDay
          ? recomputeDayTravelTimes({ ...d, items: [...d.items, newStop] })
          : d
      ),
    }));
    setLiveAnnouncement(`Added ${newStop.placeName} to Day ${addModalDay}.`);
    setCustomName("");
    setAddModalDay(null);
  };

  const handleSaveTripToAccount = async () => {
    if (!trip) return;
    const res = await fetch("/api/trips", {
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
    if (res.status === 401) {
      router.push(`/login?next=${encodeURIComponent("/trips/draft")}`);
      return;
    }
    if (res.ok) {
      const json = await res.json();
      const savedId = json?.data?.trip?.id;
      toast({
        title: "Trip saved to your journal",
        variant: "success",
      });
      if (savedId) {
        router.push(`/trips/${savedId}`);
      }
    } else {
      const errJson = await res.json().catch(() => ({}));
      toast({
        title: "Save unavailable",
        description:
          errJson?.error?.message || "Check Supabase configuration.",
        variant: "error",
      });
    }
  };

  const downloadLocalExport = (format: "md" | "json") => {
    if (!trip) return;
    if (isSavedDbTrip) {
      window.open(
        `/api/trips/${encodeURIComponent(trip.id)}/export?format=${format}`,
        "_blank"
      );
      return;
    }
    let content = "";
    let mime = "application/json";
    if (format === "json") {
      content = JSON.stringify(trip, null, 2);
    } else {
      mime = "text/markdown";
      const lines = [`# ${trip.title}`, `Destination: ${trip.destination.name}`, ""];
      for (const d of trip.days) {
        lines.push(`## ${d.theme}`);
        for (const it of d.items) {
          lines.push(
            `- **${it.placeName}** (${it.category}) · ${it.durationMins}m · ${it.openingHours}`
          );
        }
        lines.push("");
      }
      content = lines.join("\n");
    }
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${trip.destination.slug || "roamio"}-itinerary.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <PageShell>
        <div className="mx-auto max-w-7xl px-4 pt-32 pb-24">
          <SkeletonItinerary />
        </div>
      </PageShell>
    );
  }

  if (error || !trip) {
    return (
      <PageShell>
        <div className="mx-auto max-w-2xl px-4 pt-36 pb-24">
          <ErrorState message={error || "Trip not found."} />
          <div className="mt-6 text-center">
            <Link
              href="/planner"
              className="micro-label inline-flex min-h-[44px] items-center rounded-md bg-[#C9A96E] px-5 font-semibold text-[#0A0A0C]"
            >
              Open Trip Planner
            </Link>
          </div>
        </div>
      </PageShell>
    );
  }

  const activeDay =
    trip.days.find((d) => d.dayNumber === activeDayNum) ?? trip.days[0];
  const visibleDaysForMap = mapScope === "all" ? trip.days : activeDay ? [activeDay] : [];
  const activeMarkers: MapStopMarker[] = visibleDaysForMap.flatMap((d) => {
    const color = getDayColor(d.dayNumber);
    return d.items.map((it, idx) => ({
      id: it.id,
      label: it.placeName,
      lat: it.lat,
      lng: it.lng,
      index: idx + 1,
      dayNumber: mapScope === "all" ? d.dayNumber : undefined,
      category: it.category,
      durationMins: it.durationMins,
      openingHours: it.openingHours,
      color,
    }));
  });
  const activeDayRoutes: MapDayRoute[] = visibleDaysForMap.map((d) => ({
    dayNumber: d.dayNumber,
    color: getDayColor(d.dayNumber),
    geometry: d.routeGeometry,
    routeSource: d.routeSource ?? "estimated",
    distanceMeters: d.routeDistanceMeters,
    stops: d.items.map((it) => ({ lat: it.lat, lng: it.lng })),
  }));

  const draggingItem = draggingId
    ? trip.days.flatMap((d) => d.items).find((i) => i.id === draggingId)
    : null;

  return (
    <PageShell>
      {/* Screen reader live region for DnD & editing */}
      <div aria-live="polite" className="sr-only">
        {liveAnnouncement}
      </div>

      <div className="mx-auto max-w-7xl px-4 pt-28 pb-16 sm:px-6 lg:px-10">
        {/* Top Summary & Export Toolbar */}
        <div className="flex flex-col gap-4 border-b border-[rgba(244,239,230,0.12)] pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="micro-label text-[#C9A96E]">
                {trip.destination.name}
              </span>
              <ProvenanceBadge provenance="estimated" label={trip.budget.tier} />
              {!isSavedDbTrip ? (
                <ProvenanceBadge provenance="cached" label="Session Draft" />
              ) : null}
            </div>
            <h1 className="mt-2 font-display text-4xl font-normal text-[#F4EFE6] sm:text-5xl">
              {trip.title}
            </h1>
            <p className="mt-1 font-mono text-xs text-[#A8A095]">
              {trip.startDate} → {trip.endDate} · {trip.travelers} travelers ·{" "}
              {trip.pace} pace
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2">
            {!isSavedDbTrip ? (
              <Button type="button" onClick={handleSaveTripToAccount}>
                <Save className="h-4 w-4" aria-hidden="true" />
                <span>Save Trip</span>
              </Button>
            ) : null}

            <Button
              type="button"
              variant="secondary"
              onClick={() => window.print()}
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>Print / PDF</span>
            </Button>

            <Button
              type="button"
              variant="secondary"
              onClick={() => downloadLocalExport("md")}
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              <span>Markdown</span>
            </Button>

            <Button
              type="button"
              variant="secondary"
              onClick={() => downloadLocalExport("json")}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>JSON</span>
            </Button>
          </div>
        </div>

        {/* Mobile Timeline / Map Toggle Pill */}
        <div className="no-print sticky top-20 z-30 my-4 flex justify-center lg:hidden">
          <div className="surface-glass inline-flex rounded-full border border-[rgba(244,239,230,0.16)] p-1 shadow-xl">
            <button
              type="button"
              onClick={() => setMobileView("timeline")}
              className={cn(
                "micro-label min-h-[38px] rounded-full px-5 transition-colors",
                mobileView === "timeline"
                  ? "bg-[#C9A96E] text-[#0A0A0C] font-semibold"
                  : "text-[#F4EFE6]"
              )}
            >
              Timeline
            </button>
            <button
              type="button"
              onClick={() => setMobileView("map")}
              className={cn(
                "micro-label inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-5 transition-colors",
                mobileView === "map"
                  ? "bg-[#C9A96E] text-[#0A0A0C] font-semibold"
                  : "text-[#F4EFE6]"
              )}
            >
              <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Map</span>
            </button>
          </div>
        </div>

        {/* Desktop Split View */}
        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* LEFT: Day tabs + DnD Timeline */}
          <div
            className={cn(
              "lg:col-span-7 space-y-6",
              mobileView === "map" ? "hidden lg:block" : "block"
            )}
          >
            {/* Day selector pills */}
            <div className="no-print flex flex-wrap gap-2">
              {trip.days.map((d) => (
                <button
                  key={d.dayNumber}
                  type="button"
                  onClick={() => {
                    setActiveDayNum(d.dayNumber);
                    setSelectedStopId(d.items[0]?.id ?? null);
                  }}
                  className={cn(
                    "micro-label min-h-[42px] rounded-lg border px-4 transition-colors",
                    activeDayNum === d.dayNumber
                      ? "border-[#C9A96E] bg-[#C9A96E] text-[#0A0A0C] font-semibold"
                      : "border-[rgba(244,239,230,0.14)] bg-[#141418] text-[#F4EFE6] hover:border-[#C9A96E]/60"
                  )}
                >
                  Day {d.dayNumber}
                </button>
              ))}
            </div>

            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragStart={handleDragStart}
              onDragOver={handleDragOver}
              onDragEnd={handleDragEnd}
            >
              {trip.days
                .filter((d) => d.dayNumber === activeDayNum)
                .map((day) => (
                  <section key={day.dayNumber} className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[rgba(244,239,230,0.12)] bg-[#141418] p-4">
                      <div>
                        <h2 className="font-display text-2xl text-[#F4EFE6]">
                          {day.theme}
                        </h2>
                        <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#A8A095]">
                          {day.date ? (
                            <span className="font-mono">{day.date}</span>
                          ) : null}
                          {day.weather ? (
                            <span className="inline-flex items-center gap-1.5">
                              {day.weather.isRainy ? (
                                <CloudRain className="h-3.5 w-3.5 text-[#7A8B7B]" aria-hidden="true" />
                              ) : (
                                <Sun className="h-3.5 w-3.5 text-[#C9A96E]" aria-hidden="true" />
                              )}
                              {day.weather.condition} ({day.weather.tempMinC}°–
                              {day.weather.tempMaxC}°C)
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <div className="no-print flex items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() => setAddModalDay(day.dayNumber)}
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Add Stop</span>
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={regeneratingDay === day.dayNumber}
                          onClick={() => handleRegenerateDay(day.dayNumber)}
                        >
                          <RefreshCw
                            className={cn(
                              "h-3.5 w-3.5",
                              regeneratingDay === day.dayNumber && "animate-spin"
                            )}
                            aria-hidden="true"
                          />
                          <span>Regenerate Day</span>
                        </Button>
                      </div>
                    </div>

                    {day.items.length === 0 ? (
                      <EmptyState
                        title="No stops scheduled on this day"
                        description="Add a custom stop or regenerate this day to populate nearby landmarks."
                        actionLabel="Add a stop"
                        onAction={() => setAddModalDay(day.dayNumber)}
                      />
                    ) : (
                      <SortableContext
                        items={day.items.map((i) => i.id)}
                        strategy={verticalListSortingStrategy}
                      >
                        <div className="space-y-3">
                          {(() => {
                            const arrivals = computeArrivalTimes(day.items);
                            return day.items.map((item, idx) => (
                            <SortableStopCard
                              key={item.id}
                              item={item}
                              dayNumber={day.dayNumber}
                              stopIndex={idx + 1}
                              cityName={trip.destination.name}
                              arrivalTime={arrivals[idx]}
                              isSelected={selectedStopId === item.id}
                              isLocked={lockedIds.includes(item.id)}
                              onSelect={() => setSelectedStopId(item.id)}
                              onToggleLock={() =>
                                setLockedIds((prev) =>
                                  prev.includes(item.id)
                                    ? prev.filter((id) => id !== item.id)
                                    : [...prev, item.id]
                                )
                              }
                              onDurationChange={(mins) => {
                                commitTripUpdate((prev) => ({
                                  ...prev,
                                  days: prev.days.map((d) =>
                                    d.dayNumber === day.dayNumber
                                      ? {
                                          ...d,
                                          items: d.items.map((it) =>
                                            it.id === item.id
                                              ? { ...it, durationMins: mins }
                                              : it
                                          ),
                                        }
                                      : d
                                  ),
                                }));
                              }}
                              onRequestAlternatives={() =>
                                handleRequestAlternatives(day.dayNumber, item)
                              }
                              onSavePlace={() => handleSavePlace(item)}
                              onDelete={() => {
                                recordFeedback(item, "skipped");
                                commitTripUpdate((prev) => ({
                                  ...prev,
                                  days: prev.days.map((d) =>
                                    d.dayNumber === day.dayNumber
                                      ? recomputeDayTravelTimes({
                                          ...d,
                                          items: d.items.filter(
                                            (it) => it.id !== item.id
                                          ),
                                        })
                                      : d
                                  ),
                                }));
                                setLiveAnnouncement(
                                  `Removed ${item.placeName} from Day ${day.dayNumber}.`
                                );
                              }}
                            />
                            ));
                          })()}
                        </div>
                      </SortableContext>
                    )}

                    {/* Rainy day indoor alternatives */}
                    {day.indoorAlternatives.length > 0 ? (
                      <div className="rounded-xl border border-[#7A8B7B]/35 bg-[#141418] p-4 space-y-2">
                        <p className="micro-label text-[#7A8B7B]">
                          Indoor Backups (Rain-Proof Options)
                        </p>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {day.indoorAlternatives.map((alt) => (
                            <div
                              key={alt.id}
                              className="flex items-center justify-between rounded-lg border border-[rgba(244,239,230,0.08)] bg-[#0A0A0C] px-3 py-2 text-xs"
                            >
                              <span className="truncate text-[#F4EFE6]">
                                {alt.placeName}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  commitTripUpdate((prev) => ({
                                    ...prev,
                                    days: prev.days.map((d) =>
                                      d.dayNumber === day.dayNumber
                                        ? recomputeDayTravelTimes({
                                            ...d,
                                            items: [...d.items, alt],
                                          })
                                        : d
                                    ),
                                  }));
                                }}
                                className="micro-label ml-2 shrink-0 text-[#C9A96E] hover:underline"
                              >
                                + Add
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </section>
                ))}

              <DragOverlay>
                {draggingItem ? (
                  <div className="rounded-xl border border-[#C9A96E] bg-[#141418] p-4 shadow-2xl">
                    <p className="font-display text-xl text-[#F4EFE6]">
                      {draggingItem.placeName}
                    </p>
                  </div>
                ) : null}
              </DragOverlay>
            </DndContext>
          </div>

          {/* RIGHT: Interactive MapLibre Panel */}
          <div
            className={cn(
              "no-print lg:col-span-5",
              mobileView === "timeline" ? "hidden lg:block" : "block"
            )}
          >
            <div className="sticky top-28 space-y-2">
              {trip.days.length > 1 ? (
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex rounded-lg border border-[rgba(244,239,230,0.14)] bg-[#141418] p-0.5">
                    <button
                      type="button"
                      onClick={() => setMapScope("day")}
                      className={cn(
                        "micro-label rounded-md px-3 py-1.5 transition-colors",
                        mapScope === "day"
                          ? "bg-[#C9A96E] font-semibold text-[#0A0A0C]"
                          : "text-[#A8A095] hover:text-[#F4EFE6]"
                      )}
                    >
                      Day {activeDay?.dayNumber ?? 1}
                    </button>
                    <button
                      type="button"
                      onClick={() => setMapScope("all")}
                      className={cn(
                        "micro-label rounded-md px-3 py-1.5 transition-colors",
                        mapScope === "all"
                          ? "bg-[#C9A96E] font-semibold text-[#0A0A0C]"
                          : "text-[#A8A095] hover:text-[#F4EFE6]"
                      )}
                    >
                      All {trip.days.length} Days
                    </button>
                  </div>
                  <span className="font-mono text-[10px] text-[#A8A095]">
                    {activeMarkers.length} stops
                  </span>
                </div>
              ) : null}

              <div className="h-[68vh] min-h-[420px]">
                <DynamicMap
                  center={
                    activeDay?.items[0]
                      ? { lat: activeDay.items[0].lat, lng: activeDay.items[0].lng }
                      : trip.destination
                  }
                  markers={activeMarkers}
                  dayRoutes={activeDayRoutes}
                  selectedId={selectedStopId}
                  onSelectMarker={handleSelectMarker}
                  showRoute={true}
                  showLegend={true}
                />
              </div>
            </div>

            {/* Mobile bottom stop sheet preview when Map tab active */}
            {mobileView === "map" && activeDay?.items.length ? (
              <div className="mt-4 rounded-xl border border-[rgba(244,239,230,0.14)] bg-[#141418] p-4 lg:hidden">
                <p className="micro-label text-[#C9A96E]">
                  Day {activeDay.dayNumber} Stops
                </p>
                <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
                  {activeDay.items.map((it, idx) => (
                    <button
                      key={it.id}
                      type="button"
                      onClick={() => setSelectedStopId(it.id)}
                      className={cn(
                        "shrink-0 rounded-lg border px-3 py-2 text-left text-xs",
                        selectedStopId === it.id
                          ? "border-[#C9A96E] bg-[#C9A96E]/15 text-[#F4EFE6]"
                          : "border-[rgba(244,239,230,0.12)] text-[#A8A095]"
                      )}
                    >
                      <span className="font-mono text-[#C9A96E]">
                        {idx + 1}.
                      </span>{" "}
                      {it.placeName}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* Replace Alternative Dialog */}
      <Dialog
        open={Boolean(altTarget)}
        onOpenChange={(open) => {
          if (!open) setAltTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Replace {altTarget?.item.placeName}
            </DialogTitle>
            <DialogDescription>
              Nearby OpenStreetMap alternatives matching {altTarget?.item.category}.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4 space-y-2.5 max-h-80 overflow-y-auto">
            {loadingAlts ? (
              <p className="text-sm text-[#A8A095]">Finding nearby places...</p>
            ) : alternatives.length === 0 ? (
              <p className="text-sm text-[#A8A095]">
                No alternative places found within 3.5 km.
              </p>
            ) : (
              alternatives.map((alt) => (
                <button
                  key={alt.id}
                  type="button"
                  onClick={() => handleReplaceWithAlternative(alt)}
                  className="w-full rounded-lg border border-[rgba(244,239,230,0.12)] bg-[#0A0A0C] p-3.5 text-left transition-colors hover:border-[#C9A96E]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-lg text-[#F4EFE6]">
                      {alt.placeName}
                    </span>
                    <ProvenanceBadge provenance={alt.provenance} />
                  </div>
                  <p className="mt-1 text-xs text-[#A8A095]">
                    {alt.description}
                  </p>
                </button>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Add Custom Stop Dialog */}
      <Dialog
        open={addModalDay !== null}
        onOpenChange={(open) => {
          if (!open) setAddModalDay(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Custom Stop · Day {addModalDay}</DialogTitle>
            <DialogDescription>
              Insert a personal booking, café, or viewpoint into your timeline.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddCustomStop} className="mt-4 space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="custom-stop-name"
                className="micro-label block text-[#A8A095]"
              >
                Place Name
              </label>
              <Input
                id="custom-stop-name"
                required
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="e.g. Morning Espresso at Fabrica"
                maxLength={140}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="custom-stop-cat"
                  className="micro-label block text-[#A8A095]"
                >
                  Category
                </label>
                <select
                  id="custom-stop-cat"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  className="min-h-[44px] w-full rounded-md border border-[rgba(244,239,230,0.16)] bg-[#0A0A0C] px-3 text-sm text-[#F4EFE6]"
                >
                  <option value="culture">Culture</option>
                  <option value="food">Food &amp; Market</option>
                  <option value="cafe">Café</option>
                  <option value="museum">Museum</option>
                  <option value="nature">Nature</option>
                  <option value="viewpoint">Viewpoint</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="custom-stop-dur"
                  className="micro-label block text-[#A8A095]"
                >
                  Duration (mins)
                </label>
                <Input
                  id="custom-stop-dur"
                  type="number"
                  min={15}
                  max={480}
                  value={customDuration}
                  onChange={(e) =>
                    setCustomDuration(Math.max(15, Number(e.target.value) || 60))
                  }
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setAddModalDay(null)}
              >
                Cancel
              </Button>
              <Button type="submit">Add to Day {addModalDay}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </PageShell>
  );
}
