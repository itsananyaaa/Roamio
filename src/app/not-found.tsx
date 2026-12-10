import Link from "next/link";
import { PageShell } from "@/components/layout/PageShell";

export default function NotFoundPage() {
  return (
    <PageShell>
      <div className="mx-auto flex max-w-xl flex-col items-center justify-center px-4 pt-40 pb-28 text-center">
        <p className="micro-label text-[#C9A96E]">404 · Off the Map</p>
        <h1 className="mt-3 font-display text-5xl font-normal text-[#F4EFE6]">
          Trail <span className="italic">Not Found</span>
        </h1>
        <p className="mt-4 text-sm text-[#A8A095]">
          The coordinates or journal page you requested aren&apos;t in our field
          notes.
        </p>
        <Link
          href="/"
          className="micro-label mt-8 inline-flex min-h-[44px] items-center rounded-md bg-[#C9A96E] px-6 font-semibold text-[#0A0A0C] hover:bg-[#d7ba84]"
        >
          Return to Discover
        </Link>
      </div>
    </PageShell>
  );
}
