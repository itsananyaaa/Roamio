"use client";

import * as React from "react";
import { setWorkerUrl } from "maplibre-gl";
import Map, {
  AttributionControl,
  Layer,
  Marker,
  NavigationControl,
  Popup,
  Source,
  type MapRef,
} from "react-map-gl/maplibre";
import "maplibre-gl/dist/maplibre-gl.css";
import { MapPin } from "lucide-react";
import { cn } from "@/lib/utils";

if (typeof window !== "undefined") {
  setWorkerUrl("/maplibre-gl-worker.mjs");
}

const PRIMARY_STYLE = "https://tiles.openfreemap.org/styles/dark";
const FALLBACK_STYLE =
  "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json";

export const DAY_ROUTE_COLORS = [
  "#C9A96E", // editorial gold
  "#C87D5E", // terracotta
  "#7CA38E", // sage
  "#7B97B8", // slate blue
  "#A884A3", // muted plum
  "#D49A5A", // warm amber
];

export function getDayColor(dayNumber: number): string {
  return DAY_ROUTE_COLORS[(Math.max(1, dayNumber) - 1) % DAY_ROUTE_COLORS.length];
}

export function isValidCoord(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180 &&
    !(lat === 0 && lng === 0)
  );
}

export interface MapStopMarker {
  id: string;
  label: string;
  lat: number;
  lng: number;
  index: number;
  dayNumber?: number;
  category?: string;
  durationMins?: number;
  openingHours?: string;
  color?: string;
}

export interface MapDayRoute {
  dayNumber: number;
  color: string;
  geometry?: Array<[number, number]>;
  routeSource: "osrm" | "estimated";
  distanceMeters?: number;
  stops: Array<{ lat: number; lng: number }>;
}

interface RoamioMapProps {
  center: { lat: number; lng: number };
  markers?: MapStopMarker[];
  dayRoutes?: MapDayRoute[];
  selectedId?: string | null;
  onSelectMarker?: (id: string) => void;
  zoom?: number;
  showRoute?: boolean;
  showLegend?: boolean;
  className?: string;
}

