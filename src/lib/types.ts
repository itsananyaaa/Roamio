export type Provenance = "verified" | "estimated" | "cached" | "offline-seed";

export interface ApiMeta {
  provenance: Provenance;
  cachedAt?: string;
  warnings?: string[];
  attribution?: string;
}

export interface ApiSuccess<T> {
  data: T;
  meta: ApiMeta;
}

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
  };
}

export interface PlaceCandidate {
  name: string;
  country?: string;
  region?: string;
  lat: number;
  lng: number;
  osmId?: string;
  type?: string;
  provenance?: Provenance;
}

export interface NormalizedPoi {
  id: string;
  osmId: string;
  name: string;
  category: string;
  description: string;
  lat: number;
  lng: number;
  openingHours: string;
  isOpeningHoursVerified: boolean;
  isIndoor: boolean;
  wheelchairAccessible: "yes" | "limited" | "no" | "unknown";
  wikipediaTitle?: string;
  wikidataId?: string;
  sitelinksCount: number;
  tagRichness: number;
  estimatedDurationMins: number;
  estimatedCostTier: "free" | "shoestring" | "moderate" | "elevated";
  provenance: Provenance;
}

export interface WeatherDay {
  date: string;
  tempMinC: number;
  tempMaxC: number;
  precipitationMm: number;
  weatherCode: number;
  condition: string;
  isRainy: boolean;
  isLiveForecast: boolean;
}

export interface WeatherSummary {
  days: WeatherDay[];
  notice?: string;
  attribution: string;
  provenance: Provenance;
}

export interface ImageAttribution {
  url: string;
  credit: string;
  creditUrl?: string;
  source: "unsplash" | "pexels" | "commons" | "local";
  provenance: Provenance;
}

export interface RouteLegEstimate {
  distanceMeters: number;
  durationMins: number;
  isEstimated: boolean;
  provenance: Provenance;
  geometry?: Array<[number, number]>;
}

export interface ItineraryItemDTO {
  id: string;
  placeName: string;
  category: string;
  description: string;
  lat: number;
  lng: number;
  osmId: string;
  durationMins: number;
  openingHours: string;
  openingHoursVerified: boolean;
  costTier: string;
  travelMinsToNext: number | null;
  travelEstimated: boolean;
  distanceMetersToNext?: number | null;
  imageUrl?: string;
  imageCredit?: string;
  notes: string;
  isIndoor: boolean;
  wheelchairAccessible: "yes" | "limited" | "no" | "unknown";
  provenance: Provenance;
}

export interface ItineraryDayDTO {
  dayNumber: number;
  date: string;
  theme: string;
  weather: WeatherDay | null;
  items: ItineraryItemDTO[];
  indoorAlternatives: ItineraryItemDTO[];
  routeGeometry?: Array<[number, number]>;
  routeSource?: "osrm" | "estimated";
  routeDistanceMeters?: number;
}

export interface TripDraftDTO {
  id: string;
  title: string;
  destination: {
    name: string;
    slug: string;
    lat: number;
    lng: number;
  };
  startDate: string;
  endDate: string;
  travelers: number;
  budget: {
    tier: "shoestring" | "moderate" | "elevated" | "luxury";
    currency: string;
    estimatedPerDay?: string;
  };
  style: string;
  pace: "relaxed" | "balanced" | "packed";
  transport: "walking" | "transit" | "driving";
  days: ItineraryDayDTO[];
  isPublic?: boolean;
  warnings?: string[];
}
