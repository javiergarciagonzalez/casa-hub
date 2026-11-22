"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Sun,
  Moon,
  CloudSun,
  Cloud,
  CloudFog,
  CloudRain,
  Snowflake,
  CloudDrizzle,
  CloudLightning,
  Droplets,
  Wind,
  RefreshCw,
  MapPin,
} from "lucide-react";
import type { WeatherForecast, WmoMapping } from "@/lib/weather";
import {
  formatKitchenDate,
  formatKitchenTime,
  formatShortWeekday,
} from "@/lib/formatters";

function WeatherIcon({
  name,
  className = "w-8 h-8",
}: {
  name: WmoMapping["iconName"];
  className?: string;
}) {
  switch (name) {
    case "Sun":
      return <Sun className={`${className} text-amber-500`} />;
    case "Moon":
      return <Moon className={`${className} text-indigo-300`} />;
    case "CloudSun":
      return <CloudSun className={`${className} text-amber-400`} />;
    case "Cloud":
      return <Cloud className={`${className} text-slate-400`} />;
    case "CloudFog":
      return <CloudFog className={`${className} text-slate-400`} />;
    case "CloudRain":
      return <CloudRain className={`${className} text-sky-500`} />;
    case "CloudDrizzle":
      return <CloudDrizzle className={`${className} text-sky-400`} />;
    case "Snowflake":
      return <Snowflake className={`${className} text-cyan-400`} />;
    case "CloudLightning":
      return <CloudLightning className={`${className} text-violet-500`} />;
    default:
      return <CloudSun className={`${className} text-amber-400`} />;
  }
}

export function WeatherClockCard() {
  const [now, setNow] = useState<Date | null>(null);
  const [weather, setWeather] = useState<WeatherForecast | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const loadWeather = useCallback(async (force = false) => {
    setRefreshing(true);
    try {
      const res = await fetch(force ? "/api/weather?refresh=1" : "/api/weather");
      if (res.ok) {
        const data = (await res.json()) as WeatherForecast;
        setWeather(data);
      }
    } catch {
      // Degradado silencioso
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    setNow(new Date());
    const tick = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(tick);
  }, []);

  useEffect(() => {
    void loadWeather(false);
    const interval = window.setInterval(() => void loadWeather(false), 15 * 60 * 1000);
    return () => window.clearInterval(interval);
  }, [loadWeather]);

  const timeStr = now ? formatKitchenTime(now) : "--:--";
  const secsStr = now ? String(now.getSeconds()).padStart(2, "0") : "--";
  const dateStr = now ? formatKitchenDate(now) : "Cargando fecha...";

  return (
    <section className="rounded-3xl bg-white border border-stone-200/80 shadow-sm p-5 lg:p-6 flex flex-col justify-between gap-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Reloj y fecha */}
        <div>
          <div className="flex items-baseline gap-2">
            <span className="text-5xl lg:text-6xl font-bold tracking-tight num-tabular">
              {timeStr}
            </span>
            <span className="text-xl lg:text-2xl font-medium text-stone-500 num-tabular">
              :{secsStr}
            </span>
          </div>
          <p className="mt-1.5 text-base lg:text-lg text-stone-500 font-medium">
            {dateStr}
          </p>
        </div>

        {/* Tiempo actual */}
        <div className="flex items-center gap-4 bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 rounded-2xl px-4 py-3">
          {weather?.current ? (
            <>
              <WeatherIcon
                name={weather.current.iconName}
                className="w-12 h-12 shrink-0"
              />
              <div>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-bold num-tabular">
                    {weather.current.temperature}°C
                  </span>
                  <span className="text-sm font-medium text-stone-500">
                    {weather.current.label}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-500">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" />
                    {weather.locationName}
                  </span>
                  <span className="inline-flex items-center gap-1 num-tabular">
                    <Droplets className="w-3.5 h-3.5" />
                    {weather.current.humidity}%
                  </span>
                  <span className="inline-flex items-center gap-1 num-tabular">
                    <Wind className="w-3.5 h-3.5" />
                    {weather.current.windSpeed} km/h
                  </span>
                </div>
              </div>
            </>
          ) : (
            <div className="text-sm text-stone-500">
              {weather?.unavailable
                ? "Tiempo no disponible sin conexión"
                : "Cargando tiempo..."}
            </div>
          )}

          <button
            type="button"
            onClick={() => void loadWeather(true)}
            disabled={refreshing}
            className="min-h-[48px] min-w-[48px] rounded-xl flex items-center justify-center text-stone-500 hover:bg-stone-200/70 transition-colors"
            aria-label="Actualizar tiempo"
            title="Actualizar tiempo"
          >
            <RefreshCw className={`w-5 h-5 ${refreshing ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Previsión 5 días */}
      {weather?.daily && weather.daily.length > 0 && (
        <div className="grid grid-cols-5 gap-2 pt-3 border-t border-stone-200/80">
          {weather.daily.map((day, index) => (
            <div
              key={day.date}
              className="flex flex-col items-center justify-center rounded-2xl bg-stone-50 dark:bg-[#0a1326] py-2.5 px-1.5 text-center"
            >
              <span className="text-xs font-semibold text-stone-500">
                {index === 0 ? "Hoy" : formatShortWeekday(day.date)}
              </span>
              <WeatherIcon name={day.iconName} className="w-6 h-6 my-1.5" />
              <div className="text-xs font-semibold num-tabular">
                <span>{day.tempMax}°</span>
                <span className="text-stone-500 font-normal"> / {day.tempMin}°</span>
              </div>
              {day.precipitationProb > 20 && (
                <span className="mt-0.5 text-[11px] text-sky-600 dark:text-sky-300 font-medium num-tabular">
                  {day.precipitationProb}%
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
