import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { cn } from "@/lib/utils";

interface PageShellProps {
  children: React.ReactNode;
  className?: string;
  hideFooter?: boolean;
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
      <Header />
      <main id="main-content" className={cn("flex-1", className)}>
        {children}
      </main>
      {hideFooter ? null : <Footer />}
    </div>
  );
}
