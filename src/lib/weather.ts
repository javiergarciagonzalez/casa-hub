export interface WmoMapping {
  label: string;
  iconName:
    | "Sun"
    | "Moon"
    | "CloudSun"
    | "Cloud"
    | "CloudFog"
    | "CloudRain"
    | "Snowflake"
    | "CloudDrizzle"
    | "CloudLightning";
}

export interface DailyForecastItem {
  date: string;
  weatherCode: number;
  label: string;
  iconName: WmoMapping["iconName"];
  tempMax: number;
  tempMin: number;
  precipitationProb: number;
}

export interface WeatherForecast {
  unavailable?: boolean;
  stale?: boolean;
  locationName: string;
  updatedAt: string;
  current?: {
    temperature: number;
    apparentTemperature: number;
    humidity: number;
    windSpeed: number;
    weatherCode: number;
    label: string;
    iconName: WmoMapping["iconName"];
    isDay: boolean;
  };
  daily?: DailyForecastItem[];
}

interface CacheEntry {
  data: WeatherForecast;
  expiresAt: number;
}

const CACHE_TTL_MS = 15 * 60 * 1000;
const weatherCache = new Map<string, CacheEntry>();

export function clearWeatherCache(): void {
  weatherCache.clear();
}

export function mapWmoCode(code: number, isDay = true): WmoMapping {
  if (code === 0) {
    return { label: "Despejado", iconName: isDay ? "Sun" : "Moon" };
  }
  if (code >= 1 && code <= 2) {
    return { label: "Poco nuboso", iconName: "CloudSun" };
  }
  if (code === 3) {
    return { label: "Nublado", iconName: "Cloud" };
  }
  if (code === 45 || code === 48) {
    return { label: "Niebla", iconName: "CloudFog" };
  }
  if (code >= 51 && code <= 67) {
    return { label: "Lluvia", iconName: "CloudRain" };
  }
  if (code >= 71 && code <= 77) {
    return { label: "Nieve", iconName: "Snowflake" };
  }
  if (code >= 80 && code <= 82) {
    return { label: "Chubascos", iconName: "CloudDrizzle" };
  }
  if (code >= 85 && code <= 86) {
    return { label: "Nieve", iconName: "Snowflake" };
  }
  if (code >= 95 && code <= 99) {
    return { label: "Tormenta", iconName: "CloudLightning" };
  }
  return { label: "Variable", iconName: "CloudSun" };
}

export async function getWeatherForecast(
  lat: number,
  lon: number,
  locationName: string,
  forceRefresh = false
): Promise<WeatherForecast> {
  const key = `${lat.toFixed(2)},${lon.toFixed(2)}`;
  const now = Date.now();
  const cached = weatherCache.get(key);

  if (!forceRefresh && cached && cached.expiresAt > now) {
    return cached.data;
  }

  const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(
    lat
  )}&longitude=${encodeURIComponent(
    lon
  )}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=5`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(url, { signal: controller.signal, cache: "no-store" });
    if (!res.ok) {
      throw new Error(`Open-Meteo HTTP ${res.status}`);
    }
    const json = await res.json();

    const isDay = Boolean(json.current?.is_day ?? 1);
    const currentCode = Number(json.current?.weather_code ?? 0);
    const currentMapped = mapWmoCode(currentCode, isDay);

    const times: string[] = Array.isArray(json.daily?.time) ? json.daily.time : [];
    const codes: number[] = Array.isArray(json.daily?.weather_code)
      ? json.daily.weather_code
      : [];
    const maxs: number[] = Array.isArray(json.daily?.temperature_2m_max)
      ? json.daily.temperature_2m_max
      : [];
    const mins: number[] = Array.isArray(json.daily?.temperature_2m_min)
      ? json.daily.temperature_2m_min
      : [];
    const probs: number[] = Array.isArray(json.daily?.precipitation_probability_max)
      ? json.daily.precipitation_probability_max
      : [];

    const daily: DailyForecastItem[] = times.slice(0, 5).map((dateStr, idx) => {
      const code = Number(codes[idx] ?? 0);
      const mapped = mapWmoCode(code, true);
      return {
        date: dateStr,
        weatherCode: code,
        label: mapped.label,
        iconName: mapped.iconName,
        tempMax: Math.round(Number(maxs[idx] ?? 0)),
        tempMin: Math.round(Number(mins[idx] ?? 0)),
        precipitationProb: Math.round(Number(probs[idx] ?? 0)),
      };
    });

    const data: WeatherForecast = {
      locationName,
      updatedAt: new Date().toISOString(),
      current: {
        temperature: Math.round(Number(json.current?.temperature_2m ?? 0)),
        apparentTemperature: Math.round(Number(json.current?.apparent_temperature ?? 0)),
        humidity: Math.round(Number(json.current?.relative_humidity_2m ?? 0)),
        windSpeed: Math.round(Number(json.current?.wind_speed_10m ?? 0)),
        weatherCode: currentCode,
        label: currentMapped.label,
        iconName: currentMapped.iconName,
        isDay,
      },
      daily,
    };

    weatherCache.set(key, {
      data,
      expiresAt: now + CACHE_TTL_MS,
    });

    return data;
  } catch {
    if (cached) {
      return { ...cached.data, stale: true };
    }
    return {
      unavailable: true,
      locationName,
      updatedAt: new Date().toISOString(),
    };
  } finally {
    clearTimeout(timeout);
  }
}
