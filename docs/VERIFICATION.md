# Roamio Verification Log

Recorded against the production build (`npm run build && npm start`) on Next.js 16.5.1 (Turbopack).

## 1. Static & Automated Checks

| Check | Command | Result | Scope / Notes |
| --- | --- | --- | --- |
| ESLint | `npm run lint` | Passed (0 errors, 0 warnings) | Includes `no-restricted-imports` guard for `supabase/admin` |
| TypeScript | `npm run typecheck` (`tsc --noEmit`) | Passed (0 errors) | Strict mode across `src/` and `tests/` |
| Unit Tests | `npm test` (`vitest run`) | Passed (3 files, 16/16 tests) | Mocked `fetch` for OSRM, Unsplash/Pexels/Commons, Overpass, Open-Meteo, Wiki/Wikidata, Photon/Nominatim; real `opening_hours` parsing; deterministic k-means++ & NN+2-opt; Zod `.strict()` schemas |
| E2E Suite | `npm run test:e2e` (`playwright test`) | Passed (6/6 tests in Chromium) | Mocked external API endpoints via `page.route` for determinism; tested keyboard FlipCard, Discover→Destination, Planner→Itinerary editing/reload persistence, `/nearby` zero geolocation-on-load, `/flights` forced-no-WebGL 2D fallback, auth/account-delete 401/503 guard, and 375px mobile overflow |
| Production Build | `npm run build` | Passed | All 25 routes/pages and 13 API routes built cleanly |
| Lighthouse Accessibility | `lighthouse http://127.0.0.1:3099/ --only-categories=accessibility` | **100 / 100** | Measured against `next start` production server |
| Secret Scan | `gitleaks git . -v` + `git grep` | Passed (0 leaks) | Verified across git history and working tree |
| SQL & RLS Check | `node scripts/verify-rls.mjs` | Static check passed | Confirmed RLS enabled on all 7 tables, owner policies, parent-trip child policies, and `api_cache` locked to `service_role`. Live cross-user DB test skipped because `NEXT_PUBLIC_SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` are unset in this local environment. |

## 2. Live Production Server Walkthrough (`next start -p 3105`)

All routes returned HTTP `200`:
- `/`
- `/explore`
- `/destinations/kyoto`
- `/planner`
- `/trips/draft`
- `/nearby`
- `/flights`
- `/saved`
- `/profile`
- `/login`

Security headers verified on `/` response:
- `Content-Security-Policy`
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: geolocation=(self), camera=(), microphone=()`
- `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`

Live external API integrations verified end-to-end against `127.0.0.1:3105`:
- `GET /api/geocode?q=Kyoto`: Returned Photon `verified` coordinates (`35.0116, 135.7681`).
- `GET /api/weather?lat=35.0116&lng=135.7681`: Returned live Open-Meteo daily forecast (`10°C–16°C`, `Light drizzle`, `isRainy: true`).
- `POST /api/planner/generate`: Returned a structured multi-day Kyoto itinerary with `estimatedPerDay: "$90–$165 / day"` and provenance metadata.

## 3. Mocked vs. Live vs. Environment-Dependent Items

- **Mocked in Tests**: External HTTP providers inside `tests/services.test.ts` (`vi.stubGlobal("fetch", ...)`) and API responses inside `tests/e2e/roamio.spec.ts` (`page.route`) for deterministic CI execution.
- **Live Verified**: `GET /api/geocode`, `GET /api/weather`, and `POST /api/planner/generate` tested live against Photon, Open-Meteo, and Overpass/fallback on the running `next start` server.
- **Environment-Dependent**: Live Supabase auth/persistence and live cross-user RLS DB verification (`scripts/verify-rls.mjs`) require populating `.env.local` with a Supabase project's URL, anon key, and service-role key and applying `supabase/migrations/0001_init.sql`. In their absence, Roamio operates in degraded guest mode (`sessionStorage` drafts and bundled editorial assets).
