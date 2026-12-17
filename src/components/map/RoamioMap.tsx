"use client";

import * as React from "react";
import { setWorkerUrl } from "maplibre-gl";
import Map, {
  AttributionControl,
  Layer,
  Marker,
  NavigationControl,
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

export interface MapStopMarker {
  id: string;
  label: string;
  lat: number;
  lng: number;
  index: number;
  category?: string;
}

interface RoamioMapProps {
  center: { lat: number; lng: number };
  markers?: MapStopMarker[];
  selectedId?: string | null;
  onSelectMarker?: (id: string) => void;
  zoom?: number;
  showRoute?: boolean;
  className?: string;
}

export function RoamioMap({
  center,
  markers = [],
  selectedId,
  onSelectMarker,
  zoom = 13,
  showRoute = true,
  className,
}: RoamioMapProps) {
  const mapRef = React.useRef<MapRef | null>(null);
  const [mapStyle, setMapStyle] = React.useState(PRIMARY_STYLE);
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

  React.useEffect(() => {
    const map = mapRef.current;
    if (!map || webglFailed) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const target = selectedId
      ? markers.find((m) => m.id === selectedId)
      : undefined;

    const lng = target ? target.lng : center.lng;
    const lat = target ? target.lat : center.lat;

    map.flyTo({
      center: [lng, lat],
      zoom: target ? Math.max(zoom, 14) : zoom,
      duration: reduced ? 0 : 750,
    });
  }, [center.lat, center.lng, selectedId, markers, zoom, webglFailed]);

  const routeGeoJson = React.useMemo(() => {
    if (!showRoute || markers.length < 2) return null;
    return {
      type: "Feature" as const,
      properties: {},
      geometry: {
        type: "LineString" as const,
        coordinates: markers.map((m) => [m.lng, m.lat]),
      },
    };
  }, [markers, showRoute]);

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
            Center: {center.lat.toFixed(4)}, {center.lng.toFixed(4)}
          </p>
          {markers.length > 0 ? (
            <ul className="mt-4 space-y-2">
              {markers.map((m) => (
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
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#C9A96E] font-mono text-[10px] font-bold text-[#0A0A0C]">
                        {m.index}
                      </span>
                      <span>{m.label}</span>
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
          latitude: center.lat,
          longitude: center.lng,
          zoom,
        }}
        mapStyle={mapStyle}
        attributionControl={false}
        onError={() => {
          if (mapStyle !== FALLBACK_STYLE) {
            setMapStyle(FALLBACK_STYLE);
          } else {
            setWebglFailed(true);
          }
        }}
        style={{ width: "100%", height: "100%" }}
      >
        <NavigationControl position="top-right" />
        <AttributionControl position="bottom-right" compact={false} />

        {routeGeoJson ? (
          <Source id="roamio-route-line" type="geojson" data={routeGeoJson}>
            <Layer
              id="roamio-route-layer"
              type="line"
              paint={{
                "line-color": "#C9A96E",
                "line-width": 2.5,
                "line-dasharray": [2, 1.5],
                "line-opacity": 0.88,
              }}
            />
          </Source>
        ) : null}

        {markers.map((marker) => {
          const isSelected = marker.id === selectedId;
          return (
            <Marker
              key={marker.id}
              latitude={marker.lat}
              longitude={marker.lng}
              anchor="center"
            >
              <button
                type="button"
                aria-label={`Stop ${marker.index}: ${marker.label}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectMarker?.(marker.id);
                }}
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-full border-2 font-mono text-xs font-bold shadow-lg transition-transform focus-visible:outline-2 focus-visible:outline-[#F4EFE6]",
                  isSelected
                    ? "scale-125 border-[#F4EFE6] bg-[#C9A96E] text-[#0A0A0C] ring-4 ring-[#C9A96E]/35"
                    : "border-[#0A0A0C] bg-[#C9A96E] text-[#0A0A0C] hover:scale-110"
                )}
              >
                {marker.index}
              </button>
            </Marker>
          );
        })}
      </Map>
    </div>
  );
}
