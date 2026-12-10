"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bookmark, Compass, MapPin, Trash2 } from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ProvenanceBadge } from "@/components/ui/ProvenanceBadge";
import { useToast } from "@/components/ui/toast";
import {
  clearGuestTripDraft,
  loadGuestTripDraft,
  type GuestTripDraft,
} from "@/lib/auth/draftStorage";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

interface SavedTripRow {
  id: string;
  title: string;
  destination_name: string;
  destination_slug: string;
  start_date: string | null;
  end_date: string | null;
  pace: string;
  budget_tier: string;
}

interface SavedPlaceRow {
  id: string;
  place_name: string;
  destination_slug: string;
  category: string;
  lat: number;
  lng: number;
}

export default function SavedPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [userEmail, setUserEmail] = React.useState<string | null>(null);
  const [trips, setTrips] = React.useState<SavedTripRow[]>([]);
  const [places, setPlaces] = React.useState<SavedPlaceRow[]>([]);
  const [draft, setDraft] = React.useState<GuestTripDraft | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let cancelled = false;
    async function load() {
      await Promise.resolve();
      if (!cancelled) {
        setDraft(loadGuestTripDraft());
      }
      const supabase = createSupabaseBrowserClient();
      if (!supabase) {
        setLoading(false);
        return;
      }
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setLoading(false);
        return;
      }
      if (!cancelled) setUserEmail(user.email ?? null);

      const [tripsRes, placesRes] = await Promise.all([
        supabase
          .from("trips")
          .select("*")
          .eq("user_id", user.id)
          .order("updated_at", { ascending: false }),
        supabase
          .from("saved_places")
          .select("*")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false }),
      ]);

      if (!cancelled) {
        setTrips((tripsRes.data ?? []) as SavedTripRow[]);
        setPlaces((placesRes.data ?? []) as SavedPlaceRow[]);
        setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleDeleteTrip = async (id: string) => {
    const res = await fetch(`/api/trips/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setTrips((prev) => prev.filter((t) => t.id !== id));
      toast({ title: "Trip deleted", variant: "success" });
    }
  };

  const handleDeletePlace = async (id: string) => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;
    await supabase.from("saved_places").delete().eq("id", id);
    setPlaces((prev) => prev.filter((p) => p.id !== id));
    toast({ title: "Removed from saved places" });
  };

  return (
    <PageShell>
      <div className="mx-auto max-w-6xl px-4 pt-32 pb-24 sm:px-6 lg:px-10 space-y-12">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="micro-label text-[#C9A96E]">Personal Collection</p>
            <h1 className="mt-2 font-display text-4xl font-normal text-[#F4EFE6] sm:text-5xl">
              Saved <span className="italic">Journeys</span>
            </h1>
            <p className="mt-1 text-sm text-[#A8A095]">
              {userEmail
                ? `Signed in as ${userEmail}`
                : "Sign in to sync itineraries and bookmarked stops across devices."}
            </p>
          </div>
          {!userEmail ? (
            <Link
              href="/login?next=/saved"
              className="micro-label inline-flex min-h-[44px] items-center rounded-md bg-[#C9A96E] px-5 font-semibold text-[#0A0A0C]"
            >
              Sign In to Sync
            </Link>
          ) : null}
        </div>

        {/* Active session draft */}
        {draft ? (
          <section className="rounded-xl border border-[#C9A96E]/40 bg-[#141418] p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <ProvenanceBadge provenance="cached" label="Session Draft" />
                  <span className="micro-label text-[#C9A96E]">
                    {draft.destination.name}
                  </span>
                </div>
                <h2 className="mt-2 font-display text-2xl text-[#F4EFE6]">
                  {draft.title}
                </h2>
                <p className="font-mono text-xs text-[#A8A095]">
                  {draft.days.length} days · {draft.pace} pace ·{" "}
                  {draft.budgetTier}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href="/trips/draft"
                  className="micro-label inline-flex min-h-[44px] items-center rounded-md bg-[#C9A96E] px-5 font-semibold text-[#0A0A0C]"
                >
                  Open Draft
                </Link>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    clearGuestTripDraft();
                    window.sessionStorage.removeItem("roamio:active_draft_full");
                    setDraft(null);
                  }}
                >
                  Discard
                </Button>
              </div>
            </div>
          </section>
        ) : null}

        {/* Saved DB Trips */}
        <section className="space-y-4">
          <h2 className="font-display text-3xl text-[#F4EFE6]">
            Saved Itineraries
          </h2>
          {loading ? (
            <p className="text-sm text-[#A8A095]">Loading trips...</p>
          ) : trips.length === 0 ? (
            <EmptyState
              title="No saved trips yet"
              description="Create a multi-day itinerary in the Planner and click Save Trip to store it in your journal."
              actionLabel="Start Planning"
              onAction={() => {
                router.push("/planner");
              }}
            />
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {trips.map((t) => (
                <div
                  key={t.id}
                  className="flex flex-col justify-between rounded-xl border border-[rgba(244,239,230,0.12)] bg-[#141418] p-5 space-y-4"
                >
                  <div>
                    <p className="micro-label text-[#C9A96E]">
                      {t.destination_name}
                    </p>
                    <h3 className="mt-1 font-display text-2xl text-[#F4EFE6]">
                      {t.title}
                    </h3>
                    <p className="mt-1 font-mono text-xs text-[#A8A095]">
                      {t.start_date || "Flexible"} · {t.pace} · {t.budget_tier}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[rgba(244,239,230,0.08)]">
                    <Link
                      href={`/trips/${t.id}`}
                      className="micro-label inline-flex min-h-[40px] items-center gap-1.5 text-[#C9A96E] hover:underline"
                    >
                      <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Open Workspace</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDeleteTrip(t.id)}
                      aria-label={`Delete ${t.title}`}
                      className="inline-flex h-10 w-10 items-center justify-center rounded text-[#A8A095] hover:text-red-300"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Saved Places */}
        <section className="space-y-4">
          <h2 className="font-display text-3xl text-[#F4EFE6]">
            Bookmarked Places
          </h2>
          {places.length === 0 ? (
            <p className="rounded-xl border border-[rgba(244,239,230,0.12)] bg-[#141418] p-6 text-sm text-[#A8A095]">
              Click &ldquo;Save&rdquo; on any stop inside an itinerary to
              bookmark it here.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {places.map((p) => (
                <div
                  key={p.id}
                  className="flex items-start justify-between rounded-xl border border-[rgba(244,239,230,0.12)] bg-[#141418] p-4"
                >
                  <div className="space-y-1">
                    <p className="micro-label text-[#C9A96E]">{p.category}</p>
                    <h3 className="font-display text-xl text-[#F4EFE6]">
                      {p.place_name}
                    </h3>
                    <p className="flex items-center gap-1 font-mono text-[11px] text-[#A8A095]">
                      <MapPin className="h-3 w-3" aria-hidden="true" />
                      {p.lat.toFixed(3)}, {p.lng.toFixed(3)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeletePlace(p.id)}
                    aria-label={`Remove ${p.place_name}`}
                    className="inline-flex h-10 w-10 items-center justify-center rounded text-[#A8A095] hover:text-red-300"
                  >
                    <Bookmark className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </PageShell>
  );
}
