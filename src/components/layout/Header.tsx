"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Menu, Bookmark, User } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { href: "/explore", label: "Explore" },
  { href: "/planner", label: "Planner" },
  { href: "/nearby", label: "Nearby" },
  { href: "/flights", label: "Flights" },
];

export function Header() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = React.useState(false);
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "no-print fixed inset-x-0 top-0 z-40 transition-colors duration-300",
        scrolled
          ? "surface-glass border-b border-[rgba(244,239,230,0.12)]"
          : "bg-gradient-to-b from-[#0A0A0C]/85 via-[#0A0A0C]/45 to-transparent"
      )}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-4 py-3.5 sm:px-6 lg:px-10">
        {/* Left: Italic serif wordmark */}
        <Link
          href="/"
          aria-label="Roamio home"
          className="inline-flex min-h-[44px] shrink-0 items-center font-display text-2xl italic font-medium tracking-tight text-[#F4EFE6] transition-colors hover:text-[#C9A96E]"
        >
          Roamio
        </Link>

        {/* Center: Horizontal side-by-side navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-8"
        >
          <ul className="flex flex-row items-center gap-7">
            {NAV_LINKS.map((item) => {
              const active =
                pathname === item.href ||
                (item.href !== "/" && pathname?.startsWith(item.href));
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={cn(
                      "micro-label inline-flex min-h-[44px] items-center whitespace-nowrap transition-colors",
                      active
                        ? "text-[#C9A96E]"
                        : "text-[#F4EFE6]/85 hover:text-[#C9A96E]"
                    )}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Right: Quick icons, underlined CTA, and mobile drawer */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="hidden md:flex items-center gap-2.5">
            <Link
              href="/saved"
              aria-label="Saved places and trips"
              className={cn(
                "inline-flex h-11 w-11 items-center justify-center rounded-full border border-[rgba(244,239,230,0.14)] text-[#F4EFE6]/85 transition-colors hover:border-[#C9A96E] hover:text-[#C9A96E]",
                pathname === "/saved" && "border-[#C9A96E] text-[#C9A96E]"
              )}
            >
              <Bookmark className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/profile"
              aria-label="Account and preferences"
              className={cn(
                "inline-flex h-11 w-11 items-center justify-center rounded-full border border-[rgba(244,239,230,0.14)] text-[#F4EFE6]/85 transition-colors hover:border-[#C9A96E] hover:text-[#C9A96E]",
                pathname === "/profile" && "border-[#C9A96E] text-[#C9A96E]"
              )}
            >
              <User className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <Link
            href="/planner"
            className="micro-label hidden sm:inline-flex min-h-[44px] items-center gap-1.5 border-b border-[#C9A96E]/75 pb-0.5 text-[#F4EFE6] transition-colors hover:border-[#C9A96E] hover:text-[#C9A96E]"
          >
            <ArrowUpRight className="h-3.5 w-3.5 text-[#C9A96E]" aria-hidden="true" />
            <span>Plan a Journey</span>
          </Link>

          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <button
                type="button"
                aria-label="Open navigation menu"
                className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-[rgba(244,239,230,0.14)] bg-[#141418]/70 text-[#F4EFE6] md:hidden"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
            </SheetTrigger>
            <SheetContent side="right">
              <SheetHeader>
                <SheetTitle className="font-display italic text-3xl">
                  Roamio
                </SheetTitle>
              </SheetHeader>
              <nav aria-label="Mobile navigation" className="mt-6 flex flex-col gap-2">
                {NAV_LINKS.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className="flex min-h-[44px] items-center justify-between border-b border-[rgba(244,239,230,0.1)] px-1 font-display text-2xl text-[#F4EFE6] hover:text-[#C9A96E]"
                  >
                    <span>{item.label}</span>
                    <ArrowUpRight className="h-4 w-4 text-[#C9A96E]" aria-hidden="true" />
                  </Link>
                ))}
                <Link
                  href="/saved"
                  onClick={() => setOpen(false)}
                  className="flex min-h-[44px] items-center justify-between border-b border-[rgba(244,239,230,0.1)] px-1 font-display text-2xl text-[#F4EFE6] hover:text-[#C9A96E]"
                >
                  <span>Saved</span>
                  <Bookmark className="h-4 w-4 text-[#C9A96E]" aria-hidden="true" />
                </Link>
                <Link
                  href="/profile"
                  onClick={() => setOpen(false)}
                  className="flex min-h-[44px] items-center justify-between border-b border-[rgba(244,239,230,0.1)] px-1 font-display text-2xl text-[#F4EFE6] hover:text-[#C9A96E]"
                >
                  <span>Profile</span>
                  <User className="h-4 w-4 text-[#C9A96E]" aria-hidden="true" />
                </Link>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
