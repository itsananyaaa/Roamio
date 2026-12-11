import { expect, test } from "@playwright/test";

const MOCK_GEOCODE = {
  data: {
    results: [
      {
        name: "Kyoto",
        country: "Japan",
        region: "Kansai",
        lat: 35.0116,
        lng: 135.7681,
        osmId: "relation/3577958",
        type: "city",
      },
    ],
  },
  meta: { provenance: "verified" },
};

const MOCK_DESTINATION = {
  data: {
    slug: "kyoto",
    name: "Kyoto",
    country: "Japan",
    region: "Asia",
    overview: "Kyoto was the imperial capital of Japan for more than a millennium.",
    center: { lat: 35.0116, lng: 135.7681 },
    hero: {
      url: "/images/editorial/dest-kyoto.jpg",
      credit: "Roamio Editorial Archive",
    },
    weather: {
      days: [
        {
          date: "2026-12-12",
          tempMinC: 4,
          tempMaxC: 11,
          precipitationMm: 0,
          weatherCode: 1,
          condition: "Partly cloudy",
          isRainy: false,
          isLiveForecast: true,
        },
      ],
      attribution: "Weather data by Open-Meteo.com (CC BY 4.0)",
      provenance: "verified",
    },
    topPois: [
      {
        id: "node/1",
        osmId: "node/1",
        name: "Kiyomizu-dera Temple",
        category: "culture",
        description: "Historic wooden stage temple.",
        lat: 34.9949,
        lng: 135.785,
        openingHours: "06:00-18:00",
        isOpeningHoursVerified: true,
        isIndoor: false,
        wheelchairAccessible: "limited",
        sitelinksCount: 40,
        tagRichness: 5,
        estimatedDurationMins: 90,
        estimatedCostTier: "shoestring",
        provenance: "verified",
      },
    ],
    hiddenGems: [],
    food: [],
    transport: ["Walkable historic core"],
    budgetEstimate: {
      tier: "moderate",
      perDayRange: "$95–$165",
      provenance: "estimated",
    },
    bestTime: "Mar–May & Oct–Nov",
    tips: ["Verify local hours before arrival."],
  },
  meta: { provenance: "verified" },
};

const MOCK_PLANNER_TRIP = {
  data: {
    trip: {
      id: "draft-e2e",
      title: "Kyoto · 2 Days",
      destination: {
        name: "Kyoto",
        slug: "kyoto",
        lat: 35.0116,
        lng: 135.7681,
      },
      startDate: "2026-12-15",
      endDate: "2026-12-16",
      travelers: 2,
      budget: { tier: "moderate", currency: "USD" },
      style: "cultural",
      pace: "balanced",
      transport: "walking",
      days: [
        {
          dayNumber: 1,
          date: "2026-12-15",
          theme: "Day 1 · Heritage Quarters",
          weather: {
            date: "2026-12-15",
            tempMinC: 4,
            tempMaxC: 11,
            precipitationMm: 0,
            weatherCode: 1,
            condition: "Partly cloudy",
            isRainy: false,
            isLiveForecast: true,
          },
          items: [
            {
              id: "item-1",
              placeName: "Kiyomizu-dera Temple",
              category: "culture",
              description: "Eastern hillside temple.",
              lat: 34.9949,
              lng: 135.785,
              osmId: "node/1",
              durationMins: 90,
              openingHours: "06:00-18:00",
              openingHoursVerified: true,
              costTier: "shoestring",
              travelMinsToNext: 18,
              travelEstimated: true,
              notes: "",
              isIndoor: false,
              wheelchairAccessible: "limited",
              provenance: "verified",
            },
            {
              id: "item-2",
              placeName: "Nishiki Covered Market",
              category: "food",
              description: "Culinary arcade.",
              lat: 35.005,
              lng: 135.7649,
              osmId: "node/2",
              durationMins: 60,
              openingHours: "09:30-18:00",
              openingHoursVerified: true,
              costTier: "moderate",
              travelMinsToNext: null,
              travelEstimated: false,
              notes: "",
              isIndoor: true,
              wheelchairAccessible: "yes",
              provenance: "verified",
            },
          ],
          indoorAlternatives: [],
        },
        {
          dayNumber: 2,
          date: "2026-12-16",
          theme: "Day 2 · Northern Gardens",
          weather: null,
          items: [
            {
              id: "item-3",
              placeName: "Daitoku-ji Zen Complex",
              category: "culture",
              description: "Zen sub-temples.",
              lat: 35.0439,
              lng: 135.746,
              osmId: "node/3",
              durationMins: 75,
              openingHours: "Hours not listed — verify locally",
              openingHoursVerified: false,
              costTier: "shoestring",
              travelMinsToNext: null,
              travelEstimated: false,
              notes: "",
              isIndoor: true,
              wheelchairAccessible: "limited",
              provenance: "verified",
            },
          ],
          indoorAlternatives: [],
        },
      ],
    },
  },
  meta: { provenance: "verified" },
};

