# Roamio
 
**Explore more. Plan less. Roam further.**
   
Roamio is an editorial, location-aware global travel planning and spontaneous exploration application built on free-tier and open-source geospatial, weather, routing, and cultural data. It helps travelers discover destinations, generate realistic multi-day itineraries, explore nearby points of interest, and organize trips without fabricating opening hours, live fares, or availability.
   
---  

## Key Features  

- **Editorial Destination Discovery (`/`)**: Split hero, polaroid fans, scrapbook collages, keyboard-accessible flip cards, and curated destination highlights. 
- **Global Destination Exploration (`/explore`, `/destinations/[slug]`)**: Search destinations via Photon/Nominatim with cultural context from Wikipedia and Wikidata, budget-tier estimates, and weather forecasts.
- **4-Step Deterministic Itinerary Planner (`/planner`)**: Generates structured multi-day itineraries using POI scoring, `k-means++` clustering, Nearest Neighbor + 2-opt route ordering, and `opening_hours`-aware scheduling.
- **Interactive Itinerary Workspace (`/trips/[id]`)**: Reorder stops via drag-and-drop (`@dnd-kit`), swap alternatives, regenerate individual days, visualize routes on a MapLibre GL map, and export itineraries (JSON, Markdown, printable HTML/PDF).
- **Nearby Spontaneous Exploration (`/nearby`)**: Opt-in geolocation (never requested on page load) with manual city fallback and weather-aware mini-itineraries.
- **Flight Connectivity Globe (`/flights`)**: Interactive ECharts GL 3D globe with automatic 2D fallback using static OpenFlights/OurAirports-derived datasets and deep links to Google Flights/Skyscanner.
- **Saved Trips & Authentication (`/saved`, `/profile`, `/login`)**: Supabase Auth with SSR session cookies, saved trips/places persistence, feedback-weighted scoring adjustments, and cascading account deletion.

---

## Product Preview

> Screenshots can be added under `docs/screenshots/` once captured from the production deployment. Bundled editorial photography is stored in `public/images/editorial/`.

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | Next.js 16.5.1 (App Router, Turbopack), React 19, TypeScript 5, Tailwind CSS v4, Motion, Radix UI, Lucide Icons, `@dnd-kit` |
| **Backend** | Next.js Route Handlers (15 API routes + `/auth/callback`), Zod `.strict()` validation, token-bucket rate limiting, `sanitize-html` |
| **Database & Auth** | Supabase PostgreSQL + PostGIS, Supabase Auth (`@supabase/ssr`), Row-Level Security (RLS) |
| **Geospatial & Maps** | MapLibre GL (`react-map-gl`), Photon, Nominatim, Overpass API, `opening_hours`, OSRM + haversine fallback, OpenFreeMap / CartoDB Dark Matter |
| **Data & Media** | Open-Meteo, Wikipedia REST API, Wikidata, Unsplash, Pexels, Wikimedia Commons, ECharts GL, `topojson-client`, `world-atlas` |
| **Testing & Quality** | Vitest, Playwright (Chromium), ESLint, TypeScript (`tsc --noEmit`), Gitleaks |

---

## Architecture

```mermaid
flowchart LR
  Browser["Next.js App Router UI\n(Discover, Explore, Planner, Trips, Nearby, Flights)"] -->|"Validated JSON"| API["Next.js Route Handlers\n(Zod .strict() + Token-Bucket Rate Limit)"]
  API -->|"getOrFetch + Stale Fallback"| Cache["Supabase PostgreSQL + PostGIS\n(api_cache service_role + RLS User Tables)"]
  API --> Geo["Photon & Nominatim"]
  API --> POIs["Overpass API + opening_hours"]
  API --> Routing["OSRM Demo + Haversine Fallback"]
  API --> Weather["Open-Meteo (<=16d Forecast)"]
  API --> Wiki["Wikipedia REST & Wikidata"]
  API --> Images["Unsplash -> Pexels -> Wikimedia Commons -> Local Seed"]
  API --> Engine["Deterministic Engine\n(Scoring, k-means++, NN + 2-opt)"]
```

Roamio's planning engine is **deterministic** (not a trained ML model or LLM chatbot). When optional external keys or Supabase credentials are omitted, the app degrades gracefully into guest mode using `sessionStorage` drafts, curated seed POIs, and bundled editorial imagery.

