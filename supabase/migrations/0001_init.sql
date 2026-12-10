-- Roamio Initial Schema & RLS Migration
-- Idempotent where possible for safe re-runs in Supabase SQL Editor or CLI.

create extension if not exists postgis;
create extension if not exists pgcrypto;

-- 1. Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  home_currency text not null default 'USD',
  default_pace text not null default 'balanced' check (default_pace in ('relaxed', 'balanced', 'packed')),
  interests text[] not null default '{}',
  dietary_prefs text[] not null default '{}',
  accessibility_needs text[] not null default '{}',
  created_at timestamptz not null default now()
);

-- 2. Trips
create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  destination_name text not null,
  destination_slug text not null,
  center_lat double precision not null,
  center_lng double precision not null,
  start_date date,
  end_date date,
  travelers_count integer not null default 1 check (travelers_count >= 1 and travelers_count <= 20),
  budget_tier text not null default 'moderate' check (budget_tier in ('shoestring', 'moderate', 'elevated', 'luxury')),
  currency text not null default 'USD',
  travel_style text not null default 'balanced',
  pace text not null default 'balanced' check (pace in ('relaxed', 'balanced', 'packed')),
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Itinerary Days
create table if not exists public.itinerary_days (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  day_number integer not null check (day_number >= 1),
  date date,
  theme_title text,
  weather_snapshot jsonb
);

-- 4. Itinerary Items
create table if not exists public.itinerary_items (
  id uuid primary key default gen_random_uuid(),
  day_id uuid not null references public.itinerary_days(id) on delete cascade,
  position integer not null default 0 check (position >= 0),
  place_name text not null,
  category text not null,
  description text,
  lat double precision not null,
  lng double precision not null,
  geom geography(Point, 4326),
  osm_id text,
  duration_mins integer not null default 60 check (duration_mins >= 5 and duration_mins <= 720),
  opening_hours text,
  is_opening_hours_verified boolean not null default false,
  estimated_cost_tier text,
  travel_mins_to_next integer,
  is_travel_estimated boolean not null default true,
  notes text
);

-- 5. Saved Places
create table if not exists public.saved_places (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  place_name text not null,
  destination_slug text not null,
  category text not null,
  lat double precision not null,
  lng double precision not null,
  osm_id text,
  image_url text,
  created_at timestamptz not null default now()
);

-- 6. User Feedback (Phase-2 adaptive recommendation weights)
create table if not exists public.user_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  osm_id text,
  category text not null,
  action text not null check (action in ('accepted', 'skipped', 'replaced', 'saved')),
  created_at timestamptz not null default now()
);

-- 7. Server-side API Cache (service_role only; zero anon/auth access)
create table if not exists public.api_cache (
  cache_key text primary key,
  payload jsonb not null,
  expires_at timestamptz not null
);

-- Indexes
create index if not exists idx_trips_user_id on public.trips (user_id);
create index if not exists idx_itinerary_days_trip_day on public.itinerary_days (trip_id, day_number);
create index if not exists idx_itinerary_items_day_pos on public.itinerary_items (day_id, position);
create index if not exists idx_itinerary_items_geom on public.itinerary_items using gist (geom);
create index if not exists idx_saved_places_user_id on public.saved_places (user_id);
create index if not exists idx_user_feedback_user_cat on public.user_feedback (user_id, category);
create index if not exists idx_api_cache_expires_at on public.api_cache (expires_at);

-- Functions & Triggers
create or replace function public.set_itinerary_item_geom()
returns trigger
language plpgsql
as $$
begin
  if new.lat is not null and new.lng is not null then
    new.geom := ST_SetSRID(ST_MakePoint(new.lng, new.lat), 4326)::geography;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_itinerary_items_geom on public.itinerary_items;
create trigger trg_itinerary_items_geom
before insert or update of lat, lng on public.itinerary_items
for each row
execute function public.set_itinerary_item_geom();

create or replace function public.set_trips_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_trips_updated_at on public.trips;
create trigger trg_trips_updated_at
before update on public.trips
for each row
execute function public.set_trips_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row
execute function public.handle_new_user();

-- Enable Row-Level Security on ALL tables
alter table public.profiles enable row level security;
alter table public.trips enable row level security;
alter table public.itinerary_days enable row level security;
alter table public.itinerary_items enable row level security;
alter table public.saved_places enable row level security;
alter table public.user_feedback enable row level security;
alter table public.api_cache enable row level security;

-- Lock down api_cache from anon and authenticated roles completely
revoke all on public.api_cache from anon, authenticated;

-- RLS Policies: profiles
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own" on public.profiles
  for delete using (auth.uid() = id);

-- RLS Policies: trips (owner full CRUD + public read when is_public = true)
drop policy if exists "trips_select_own_or_public" on public.trips;
create policy "trips_select_own_or_public" on public.trips
  for select using (auth.uid() = user_id or is_public = true);

