"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import curatedData from "@/data/curated-destinations.json";
import { cn } from "@/lib/utils";

const POLAROID_TRANSFORMS = [
  { rotate: "-11deg", translateX: "-285px", translateY: "32px" },
  { rotate: "-7deg", translateX: "-204px", translateY: "-10px" },
  { rotate: "-4deg", translateX: "-122px", translateY: "22px" },
  { rotate: "-1deg", translateX: "-40px", translateY: "-20px" },
  { rotate: "2deg", translateX: "40px", translateY: "18px" },
  { rotate: "5deg", translateX: "122px", translateY: "-14px" },
  { rotate: "8deg", translateX: "204px", translateY: "24px" },
  { rotate: "12deg", translateX: "285px", translateY: "-8px" },
];

export function PolaroidFan() {
  const destinations = curatedData.destinations.slice(0, 8);
  const [activeIndex, setActiveIndex] = React.useState<number>(2);

  const leftList = destinations.slice(0, 4);
  const rightList = destinations.slice(4, 8);

  return (
    <section
      aria-labelledby="polaroid-fan-heading"
      className="relative overflow-hidden bg-[#0A0A0C] py-20 sm:py-28"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        {/* Heading */}
        <div className="mx-auto max-w-xl text-center">
          <p className="micro-label text-[#C9A96E]">Curated Field Index</p>
          <h2
            id="polaroid-fan-heading"
            className="font-display text-4xl font-normal leading-tight text-[#F4EFE6] sm:text-5xl"
          >
            <span className="italic">Destinations</span>
            <br />
            <span>Worth Wandering</span>
          </h2>
        </div>

        {/* Desktop interactive fan flanked by numbered indices */}
        <div className="mt-14 hidden items-center justify-between gap-4 lg:grid lg:grid-cols-12">
          {/* Left numbered list 01..04 */}
          <ol className="lg:col-span-2 space-y-1.5">
            {leftList.map((dest, idx) => {
              const isActive = activeIndex === idx;
              return (
                <li key={dest.slug}>
                  <Link
                    href={`/destinations/${dest.slug}`}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onFocus={() => setActiveIndex(idx)}
                    className={cn(
                      "micro-label flex min-h-[44px] items-center gap-2.5 rounded-md px-2 transition-colors",
                      isActive
                        ? "text-[#C9A96E]"
                        : "text-[#A8A095] hover:text-[#F4EFE6]"
                    )}
                  >
                    <span className="font-mono text-[11px]">
                      {String(idx + 1).padStart(2, "0")}.
                    </span>
                    <span className="font-semibold">{dest.name}</span>
                  </Link>
                </li>
              );
            })}
          </ol>

          {/* Center Polaroid Fan (wider spread for clarity) */}
          <div className="lg:col-span-8 relative flex h-[380px] items-center justify-center">
            {destinations.map((dest, idx) => {
              const isActive = activeIndex === idx;
              const t = POLAROID_TRANSFORMS[idx % POLAROID_TRANSFORMS.length];
              return (
                <Link
                  key={dest.slug}
                  href={`/destinations/${dest.slug}`}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onFocus={() => setActiveIndex(idx)}
                  aria-label={`Explore ${dest.name}, ${dest.country}`}
                  style={{
                    transform: isActive
                      ? `translate(${t.translateX}, -28px) rotate(0deg) scale(1.14)`
                      : `translate(${t.translateX}, ${t.translateY}) rotate(${t.rotate}) scale(1)`,
                    zIndex: isActive ? 30 : 20 - Math.abs(idx - activeIndex),
                  }}
                  className={cn(
                    "absolute w-40 rounded-sm bg-[#F4EFE6] p-2 pb-5 text-[#0A0A0C] shadow-2xl transition-all duration-300 ease-out focus-visible:outline-2 focus-visible:outline-[#C9A96E]",
                    isActive
                      ? "ring-2 ring-[#C9A96E]"
                      : "opacity-95 hover:opacity-100"
                  )}
                >
                  <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#141418]">
                    <Image
                      src={dest.image}
                      alt={`${dest.name}, ${dest.country}`}
                      fill
                      sizes="180px"
                      className="object-cover"
                    />
                  </div>
                  <p className="mt-2 truncate font-display text-sm italic font-medium text-[#141418]">
                    {dest.polaroidCaption}
                  </p>
                </Link>
              );
            })}
          </div>

          {/* Right numbered list 05..08 */}
          <ol className="lg:col-span-2 space-y-1.5 text-right">
            {rightList.map((dest, offset) => {
              const idx = offset + 4;
              const isActive = activeIndex === idx;
              return (
                <li key={dest.slug}>
                  <Link
                    href={`/destinations/${dest.slug}`}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onFocus={() => setActiveIndex(idx)}
                    className={cn(
                      "micro-label flex min-h-[44px] items-center justify-end gap-2.5 rounded-md px-2 transition-colors",
                      isActive
                        ? "text-[#C9A96E]"
                        : "text-[#A8A095] hover:text-[#F4EFE6]"
                    )}
                  >
                    <span className="font-semibold">{dest.name}</span>
                    <span className="font-mono text-[11px]">
                      {String(idx + 1).padStart(2, "0")}.
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </div>

        {/* Mobile / Tablet Snap-Scroll Polaroid Carousel */}
        <div
          aria-label="Destination Polaroid carousel"
          className="mt-10 flex gap-5 overflow-x-auto pb-4 snap-x snap-mandatory lg:hidden"
        >
          {destinations.map((dest, idx) => (
            <Link
              key={dest.slug}
              href={`/destinations/${dest.slug}`}
              className="snap-center shrink-0 w-56 rounded-sm bg-[#F4EFE6] p-2.5 pb-5 text-[#0A0A0C] shadow-xl"
            >
              <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#141418]">
                <Image
                  src={dest.image}
                  alt={`${dest.name}, ${dest.country}`}
                  fill
                  sizes="224px"
                  className="object-cover"
                />
              </div>
              <div className="mt-2.5 flex items-baseline justify-between gap-2">
                <p className="truncate font-display text-base italic font-medium text-[#141418]">
                  {dest.name}
                </p>
                <span className="font-mono text-[11px] text-[#555]">
                  {String(idx + 1).padStart(2, "0")}
                </span>
              </div>
            </Link>
          ))}
        </div>

        {/* Active destination micro-summary */}
        <div className="mt-8 text-center">
          <p className="text-sm text-[#A8A095]">
            <span className="font-mono text-xs text-[#C9A96E]">
              {String(activeIndex + 1).padStart(2, "0")} ·{" "}
              {destinations[activeIndex]?.country}
            </span>{" "}
            — {destinations[activeIndex]?.tagline}
          </p>
        </div>
      </div>
    </section>
  );
}
