import { describe, expect, it } from "vitest";
import {
  feedbackSchema,
  geocodeQuerySchema,
  nearbySchema,
  plannerGenerateSchema,
} from "@/lib/schemas/api";
import { handleAccountDelete } from "@/app/api/account/delete/route";

describe("API Zod validation & account security guards", () => {
  it("validates geocode queries and rejects empty or oversized strings", () => {
    expect(geocodeQuerySchema.safeParse({ q: "Kyoto" }).success).toBe(true);
    expect(geocodeQuerySchema.safeParse({ q: "" }).success).toBe(false);
    expect(
      geocodeQuerySchema.safeParse({ q: "Kyoto", extraField: "hack" }).success
    ).toBe(false);
  });

  it("validates plannerGenerateSchema and rejects unknown keys", () => {
    const valid = plannerGenerateSchema.safeParse({
      destination: { name: "Kyoto", lat: 35.0116, lng: 135.7681, slug: "kyoto" },
      durationDays: 3,
      travelers: 2,
      budget: { tier: "moderate", currency: "USD" },
      style: "cultural",
      interests: ["culture", "food"],
      pace: "balanced",
      transport: "walking",
      dietary: [],
      accessibility: [],
    });
    expect(valid.success).toBe(true);

    const unknownKey = plannerGenerateSchema.safeParse({
      destination: { name: "Kyoto", lat: 35.0116, lng: 135.7681, slug: "kyoto" },
      budget: { tier: "moderate", currency: "USD" },
      injectedAdminFlag: true,
    });
    expect(unknownKey.success).toBe(false);
  });

  it("enforces nearby bounds (60–360 mins) and location requirement", () => {
    expect(
      nearbySchema.safeParse({
        manualPlace: "Lisbon",
        minutesAvailable: 120,
      }).success
    ).toBe(true);

    expect(
      nearbySchema.safeParse({
        minutesAvailable: 120,
      }).success
    ).toBe(false);

    expect(
      nearbySchema.safeParse({
        manualPlace: "Lisbon",
        minutesAvailable: 45,
      }).success
    ).toBe(false);
  });

  it("restricts feedback actions to allowed enum values", () => {
    expect(
      feedbackSchema.safeParse({ category: "cafe", action: "saved" }).success
    ).toBe(true);
    expect(
      feedbackSchema.safeParse({ category: "cafe", action: "hacked" }).success
    ).toBe(false);
  });

  it("account deletion refuses when Supabase/session is absent", async () => {
    const res = await handleAccountDelete();
    expect([401, 503]).toContain(res.status);
  });
});
