"use client";

import React, { useEffect, useState } from "react";
import { useApp } from "@/context/AppContext";
import { formatKitchenDate, formatKitchenTime } from "@/lib/formatters";
import type { WeatherForecast } from "@/lib/weather";

export function AmbientScreensaver() {
  const { isAmbientMode, setAmbientMode } = useApp();
  const [now, setNow] = useState<Date>(() => new Date());
  const [weather, setWeather] = useState<WeatherForecast | null>(null);
  const [nextItemText, setNextItemText] = useState<string>("");
  const [shiftOffset, setShiftOffset] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });

  useEffect(() => {
    if (!isAmbientMode) return;

    setNow(new Date());
    const tick = window.setInterval(() => setNow(new Date()), 1000);

    // Subtle burn-in prevention shift every 2 minutes
    const shiftTimer = window.setInterval(() => {
      setShiftOffset({
        x: Math.round((Math.random() - 0.5) * 16),
        y: Math.round((Math.random() - 0.5) * 16),
      });
    }, 120_000);

    fetch("/api/weather")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setWeather(d as WeatherForecast);
      })
      .catch(() => {});

    fetch("/api/dashboard")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        if (Array.isArray(d.upcomingEvents) && d.upcomingEvents.length > 0) {
          setNextItemText(`Próximo evento: ${d.upcomingEvents[0].title}`);
        } else if (Array.isArray(d.todayMeals) && d.todayMeals.length > 0) {
          setNextItemText(`Menú hoy: ${d.todayMeals[0].title}`);
        } else {
          setNextItemText("");
        }
      })
      .catch(() => {});

    return () => {
      window.clearInterval(tick);
      window.clearInterval(shiftTimer);
    };
  }, [isAmbientMode]);

  if (!isAmbientMode) return null;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => setAmbientMode(false)}
      onKeyDown={() => setAmbientMode(false)}
      className="fixed inset-0 z-[100] bg-[#03060f] text-white/90 flex flex-col items-center justify-center p-6 select-none cursor-pointer"
      aria-label="Salir del modo ambiente"
    >
      <div
        className="text-center space-y-4 transition-transform duration-1000"
        style={{
          transform: `translate(${shiftOffset.x}px, ${shiftOffset.y}px)`,
        }}
      >
        <div className="text-7xl md:text-9xl font-bold tracking-tight num-tabular text-white">
          {formatKitchenTime(now)}
        </div>
        <p className="text-xl md:text-2xl font-medium text-slate-400">
          {formatKitchenDate(now)}
        </p>

        {weather?.current && (
          <div className="pt-2 flex items-center justify-center gap-3 text-lg text-slate-300">
            <span className="font-bold num-tabular">
              {weather.current.temperature}°C
            </span>
            <span>·</span>
            <span>{weather.current.label}</span>
            <span>·</span>
            <span className="text-slate-400">{weather.locationName}</span>
          </div>
        )}

        {nextItemText && (
          <p className="pt-6 text-sm md:text-base text-slate-400 font-medium">
            {nextItemText}
          </p>
        )}
      </div>

      <p className="fixed bottom-8 text-xs text-slate-600 tracking-wide">
        Toca en cualquier lugar para volver a CasaHub
      </p>
    </div>
  );
}
