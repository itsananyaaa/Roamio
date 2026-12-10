"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";

export const DynamicMap = dynamic(
  () => import("@/components/map/RoamioMap").then((m) => m.RoamioMap),
  {
    ssr: false,
    loading: () => (
      <Skeleton className="h-full min-h-[320px] w-full rounded-xl" />
    ),
  }
);
