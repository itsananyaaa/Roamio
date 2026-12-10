"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

const TRAVEL_STYLES = [
  {
    id: "slow",
    title: "Slow Wandering",
    subtitle: "2–3 unhurried stops a day",
    description:
      "Leave space for lingering over morning coffee, backstreet bookshops, and golden-hour promenades without watching the clock.",
    image: "/images/editorial/dest-kyoto.jpg",
    href: "/planner?pace=relaxed",
  },
  {
    id: "spontaneous",
    title: "Spontaneous Sidequests",
    subtitle: "1–6 hours from where you stand",
    description:
      "Turn an unexpected gap between trains or meetings into a weather-aware walking loop with zero prior research.",
    image: "/images/editorial/dest-lisbon.jpg",
    href: "/nearby",
  },
  {
    id: "culture",
    title: "Architectural & Cultural",
    subtitle: "Museums, markets & living craft",
    description:
      "Cluster heritage quarters geographically so every walk links galleries, local kitchens, and quiet historic courtyards.",
    image: "/images/editorial/dest-marrakech.jpg",
    href: "/planner?style=cultural",
  },
  {
    id: "wilderness",
    title: "Wilderness & Coast",
    subtitle: "Viewpoints, trails & open skies",
    description:
      "Pair coastal trails and ridge viewpoints with indoor refuge backups whenever Open-Meteo forecasts rain or mountain fog.",
    image: "/images/editorial/dest-lofoten.jpg",
    href: "/planner?style=outdoors",
  },
];

export function TravelAccordion() {
  const [activeId, setActiveId] = React.useState<string>("culture");

  return (
    <section
      aria-labelledby="travel-accordion-heading"
      className="bg-[#0A0A0C] py-20 sm:py-28"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <div className="mb-10 text-center">
          <h2
            id="travel-accordion-heading"
            className="font-display text-4xl font-normal text-[#F4EFE6] sm:text-5xl"
          >
            How We <span className="italic">Travel</span>
          </h2>
          <p className="mt-2 font-display text-lg italic text-[#A8A095]">
            Different rhythms, same curiosity.
          </p>
        </div>

        {/* Desktop 4-column flex-grow accordion */}
        <div className="hidden h-[460px] gap-2 overflow-hidden rounded-xl border border-[rgba(244,239,230,0.12)] bg-[#141418] p-2 md:flex">
          {TRAVEL_STYLES.map((style) => {
            const isActive = activeId === style.id;
            return (
              <div
                key={style.id}
                onMouseEnter={() => setActiveId(style.id)}
                className={cn(
                  "relative flex flex-col justify-end overflow-hidden rounded-lg transition-[flex-grow] duration-500 ease-out",
                  isActive ? "flex-[2.4]" : "flex-[1]"
                )}
              >
                <Image
                  src={style.image}
                  alt={style.title}
                  fill
                  sizes="(max-width: 1200px) 40vw, 500px"
                  className={cn(
                    "object-cover transition-transform duration-700",
                    isActive ? "scale-105 opacity-85" : "scale-100 opacity-45"
                  )}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0C] via-[#0A0A0C]/55 to-transparent" />

                <button
                  type="button"
                  onClick={() => setActiveId(style.id)}
                  onFocus={() => setActiveId(style.id)}
                  aria-expanded={isActive}
                  className="relative z-10 flex h-full w-full flex-col justify-end p-5 text-left focus-visible:outline-2 focus-visible:outline-[#C9A96E]"
                >
                  <p className="micro-label text-[#C9A96E]">{style.subtitle}</p>
                  <h3 className="mt-1 font-display text-2xl italic font-medium text-[#F4EFE6] lg:text-3xl">
                    {style.title}
                  </h3>
                  {isActive ? (
                    <div className="mt-3 space-y-3">
                      <p className="max-w-sm text-sm leading-relaxed text-[#F4EFE6]/90">
                        {style.description}
                      </p>
                      <Link
                        href={style.href}
                        onClick={(e) => e.stopPropagation()}
                        className="micro-label inline-flex min-h-[44px] items-center gap-1.5 text-[#C9A96E] hover:underline"
                      >
                        <span>Open workspace</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  ) : null}
                </button>
              </div>
            );
          })}
        </div>

        {/* Mobile tap-to-expand vertical accordion */}
        <div className="space-y-3 md:hidden">
          {TRAVEL_STYLES.map((style) => {
            const isOpen = activeId === style.id;
            return (
              <div
                key={style.id}
                className="overflow-hidden rounded-xl border border-[rgba(244,239,230,0.14)] bg-[#141418]"
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setActiveId(isOpen ? "" : style.id)}
                  className="flex min-h-[56px] w-full items-center justify-between px-4 py-3 text-left"
                >
                  <div>
                    <p className="micro-label text-[#C9A96E]">
                      {style.subtitle}
                    </p>
                    <h3 className="font-display text-2xl italic text-[#F4EFE6]">
                      {style.title}
                    </h3>
                  </div>
                  <ChevronDown
                    className={cn(
                      "h-5 w-5 text-[#C9A96E] transition-transform",
                      isOpen && "rotate-180"
                    )}
                    aria-hidden="true"
                  />
                </button>
                {isOpen ? (
                  <div className="border-t border-[rgba(244,239,230,0.1)] p-4 space-y-3">
                    <div className="relative h-44 w-full overflow-hidden rounded-lg">
                      <Image
                        src={style.image}
                        alt={style.title}
                        fill
                        sizes="100vw"
                        className="object-cover"
                      />
                    </div>
                    <p className="text-sm leading-relaxed text-[#A8A095]">
                      {style.description}
                    </p>
                    <Link
                      href={style.href}
                      className="micro-label inline-flex min-h-[44px] items-center gap-1.5 text-[#C9A96E]"
                    >
                      <span>Open workspace</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
