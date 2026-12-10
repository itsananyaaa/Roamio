"use client";

import * as React from "react";
import * as echarts from "echarts";
import { feature } from "topojson-client";
import type { Topology } from "topojson-specification";
import countriesAtlas from "world-atlas/countries-110m.json";
import airportsData from "@/data/airports.json";
import routesData from "@/data/routes.json";

export interface AirportRecord {
  iata: string;
  name: string;
  city: string;
  country: string;
  lat: number;
  lng: number;
}

interface FlightGlobeProps {
  selectedFrom: string;
  selectedTo: string;
  onSelectAirport?: (iata: string) => void;
  force2D?: boolean;
}

let mapRegistered = false;
function ensureWorldMapRegistered() {
  if (mapRegistered) return;
  const topo = countriesAtlas as unknown as Topology;
  const geo = feature(
    topo,
    topo.objects.countries as Parameters<typeof feature>[1]
  );
  echarts.registerMap("world", geo as unknown as Parameters<typeof echarts.registerMap>[1]);
  mapRegistered = true;
}

function detectWebGL(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      canvas.getContext("webgl2") ||
        canvas.getContext("webgl") ||
        canvas.getContext("experimental-webgl")
    );
  } catch {
    return false;
  }
}

export function FlightGlobe({
  selectedFrom,
  selectedTo,
  onSelectAirport,
  force2D = false,
}: FlightGlobeProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const [mode, setMode] = React.useState<"3d" | "2d">("3d");

  React.useEffect(() => {
    let disposed = false;
    let chart: echarts.ECharts | null = null;
    let baseTextureChart: echarts.ECharts | null = null;

    async function init() {
      const el = containerRef.current;
      if (!el) return;

      ensureWorldMapRegistered();
      const canUseWebGL = !force2D && detectWebGL();
      const airportMap = new Map<string, AirportRecord>(
        airportsData.map((a) => [a.iata, a])
      );

      const routeCoords = routesData
        .map((r) => {
          const from = airportMap.get(r.from);
          const to = airportMap.get(r.to);
          if (!from || !to) return null;
          const isHighlighted =
            (r.from === selectedFrom && r.to === selectedTo) ||
            (r.from === selectedTo && r.to === selectedFrom) ||
            r.from === selectedFrom ||
            r.to === selectedTo;
          return {
            coords: [
              [from.lng, from.lat],
              [to.lng, to.lat],
            ],
            fromName: from.iata,
            toName: to.iata,
            highlighted: isHighlighted,
          };
        })
        .filter((r): r is NonNullable<typeof r> => r !== null);

      const airportPoints = airportsData.map((a) => {
        const isEndpoint = a.iata === selectedFrom || a.iata === selectedTo;
        return {
          name: `${a.iata} · ${a.city}`,
          iata: a.iata,
          value: [a.lng, a.lat, isEndpoint ? 30 : 8],
          itemStyle: {
            color: isEndpoint ? "#F4EFE6" : "#C9A96E",
          },
          symbolSize: isEndpoint ? 12 : 6,
        };
      });

      const reducedMotion =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      if (canUseWebGL) {
        try {
          await import("echarts-gl");
          if (disposed) return;

          // Render offscreen world texture on canvas so globe works 100% offline
          const textureCanvas = document.createElement("canvas");
          textureCanvas.width = 2048;
          textureCanvas.height = 1024;
          baseTextureChart = echarts.init(textureCanvas);
          baseTextureChart.setOption({
            backgroundColor: "#0c0d11",
            geo: {
              map: "world",
              left: 0,
              top: 0,
              right: 0,
              bottom: 0,
              itemStyle: {
                areaColor: "#1b1c22",
                borderColor: "rgba(201, 169, 110, 0.28)",
                borderWidth: 0.6,
              },
            },
          });

          chart = echarts.init(el);
          setMode("3d");
          chart.setOption({
            backgroundColor: "#0A0A0C",
            tooltip: {
              trigger: "item",
              backgroundColor: "#141418",
              borderColor: "rgba(244,239,230,0.16)",
              textStyle: { color: "#F4EFE6", fontSize: 12 },
            },
            globe: {
              baseTexture: baseTextureChart,
              shading: "color",
              atmosphere: {
                show: true,
                color: "#22242c",
              },
              viewControl: {
                autoRotate: !reducedMotion,
                autoRotateSpeed: 3.5,
                distance: 195,
              },
            },
            series: [
              {
                type: "lines3D",
                coordinateSystem: "globe",
                blendMode: "lighter",
                effect: {
                  show: !reducedMotion,
                  trailWidth: 2,
                  trailLength: 0.25,
                  trailOpacity: 0.9,
                  trailColor: "#C9A96E",
                },
                lineStyle: {
                  width: 1,
                  color: "#C9A96E",
                  opacity: 0.22,
                },
                data: routeCoords.map((r) => ({
                  coords: r.coords,
                  lineStyle: {
                    width: r.highlighted ? 2.4 : 0.9,
                    opacity: r.highlighted ? 0.85 : 0.16,
                    color: r.highlighted ? "#F4EFE6" : "#C9A96E",
                  },
                })),
              },
              {
                type: "scatter3D",
                coordinateSystem: "globe",
                blendMode: "lighter",
                symbolSize: 7,
                itemStyle: {
                  color: "#C9A96E",
                  opacity: 0.92,
                },
                data: airportPoints,
              },
            ],
          });

          chart.on("click", (params: { data?: unknown }) => {
            const d = params.data as { iata?: string } | undefined;
            if (d?.iata) onSelectAirport?.(d.iata);
          });

          const onResize = () => chart?.resize();
          window.addEventListener("resize", onResize);
          return () => window.removeEventListener("resize", onResize);
        } catch {
          // Fall through to 2D ECharts geo fallback
          if (chart) {
            chart.dispose();
            chart = null;
          }
        }
      }

      // 2D ECharts geo fallback when WebGL is unavailable or disabled
      if (disposed) return;
      setMode("2d");
      chart = echarts.init(el);
      chart.setOption({
        backgroundColor: "#0A0A0C",
        tooltip: {
          trigger: "item",
          backgroundColor: "#141418",
          borderColor: "rgba(244,239,230,0.16)",
          textStyle: { color: "#F4EFE6", fontSize: 12 },
        },
        geo: {
          map: "world",
          roam: true,
          itemStyle: {
            areaColor: "#181920",
            borderColor: "rgba(201, 169, 110, 0.24)",
            borderWidth: 0.7,
          },
          emphasis: {
            itemStyle: {
              areaColor: "#23252f",
            },
            label: { show: false },
          },
        },
        series: [
          {
            type: "lines",
            coordinateSystem: "geo",
            zlevel: 1,
            effect: {
              show: !reducedMotion,
              period: 5,
              trailLength: 0.2,
              symbolSize: 3,
              color: "#F4EFE6",
            },
            lineStyle: {
              curveness: 0.2,
              width: 1,
              color: "#C9A96E",
              opacity: 0.25,
            },
            data: routeCoords.map((r) => ({
              coords: r.coords,
              lineStyle: {
                width: r.highlighted ? 2.2 : 0.8,
                opacity: r.highlighted ? 0.85 : 0.16,
                color: r.highlighted ? "#F4EFE6" : "#C9A96E",
              },
            })),
          },
          {
            type: "scatter",
            coordinateSystem: "geo",
            zlevel: 2,
            data: airportPoints,
          },
        ],
      });

      chart.on("click", (params: { data?: unknown }) => {
        const d = params.data as { iata?: string } | undefined;
        if (d?.iata) onSelectAirport?.(d.iata);
      });

      const onResize = () => chart?.resize();
      window.addEventListener("resize", onResize);
      return () => window.removeEventListener("resize", onResize);
    }

    const cleanupPromise = init();
    return () => {
      disposed = true;
      cleanupPromise.then((fn) => fn?.()).catch(() => undefined);
      chart?.dispose();
      baseTextureChart?.dispose();
    };
  }, [selectedFrom, selectedTo, onSelectAirport, force2D]);

  return (
    <div className="relative h-[500px] w-full overflow-hidden rounded-2xl border border-[rgba(244,239,230,0.12)] bg-[#0A0A0C]">
      <div
        ref={containerRef}
        role="img"
        aria-label={`Global airport connectivity map showing routes between ${selectedFrom} and ${selectedTo}`}
        className="h-full w-full"
      />
      <div className="pointer-events-none absolute left-4 top-4 rounded-full border border-[rgba(244,239,230,0.16)] bg-[#141418]/85 px-3 py-1 font-mono text-[11px] text-[#C9A96E]">
        {mode === "3d" ? "WebGL 3D Globe (geo3D / lines3D)" : "2D Geo Fallback"}
      </div>
    </div>
  );
}
