import { Suspense } from "react";
import { DestinationClient } from "@/components/destinations/DestinationClient";
import { PageShell } from "@/components/layout/PageShell";
import { SkeletonCard } from "@/components/ui/skeleton";

async function DestinationResolver({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ name?: string; lat?: string; lng?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  return (
    <DestinationClient
      slug={slug}
      queryName={sp.name}
      queryLat={sp.lat}
      queryLng={sp.lng}
    />
  );
}

export default function DestinationPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ name?: string; lat?: string; lng?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <PageShell>
          <div className="mx-auto max-w-7xl px-4 pt-32 pb-24">
            <SkeletonCard />
          </div>
        </PageShell>
      }
    >
      <DestinationResolver params={params} searchParams={searchParams} />
    </Suspense>
  );
}
