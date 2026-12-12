# Roamio

**Explore more. Plan less. Roam further.**

Roamio is an editorial, location-aware global travel planning and spontaneous exploration application built 100% on free-tier and open-source geospatial, weather, and cultural data.

---

## Architecture Overview

```mermaid
flowchart LR
  Browser["Next.js App Router UI\n(Editorial Discover, Planner, Trips, Nearby, Flights)"] -->|"Validated JSON"| API["Next.js Route Handlers\n(Zod + Token-Bucket Rate Limit)"]
  API -->|"getOrFetch + Stale Fallback"| Cache["Supabase PostgreSQL + PostGIS\n(api_cache service_role / RLS Tables)"]
  API --> Geo["Photon & Nominatim (1 req/s)"]
  API --> POIs["Overpass API + opening_hours"]
  API --> Routing["OSRM Demo + Haversine Fallback"]
  API --> Weather["Open-Meteo (<=16d Forecast)"]
  API --> Wiki["Wikipedia REST & Wikidata"]
  API --> Images["Unsplash -> Pexels -> Wikimedia Commons -> Local Seed"]
  API --> Engine["Deterministic Engine\n(Scoring, k-means++, NN + 2-opt)"]
```

---

## Data Provenance Policy

Roamio never fabricates opening hours, live fares, or availability. Every datum carries an explicit provenance badge in both UI and API responses:

- **Verified (`verified`)**: Sourced directly from OpenStreetMap (Overpass / Photon / Nominatim), Wikidata / Wikipedia, OSRM, or Open-Meteo.
- **Estimated (`estimated`)**: Heuristic calculation (budget tier daily ranges, estimated stop durations, haversine travel times when OSRM times out or transit mode is chosen, or seasonal notices beyond the 16-day forecast horizon).
- **Cached / Offline Seed (`cached` / `offline-seed`)**: Served from Roamio's `api_cache` table (including stale-on-error fallback) or bundled seed JSON when upstream services or optional API keys are unavailable.

---

## Local Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Configure environment variables**:
   ```bash
   cp .env.example .env.local
   ```
   Roamio runs in degraded guest mode even if optional keys (`UNSPLASH_ACCESS_KEY`, `PEXELS_API_KEY`, or Supabase keys) are omitted—using bundled editorial photography and `sessionStorage` draft persistence.
3. **Run development server**:
   ```bash
   npm run dev
   ```
4. **Run checks & tests**:
   ```bash
   npm run lint
   npm run typecheck
   npm test
   npm run build
   npm run test:e2e
   ```

---

## Supabase Migration & RLS Setup

1. Create a free Supabase project at [supabase.com](https://supabase.com).
2. Enable extensions & tables by running `supabase/migrations/0001_init.sql` via:
   - **Supabase CLI**: `npx supabase link --project-ref <REF> && npx supabase db push`
   - **Or SQL Editor**: Paste `supabase/migrations/0001_init.sql` (followed optionally by `supabase/seed.sql`).
3. Verify RLS enforcement:
   ```bash
   node scripts/verify-rls.mjs
   ```
   When `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` are exported, `verify-rls.mjs` executes a live cross-tenant isolation test confirming User B cannot read or mutate User A's private trips and authenticated users cannot read `api_cache`.

---

## API Attribution & Licences

- **OpenStreetMap & Overpass / Photon / Nominatim**: © OpenStreetMap contributors, available under the Open Database Licence (ODbL).
- **Vector Map Tiles**: OpenFreeMap / OpenMapTiles with CartoDB Dark Matter fallback.
- **Weather Forecasts**: [Open-Meteo](https://open-meteo.com/) under CC BY 4.0.
- **Cultural Summaries & Popularity**: Wikipedia REST API & Wikidata (CC BY-SA / CC0).
- **Routing**: OSRM demo server (with haversine fallback).
- **Photography**: Unsplash, Pexels, and Wikimedia Commons contributors (photographer credit and UTM/source links preserved per asset), plus Roamio's local editorial archive.
- **Airport Connectivity Dataset**: Bundled static subset derived from OpenFlights / OurAirports.

---

## Known Limitations

- **Flights Visualization**: `/flights` visualizes a static global airport and route dataset (`src/data/airports.json`, `src/data/routes.json`). Live fares, schedules, and booking require opening the deep links to Google Flights or Skyscanner.
- **Overpass Latency**: Public Overpass instances may experience load spikes; tight bounding boxes, 7-day caching, stale-cache fallback, and bundled seed POIs keep planning responsive.
- **Incomplete OSM Opening Hours**: When an OpenStreetMap node lacks a parseable `opening_hours` tag, Roamio explicitly labels it `"Hours not listed — verify locally"` (`openingHoursVerified: false`).
- **16-Day Weather Horizon**: Open-Meteo live daily forecasts extend up to 16 days ahead; trips further out display an explicit horizon notice.
- **Supabase Free-Tier Pausing**: Free Supabase projects pause automatically after 7 days of inactivity and can be resumed from the Supabase Dashboard.

---

## Vercel Deployment

1. Import `https://github.com/itsananyaaa/Roamio.git` in Vercel.
2. Add environment variables from `.env.example` in Vercel Project Settings (`SUPABASE_SERVICE_ROLE_KEY`, `UNSPLASH_ACCESS_KEY`, `PEXELS_API_KEY` as server-side secrets; never expose private keys with `NEXT_PUBLIC_`).
3. Set `NEXT_PUBLIC_SITE_URL` to your production Vercel URL for strict `/api/*` CORS and Supabase OAuth redirects.
4. Deploy with the default Next.js build command (`npm run build`).

---

## Security Controls Implemented

- **Row-Level Security (RLS)**: Enabled on all user tables (`profiles`, `trips`, `itinerary_days`, `itinerary_items`, `saved_places`, `user_feedback`) and `api_cache` (locked down to `service_role` only).
- **Server-Only Secret Isolation**: `server-only` guards plus ESLint `no-restricted-imports` prevent importing `@/lib/supabase/admin` into client components or pages.
- **Strict Input Validation & Sanitization**: `.strict()` Zod schemas validate all API inputs with capped lengths/arrays; external HTML is stripped with `sanitize-html`.
- **HTTP Security Headers**: Configured in `next.config.ts` (`Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy: geolocation=(self)`, production `HSTS`, and restricted `/api/*` CORS).
- **Rate Limiting & Account Deletion**: Token-bucket rate limiting on `/api/planner/*`, `/api/nearby`, and `/api/geocode` (`429` + `Retry-After`), plus cascading account deletion via `/api/account/delete`. *(Note: these are engineering controls rather than formal third-party GDPR/CCPA compliance certification.)*