test.describe("Roamio End-to-End Flows", () => {
  test("1. Discover editorial sections, keyboard FlipCard, and search to destination page", async ({
    page,
  }) => {
    await page.route("**/api/geocode**", (route) =>
      route.fulfill({ json: MOCK_GEOCODE })
    );
    await page.route("**/api/destinations/kyoto**", (route) =>
      route.fulfill({ json: MOCK_DESTINATION })
    );

    await page.goto("/");
    await expect(page.getByRole("heading", { name: /Beyond\s*Places/i })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /Destinations\s*Worth Wandering/i })
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /How We\s*Travel/i })
    ).toBeVisible();

    // Keyboard-operable FlipCard
    const flipCard = page
      .getByRole("button", { name: /Daitoku-ji Sub-Temples/i })
      .first();
    await flipCard.focus();
    await flipCard.press("Enter");
    await expect(flipCard).toHaveAttribute("aria-pressed", "true");

    // Search -> Destination page
    const searchInput = page.locator("#hero-destination-search");
    await searchInput.fill("Kyoto");
    await page.getByRole("button", { name: "Discover" }).click();

    await expect(page).toHaveURL(/\/destinations\/kyoto/);
    await expect(page.getByRole("heading", { name: "Kyoto" })).toBeVisible();
    await expect(page.getByText("Kiyomizu-dera Temple")).toBeVisible();
    await expect(page.getByText(/Partly cloudy/i)).toBeVisible();
  });

  test("2 & 3. Planner multi-day generation, editing, and reload persistence", async ({
    page,
  }) => {
    await page.route("**/api/planner/generate", (route) =>
      route.fulfill({ json: MOCK_PLANNER_TRIP })
    );

    await page.goto("/planner");
    await page.getByRole("button", { name: /Kyoto\s*Japan/i }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: /Generate Itinerary/i }).click();

    await expect(page).toHaveURL(/\/trips\/draft/);
    await expect(page.getByText("Kiyomizu-dera Temple")).toBeVisible();
    await expect(page.getByText("Nishiki Covered Market")).toBeVisible();

    // Edit first stop duration and delete second stop, then reload to verify persistence
    await page
      .getByLabel("Duration for Kiyomizu-dera Temple")
      .selectOption("120");

    await page
      .getByRole("button", { name: /Remove Nishiki Covered Market/i })
      .click();
    await expect(
      page.getByRole("heading", { name: "Nishiki Covered Market" })
    ).toHaveCount(0);

    await page.reload();
    await expect(page.getByRole("heading", { name: "Kiyomizu-dera Temple" })).toBeVisible();
    await expect(
      page.getByLabel("Duration for Kiyomizu-dera Temple")
    ).toHaveValue("120");
    await expect(
      page.getByRole("heading", { name: "Nishiki Covered Market" })
    ).toHaveCount(0);
  });

  test("4. Nearby sidequest planner never triggers geolocation on load and supports manual city", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      (window as unknown as { __geoCalls: number }).__geoCalls = 0;
      Object.defineProperty(navigator, "geolocation", {
        value: {
          getCurrentPosition: () => {
            (window as unknown as { __geoCalls: number }).__geoCalls += 1;
          },
        },
        configurable: true,
      });
    });

    await page.route("**/api/nearby", (route) =>
      route.fulfill({
        json: {
          data: {
            center: { lat: 35.0116, lng: 135.7681, label: "Kyoto" },
            weather: {
              date: "2026-12-12",
              tempMinC: 6,
              tempMaxC: 11,
              precipitationMm: 6.4,
              weatherCode: 61,
              condition: "Rain",
              isRainy: true,
              isLiveForecast: true,
            },
            weatherAttribution: "Weather data by Open-Meteo.com (CC BY 4.0)",
            provenance: "verified",
            quests: [
              {
                id: "q-1",
                title: "Rain-Proof Cultural Detour",
                estimatedMinutes: 120,
                items: [
                  {
                    id: "n-1",
                    placeName: "Kyoto National Museum",
                    category: "museum",
                    description: "Indoor museum.",
                    lat: 34.9899,
                    lng: 135.7731,
                    osmId: "node/5",
                    durationMins: 95,
                    openingHours: "09:30-17:00",
                    openingHoursVerified: true,
                    costTier: "moderate",
                    travelMinsToNext: null,
                    travelEstimated: false,
                    notes: "",
                    isIndoor: true,
                    wheelchairAccessible: "yes",
                    provenance: "verified",
                  },
                ],
              },
            ],
          },
          meta: { provenance: "verified" },
        },
      })
    );

    await page.goto("/nearby");
    const geoCallsOnLoad = await page.evaluate(
      () => (window as unknown as { __geoCalls: number }).__geoCalls
    );
    expect(geoCallsOnLoad).toBe(0);

    await page.getByLabel(/Neighbourhood or city name/i).fill("Kyoto");
    await page.getByRole("button", { name: /Find Side Quests/i }).click();

    await expect(page.getByText("Rain-Proof Cultural Detour")).toBeVisible();
    await expect(page.getByText("Kyoto National Museum")).toBeVisible();
  });

  test("5. Flights renders safely without WebGL and displays static-dataset disclaimer", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const orig = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (
        this: HTMLCanvasElement,
        type: string,
        ...args: unknown[]
      ) {
        if (type === "webgl" || type === "webgl2" || type === "experimental-webgl") {
          return null;
        }
        return orig.apply(this, [type, ...args] as Parameters<typeof orig>);
      } as typeof orig;
    });

    await page.goto("/flights");
    await expect(
      page.getByText(
        /Visualizing global airport connectivity \(static route dataset\)/i
      )
    ).toBeVisible();
    await expect(page.getByText("2D Geo Fallback")).toBeVisible();
  });

  test("6 & 7. Account delete and protected endpoints reject unauthenticated calls", async ({
    request,
  }) => {
    const delRes = await request.delete("/api/account/delete");
    expect([401, 503]).toContain(delRes.status());

    const fbRes = await request.post("/api/feedback", {
      data: { category: "cafe", action: "saved" },
    });
    expect([401, 503]).toContain(fbRes.status());
  });

  test("8. Mobile 375px layout has no horizontal overflow on Discover and Planner", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");
    const overflowHome = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(overflowHome).toBe(false);

    await page.goto("/planner");
    const overflowPlanner = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(overflowPlanner).toBe(false);
  });
});
