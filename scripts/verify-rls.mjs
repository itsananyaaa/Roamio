#!/usr/bin/env node
/**
 * RLS & Migration Verification Script
 * 1. Verifies supabase/migrations/0001_init.sql enforces RLS on every table,
 *    owner-scoped policies on user tables, parent-trip ownership on child tables,
 *    and complete anon/auth lockdown on api_cache.
 * 2. When NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, and
 *    SUPABASE_SERVICE_ROLE_KEY are set in the environment, runs a live
 *    cross-tenant isolation test proving User B cannot read or modify User A's trip.
 */

import fs from "node:fs";
import path from "node:path";

const sqlPath = path.resolve(process.cwd(), "supabase/migrations/0001_init.sql");
const sql = fs.readFileSync(sqlPath, "utf8");

const requiredTables = [
  "profiles",
  "trips",
  "itinerary_days",
  "itinerary_items",
  "saved_places",
  "user_feedback",
  "api_cache",
];

for (const table of requiredTables) {
  const rlsPattern = new RegExp(
    `alter\\s+table\\s+public\\.${table}\\s+enable\\s+row\\s+level\\s+security`,
    "i"
  );
  if (!rlsPattern.test(sql)) {
    console.error(`FAIL: Missing RLS enable statement for public.${table}`);
    process.exit(1);
  }
}

if (!/revoke\s+all\s+on\s+public\.api_cache\s+from\s+anon,\s*authenticated/i.test(sql)) {
  console.error("FAIL: api_cache must revoke all privileges from anon and authenticated");
  process.exit(1);
}

if (/create\s+policy[\s\S]*on\s+public\.api_cache/i.test(sql)) {
  console.error("FAIL: api_cache must not grant policies to anon/authenticated");
  process.exit(1);
}

const checks = [
  { name: "postgis extension", re: /create\s+extension\s+if\s+not\s+exists\s+postgis/i },
  { name: "pgcrypto extension", re: /create\s+extension\s+if\s+not\s+exists\s+pgcrypto/i },
  { name: "GIST index on geom", re: /using\s+gist\s*\(\s*geom\s*\)/i },
  { name: "trips owner policy", re: /auth\.uid\(\)\s*=\s*user_id/i },
  { name: "itinerary_days parent trip ownership", re: /from\s+public\.trips\s+t[\s\S]*t\.user_id\s*=\s*auth\.uid\(\)/i },
  { name: "itinerary_items parent day->trip ownership", re: /from\s+public\.itinerary_days\s+d[\s\S]*join\s+public\.trips\s+t[\s\S]*t\.user_id\s*=\s*auth\.uid\(\)/i },
  { name: "handle_new_user trigger", re: /create\s+trigger\s+on_auth_user_created/i },
];

for (const check of checks) {
  if (!check.re.test(sql)) {
    console.error(`FAIL: Missing SQL invariant -> ${check.name}`);
    process.exit(1);
  }
}

console.log("PASS: Static SQL RLS & schema verification succeeded for all 7 tables.");

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !anonKey || !serviceKey) {
  console.log("INFO: Live Supabase env vars not set; skipping live cross-user database test.");
  process.exit(0);
}

const { createClient } = await import("@supabase/supabase-js");
const admin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const rand = Date.now();
const emailA = `roamio-rls-a-${rand}@example.com`;
const emailB = `roamio-rls-b-${rand}@example.com`;
const password = `RoamioTest!${rand}`;

let userAId = null;
let userBId = null;

try {
  const { data: uA, error: eA } = await admin.auth.admin.createUser({
    email: emailA,
    password,
    email_confirm: true,
  });
  if (eA || !uA.user) throw eA || new Error("Failed to create User A");
  userAId = uA.user.id;

  const { data: uB, error: eB } = await admin.auth.admin.createUser({
    email: emailB,
    password,
    email_confirm: true,
  });
  if (eB || !uB.user) throw eB || new Error("Failed to create User B");
  userBId = uB.user.id;

  const clientA = createClient(url, anonKey);
  await clientA.auth.signInWithPassword({ email: emailA, password });

  const { data: tripA, error: insertErr } = await clientA
    .from("trips")
    .insert({
      user_id: userAId,
      title: "Private Kyoto Journal",
      destination_name: "Kyoto",
      destination_slug: "kyoto",
      center_lat: 35.0116,
      center_lng: 135.7681,
      is_public: false,
    })
    .select()
    .single();

  if (insertErr || !tripA) throw insertErr || new Error("User A failed to create trip");

  const clientB = createClient(url, anonKey);
  await clientB.auth.signInWithPassword({ email: emailB, password });

  // User B tries to read User A's private trip
  const { data: readByB } = await clientB
    .from("trips")
    .select("*")
    .eq("id", tripA.id);

  if (readByB && readByB.length > 0) {
    throw new Error("RLS VIOLATION: User B was able to read User A's private trip!");
  }

  // User B tries to update User A's private trip
  const { data: updateByB } = await clientB
    .from("trips")
    .update({ title: "Hijacked" })
    .eq("id", tripA.id)
    .select();

  if (updateByB && updateByB.length > 0) {
    throw new Error("RLS VIOLATION: User B was able to modify User A's private trip!");
  }

  // User B tries to read api_cache
  const { error: cacheErr } = await clientB.from("api_cache").select("*").limit(1);
  if (!cacheErr) {
    throw new Error("RLS VIOLATION: Authenticated user was able to query api_cache!");
  }

  console.log("PASS: Live cross-user RLS test confirmed strict isolation between User A and User B.");
} finally {
  if (userAId) await admin.auth.admin.deleteUser(userAId);
  if (userBId) await admin.auth.admin.deleteUser(userBId);
}
