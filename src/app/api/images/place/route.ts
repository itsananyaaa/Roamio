import { NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit, getClientIdentifier } from "@/lib/ratelimit";
import { getPoiImage } from "@/lib/services/images";

export const maxDuration = 15;

const placeImageQuerySchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    city: z.string().trim().max(80).optional(),
    category: z.string().trim().max(40).optional(),
  })
  .strict();

export async function GET(request: Request) {
  const rl = checkRateLimit(`poi-img:${getClientIdentifier(request)}`, {
    capacity: 40,
    refillPerSecond: 2,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: { code: "RATE_LIMITED", message: "Too many image requests." } },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const { searchParams } = new URL(request.url);
  const parsed = placeImageQuerySchema.safeParse({
    name: searchParams.get("name") ?? "",
    city: searchParams.get("city") || undefined,
    category: searchParams.get("category") || undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "INVALID_QUERY", message: "Provide a valid place name." } },
      { status: 400 }
    );
  }

  const image = await getPoiImage(parsed.data);

  return NextResponse.json(
    {
      data: { image },
      meta: {
        provenance: image?.provenance ?? "offline-seed",
      },
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
      },
    }
  );
}
