-- Roamio Seed Script
-- Safe to execute after 0001_init.sql. Warm-seeds non-user api_cache metadata only
-- so it never depends on pre-existing auth.users rows.

insert into public.api_cache (cache_key, payload, expires_at)
values (
  'seed:v1:health',
  jsonb_build_object(
    'status', 'ready',
    'provenance', 'offline-seed',
    'note', 'Initial warm seed marker for Roamio API cache'
  ),
  now() + interval '30 days'
)
on conflict (cache_key) do update
set payload = excluded.payload,
    expires_at = excluded.expires_at;
