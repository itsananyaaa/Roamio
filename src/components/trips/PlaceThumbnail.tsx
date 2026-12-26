"use client";

import * as React from "react";
import {
  Camera,
  Coffee,
  Compass,
  Landmark,
  MapPin,
  Mountain,
  Store,
  Trees,
  Utensils,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { ImageAttribution } from "@/lib/types";

const clientImageCache = new Map<string, ImageAttribution | null>();
const failedKeys = new Set<string>();

function getCategoryVisual(category: string) {
  const key = category.toLowerCase();
  if (key.includes("food") || key.includes("restaurant")) {
    return { Icon: Utensils, bg: "from-[#2d201a] to-[#141418]" };
  }
  if (key.includes("cafe") || key.includes("coffee")) {
    return { Icon: Coffee, bg: "from-[#2b221b] to-[#141418]" };
  }
  if (key.includes("museum") || key.includes("culture") || key.includes("historic")) {
    return { Icon: Landmark, bg: "from-[#242129] to-[#141418]" };
  }
  if (key.includes("nature") || key.includes("park") || key.includes("garden")) {
    return { Icon: Trees, bg: "from-[#1c2821] to-[#141418]" };
  }
  if (key.includes("viewpoint") || key.includes("peak")) {
    return { Icon: Mountain, bg: "from-[#1d232b] to-[#141418]" };
  }
  if (key.includes("market") || key.includes("shop")) {
    return { Icon: Store, bg: "from-[#292218] to-[#141418]" };
  }
  if (key.includes("photo")) {
    return { Icon: Camera, bg: "from-[#222229] to-[#141418]" };
  }
  if (key.includes("architecture")) {
    return { Icon: Compass, bg: "from-[#25221e] to-[#141418]" };
  }
  return { Icon: MapPin, bg: "from-[#21201d] to-[#141418]" };
}

interface PlaceThumbnailProps {
  name: string;
  city?: string;
  category: string;
  initialUrl?: string;
  initialCredit?: string;
  className?: string;
}

export function PlaceThumbnail({
  name,
  city,
  category,
  initialUrl,
  initialCredit,
  className,
}: PlaceThumbnailProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const cacheKey = `${name.trim().toLowerCase()}::${(city ?? "").trim().toLowerCase()}`;

  const [inView, setInView] = React.useState(false);
  const [imgError, setImgError] = React.useState(false);
  const [resolved, setResolved] = React.useState<ImageAttribution | null>(() => {
    if (initialUrl) {
      return {
        url: initialUrl,
        credit: initialCredit || "Roamio",
        source: "local",
        provenance: "cached",
      };
    }
    return clientImageCache.get(cacheKey) ?? null;
  });

  // Observe visibility so off-screen stop thumbnails don't trigger upstream fetches
  React.useEffect(() => {
    if (initialUrl || clientImageCache.has(cacheKey) || failedKeys.has(cacheKey)) {
      return;
    }
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: "200px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [cacheKey, initialUrl]);

  React.useEffect(() => {
    if (
      !inView ||
      initialUrl ||
      clientImageCache.has(cacheKey) ||
      failedKeys.has(cacheKey)
    ) {
      return;
    }

    let cancelled = false;
    const params = new URLSearchParams({ name, category });
    if (city) params.set("city", city);

    fetch(`/api/images/place?${params.toString()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (cancelled) return;
        const img: ImageAttribution | null = json?.data?.image ?? null;
        if (img?.url) {
          clientImageCache.set(cacheKey, img);
          setResolved(img);
        } else {
          clientImageCache.set(cacheKey, null);
        }
      })
      .catch(() => {
        failedKeys.add(cacheKey);
      });

    return () => {
      cancelled = true;
    };
  }, [inView, name, city, category, cacheKey, initialUrl]);

  const { Icon, bg } = getCategoryVisual(category);
  const showPhoto = Boolean(resolved?.url && !imgError);

  return (
    <div
      ref={containerRef}
      className={cn(
        "relative aspect-[4/3] w-full shrink-0 overflow-hidden rounded-lg border border-[rgba(244,239,230,0.1)] bg-gradient-to-br sm:w-32",
        bg,
        className
      )}
    >
      {showPhoto && resolved ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={resolved.url}
            alt={name}
            loading="lazy"
            decoding="async"
            onError={() => {
              failedKeys.add(cacheKey);
              setImgError(true);
            }}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
          {resolved.credit ? (
            resolved.creditUrl ? (
              <a
                href={resolved.creditUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                title={resolved.credit}
                className="no-print absolute right-1 bottom-1 max-w-[92%] truncate rounded bg-[#0A0A0C]/75 px-1.5 py-0.5 text-[9px] text-[#F4EFE6]/85 opacity-0 backdrop-blur-sm transition-opacity hover:text-[#C9A96E] group-hover:opacity-100"
              >
                {resolved.source === "commons"
                  ? "Commons"
                  : resolved.source === "unsplash"
                    ? "Unsplash"
                    : resolved.source === "pexels"
                      ? "Pexels"
                      : "Photo"}
              </a>
            ) : null
          ) : null}
        </>
      ) : (
        <div
          aria-hidden="true"
          className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-[#C9A96E]/70"
        >
          <Icon className="h-5 w-5" />
          <span className="font-mono text-[9px] uppercase tracking-wider text-[#A8A095]">
            {category}
          </span>
        </div>
      )}
    </div>
  );
}
