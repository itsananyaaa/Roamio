import { Suspense } from "react";
import { PageShell } from "@/components/layout/PageShell";
import { ItineraryWorkspace } from "@/components/trips/ItineraryWorkspace";
import { SkeletonItinerary } from "@/components/ui/skeleton";

async function TripResolver({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ItineraryWorkspace tripId={id} />;
}

export default function TripDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <PageShell>
          <div className="mx-auto max-w-7xl px-4 pt-32 pb-24">
            <SkeletonItinerary />
          </div>
        </PageShell>
      }
    >
      <TripResolver params={params} />
    </Suspense>
  );
}