---

## Data Provenance Policy

Roamio never fabricates opening hours, live fares, or availability. Every datum carries an explicit provenance badge in both API metadata and UI:

- **`verified`**: Sourced directly from OpenStreetMap (Overpass / Photon / Nominatim), Wikidata / Wikipedia, OSRM, or Open-Meteo.
- **`estimated`**: Heuristic calculation (budget-tier daily ranges, estimated stop durations, haversine travel times on OSRM fallback/transit mode, or seasonal notices beyond the 16-day forecast horizon).
- **`cached`**: Served from Roamio's `api_cache` table (including stale-on-error fallback).
- **`offline-seed`**: Served from bundled seed JSON or local editorial assets when upstream services or optional API keys are unavailable.

---

## Getting Started

```bash
git clone https://github.com/itsananyaaa/Roamio.git
cd Roamio
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Without Supabase or image API keys in `.env.local`, Roamio runs in guest mode.

---

## Environment Variables

| Variable | Purpose | Requirement | Exposure |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL for browser/server clients | Required for auth & DB | Public |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key (access gated by RLS) | Required for auth & DB | Public |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-side `api_cache` and cascading account deletion | Required for full DB features | **Server-only** (never prefix with `NEXT_PUBLIC_`) |
| `NEXT_PUBLIC_SITE_URL` | Canonical origin for strict `/api/*` CORS and OAuth redirects | Recommended in production | Public |
| `UNSPLASH_ACCESS_KEY` | Primary destination photography provider | Optional | **Server-only** |
| `PEXELS_API_KEY` | Secondary photography fallback | Optional | **Server-only** |

---

## Supabase Setup

1. Create a free-tier project at [supabase.com](https://supabase.com).
2. Apply `supabase/migrations/0001_init.sql` (and optionally `supabase/seed.sql`) via Supabase CLI (`npx supabase link --project-ref <REF> && npx supabase db push`) or the SQL Editor.
3. Confirm `postgis` and `pgcrypto` extensions are enabled and RLS is active on all 7 tables (`profiles`, `trips`, `itinerary_days`, `itinerary_items`, `saved_places`, `user_feedback`, `api_cache`).
4. In **Authentication → URL Configuration**, set **Site URL** to your production Vercel URL and add `<SITE_URL>/auth/callback` to **Redirect URLs**. Keep email confirmation enabled.
5. Verify RLS with live credentials exported:
   ```bash
   node scripts/verify-rls.mjs
   ```
   Without env vars set, `verify-rls.mjs` runs static SQL verification only and skips the live cross-user DB test.

See [docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md) for full details.

---

## API Integrations & Attribution

| Service | Purpose | Attribution / Licence |
| --- | --- | --- |
| OpenStreetMap (Photon / Nominatim / Overpass) | Geocoding, reverse geocoding, POIs, `opening_hours` | © OpenStreetMap contributors (ODbL) |
| OpenFreeMap / OpenMapTiles / CartoDB Dark Matter | Vector map tiles & fallback basemap | OpenFreeMap / © CARTO / © OpenStreetMap contributors |
| Open-Meteo | Daily weather forecasts (up to 16 days) | [Open-Meteo](https://open-meteo.com/) (CC BY 4.0) |
| Wikipedia REST & Wikidata | Cultural summaries and popularity signals | CC BY-SA / CC0 |
| OSRM | Driving/walking route geometry & travel times | Public OSRM demo server (with haversine fallback) |
| Unsplash / Pexels / Wikimedia Commons | Destination photography (with photographer credit & source link) | Respective contributor/platform licences |
| OpenFlights / OurAirports subset | Static airport & route dataset (`src/data/`) | Bundled static dataset (no live fares/schedules) |

---

## Testing & Quality Gates

```bash
npm run lint        # ESLint (includes server-only admin import guard)
npm run typecheck   # TypeScript strict check (tsc --noEmit)
npm test            # Vitest unit tests (16 tests across engine, schemas, services)
npm run build       # Next.js production build (Turbopack)
npm run test:e2e    # Playwright E2E tests (Chromium, 6 tests)
```

Unit tests (`tests/services.test.ts`) mock `fetch`, and Playwright E2E tests (`tests/e2e/roamio.spec.ts`) mock external APIs via `page.route` for deterministic execution. Live upstream API checks and live cross-user Supabase RLS tests require real network/credentials and are tracked separately in [docs/VERIFICATION.md](docs/VERIFICATION.md).

---

## Deployment (Vercel)

1. Import `https://github.com/itsananyaaa/Roamio.git` in Vercel (Hobby Free plan).
2. Keep the default Next.js build settings (`npm run build`, production branch `main`).
3. Add environment variables from `.env.example` in Vercel Project Settings (never expose server-only secrets with `NEXT_PUBLIC_`).
4. Set `NEXT_PUBLIC_SITE_URL` to your deployed production URL (with `VERCEL_PROJECT_PRODUCTION_URL` configured as a CORS fallback in `next.config.ts`).
5. Configure Supabase Auth URLs to match the deployed URL and verify live endpoints, maps, auth, and trip persistence.

---

## Security Controls

- **Row-Level Security (RLS)**: Enabled across all 7 tables; `api_cache` is locked exclusively to `service_role`.
- **Server-Only Secret Isolation**: `server-only` guards and ESLint `no-restricted-imports` prevent importing `@/lib/supabase/admin` into client components or pages.
- **Strict Validation & Sanitization**: `.strict()` Zod schemas validate API inputs (including UUID checks on trip IDs); external HTML is sanitized with `sanitize-html`; HTML exports escape all dynamic fields; download filenames are sanitized.
- **Auth & Redirect Protection**: `/auth/callback` blocks protocol-relative, backslash, and control-character open redirects. API routes log internal errors server-side instead of returning raw database error messages.
- **HTTP Security Headers**: `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy: geolocation=(self), camera=(), microphone=()`, production `HSTS`, and restricted `/api/*` CORS.
- **Rate Limiting & Account Deletion**: Token-bucket rate limiting on `/api/planner/*`, `/api/nearby`, `/api/geocode`, `/api/reverse`, and `/api/weather` (`429` + `Retry-After`), plus cascading account deletion via `/api/account/delete`. *(In-memory rate limiting is per serverless instance; for globally distributed rate limiting, pair with an external store.)*
- **Note**: These are engineering controls, not a formal third-party GDPR/CCPA compliance certification.

---

## Known Limitations

- **Static Flight Dataset**: `/flights` visualizes a static OpenFlights/OurAirports-derived dataset. Live fares, schedules, and bookings require the external Google Flights / Skyscanner deep links.
- **Overpass Latency**: Public Overpass instances can spike under load; tight bounding boxes, caching, stale fallback, and seed POIs keep planning responsive.
- **Incomplete OSM Opening Hours**: Missing/unparseable `opening_hours` tags are explicitly labeled `"Hours not listed — verify locally"`.
- **16-Day Weather Horizon**: Open-Meteo daily forecasts cover up to 16 days ahead; farther dates display a horizon notice.
- **Supabase Free-Tier Pausing**: Free Supabase projects pause after 7 days of inactivity and can be resumed from the dashboard.
- **In-Memory Rate Limiting**: Serverless instances maintain independent token buckets in memory.

---

## Project Structure

```text
roamio/
├── docs/                  # Audit, Supabase setup, and verification logs
├── public/                # Static assets, maplibre-gl-worker.mjs, editorial photography
├── scripts/               # RLS verification script (verify-rls.mjs)
├── src/
│   ├── app/               # App Router pages (10 routes), API handlers (15 routes + auth callback)
│   ├── components/        # UI primitives, editorial sections, maps, globe, trip workspace
│   ├── data/              # Curated destinations, static airports/routes, seed POIs
│   ├── lib/               # Deterministic engine, free-tier services, Zod schemas, Supabase clients
│   └── proxy.ts           # SSR auth refresh proxy (excludes static assets & .mjs worker)
├── supabase/              # PostgreSQL + PostGIS migration (0001_init.sql) and seed.sql
└── tests/                 # Vitest unit tests and Playwright E2E suite
```

---

## License & Acknowledgements

No application-level `LICENSE` file is currently present in this repository (all rights reserved until a license is selected by the repository owner). Third-party datasets, maps, and media retain their respective open/contributor licenses listed in **API Integrations & Attribution** above.
