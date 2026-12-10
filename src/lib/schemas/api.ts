import { z } from "zod";

export const geocodeQuerySchema = z
  .object({
    q: z.string().trim().min(1).max(120),
  })
  .strict();

export const reverseQuerySchema = z
  .object({
    lat: z.coerce.number().min(-90).max(90),
    lng: z.coerce.number().min(-180).max(180),
  })
  .strict();

export const weatherQuerySchema = z
  .object({
    lat: z.coerce.number().min(-90).max(90),
    lng: z.coerce.number().min(-180).max(180),
    start: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    end: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
  })
  .strict();

export const plannerGenerateSchema = z
  .object({
    destination: z
      .object({
        name: z.string().trim().min(1).max(120),
        lat: z.number().min(-90).max(90),
        lng: z.number().min(-180).max(180),
        slug: z.string().trim().min(1).max(120),
      })
      .strict(),
    startDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    endDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    durationDays: z.number().int().min(1).max(14).optional(),
    durationHours: z.number().min(1).max(12).optional(),
    travelers: z.number().int().min(1).max(20).default(2),
    budget: z
      .object({
        tier: z.enum(["shoestring", "moderate", "elevated", "luxury"]),
        currency: z.string().trim().min(3).max(5).default("USD"),
      })
      .strict(),
    style: z.string().trim().min(1).max(60).default("cultural"),
    interests: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
    pace: z.enum(["relaxed", "balanced", "packed"]).default("balanced"),
    accommodation: z
      .object({
        name: z.string().trim().max(120).optional(),
        lat: z.number().min(-90).max(90),
        lng: z.number().min(-180).max(180),
      })
      .strict()
      .optional(),
    transport: z.enum(["walking", "transit", "driving"]).default("walking"),
    dietary: z.array(z.string().trim().max(40)).max(8).default([]),
    accessibility: z.array(z.string().trim().max(40)).max(8).default([]),
  })
  .strict();

export const itineraryItemSchema = z
  .object({
    id: z.string().trim().min(1).max(120),
    placeName: z.string().trim().min(1).max(160),
    category: z.string().trim().min(1).max(60),
    description: z.string().trim().max(600).default(""),
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    osmId: z.string().trim().max(120).default("custom"),
    durationMins: z.number().int().min(5).max(720),
    openingHours: z.string().trim().max(200),
    openingHoursVerified: z.boolean(),
    costTier: z.string().trim().max(40),
    travelMinsToNext: z.number().int().min(0).max(600).nullable(),
    travelEstimated: z.boolean(),
    notes: z.string().trim().max(500).default(""),
    isIndoor: z.boolean().default(false),
    wheelchairAccessible: z
      .enum(["yes", "limited", "no", "unknown"])
      .default("unknown"),
    provenance: z.enum(["verified", "estimated", "cached", "offline-seed"]),
  })
  .strict();

export const regenerateDaySchema = z
  .object({
    tripDraft: z
      .object({
        destination: z
          .object({
            name: z.string().trim().min(1).max(120),
            slug: z.string().trim().min(1).max(120),
            lat: z.number().min(-90).max(90),
            lng: z.number().min(-180).max(180),
          })
          .strict(),
        pace: z.enum(["relaxed", "balanced", "packed"]).default("balanced"),
        transport: z.enum(["walking", "transit", "driving"]).default("walking"),
        budgetTier: z
          .enum(["shoestring", "moderate", "elevated", "luxury"])
          .default("moderate"),
        interests: z.array(z.string().max(40)).max(12).default([]),
        days: z.array(z.any()).max(14),
      })
      .strict(),
    dayNumber: z.number().int().min(1).max(14),
    locked: z.array(z.string().max(120)).max(20).default([]),
  })
  .strict();

export const alternativesSchema = z
  .object({
    item: z
      .object({
        id: z.string().max(120).optional(),
        placeName: z.string().trim().min(1).max(160),
        category: z.string().trim().min(1).max(60),
        lat: z.number().min(-90).max(90),
        lng: z.number().min(-180).max(180),
      })
      .strict(),
    tripContext: z
      .object({
        destinationName: z.string().trim().max(120).optional(),
        excludeOsmIds: z.array(z.string().max(120)).max(80).default([]),
        budgetTier: z
          .enum(["shoestring", "moderate", "elevated", "luxury"])
          .default("moderate"),
      })
      .strict(),
  })
  .strict();

export const nearbySchema = z
  .object({
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
    manualPlace: z.string().trim().min(1).max(120).optional(),
    minutesAvailable: z.number().int().min(60).max(360),
    radiusMode: z.enum(["walkable", "transit", "wide"]).default("walkable"),
    interests: z.array(z.string().trim().max(40)).max(10).default([]),
    budget: z
      .enum(["shoestring", "moderate", "elevated", "luxury"])
      .default("moderate"),
    activityType: z
      .enum(["any", "indoor", "outdoor", "food", "culture"])
      .default("any"),
  })
  .strict()
  .refine((v) => (v.lat !== undefined && v.lng !== undefined) || Boolean(v.manualPlace), {
    message: "Provide coordinates (lat, lng) or a manualPlace name.",
  });

export const feedbackSchema = z
  .object({
    osmId: z.string().trim().max(120).optional(),
    category: z.string().trim().min(1).max(60),
    action: z.enum(["accepted", "skipped", "replaced", "saved"]),
  })
  .strict();
