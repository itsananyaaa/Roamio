import Link from "next/link";

export function Footer() {
  return (
    <footer className="no-print border-t border-[rgba(244,239,230,0.12)] bg-[#0A0A0C] text-[#A8A095]">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-10">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          <div className="md:col-span-4 space-y-3">
            <Link
              href="/"
              className="inline-block font-display text-3xl italic font-medium text-[#F4EFE6]"
            >
              Roamio
            </Link>
            <p className="max-w-xs text-sm leading-relaxed text-[#A8A095]">
              Explore more. Plan less. Roam further. Intelligent,
              location-aware itineraries built exclusively on open geospatial
              and cultural data.
            </p>
          </div>

          <div className="md:col-span-2 space-y-2.5">
            <p className="micro-label text-[#C9A96E]">Journals</p>
            <ul className="space-y-1.5 text-sm">
              <li>
                <Link href="/" className="hover:text-[#F4EFE6] transition-colors">
                  Discover
                </Link>
              </li>
              <li>
                <Link
                  href="/explore"
                  className="hover:text-[#F4EFE6] transition-colors"
                >
                  Explore Destinations
                </Link>
              </li>
              <li>
                <Link
                  href="/destinations/kyoto"
                  className="hover:text-[#F4EFE6] transition-colors"
                >
                  Kyoto Field Notes
                </Link>
              </li>
              <li>
                <Link
                  href="/destinations/lisbon"
                  className="hover:text-[#F4EFE6] transition-colors"
                >
                  Lisbon Field Notes
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-2.5">
            <p className="micro-label text-[#C9A96E]">Workspaces</p>
            <ul className="space-y-1.5 text-sm">
              <li>
                <Link
                  href="/planner"
                  className="hover:text-[#F4EFE6] transition-colors"
                >
                  Trip Planner
                </Link>
              </li>
              <li>
                <Link
                  href="/nearby"
                  className="hover:text-[#F4EFE6] transition-colors"
                >
                  Spontaneous Nearby
                </Link>
              </li>
              <li>
                <Link
                  href="/flights"
                  className="hover:text-[#F4EFE6] transition-colors"
                >
                  Route Globe
                </Link>
              </li>
              <li>
                <Link
                  href="/saved"
                  className="hover:text-[#F4EFE6] transition-colors"
                >
                  Saved Trips
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4 space-y-2.5">
            <p className="micro-label text-[#C9A96E]">
              Open Data &amp; Attribution
            </p>
            <p className="text-xs leading-relaxed text-[#A8A095]">
              Map data ©{" "}
              <a
                href="https://www.openstreetmap.org/copyright"
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-[rgba(244,239,230,0.3)] hover:text-[#F4EFE6]"
              >
                OpenStreetMap contributors
              </a>{" "}
              (ODbL) · Vector tiles via OpenFreeMap &amp; OpenMapTiles · Routing
              by OSRM · Weather by{" "}
              <a
                href="https://open-meteo.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-[rgba(244,239,230,0.3)] hover:text-[#F4EFE6]"
              >
                Open-Meteo
              </a>{" "}
              (CC BY 4.0) · Context via Wikidata &amp; Wikipedia · Airport
              network via OpenFlights / OurAirports · Imagery via Unsplash,
              Pexels &amp; Wikimedia Commons contributors.
            </p>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-[rgba(244,239,230,0.1)] pt-6 text-xs text-[#A8A095] sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 Roamio. Crafted for unhurried exploration.</p>
          <p className="font-mono text-[11px]">
            VERIFIED · ESTIMATED · CACHED — TRANSPARENT PROVENANCE
          </p>
        </div>
      </div>
    </footer>
  );
}
