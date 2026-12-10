import { PageShell } from "@/components/layout/PageShell";
import { SkeletonCard } from "@/components/ui/skeleton";

export default function GlobalLoading() {
  return (
    <PageShell>
      <div className="mx-auto max-w-7xl px-4 pt-32 pb-20 sm:px-6 lg:px-10">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </div>
    </PageShell>
  );
}
