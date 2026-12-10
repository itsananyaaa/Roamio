"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  useReducedMotion,
  type PanInfo,
} from "motion/react";
import { RotateCw, MapPin, Clock, Plus } from "lucide-react";
import { ProvenanceBadge } from "@/components/ui/ProvenanceBadge";
import { cn } from "@/lib/utils";

export interface FlipCardProps {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  coordinates: string;
  bestTime: string;
  costTier: string;
  description: string;
  image: string;
  className?: string;
}

export function FlipCard({
  slug,
  title,
  subtitle,
  coordinates,
  bestTime,
  costTier,
  description,
  image,
  className,
}: FlipCardProps) {
  const prefersReducedMotion = useReducedMotion();
  const [flipped, setFlipped] = React.useState(false);

  const mouseX = useMotionValue(0.5);
  const mouseY = useMotionValue(0.5);

  const tiltX = useSpring(useTransform(mouseY, [0, 1], [6, -6]), {
    stiffness: 260,
    damping: 26,
  });
  const tiltY = useSpring(useTransform(mouseX, [0, 1], [-6, 6]), {
    stiffness: 260,
    damping: 26,
  });

  const glareBg = useTransform([mouseX, mouseY], ([x, y]: number[]) => {
    return `radial-gradient(circle at ${x * 100}% ${y * 100}%, rgba(244, 239, 230, 0.22), transparent 60%)`;
  });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (prefersReducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    mouseX.set((e.clientX - rect.left) / rect.width);
    mouseY.set((e.clientY - rect.top) / rect.height);
  };

  const handleMouseLeave = () => {
    mouseX.set(0.5);
    mouseY.set(0.5);
  };

  const toggleFlip = () => setFlipped((prev) => !prev);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggleFlip();
    }
  };

  const handlePanEnd = (_: PointerEvent | MouseEvent | TouchEvent, info: PanInfo) => {
    if (Math.abs(info.offset.x) > 36) {
      toggleFlip();
    }
  };

  return (
    <div
      className={cn("perspective-1200 relative h-[400px] w-full", className)}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      <motion.div
        role="button"
        tabIndex={0}
        aria-pressed={flipped}
        aria-label={`${title} — ${flipped ? "showing details, activate to show photo" : "showing photo, activate to flip for coordinates and cost"}`}
        onClick={toggleFlip}
        onKeyDown={handleKeyDown}
        onPanEnd={handlePanEnd}
        style={
          prefersReducedMotion
            ? undefined
            : {
                rotateX: tiltX,
                rotateY: tiltY,
              }
        }
        className="preserve-3d relative h-full w-full cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9A96E]"
      >
        <motion.div
          animate={{ rotateY: flipped ? 180 : 0 }}
          transition={
            prefersReducedMotion
              ? { duration: 0.01 }
              : { type: "spring", stiffness: 220, damping: 24 }
          }
          className="preserve-3d relative h-full w-full"
        >
          {/* FRONT FACE */}
          <div className="backface-hidden absolute inset-0 overflow-hidden rounded-xl border border-[rgba(244,239,230,0.14)] bg-[#141418] shadow-xl">
            <Image
              src={image}
              alt={`${title} in ${subtitle}`}
              fill
              sizes="(max-width: 768px) 100vw, 320px"
              className="object-cover"
            />
            <div className="editorial-scrim absolute inset-0" />

            {/* Specular glare overlay */}
            {!prefersReducedMotion ? (
              <motion.div
                aria-hidden="true"
                style={{ background: glareBg }}
                className="pointer-events-none absolute inset-0 opacity-60"
              />
            ) : null}

            <div className="relative z-10 flex h-full flex-col justify-between p-5">
              <div className="flex items-center justify-between">
                <span className="micro-label rounded-full bg-[#0A0A0C]/70 px-3 py-1 text-[#C9A96E]">
                  Hidden Gem
                </span>
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#0A0A0C]/70 text-[#F4EFE6]">
                  <RotateCw className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>

              <div>
                <p className="micro-label text-[#C9A96E]">{subtitle}</p>
                <h3 className="mt-1 font-display text-3xl font-medium leading-tight text-[#F4EFE6]">
                  {title}
                </h3>
                <p className="mt-2 text-xs text-[#A8A095]">
                  Click, drag, or press Enter to flip
                </p>
              </div>
            </div>
          </div>

          {/* BACK FACE */}
          <div
            style={{ transform: "rotateY(180deg)" }}
            className="backface-hidden absolute inset-0 flex flex-col justify-between overflow-hidden rounded-xl border border-[#C9A96E]/35 bg-[#141418] p-5 shadow-2xl"
          >
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="micro-label text-[#C9A96E]">{subtitle}</p>
                  <h3 className="mt-1 font-display text-2xl font-medium text-[#F4EFE6]">
                    {title}
                  </h3>
                </div>
                <ProvenanceBadge provenance="estimated" />
              </div>

              <p className="text-sm leading-relaxed text-[#A8A095]">
                {description}
              </p>

              <dl className="space-y-2.5 border-t border-[rgba(244,239,230,0.12)] pt-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <dt className="flex items-center gap-1.5 text-[#A8A095]">
                    <MapPin className="h-3.5 w-3.5 text-[#C9A96E]" aria-hidden="true" />
                    <span>Coordinates</span>
                  </dt>
                  <dd className="font-mono text-[#F4EFE6]">{coordinates}</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="flex items-center gap-1.5 text-[#A8A095]">
                    <Clock className="h-3.5 w-3.5 text-[#C9A96E]" aria-hidden="true" />
                    <span>Best window</span>
                  </dt>
                  <dd className="font-mono text-[#F4EFE6]">{bestTime}</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[#A8A095]">Cost tier</dt>
                  <dd className="font-mono text-[#F4EFE6]">{costTier}</dd>
                </div>
              </dl>
            </div>

            <div className="flex items-center justify-between gap-2 pt-3 border-t border-[rgba(244,239,230,0.1)]">
              <span className="text-xs text-[#A8A095]">Tap card to flip back</span>
              <Link
                href={`/planner?destination=${encodeURIComponent(slug)}&spotlight=${encodeURIComponent(title)}`}
                onClick={(e) => e.stopPropagation()}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md bg-[#C9A96E] px-3.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#0A0A0C] transition-colors hover:bg-[#d7ba84]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add to Trip</span>
              </Link>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}
