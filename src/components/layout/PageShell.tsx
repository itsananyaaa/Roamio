import { Suspense } from "react";
import Link from "next/link";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { cn } from "@/lib/utils";

interface PageShellProps {
  children: React.ReactNode;
  className?: string;
  hideFooter?: boolean;
}

function HeaderFallback() {
  return (
    <header className="no-print fixed inset-x-0 top-0 z-40 bg-gradient-to-b from-[#0A0A0C]/80 via-[#0A0A0C]/35 to-transparent">
      <div className="mx-auto flex max-w-7xl items-start justify-between px-4 py-4 sm:px-6 lg:px-10">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center font-display text-2xl italic font-medium tracking-tight text-[#F4EFE6]"
        >
          Roamio
        </Link>
      </div>
    </header>
  );
}

export function PageShell({
  children,
  className,
  hideFooter = false,
}: PageShellProps) {
  return (
    <div className="min-h-screen flex flex-col bg-[#0A0A0C] text-[#F4EFE6]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-md focus:bg-[#C9A96E] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[#0A0A0C]"
      >
        Skip to main content
      </a>
      <Suspense fallback={<HeaderFallback />}>
        <Header />
      </Suspense>
      <main id="main-content" className={cn("flex-1", className)}>
        {children}
      </main>
      {hideFooter ? null : <Footer />}
    </div>
  );
}
