import { CheckCircle2, Compass, Database } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type ProvenanceType = "verified" | "estimated" | "cached" | "offline-seed";

interface ProvenanceBadgeProps {
  provenance: ProvenanceType;
  label?: string;
  className?: string;
}

const PROVENANCE_CONFIG: Record<
  ProvenanceType,
  {
    variant: "verified" | "estimated" | "cached";
    defaultLabel: string;
    title: string;
    Icon: typeof CheckCircle2;
  }
> = {
  verified: {
    variant: "verified",
    defaultLabel: "Verified",
    title: "Sourced from OpenStreetMap, Wikidata, or Open-Meteo",
    Icon: CheckCircle2,
  },
  estimated: {
    variant: "estimated",
    defaultLabel: "Estimated",
    title: "Heuristic estimate (duration, budget tier, or haversine transit)",
    Icon: Compass,
  },
  cached: {
    variant: "cached",
    defaultLabel: "Cached",
    title: "Served from Roamio cache",
    Icon: Database,
  },
  "offline-seed": {
    variant: "cached",
    defaultLabel: "Offline Seed",
    title: "Served from bundled curated seed data",
    Icon: Database,
  },
};

export function ProvenanceBadge({
  provenance,
  label,
  className,
}: ProvenanceBadgeProps) {
  const cfg = PROVENANCE_CONFIG[provenance] ?? PROVENANCE_CONFIG.estimated;
  const Icon = cfg.Icon;
  return (
    <Badge
      variant={cfg.variant}
      title={cfg.title}
      className={cn("font-sans tracking-[0.12em]", className)}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{label ?? cfg.defaultLabel}</span>
    </Badge>
  );
}
