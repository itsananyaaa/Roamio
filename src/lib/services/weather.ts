import "server-only";
import { CACHE_TTL, buildCacheKey, getOrFetch } from "@/lib/cache";
import { fetchJson } from "@/lib/http";
import type { WeatherDay, WeatherSummary } from "@/lib/types";

export const OPEN_METEO_ATTRIBUTION = "Weather data by Open-Meteo.com (CC BY 4.0)";

interface OpenMeteoForecastResponse {
  daily?: {
    time?: string[];
    temperature_2m_min?: number[];
    temperature_2m_max?: number[];
    precipitation_sum?: number[];
    weathercode?: number[];
  };
}

export function describeWmoCode(code: number): {
  condition: string;
  isRainy: boolean;
} {
  if (code === 0) return { condition: "Clear sky", isRainy: false };
  if (code <= 3) return { condition: "Partly cloudy", isRainy: false };
  if (code <= 48) return { condition: "Fog / mist", isRainy: false };
  if (code <= 57) return { condition: "Light drizzle", isRainy: true };
  if (code <= 67) return { condition: "Rain", isRainy: true };
  if (code <= 77) return { condition: "Snow", isRainy: true };
  if (code <= 82) return { condition: "Rain showers", isRainy: true };
  if (code <= 99) return { condition: "Thunderstorm", isRainy: true };
  return { condition: "Variable", isRainy: false };
}

function daysBetweenToday(dateStr: string): number {
  const now = new Date();
  const todayUtc = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate()
  );
  const target = new Date(`${dateStr}T00:00:00Z`).getTime();
  return Math.round((target - todayUtc) / 86_400_000);
}

export async function getWeatherForTrip(params: {
  lat: number;
  lng: number;
  startDate?: string;
  endDate?: string;
}): Promise<WeatherSummary> {
  const { lat, lng, startDate, endDate } = params;
  const roundedLat = lat.toFixed(2);
  const roundedLng = lng.toFixed(2);

  // Check if dates are beyond Open-Meteo's 16-day forecast horizon
  if (startDate && daysBetweenToday(startDate) > 15) {
    return {
      days: [],
      notice:
        "Live forecast available within 16 days of travel. Check seasonal climate patterns before packing.",
      attribution: OPEN_METEO_ATTRIBUTION,
      provenance: "estimated",
    };
  }

  const key = buildCacheKey(
    "weather",
    roundedLat,
    roundedLng,
    startDate ?? "now",
    endDate ?? "7d"
  );

  try {
    const res = await getOrFetch<WeatherSummary>(
      key,
      CACHE_TTL.WEATHER,
      async () => {
        const url = new URL("https://api.open-meteo.com/v1/forecast");
        url.searchParams.set("latitude", String(lat));
        url.searchParams.set("longitude", String(lng));
        url.searchParams.set(
          "daily",
          "weathercode,temperature_2m_max,temperature_2m_min,precipitation_sum"
        );
        url.searchParams.set("timezone", "auto");
        url.searchParams.set("forecast_days", "14");

        const data = await fetchJson<OpenMeteoForecastResponse>(url.toString(), {
          timeoutMs: 7500,
        });

        const times = data.daily?.time ?? [];
        const mins = data.daily?.temperature_2m_min ?? [];
        const maxs = data.daily?.temperature_2m_max ?? [];
        const precips = data.daily?.precipitation_sum ?? [];
        const codes = data.daily?.weathercode ?? [];

        let days: WeatherDay[] = times.map((date, i) => {
          const code = codes[i] ?? 0;
          const desc = describeWmoCode(code);
          const precip = precips[i] ?? 0;
          return {
            date,
            tempMinC: Math.round(mins[i] ?? 12),
            tempMaxC: Math.round(maxs[i] ?? 20),
            precipitationMm: Number(precip.toFixed(1)),
            weatherCode: code,
            condition: desc.condition,
            isRainy: desc.isRainy || precip >= 2.5,
            isLiveForecast: true,
          };
        });

        let notice: string | undefined;
        if (startDate && endDate) {
          const filtered = days.filter(
            (d) => d.date >= startDate && d.date <= endDate
          );
          if (filtered.length > 0) {
            days = filtered;
          } else {
            notice =
              "Live forecast available within 16 days of travel; showing nearest upcoming 7-day outlook.";
            days = days.slice(0, 7);
          }
        } else {
          days = days.slice(0, 7);
        }

        return {
          value: {
            days,
            notice,
            attribution: OPEN_METEO_ATTRIBUTION,
            provenance: "verified",
          },
          provenance: "verified",
        };
      }
    );

    return {
      ...res.value,
      provenance: res.stale ? "cached" : res.value.provenance,
    };
  } catch {
    return {
      days: [],
      notice:
        "Live Open-Meteo forecast temporarily unavailable — check local weather closer to departure.",
      attribution: OPEN_METEO_ATTRIBUTION,
      provenance: "estimated",
    };
  }
}
