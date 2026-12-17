"use client";

import * as React from "react";
import { Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { KeyRound, Mail, ArrowRight, AlertCircle } from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import {
  createSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/browser";
import { loadGuestTripDraft } from "@/lib/auth/draftStorage";

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const configured = isSupabaseConfigured();

  const [mode, setMode] = React.useState<"signin" | "signup">("signin");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [displayName, setDisplayName] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(
    searchParams.get("error")
      ? "Sign-in verification failed. Please try again."
      : null
  );
  const [infoMsg, setInfoMsg] = React.useState<string | null>(null);
  const hasDraft = React.useSyncExternalStore(
    () => () => {},
    () => Boolean(loadGuestTripDraft()),
    () => false
  );

  const rawNext = searchParams.get("next") ?? "/saved";
  const nextPath =
    rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/saved";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setErrorMsg(
        "Supabase credentials are not configured in .env.local yet. Guest planning still works without an account."
      );
      return;
    }

    setLoading(true);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
        toast({
          title: "Welcome back",
          description: hasDraft
            ? "Your draft itinerary is ready to save."
            : "Signed in to your Roamio journal.",
          variant: "success",
        });
        router.push(nextPath);
        router.refresh();
      } else {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { display_name: displayName || email.split("@")[0] },
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
          },
        });
        if (error) throw error;

        if (data.session) {
          toast({
            title: "Account created",
            description: hasDraft
              ? "Your draft itinerary is ready to save."
              : "Signed in to your Roamio journal.",
            variant: "success",
          });
          router.push(nextPath);
          router.refresh();
          return;
        }

        if (data.user && data.user.identities?.length === 0) {
          setErrorMsg(
            "An account with this email already exists. Please sign in instead."
          );
          setMode("signin");
          return;
        }

        setInfoMsg(
          "Account created. Please confirm your email from your inbox, then sign in."
        );
        setMode("signin");
        toast({
          title: "Confirm your email",
          description: "Check your inbox before signing in.",
          variant: "success",
        });
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Authentication failed."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleOAuth = async (provider: "github" | "google") => {
    setErrorMsg(null);
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setErrorMsg("Supabase is not configured in .env.local.");
      return;
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
      },
    });
    if (error) setErrorMsg(error.message);
  };

  return (
    <div className="mx-auto max-w-md px-4 pt-32 pb-24 sm:px-6">
      <p className="micro-label text-[#C9A96E]">Roamio Journal Access</p>
      <h1 className="mt-2 font-display text-4xl font-normal text-[#F4EFE6]">
        {mode === "signin" ? "Return to your" : "Begin a"}{" "}
        <span className="italic">Journal</span>
      </h1>
      <p className="mt-2 text-sm text-[#A8A095]">
        Generate and explore trips freely as a guest. Sign in to save
        itineraries, bookmark places, and adapt recommendations.
      </p>

      {hasDraft ? (
        <div className="mt-5 rounded-lg border border-[#C9A96E]/40 bg-[#C9A96E]/10 p-3.5 text-xs text-[#F4EFE6]">
          You have an unsaved trip draft in this browser session. Sign in to
          save it to your account.
        </div>
      ) : null}

      {!configured ? (
        <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-[rgba(244,239,230,0.16)] bg-[#141418] p-4 text-xs text-[#A8A095]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#C9A96E]" aria-hidden="true" />
          <span>
            Running in local degraded mode (Supabase env variables not set).
            You can continue using{" "}
            <Link href="/planner" className="text-[#C9A96E] underline">
              Planner
            </Link>{" "}
            and{" "}
            <Link href="/nearby" className="text-[#C9A96E] underline">
              Nearby
            </Link>{" "}
            without signing in.
          </span>
        </div>
      ) : null}

      <div className="mt-6 rounded-xl border border-[rgba(244,239,230,0.12)] bg-[#141418] p-6">
        <div className="mb-5 grid grid-cols-2 gap-2 rounded-lg bg-[#0A0A0C] p-1">
          <button
            type="button"
            onClick={() => setMode("signin")}
            className={`micro-label min-h-[40px] rounded-md transition-colors ${
              mode === "signin"
                ? "bg-[#C9A96E] text-[#0A0A0C] font-semibold"
                : "text-[#A8A095] hover:text-[#F4EFE6]"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setMode("signup")}
            className={`micro-label min-h-[40px] rounded-md transition-colors ${
              mode === "signup"
                ? "bg-[#C9A96E] text-[#0A0A0C] font-semibold"
                : "text-[#A8A095] hover:text-[#F4EFE6]"
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "signup" ? (
            <div className="space-y-1.5">
              <label
                htmlFor="login-name"
                className="micro-label block text-[#A8A095]"
              >
                Display Name
              </label>
              <Input
                id="login-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Ananya"
                maxLength={80}
              />
            </div>
          ) : null}

          <div className="space-y-1.5">
            <label
              htmlFor="login-email"
              className="micro-label block text-[#A8A095]"
            >
              Email
            </label>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-[#A8A095]"
                aria-hidden="true"
              />
              <Input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="pl-9"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="login-password"
              className="micro-label block text-[#A8A095]"
            >
              Password
            </label>
            <div className="relative">
              <KeyRound
                className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-[#A8A095]"
                aria-hidden="true"
              />
              <Input
                id="login-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="pl-9"
              />
            </div>
          </div>

          {infoMsg ? (
            <p
              role="status"
              className="rounded-md border border-[#7A8B7B]/50 bg-[#7A8B7B]/15 p-3 text-xs text-[#F4EFE6]"
            >
              {infoMsg}
            </p>
          ) : null}

          {errorMsg ? (
            <p role="alert" className="text-xs text-red-300">
              {errorMsg}
            </p>
          ) : null}

          <Button type="submit" disabled={loading} className="w-full">
            <span>
              {loading
                ? "Authenticating..."
                : mode === "signin"
                  ? "Sign In"
                  : "Create Account"}
            </span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </form>

        <div className="my-5 flex items-center gap-3 text-xs text-[#A8A095]">
          <span className="h-px flex-1 bg-[rgba(244,239,230,0.12)]" />
          <span>or continue with</span>
          <span className="h-px flex-1 bg-[rgba(244,239,230,0.12)]" />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Button
            type="button"
            variant="secondary"
            onClick={() => handleOAuth("google")}
            disabled={!configured}
          >
            Google
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => handleOAuth("github")}
            disabled={!configured}
          >
            GitHub
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <PageShell>
      <Suspense
        fallback={
          <div className="mx-auto max-w-md px-4 pt-36 pb-24 text-sm text-[#A8A095]">
            Loading journal access...
          </div>
        }
      >
        <LoginFormContent />
      </Suspense>
    </PageShell>
  );
}
