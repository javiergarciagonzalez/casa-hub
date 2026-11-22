import { describe, it, expect, vi, beforeEach } from "vitest";
import { clearWeatherCache, getWeatherForecast, mapWmoCode } from "../weather";

describe("Weather utilities and cache", () => {
  beforeEach(() => {
    clearWeatherCache();
    vi.restoreAllMocks();
  });

  it("maps WMO codes correctly", () => {
    expect(mapWmoCode(0, true)).toEqual({ label: "Despejado", iconName: "Sun" });
    expect(mapWmoCode(0, false)).toEqual({ label: "Despejado", iconName: "Moon" });
    expect(mapWmoCode(61)).toEqual({ label: "Lluvia", iconName: "CloudRain" });
    expect(mapWmoCode(95)).toEqual({ label: "Tormenta", iconName: "CloudLightning" });
    expect(mapWmoCode(999)).toEqual({ label: "Variable", iconName: "CloudSun" });
  });

  it("caches Open-Meteo responses for 15 minutes", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        current: {
          temperature_2m: 21.4,
          apparent_temperature: 20.8,
          relative_humidity_2m: 45,
          weather_code: 0,
          wind_speed_10m: 12,
          is_day: 1,
        },
        daily: {
          time: ["2026-11-22", "2026-11-23"],
          weather_code: [0, 61],
          temperature_2m_max: [22, 18],
          temperature_2m_min: [10, 9],
          precipitation_probability_max: [5, 70],
        },
      }),
    });

    vi.stubGlobal("fetch", fetchMock);

    const first = await getWeatherForecast(40.4168, -3.7038, "Madrid");
    const second = await getWeatherForecast(40.4168, -3.7038, "Madrid");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(first.current?.temperature).toBe(21);
    expect(second.daily).toHaveLength(2);
  });
});
