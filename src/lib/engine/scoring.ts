import {
  FEEDBACK_MULTIPLIER_CAP,
  FEEDBACK_WEIGHT_DELTAS,
  SCORING_WEIGHTS,
} from "@/lib/engine/config";
import type { NormalizedPoi, WeatherDay } from "@/lib/types";

export interface FeedbackEntry {
  category: string;
  action: "accepted" | "skipped" | "replaced" | "saved";
}

export function computeFeedbackAdjustments(
  entries: FeedbackEntry[]
): Record<string, number> {
  const sums: Record<string, number> = {};
  for (const e of entries) {
    const cat = e.category.toLowerCase();
    const delta = FEEDBACK_WEIGHT_DELTAS[e.action] ?? 0;
    sums[cat] = (sums[cat] ?? 0) + delta;
  }
  const clamped: Record<string, number> = {};
  for (const [cat, total] of Object.entries(sums)) {
    clamped[cat] = Math.max(
      -FEEDBACK_MULTIPLIER_CAP,
      Math.min(FEEDBACK_MULTIPLIER_CAP, Number(total.toFixed(3)))
    );
  }
  return clamped;
}

export interface ScoringContext {
  interests: string[];
  budgetTier: "shoestring" | "moderate" | "elevated" | "luxury";
  accessibilityNeeds: string[];
  weather?: WeatherDay | null;
  categoryAdjustments?: Record<string, number>;
}

const BUDGET_ORDER = ["free", "shoestring", "moderate", "elevated"] as const;

export function scorePoi(poi: NormalizedPoi, ctx: ScoringContext): number {
  const cat = poi.category.toLowerCase();
  const interestsLower = ctx.interests.map((i) => i.toLowerCase());

  // w1: Interest match (0..1) + optional bounded feedback multiplier
  let interestScore = 0.35;
  if (interestsLower.length === 0) {
    interestScore = 0.65;
  } else if (interestsLower.includes(cat)) {
    interestScore = 1.0;
  } else if (
    (interestsLower.includes("culture") && (cat === "museum" || cat === "architecture")) ||
    (interestsLower.includes("food") && cat === "cafe") ||
    (interestsLower.includes("nature") && cat === "viewpoint") ||
    (interestsLower.includes("photography") && (cat === "viewpoint" || cat === "architecture"))
  ) {
    interestScore = 0.8;
  }

  const adj = ctx.categoryAdjustments?.[cat] ?? 0;
  interestScore = Math.max(0, Math.min(1, interestScore + adj));

  // w2: Popularity from Wikidata sitelinks & OSM tag richness (0..1)
  const sitelinkNorm = Math.min(1, poi.sitelinksCount / 40);
  const tagNorm = Math.min(1, poi.tagRichness / 8);
  const popularityScore = 0.65 * sitelinkNorm + 0.35 * tagNorm;

  // w3: Budget fit (0..1)
  const poiBudgetIdx = BUDGET_ORDER.indexOf(poi.estimatedCostTier);
  const userBudgetMap: Record<ScoringContext["budgetTier"], number> = {
    shoestring: 1,
    moderate: 2,
    elevated: 3,
    luxury: 3,
  };
  const targetIdx = userBudgetMap[ctx.budgetTier];
  const budgetScore =
    poiBudgetIdx <= targetIdx ? 1.0 : Math.max(0.25, 1 - (poiBudgetIdx - targetIdx) * 0.35);

  // w4: Weather suitability (0..1)
  let weatherScore = 0.75;
  if (ctx.weather?.isRainy) {
    weatherScore = poi.isIndoor ? 1.0 : 0.2;
  } else if (ctx.weather && !ctx.weather.isRainy) {
    weatherScore = poi.isIndoor ? 0.75 : 0.95;
  }

  // w5: Accessibility fit (0..1) — unknown stays neutral 0.5
  let accessibilityScore = 0.75;
  if (ctx.accessibilityNeeds.length > 0) {
    if (poi.wheelchairAccessible === "yes") accessibilityScore = 1.0;
    else if (poi.wheelchairAccessible === "limited") accessibilityScore = 0.55;
    else if (poi.wheelchairAccessible === "no") accessibilityScore = 0.1;
    else accessibilityScore = 0.5;
  }

  const total =
    SCORING_WEIGHTS.interestMatch * interestScore +
    SCORING_WEIGHTS.popularity * popularityScore +
    SCORING_WEIGHTS.budgetFit * budgetScore +
    SCORING_WEIGHTS.weatherSuitability * weatherScore +
    SCORING_WEIGHTS.accessibilityFit * accessibilityScore;

  return Number(total.toFixed(4));
}
