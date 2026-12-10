"use client";

import { PageShell } from "@/components/layout/PageShell";
import { ErrorState } from "@/components/ui/ErrorState";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <PageShell>
      <div className="mx-auto max-w-2xl px-4 pt-36 pb-24 sm:px-6">
        <ErrorState
          title="Unable to load this route"
          message={error.message || "An unexpected error occurred."}
          onRetry={reset}
        />
      </div>
    </PageShell>
  );
}
