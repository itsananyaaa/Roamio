"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { ArrowUpRight, Plane, Info } from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { ProvenanceBadge } from "@/components/ui/ProvenanceBadge";
import { Skeleton } from "@/components/ui/skeleton";
import airportsData from "@/data/airports.json";
import routesData from "@/data/routes.json";

const DynamicFlightGlobe = dynamic(
  () =>
    import("@/components/flights/FlightGlobe").then((m) => m.FlightGlobe),
  {
    ssr: false,
    loading: () => <Skeleton className="h-[500px] w-full rounded-2xl" />,
  }
);

export default function FlightsPage() {
  const [fromIata, setFromIata] = React.useState("JFK");
  const [toIata, setToIata] = React.useState("KIX");
  const [departureDate, setDepartureDate] = React.useState("2026-12-20");

  const fromAirport = airportsData.find((a) => a.iata === fromIata);
  const toAirport = airportsData.find((a) => a.iata === toIata);

  const directExists = routesData.some(
    (r) =>
      (r.from === fromIata && r.to === toIata) ||
      (r.from === toIata && r.to === fromIata)
  );

  const googleFlightsUrl = `https://www.google.com/travel/flights?q=${encodeURIComponent(
    `Flights from ${fromIata} to ${toIata} on ${departureDate}`
  )}`;

  const skyscannerDate = departureDate.replaceAll("-", "").slice(2);
  const skyscannerUrl = `https://www.skyscanner.com/transport/flights/${fromIata.toLowerCase()}/${toIata.toLowerCase()}/${skyscannerDate}/`;

  return (
    <PageShell>
      <div className="mx-auto max-w-7xl px-4 pt-32 pb-24 sm:px-6 lg:px-10 space-y-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="micro-label text-[#C9A96E]">
              Global Airport Connectivity
            </p>
            <h1 className="mt-2 font-display text-4xl font-normal text-[#F4EFE6] sm:text-6xl">
              Route <span className="italic">Atlas</span>
            </h1>
          </div>
          <ProvenanceBadge
            provenance="offline-seed"
            label="OpenFlights / OurAirports Dataset"
          />
        </div>

        {/* Persistent Static-Dataset Disclaimer Badge */}
        <div
          role="note"
          className="flex items-start gap-3 rounded-xl border border-[#C9A96E]/35 bg-[#141418] p-4 text-sm text-[#F4EFE6]"
        >
          <Info
            className="mt-0.5 h-5 w-5 shrink-0 text-[#C9A96E]"
            aria-hidden="true"
          />
          <p>
            Visualizing global airport connectivity (static route dataset). Live
            fares and booking require an external airline/OTA search.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Interactive 3D Globe / 2D Fallback */}
          <div className="lg:col-span-8">
            <DynamicFlightGlobe
              selectedFrom={fromIata}
              selectedTo={toIata}
              onSelectAirport={(iata) => setToIata(iata)}
            />
          </div>

          {/* Route Selector & External Deep Links (No fabricated fares!) */}
          <div className="lg:col-span-4 space-y-5 rounded-2xl border border-[rgba(244,239,230,0.12)] bg-[#141418] p-6">
            <div className="flex items-center gap-2 text-[#C9A96E]">
              <Plane className="h-4 w-4" aria-hidden="true" />
              <p className="micro-label">Corridor Lookup</p>
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="flight-from"
                  className="micro-label block text-[#A8A095]"
                >
                  Origin Hub
                </label>
                <select
                  id="flight-from"
                  value={fromIata}
                  onChange={(e) => setFromIata(e.target.value)}
                  className="min-h-[44px] w-full rounded-md border border-[rgba(244,239,230,0.16)] bg-[#0A0A0C] px-3 text-sm text-[#F4EFE6]"
                >
                  {airportsData.map((a) => (
                    <option key={a.iata} value={a.iata}>
                      {a.iata} — {a.city}, {a.country}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="flight-to"
                  className="micro-label block text-[#A8A095]"
                >
                  Destination Hub
                </label>
                <select
                  id="flight-to"
                  value={toIata}
                  onChange={(e) => setToIata(e.target.value)}
                  className="min-h-[44px] w-full rounded-md border border-[rgba(244,239,230,0.16)] bg-[#0A0A0C] px-3 text-sm text-[#F4EFE6]"
                >
                  {airportsData.map((a) => (
                    <option key={a.iata} value={a.iata}>
                      {a.iata} — {a.city}, {a.country}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="flight-date"
                  className="micro-label block text-[#A8A095]"
                >
                  Target Departure Date
                </label>
                <input
                  id="flight-date"
                  type="date"
                  value={departureDate}
                  onChange={(e) => setDepartureDate(e.target.value)}
                  className="min-h-[44px] w-full rounded-md border border-[rgba(244,239,230,0.16)] bg-[#0A0A0C] px-3 font-mono text-sm text-[#F4EFE6]"
                />
              </div>
            </div>

            <div className="rounded-xl border border-[rgba(244,239,230,0.1)] bg-[#0A0A0C] p-4 space-y-1.5">
              <p className="font-mono text-xs text-[#C9A96E]">
                {fromAirport?.iata} → {toAirport?.iata}
              </p>
              <p className="text-sm text-[#F4EFE6]">
                {fromAirport?.city} to {toAirport?.city}
              </p>
              <p className="text-xs text-[#A8A095]">
                {directExists
                  ? "Direct corridor present in static dataset."
                  : "Connecting itinerary via major hub (no direct corridor in bundled subset)."}
              </p>
            </div>

            <div className="space-y-2.5 pt-2">
              <p className="micro-label text-[#A8A095]">
                Search Live Schedules &amp; Fares
              </p>
              <a
                href={googleFlightsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="micro-label flex min-h-[44px] w-full items-center justify-between rounded-md bg-[#C9A96E] px-4 font-semibold text-[#0A0A0C] transition-colors hover:bg-[#d7ba84]"
              >
                <span>Open Google Flights</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </a>
              <a
                href={skyscannerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="micro-label flex min-h-[44px] w-full items-center justify-between rounded-md border border-[rgba(244,239,230,0.2)] px-4 text-[#F4EFE6] transition-colors hover:border-[#C9A96E]"
              >
                <span>Open Skyscanner</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </PageShell>
  );
}
