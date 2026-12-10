"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, ShieldAlert, UserCheck } from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { cn } from "@/lib/utils";

const PREF_INTERESTS = [
  "culture",
  "museum",
  "food",
  "cafe",
  "nature",
  "viewpoint",
  "architecture",
  "markets",
];

export default function ProfilePage() {
  const router = useRouter();
  const { toast } = useToast();

  const [userId, setUserId] = React.useState<string | null>(null);
  const [email, setEmail] = React.useState<string | null>(null);
  const [displayName, setDisplayName] = React.useState("");
  const [currency, setCurrency] = React.useState("USD");
  const [pace, setPace] = React.useState<"relaxed" | "balanced" | "packed">(
    "balanced"
  );
  const [interests, setInterests] = React.useState<string[]>([]);
  const [dietary, setDietary] = React.useState("");
  const [accessibility, setAccessibility] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false);
  const [confirmText, setConfirmText] = React.useState("");
  const [deleting, setDeleting] = React.useState(false);

  React.useEffect(() => {
    async function load() {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) return;
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;
      setUserId(user.id);
      setEmail(user.email ?? null);

      const { data: profile } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();

      if (profile) {
        setDisplayName(profile.display_name ?? "");
        setCurrency(profile.home_currency ?? "USD");
        setPace(profile.default_pace ?? "balanced");
        setInterests(profile.interests ?? []);
        setDietary((profile.dietary_prefs ?? []).join(", "));
        setAccessibility((profile.accessibility_needs ?? []).join(", "));
      }
    }
    load();
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createSupabaseBrowserClient();
    if (!supabase || !userId) return;
    setSaving(true);

    const { error } = await supabase.from("profiles").upsert({
      id: userId,
      display_name: displayName.trim() || null,
      home_currency: currency,
      default_pace: pace,
      interests,
      dietary_prefs: dietary
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      accessibility_needs: accessibility
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    });

    setSaving(false);
    if (error) {
      toast({ title: "Save failed", description: error.message, variant: "error" });
    } else {
      toast({ title: "Preferences updated", variant: "success" });
    }
  };

  const handleSignOut = async () => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  };

  const handleDeleteAccount = async () => {
    if (confirmText !== "DELETE") return;
    setDeleting(true);
    try {
      const res = await fetch("/api/account/delete", { method: "DELETE" });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json?.error?.message || "Account deletion failed.");
      }
      toast({
        title: "Account and associated data deleted",
        variant: "success",
      });
      setDeleteDialogOpen(false);
      router.push("/");
      router.refresh();
    } catch (err) {
      toast({
        title: "Deletion failed",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <PageShell>
      <div className="mx-auto max-w-3xl px-4 pt-32 pb-24 sm:px-6 space-y-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="micro-label text-[#C9A96E]">Journal Profile</p>
            <h1 className="mt-2 font-display text-4xl font-normal text-[#F4EFE6] sm:text-5xl">
              Travel <span className="italic">Preferences</span>
            </h1>
          </div>
          {userId ? (
            <Button type="button" variant="secondary" onClick={handleSignOut}>
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Sign Out</span>
            </Button>
          ) : null}
        </div>

        {!userId ? (
          <div className="rounded-xl border border-[rgba(244,239,230,0.12)] bg-[#141418] p-8 space-y-4">
            <UserCheck className="h-6 w-6 text-[#C9A96E]" aria-hidden="true" />
            <h2 className="font-display text-2xl text-[#F4EFE6]">
              You are exploring as a guest
            </h2>
            <p className="text-sm text-[#A8A095]">
              Sign in to customize default pace, accessibility needs, dietary
              preferences, and manage your saved trips.
            </p>
            <Link
              href="/login?next=/profile"
              className="micro-label inline-flex min-h-[44px] items-center rounded-md bg-[#C9A96E] px-6 font-semibold text-[#0A0A0C]"
            >
              Sign In / Create Account
            </Link>
          </div>
        ) : (
          <>
            <form
              onSubmit={handleSaveProfile}
              className="rounded-xl border border-[rgba(244,239,230,0.12)] bg-[#141418] p-6 space-y-6"
            >
              <p className="font-mono text-xs text-[#A8A095]">
                Account: {email}
              </p>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="prof-name"
                    className="micro-label block text-[#A8A095]"
                  >
                    Display Name
                  </label>
                  <Input
                    id="prof-name"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="prof-currency"
                    className="micro-label block text-[#A8A095]"
                  >
                    Home Currency
                  </label>
                  <select
                    id="prof-currency"
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="min-h-[44px] w-full rounded-md border border-[rgba(244,239,230,0.16)] bg-[#0A0A0C] px-3 text-sm text-[#F4EFE6]"
                  >
                    <option value="USD">USD</option>
                    <option value="EUR">EUR</option>
                    <option value="GBP">GBP</option>
                    <option value="JPY">JPY</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <span className="micro-label block text-[#A8A095]">
                  Default Pace
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(["relaxed", "balanced", "packed"] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPace(p)}
                      className={cn(
                        "micro-label min-h-[42px] rounded-md border capitalize",
                        pace === p
                          ? "border-[#C9A96E] bg-[#C9A96E] text-[#0A0A0C] font-semibold"
                          : "border-[rgba(244,239,230,0.14)] bg-[#0A0A0C] text-[#F4EFE6]"
                      )}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <span className="micro-label block text-[#A8A095]">
                  Default Interests
                </span>
                <div className="flex flex-wrap gap-2">
                  {PREF_INTERESTS.map((tag) => {
                    const active = interests.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() =>
                          setInterests((prev) =>
                            prev.includes(tag)
                              ? prev.filter((t) => t !== tag)
                              : [...prev, tag]
                          )
                        }
                        className={cn(
                          "micro-label min-h-[38px] rounded-full border px-3.5",
                          active
                            ? "border-[#C9A96E] bg-[#C9A96E] text-[#0A0A0C] font-semibold"
                            : "border-[rgba(244,239,230,0.14)] bg-[#0A0A0C] text-[#F4EFE6]"
                        )}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="prof-dietary"
                    className="micro-label block text-[#A8A095]"
                  >
                    Dietary Preferences
                  </label>
                  <Input
                    id="prof-dietary"
                    value={dietary}
                    onChange={(e) => setDietary(e.target.value)}
                    placeholder="vegetarian, halal..."
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="prof-access"
                    className="micro-label block text-[#A8A095]"
                  >
                    Accessibility Needs
                  </label>
                  <Input
                    id="prof-access"
                    value={accessibility}
                    onChange={(e) => setAccessibility(e.target.value)}
                    placeholder="wheelchair, step-free..."
                  />
                </div>
              </div>

              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Save Preferences"}
              </Button>
            </form>

            {/* Account Deletion */}
            <section className="rounded-xl border border-red-400/25 bg-[#141418] p-6 space-y-3">
              <div className="flex items-center gap-2 text-red-300">
                <ShieldAlert className="h-5 w-5" aria-hidden="true" />
                <h2 className="font-display text-2xl">
                  Delete My Account &amp; Data
                </h2>
              </div>
              <p className="text-sm text-[#A8A095]">
                Permanently deletes your authentication record, profile, saved
                trips, itineraries, bookmarked places, and feedback history.
              </p>
              <Button
                type="button"
                variant="destructive"
                onClick={() => setDeleteDialogOpen(true)}
              >
                Delete My Account &amp; Data
              </Button>
            </section>
          </>
        )}
      </div>

      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Permanent Deletion</DialogTitle>
            <DialogDescription>
              Type <strong>DELETE</strong> below to remove your account and all
              associated itineraries. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4 space-y-4">
            <Input
              aria-label="Type DELETE to confirm"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="DELETE"
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setDeleteDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={confirmText !== "DELETE" || deleting}
                onClick={handleDeleteAccount}
              >
                {deleting ? "Deleting..." : "Confirm Delete"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </PageShell>
  );
}
