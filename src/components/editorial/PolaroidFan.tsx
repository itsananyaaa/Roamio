"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import curatedData from "@/data/curated-destinations.json";
import { cn } from "@/lib/utils";

const POLAROID_TRANSFORMS = [
  { rotate: "-7deg", translateX: "-140px", translateY: "18px" },
  { rotate: "-4deg", translateX: "-95px", translateY: "-8px" },
  { rotate: "-2deg", translateX: "-48px", translateY: "12px" },
  { rotate: "1deg", translateX: "-8px", translateY: "-14px" },
  { rotate: "3deg", translateX: "34px", translateY: "10px" },
  { rotate: "5deg", translateX: "78px", translateY: "-6px" },
  { rotate: "7deg", translateX: "118px", translateY: "16px" },
  { rotate: "-5deg", translateX: "152px", translateY: "-10px" },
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
          <p className="micro-label mb-3 text-[#C9A96E]">Curated Field Index</p>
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
        <div className="mt-14 hidden items-center justify-between gap-6 lg:grid lg:grid-cols-12">
          {/* Left numbered list 01..04 */}
          <ol className="lg:col-span-3 space-y-1.5">
            {leftList.map((dest, idx) => {
              const isActive = activeIndex === idx;
              return (
                <li key={dest.slug}>
                  <Link
                    href={`/destinations/${dest.slug}`}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onFocus={() => setActiveIndex(idx)}
                    className={cn(
                      "micro-label flex min-h-[44px] items-center gap-3 rounded-md px-2 transition-colors",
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

          {/* Center Polaroid Fan */}
          <div className="lg:col-span-6 relative flex h-[340px] items-center justify-center">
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
                      ? `translate(${t.translateX}, -22px) rotate(0deg) scale(1.12)`
                      : `translate(${t.translateX}, ${t.translateY}) rotate(${t.rotate}) scale(1)`,
                    zIndex: isActive ? 30 : 10 + idx,
                  }}
                  className={cn(
                    "absolute w-40 rounded-sm bg-[#F4EFE6] p-2 pb-5 text-[#0A0A0C] shadow-2xl transition-all duration-300 ease-out focus-visible:outline-2 focus-visible:outline-[#C9A96E]",
                    isActive
                      ? "ring-2 ring-[#C9A96E]"
                      : "opacity-90 hover:opacity-100"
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
          <ol className="lg:col-span-3 space-y-1.5 text-right">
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
                      "micro-label flex min-h-[44px] items-center justify-end gap-3 rounded-md px-2 transition-colors",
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
          className="mt-10 flex gap-4 overflow-x-auto pb-4 snap-x snap-mandatory lg:hidden"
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
