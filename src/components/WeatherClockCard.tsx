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
  Umbrella,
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
      return <Sun className={`${className} text-amber-500 drop-shadow-sm`} />;
    case "Moon":
      return <Moon className={`${className} text-indigo-300 drop-shadow-sm`} />;
    case "CloudSun":
      return <CloudSun className={`${className} text-amber-400 drop-shadow-sm`} />;
    case "Cloud":
      return <Cloud className={`${className} text-slate-400`} />;
    case "CloudFog":
      return <CloudFog className={`${className} text-slate-400`} />;
    case "CloudRain":
      return <CloudRain className={`${className} text-sky-500 drop-shadow-sm`} />;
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
  const todayRain = weather?.daily?.[0]?.precipitationProb ?? 0;

  return (
    <section className="h-full rounded-[30px] bg-white border border-stone-200/80 shadow-sm p-5 lg:p-6 flex flex-col justify-between gap-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* XXL Clock & Date */}
        <div>
          <div className="flex items-baseline gap-2">
            <span className="text-6xl lg:text-[64px] leading-none font-extrabold tracking-tight num-tabular">
              {timeStr}
            </span>
            <span className="text-2xl font-bold text-stone-500 num-tabular">
              :{secsStr}
            </span>
          </div>
          <p className="mt-2 text-base lg:text-lg text-stone-500 font-semibold capitalize">
            {dateStr}
          </p>
        </div>

        {/* Visual Weather Hero Pill */}
        <div className="flex items-center gap-3.5 bg-gradient-to-br from-sky-500/12 via-amber-500/8 to-emerald-500/10 dark:from-[#162647] dark:to-[#0a1326] border border-stone-200/80 rounded-3xl px-4 py-3.5">
          {weather?.current ? (
            <>
              <div className="w-16 h-16 rounded-2xl bg-white/80 dark:bg-[#060b19]/60 flex items-center justify-center shrink-0 border border-white/60 dark:border-white/10 shadow-sm">
                <WeatherIcon name={weather.current.iconName} className="w-11 h-11" />
              </div>
              <div className="min-w-0">
                <div className="flex items-baseline gap-2">
                  <span className="text-4xl font-extrabold num-tabular leading-none">
                    {weather.current.temperature}°
                  </span>
                  <span className="text-sm font-bold text-stone-700 dark:text-slate-200 truncate">
                    {weather.current.label}
                  </span>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-stone-500">
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <MapPin className="w-3.5 h-3.5" />
                    {weather.locationName}
                  </span>
                  <span className="inline-flex items-center gap-1 num-tabular">
                    <Droplets className="w-3.5 h-3.5 text-sky-500" />
                    {weather.current.humidity}%
                  </span>
                  <span className="inline-flex items-center gap-1 num-tabular">
                    <Wind className="w-3.5 h-3.5" />
                    {weather.current.windSpeed} km/h
                  </span>
                  {todayRain >= 25 && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-700 dark:text-sky-300 font-bold num-tabular">
                      <Umbrella className="w-3 h-3" />
                      {todayRain}% lluvia
                    </span>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="text-sm font-medium text-stone-500 px-2">
              {weather?.unavailable
                ? "Tiempo no disponible sin conexión"
                : "Cargando tiempo..."}
            </div>
          )}

          <button
            type="button"
            onClick={() => void loadWeather(true)}
            disabled={refreshing}
            className="min-h-[48px] min-w-[48px] rounded-2xl flex items-center justify-center text-stone-500 hover:bg-white/70 dark:hover:bg-white/10 transition-colors shrink-0"
            aria-label="Actualizar tiempo"
            title="Actualizar tiempo"
          >
            <RefreshCw className={`w-5 h-5 ${refreshing ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* 5-Day Visual Forecast Strip */}
      {weather?.daily && weather.daily.length > 0 && (
        <div className="grid grid-cols-5 gap-2.5 pt-3 border-t border-stone-200/80">
          {weather.daily.map((day, index) => (
            <div
              key={day.date}
              className="flex flex-col items-center justify-center rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/60 py-2.5 px-2 text-center"
            >
              <span className="text-xs font-bold uppercase tracking-wide text-stone-500">
                {index === 0 ? "Hoy" : formatShortWeekday(day.date)}
              </span>
              <WeatherIcon name={day.iconName} className="w-8 h-8 my-1.5" />
              <div className="text-sm font-bold num-tabular">
                <span>{day.tempMax}°</span>
                <span className="text-stone-500 font-medium"> / {day.tempMin}°</span>
              </div>
              {day.precipitationProb >= 20 ? (
                <span className="mt-0.5 text-[11px] text-sky-600 dark:text-sky-300 font-bold num-tabular">
                  💧 {day.precipitationProb}%
                </span>
              ) : (
                <span className="mt-0.5 text-[11px] text-stone-400 truncate max-w-full">
                  {day.label}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
