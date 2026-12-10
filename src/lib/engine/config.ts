export const SCORING_WEIGHTS = {
  interestMatch: 0.35,
  popularity: 0.2,
  budgetFit: 0.15,
  weatherSuitability: 0.15,
  accessibilityFit: 0.15,
} as const;

export const PACE_STOPS_PER_DAY = {
  relaxed: 3,
  balanced: 5,
  packed: 6,
} as const;

export const BUDGET_PER_DAY_ESTIMATES: Record<
  "shoestring" | "moderate" | "elevated" | "luxury",
  string
> = {
  shoestring: "$45–$85 / day",
  moderate: "$90–$165 / day",
  elevated: "$170–$290 / day",
  luxury: "$300+ / day",
};

export const FEEDBACK_WEIGHT_DELTAS: Record<
  "accepted" | "saved" | "skipped" | "replaced",
  number
> = {
  accepted: 0.08,
  saved: 0.1,
  skipped: -0.08,
  replaced: -0.06,
};

export const FEEDBACK_MULTIPLIER_CAP = 0.3;
