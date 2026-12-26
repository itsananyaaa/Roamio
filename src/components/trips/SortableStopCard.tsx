"use client";

import * as React from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Bookmark,
  Clock,
  GripVertical,
  Lock,
  LockOpen,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { PlaceThumbnail } from "@/components/trips/PlaceThumbnail";
import { ProvenanceBadge } from "@/components/ui/ProvenanceBadge";
import { cn } from "@/lib/utils";
import type { ItineraryItemDTO } from "@/lib/types";

interface SortableStopCardProps {
  item: ItineraryItemDTO;
  dayNumber: number;
  stopIndex: number;
  cityName?: string;
  arrivalTime?: string;
  isSelected: boolean;
  isLocked: boolean;
  onSelect: () => void;
  onToggleLock: () => void;
  onDurationChange: (mins: number) => void;
  onRequestAlternatives: () => void;
  onSavePlace: () => void;
  onDelete: () => void;
}

function formatDistance(meters?: number | null): string | null {
  if (typeof meters !== "number" || !Number.isFinite(meters) || meters <= 0) {
    return null;
  }
  return meters >= 1000
    ? `${(meters / 1000).toFixed(1)} km`
    : `${Math.round(meters)} m`;
}

export function SortableStopCard({
  item,
  stopIndex,
  cityName,
  arrivalTime,
  isSelected,
  isLocked,
  onSelect,
  onToggleLock,
  onDurationChange,
  onRequestAlternatives,
  onSavePlace,
  onDelete,
}: SortableStopCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <article
      ref={setNodeRef}
      style={style}
      id={`stop-card-${item.id}`}
      onClick={onSelect}
      className={cn(
        "group relative rounded-xl border p-4 transition-colors cursor-pointer",
        isDragging ? "opacity-60 shadow-2xl z-30" : "",
        isSelected
          ? "border-[#C9A96E] bg-[#1a1a20]"
          : "border-[rgba(244,239,230,0.12)] bg-[#141418] hover:border-[#C9A96E]/50"
      )}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="flex items-start gap-2.5 sm:flex-1 sm:min-w-0">
          {/* Drag handle */}
          <button
            type="button"
            aria-label={`Reorder ${item.placeName}`}
            onClick={(e) => e.stopPropagation()}
            className="no-print mt-1 inline-flex h-11 w-7 shrink-0 cursor-grab items-center justify-center rounded text-[#A8A095] hover:bg-[rgba(244,239,230,0.08)] hover:text-[#F4EFE6] active:cursor-grabbing"
            {...attributes}
            {...listeners}
          >
            <GripVertical className="h-4 w-4" aria-hidden="true" />
          </button>

          {/* Stop number & content */}
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#C9A96E] font-mono text-xs font-bold text-[#0A0A0C]">
                  {stopIndex}
                </span>
                <h3 className="truncate font-display text-xl font-medium text-[#F4EFE6]">
                  {item.placeName}
                </h3>
              </div>
              <div className="flex items-center gap-1.5">
                {arrivalTime ? (
                  <span className="rounded bg-[rgba(244,239,230,0.06)] px-1.5 py-0.5 font-mono text-[10px] text-[#F4EFE6]/85">
                    ~{arrivalTime} est.
                  </span>
                ) : null}
                <span className="micro-label text-[#C9A96E]">
                  {item.category}
                </span>
                <ProvenanceBadge provenance={item.provenance} />
              </div>
            </div>

          {item.description ? (
            <p className="text-xs leading-relaxed text-[#A8A095]">
              {item.description}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center gap-3 text-xs text-[#A8A095]">
            <label
              className="inline-flex items-center gap-1.5"
              onClick={(e) => e.stopPropagation()}
            >
              <Clock className="h-3.5 w-3.5 text-[#C9A96E]" aria-hidden="true" />
              <select
                aria-label={`Duration for ${item.placeName}`}
                value={item.durationMins}
                onChange={(e) => onDurationChange(Number(e.target.value))}
                className="rounded border border-[rgba(244,239,230,0.14)] bg-[#0A0A0C] px-1.5 py-0.5 font-mono text-[11px] text-[#F4EFE6]"
              >
                {[30, 45, 60, 75, 90, 120, 150, 180].map((m) => (
                  <option key={m} value={m}>
                    {m}m (est.)
                  </option>
                ))}
              </select>
            </label>

            <span className="font-mono text-[11px]">
              {item.openingHours}
            </span>

            <ProvenanceBadge
              provenance={item.openingHoursVerified ? "verified" : "estimated"}
              label={item.openingHoursVerified ? "OSM Hours" : "Unverified Hours"}
            />

            <span className="font-mono text-[11px] capitalize">
              Cost: {item.costTier} (est.)
            </span>
          </div>

          {item.notes ? (
            <p className="text-[11px] italic text-[#A8A095]">{item.notes}</p>
          ) : null}

          {/* Action bar */}
          <div
            className="no-print flex flex-wrap items-center gap-1.5 pt-1"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={onToggleLock}
              aria-pressed={isLocked}
              className={cn(
                "inline-flex min-h-[36px] items-center gap-1 rounded-md border px-2.5 text-[11px] transition-colors",
                isLocked
                  ? "border-[#C9A96E] bg-[#C9A96E]/15 text-[#C9A96E]"
                  : "border-[rgba(244,239,230,0.12)] text-[#A8A095] hover:text-[#F4EFE6]"
              )}
            >
              {isLocked ? (
                <Lock className="h-3 w-3" aria-hidden="true" />
              ) : (
                <LockOpen className="h-3 w-3" aria-hidden="true" />
              )}
              <span>{isLocked ? "Locked" : "Lock"}</span>
            </button>

            <button
              type="button"
              onClick={onRequestAlternatives}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-[rgba(244,239,230,0.12)] px-2.5 text-[11px] text-[#A8A095] hover:border-[#C9A96E]/50 hover:text-[#F4EFE6]"
            >
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
              <span>Replace</span>
            </button>

            <button
              type="button"
              onClick={onSavePlace}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-[rgba(244,239,230,0.12)] px-2.5 text-[11px] text-[#A8A095] hover:border-[#C9A96E]/50 hover:text-[#F4EFE6]"
            >
              <Bookmark className="h-3 w-3" aria-hidden="true" />
              <span>Save</span>
            </button>

            <button
              type="button"
              onClick={onDelete}
              aria-label={`Remove ${item.placeName}`}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-[rgba(244,239,230,0.12)] px-2.5 text-[11px] text-[#A8A095] hover:border-red-400/50 hover:text-red-300"
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
              <span>Remove</span>
            </button>
          </div>
          </div>
        </div>

        {/* Place photograph thumbnail (lazy-loaded, category fallback) */}
        <PlaceThumbnail
          name={item.placeName}
          city={cityName}
          category={item.category}
          initialUrl={item.imageUrl}
          initialCredit={item.imageCredit}
          className="order-first sm:order-last"
        />
      </div>

      {item.travelMinsToNext !== null ? (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[rgba(244,239,230,0.08)] pt-2 font-mono text-[11px] text-[#A8A095]">
          <span>
            ↓ {item.travelMinsToNext} min
            {formatDistance(item.distanceMetersToNext)
              ? ` · ${formatDistance(item.distanceMetersToNext)}`
              : ""}{" "}
            to next stop
          </span>
          <ProvenanceBadge
            provenance={item.travelEstimated ? "estimated" : "verified"}
            label={item.travelEstimated ? "Est. straight-line" : "OSRM Route"}
          />
        </div>
      ) : null}
    </article>
  );
}