export function RoamioMap({
  center,
  markers = [],
  dayRoutes,
  selectedId,
  onSelectMarker,
  zoom = 13,
  showRoute = true,
  showLegend = true,
  className,
}: RoamioMapProps) {
  const mapRef = React.useRef<MapRef | null>(null);
  const [mapStyle, setMapStyle] = React.useState(PRIMARY_STYLE);
  const [popupId, setPopupId] = React.useState<string | null>(null);
  const [closedForId, setClosedForId] = React.useState<string | null>(null);
  const [mapLoaded, setMapLoaded] = React.useState(false);
  const [webglFailed, setWebglFailed] = React.useState(() => {
    if (typeof document === "undefined") return false;
    try {
      const canvas = document.createElement("canvas");
      return !(
        canvas.getContext("webgl2") ||
        canvas.getContext("webgl") ||
        canvas.getContext("experimental-webgl")
      );
    } catch {
      return true;
    }
  });

  // Strict coordinate validation: never plot invalid or (0,0) markers
  const validMarkers = React.useMemo(
    () => markers.filter((m) => isValidCoord(m.lat, m.lng)),
    [markers]
  );
  const skippedCount = markers.length - validMarkers.length;

  const safeCenter = React.useMemo(() => {
    if (isValidCoord(center.lat, center.lng)) return center;
    if (validMarkers[0]) return { lat: validMarkers[0].lat, lng: validMarkers[0].lng };
    return { lat: 35.0116, lng: 135.7681 };
  }, [center, validMarkers]);

  // Build normalized GeoJSON route features (one per day, never linking across days)
  const routeFeatures = React.useMemo(() => {
    if (!showRoute) return [];

    if (dayRoutes && dayRoutes.length > 0) {
      return dayRoutes
        .map((dr) => {
          const validStops = dr.stops.filter((s) => isValidCoord(s.lat, s.lng));
          const validGeom =
            Array.isArray(dr.geometry) &&
            dr.geometry.length >= 2 &&
            dr.geometry.every(([lng, lat]) => isValidCoord(lat, lng))
              ? dr.geometry
              : undefined;

          if (validGeom) {
            return {
              id: `day-${dr.dayNumber}`,
              dayNumber: dr.dayNumber,
              color: dr.color,
              isEstimated: dr.routeSource !== "osrm",
              coordinates: validGeom,
              distanceMeters: dr.distanceMeters ?? 0,
            };
          }
          if (validStops.length >= 2) {
            return {
              id: `day-${dr.dayNumber}`,
              dayNumber: dr.dayNumber,
              color: dr.color,
              isEstimated: true,
              coordinates: validStops.map((s) => [s.lng, s.lat] as [number, number]),
              distanceMeters: dr.distanceMeters ?? 0,
            };
          }
          return null;
        })
        .filter((f): f is NonNullable<typeof f> => f !== null);
    }

    if (validMarkers.length >= 2) {
      return [
        {
          id: "single-route",
          dayNumber: validMarkers[0]?.dayNumber ?? 1,
          color: "#C9A96E",
          isEstimated: true,
          coordinates: validMarkers.map((m) => [m.lng, m.lat] as [number, number]),
          distanceMeters: 0,
        },
      ];
    }

    return [];
  }, [showRoute, dayRoutes, validMarkers]);

  const hasOsrmRoute = routeFeatures.some((f) => !f.isEstimated);
  const hasEstimatedRoute = routeFeatures.some((f) => f.isEstimated);
  const totalDistMeters = routeFeatures.reduce((s, f) => s + (f.distanceMeters || 0), 0);

  // Fit bounds when marker set changes (so all stops of active day or full trip are visible)
  const boundsKey = React.useMemo(
    () => validMarkers.map((m) => `${m.id}:${m.lat.toFixed(4)},${m.lng.toFixed(4)}`).join("|"),
    [validMarkers]
  );

  React.useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded || webglFailed) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (validMarkers.length >= 2) {
      let minLng = Infinity;
      let maxLng = -Infinity;
      let minLat = Infinity;
      let maxLat = -Infinity;
      for (const m of validMarkers) {
        if (m.lng < minLng) minLng = m.lng;
        if (m.lng > maxLng) maxLng = m.lng;
        if (m.lat < minLat) minLat = m.lat;
        if (m.lat > maxLat) maxLat = m.lat;
      }
      map.fitBounds(
        [
          [minLng, minLat],
          [maxLng, maxLat],
        ],
        {
          padding: { top: 56, right: 56, bottom: 72, left: 56 },
          maxZoom: 15,
          duration: reduced ? 0 : 650,
        }
      );
      return;
    }

    map.flyTo({
      center: [safeCenter.lng, safeCenter.lat],
      zoom,
      duration: reduced ? 0 : 650,
    });
  }, [boundsKey, mapLoaded, webglFailed, safeCenter.lat, safeCenter.lng, validMarkers, zoom]);

  // Focus selected marker cleanly without re-fitting entire bounds
  React.useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded || webglFailed || !selectedId) return;
    const target = validMarkers.find((m) => m.id === selectedId);
    if (!target) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    map.easeTo({
      center: [target.lng, target.lat],
      duration: reduced ? 0 : 500,
    });
  }, [selectedId, mapLoaded, webglFailed, validMarkers]);

  const effectivePopupId =
    popupId ?? (selectedId && selectedId !== closedForId ? selectedId : null);

  const activePopupMarker = effectivePopupId
    ? validMarkers.find((m) => m.id === effectivePopupId) ?? null
    : null;

  if (webglFailed) {
    return (
      <div
        role="region"
        aria-label="Route coordinate overview"
        className={cn(
          "flex h-full min-h-[320px] flex-col justify-between rounded-xl border border-[rgba(244,239,230,0.12)] bg-[#141418] p-5",
          className
        )}
      >
        <div>
          <p className="micro-label text-[#C9A96E]">
            Map Canvas · Coordinate List Fallback
          </p>
          <p className="mt-1 font-mono text-xs text-[#A8A095]">
            Center: {safeCenter.lat.toFixed(4)}, {safeCenter.lng.toFixed(4)}
          </p>
          {validMarkers.length > 0 ? (
            <ul className="mt-4 space-y-2">
              {validMarkers.map((m) => (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => onSelectMarker?.(m.id)}
                    className={cn(
                      "flex min-h-[40px] w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-xs transition-colors",
                      selectedId === m.id
                        ? "border-[#C9A96E] bg-[#C9A96E]/15 text-[#F4EFE6]"
                        : "border-[rgba(244,239,230,0.1)] bg-[#0A0A0C] text-[#A8A095]"
                    )}
                  >
                    <span className="flex items-center gap-2 font-medium text-[#F4EFE6]">
                      <span
                        className="inline-flex h-5 w-5 items-center justify-center rounded-full font-mono text-[10px] font-bold text-[#0A0A0C]"
                        style={{ backgroundColor: m.color || "#C9A96E" }}
                      >
                        {m.index}
                      </span>
                      <span>
                        {m.dayNumber ? `D${m.dayNumber} · ` : ""}
                        {m.label}
                      </span>
                    </span>
                    <span className="font-mono text-[11px]">
                      {m.lat.toFixed(3)}, {m.lng.toFixed(3)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-6 flex items-center gap-2 text-xs text-[#A8A095]">
              <MapPin className="h-4 w-4 text-[#C9A96E]" aria-hidden="true" />
              <span>Interactive map requires WebGL support in this browser.</span>
            </div>
          )}
        </div>
        <p className="mt-4 text-[11px] text-[#A8A095]">
          © OpenStreetMap contributors · OpenFreeMap
        </p>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "relative h-full min-h-[320px] w-full overflow-hidden rounded-xl border border-[rgba(244,239,230,0.12)] bg-[#0A0A0C]",
        className
      )}
    >
      <Map
        ref={mapRef}
        initialViewState={{
          latitude: safeCenter.lat,
          longitude: safeCenter.lng,
          zoom,
        }}
        mapStyle={mapStyle}
        attributionControl={false}
        onLoad={() => setMapLoaded(true)}
        onClick={() => {
          setPopupId(null);
          setClosedForId(selectedId ?? null);
        }}
        onError={() => {
          if (mapStyle !== FALLBACK_STYLE) {
            setMapStyle(FALLBACK_STYLE);
          } else {
            setWebglFailed(true);
          }
        }}
        style={{ width: "100%", height: "100%" }}
      >
        <NavigationControl position="top-right" showCompass={false} />
        <AttributionControl position="bottom-right" compact={true} />

        {/* Day-specific route lines: solid for OSRM verified road/foot paths, dashed for estimated */}
        {routeFeatures.map((rf) => (
          <Source
            key={rf.id}
            id={`roamio-route-${rf.id}`}
            type="geojson"
            data={{
              type: "Feature",
              properties: {},
              geometry: {
                type: "LineString",
                coordinates: rf.coordinates,
              },
            }}
          >
            <Layer
              id={`roamio-route-layer-${rf.id}`}
              type="line"
              layout={{
                "line-join": "round",
                "line-cap": "round",
              }}
              paint={{
                "line-color": rf.color,
                "line-width": rf.isEstimated ? 2.5 : 3.5,
                "line-opacity": rf.isEstimated ? 0.78 : 0.92,
                ...(rf.isEstimated ? { "line-dasharray": [2, 2] } : {}),
              }}
            />
          </Source>
        ))}

        {/* Numbered stop markers matching itinerary order */}
        {validMarkers.map((marker) => {
          const isSelected = marker.id === selectedId || marker.id === effectivePopupId;
          const markerColor = marker.color || "#C9A96E";
          return (
            <Marker
              key={marker.id}
              latitude={marker.lat}
              longitude={marker.lng}
              anchor="center"
              style={{ zIndex: isSelected ? 20 : 10 }}
            >
              <button
                type="button"
                aria-label={`${marker.dayNumber ? `Day ${marker.dayNumber}, ` : ""}Stop ${marker.index}: ${marker.label}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setPopupId(marker.id);
                  onSelectMarker?.(marker.id);
                }}
                style={{ backgroundColor: markerColor }}
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-full border-2 font-mono text-xs font-bold text-[#0A0A0C] shadow-lg transition-transform focus-visible:outline-2 focus-visible:outline-[#F4EFE6]",
                  isSelected
                    ? "scale-125 border-[#F4EFE6] ring-4 ring-[#F4EFE6]/30"
                    : "border-[#0A0A0C] hover:scale-110"
                )}
              >
                {marker.index}
              </button>
            </Marker>
          );
        })}

        {/* Marker detail popup */}
        {activePopupMarker ? (
          <Popup
            latitude={activePopupMarker.lat}
            longitude={activePopupMarker.lng}
            anchor="bottom"
            offset={20}
            closeButton={false}
            onClose={() => {
              setPopupId(null);
              setClosedForId(selectedId ?? null);
            }}
            className="roamio-map-popup"
          >
            <div className="min-w-[180px] max-w-[230px] rounded-lg border border-[rgba(244,239,230,0.16)] bg-[#141418] p-2.5 text-[#F4EFE6] shadow-xl">
              <div className="flex items-center gap-1.5">
                <span
                  className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full font-mono text-[9px] font-bold text-[#0A0A0C]"
                  style={{ backgroundColor: activePopupMarker.color || "#C9A96E" }}
                >
                  {activePopupMarker.index}
                </span>
                <span className="micro-label text-[9px] text-[#C9A96E]">
                  {activePopupMarker.dayNumber ? `Day ${activePopupMarker.dayNumber} · ` : ""}
                  {activePopupMarker.category || "stop"}
                </span>
              </div>
              <p className="mt-1 font-display text-sm font-medium leading-snug text-[#F4EFE6]">
                {activePopupMarker.label}
              </p>
              {activePopupMarker.durationMins ? (
                <p className="mt-0.5 font-mono text-[10px] text-[#A8A095]">
                  ~{activePopupMarker.durationMins}m est.
                  {activePopupMarker.openingHours
                    ? ` · ${activePopupMarker.openingHours.slice(0, 32)}`
                    : ""}
                </p>
              ) : null}
            </div>
          </Popup>
        ) : null}
      </Map>

      {/* Compact editorial map legend */}
      {showLegend && (routeFeatures.length > 0 || skippedCount > 0) ? (
        <div className="pointer-events-none absolute bottom-2 left-2 z-20 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-[rgba(244,239,230,0.14)] bg-[#0A0A0C]/85 px-2.5 py-1.5 text-[10px] text-[#F4EFE6]/90 backdrop-blur-md">
          {routeFeatures.length > 1 ? (
            <div className="flex flex-wrap items-center gap-2">
              {routeFeatures.map((rf) => (
                <span key={rf.id} className="inline-flex items-center gap-1 font-mono">
                  <span
                    className="inline-block h-2 w-2 rounded-full"
                    style={{ backgroundColor: rf.color }}
                  />
                  D{rf.dayNumber}
                </span>
              ))}
            </div>
          ) : null}
          {hasOsrmRoute ? (
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-4 rounded bg-[#C9A96E]" />
              <span>OSRM Route</span>
            </span>
          ) : null}
          {hasEstimatedRoute ? (
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-0 w-4 border-t-2 border-dashed border-[#C9A96E]/80" />
              <span>Est. line</span>
            </span>
          ) : null}
          {totalDistMeters > 0 ? (
            <span className="font-mono text-[#A8A095]">
              {(totalDistMeters / 1000).toFixed(1)} km
              {hasEstimatedRoute && !hasOsrmRoute ? " (est.)" : ""}
            </span>
          ) : null}
          {skippedCount > 0 ? (
            <span className="font-mono text-amber-300">
              {skippedCount} invalid coord skipped
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