drop policy if exists "trips_insert_own" on public.trips;
create policy "trips_insert_own" on public.trips
  for insert with check (auth.uid() = user_id);

drop policy if exists "trips_update_own" on public.trips;
create policy "trips_update_own" on public.trips
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "trips_delete_own" on public.trips;
create policy "trips_delete_own" on public.trips
  for delete using (auth.uid() = user_id);

-- RLS Policies: itinerary_days (ownership via parent trip)
drop policy if exists "itinerary_days_select_via_trip" on public.itinerary_days;
create policy "itinerary_days_select_via_trip" on public.itinerary_days
  for select using (
    exists (
      select 1 from public.trips t
      where t.id = itinerary_days.trip_id
        and (t.user_id = auth.uid() or t.is_public = true)
    )
  );

drop policy if exists "itinerary_days_insert_via_trip" on public.itinerary_days;
create policy "itinerary_days_insert_via_trip" on public.itinerary_days
  for insert with check (
    exists (
      select 1 from public.trips t
      where t.id = itinerary_days.trip_id
        and t.user_id = auth.uid()
    )
  );

drop policy if exists "itinerary_days_update_via_trip" on public.itinerary_days;
create policy "itinerary_days_update_via_trip" on public.itinerary_days
  for update using (
    exists (
      select 1 from public.trips t
      where t.id = itinerary_days.trip_id
        and t.user_id = auth.uid()
    )
  ) with check (
    exists (
      select 1 from public.trips t
      where t.id = itinerary_days.trip_id
        and t.user_id = auth.uid()
    )
  );

drop policy if exists "itinerary_days_delete_via_trip" on public.itinerary_days;
create policy "itinerary_days_delete_via_trip" on public.itinerary_days
  for delete using (
    exists (
      select 1 from public.trips t
      where t.id = itinerary_days.trip_id
        and t.user_id = auth.uid()
    )
  );

-- RLS Policies: itinerary_items (ownership via parent day -> parent trip)
drop policy if exists "itinerary_items_select_via_trip" on public.itinerary_items;
create policy "itinerary_items_select_via_trip" on public.itinerary_items
  for select using (
    exists (
      select 1
      from public.itinerary_days d
      join public.trips t on t.id = d.trip_id
      where d.id = itinerary_items.day_id
        and (t.user_id = auth.uid() or t.is_public = true)
    )
  );

drop policy if exists "itinerary_items_insert_via_trip" on public.itinerary_items;
create policy "itinerary_items_insert_via_trip" on public.itinerary_items
  for insert with check (
    exists (
      select 1
      from public.itinerary_days d
      join public.trips t on t.id = d.trip_id
      where d.id = itinerary_items.day_id
        and t.user_id = auth.uid()
    )
  );

drop policy if exists "itinerary_items_update_via_trip" on public.itinerary_items;
create policy "itinerary_items_update_via_trip" on public.itinerary_items
  for update using (
    exists (
      select 1
      from public.itinerary_days d
      join public.trips t on t.id = d.trip_id
      where d.id = itinerary_items.day_id
        and t.user_id = auth.uid()
    )
  ) with check (
    exists (
      select 1
      from public.itinerary_days d
      join public.trips t on t.id = d.trip_id
      where d.id = itinerary_items.day_id
        and t.user_id = auth.uid()
    )
  );

drop policy if exists "itinerary_items_delete_via_trip" on public.itinerary_items;
create policy "itinerary_items_delete_via_trip" on public.itinerary_items
  for delete using (
    exists (
      select 1
      from public.itinerary_days d
      join public.trips t on t.id = d.trip_id
      where d.id = itinerary_items.day_id
        and t.user_id = auth.uid()
    )
  );

-- RLS Policies: saved_places
drop policy if exists "saved_places_select_own" on public.saved_places;
create policy "saved_places_select_own" on public.saved_places
  for select using (auth.uid() = user_id);

drop policy if exists "saved_places_insert_own" on public.saved_places;
create policy "saved_places_insert_own" on public.saved_places
  for insert with check (auth.uid() = user_id);

drop policy if exists "saved_places_update_own" on public.saved_places;
create policy "saved_places_update_own" on public.saved_places
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "saved_places_delete_own" on public.saved_places;
create policy "saved_places_delete_own" on public.saved_places
  for delete using (auth.uid() = user_id);

-- RLS Policies: user_feedback
drop policy if exists "user_feedback_select_own" on public.user_feedback;
create policy "user_feedback_select_own" on public.user_feedback
  for select using (auth.uid() = user_id);

drop policy if exists "user_feedback_insert_own" on public.user_feedback;
create policy "user_feedback_insert_own" on public.user_feedback
  for insert with check (auth.uid() = user_id);

drop policy if exists "user_feedback_update_own" on public.user_feedback;
create policy "user_feedback_update_own" on public.user_feedback
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "user_feedback_delete_own" on public.user_feedback;
create policy "user_feedback_delete_own" on public.user_feedback
  for delete using (auth.uid() = user_id);
