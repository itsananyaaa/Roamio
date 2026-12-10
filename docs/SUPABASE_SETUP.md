# Supabase Setup & Migration Guide

## Option A — Supabase CLI (`supabase db push`)
1. Install or run Supabase CLI (`npx supabase@latest --version`).
2. Link your free-tier project:
   ```bash
   npx supabase login
   npx supabase link --project-ref <YOUR_PROJECT_REF>
   ```
3. Push the schema migration (`supabase/migrations/0001_init.sql`):
   ```bash
   npx supabase db push
   ```
4. Optionally apply `supabase/seed.sql` via `psql` or the Supabase SQL Editor.

## Option B — Supabase Dashboard SQL Editor
1. Open your project in the Supabase Dashboard -> **SQL Editor**.
2. Paste the full contents of `supabase/migrations/0001_init.sql` and run it.
3. Verify under **Database -> Extensions** that `postgis` and `pgcrypto` are enabled.
4. Verify under **Authentication -> Policies** that RLS is enabled on:
   - `profiles`
   - `trips`
   - `itinerary_days`
   - `itinerary_items`
   - `saved_places`
   - `user_feedback`
   - `api_cache` (RLS enabled with zero `anon`/`authenticated` policies; accessible only via `service_role`).

## Environment Variables
Copy `.env.example` to `.env.local` and fill in:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server-only — never expose with `NEXT_PUBLIC_`)
