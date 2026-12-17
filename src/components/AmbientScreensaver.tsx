"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  CalendarDays,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSun,
  Moon,
  Snowflake,
  StickyNote,
  Sun,
  UtensilsCrossed,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { formatKitchenDate, formatKitchenTime } from "@/lib/formatters";
import {
  formatNextEventWhenLabel,
  pickNextUpcomingEvent,
} from "@/lib/calendar-utils";
import type { WeatherForecast, WmoMapping } from "@/lib/weather";
import type { UpcomingEventDTO } from "@/components/dashboard/UpcomingEventsCard";

const AMBIENT_BG = "#040814";

function AmbientWeatherIcon({ name }: { name: WmoMapping["iconName"] }) {
  const cls = "w-5 h-5 shrink-0";
  switch (name) {
    case "Sun":
      return <Sun className={`${cls} text-amber-400`} />;
    case "Moon":
      return <Moon className={`${cls} text-indigo-300`} />;
    case "Cloud":
      return <Cloud className={`${cls} text-slate-300`} />;
    case "CloudFog":
      return <CloudFog className={`${cls} text-slate-300`} />;
    case "CloudRain":
      return <CloudRain className={`${cls} text-sky-400`} />;
    case "CloudDrizzle":
      return <CloudDrizzle className={`${cls} text-sky-300`} />;
    case "Snowflake":
      return <Snowflake className={`${cls} text-cyan-300`} />;
    case "CloudLightning":
      return <CloudLightning className={`${cls} text-violet-400`} />;
    default:
      return <CloudSun className={`${cls} text-amber-300`} />;
  }
}

export function AmbientScreensaver() {
  const { isAmbientMode, setAmbientMode } = useApp();
  const [mounted, setMounted] = useState(false);
  const [now, setNow] = useState<Date>(() => new Date());
  const [weather, setWeather] = useState<WeatherForecast | null>(null);
  const [nextEvent, setNextEvent] = useState<UpcomingEventDTO | null>(null);
  const [todayMealTitle, setTodayMealTitle] = useState<string>("");
  const [pinnedNote, setPinnedNote] = useState<{ title: string; content: string } | null>(null);
  const [shiftOffset, setShiftOffset] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });

  useEffect(() => {
    setMounted(true);
  }, []);

  // Force dark status bar / safe-area backdrop on iPadOS PWA while in standby mode
  useEffect(() => {
    if (!isAmbientMode || typeof document === "undefined") return;

    const html = document.documentElement;
    const body = document.body;
    const prevHtmlBg = html.style.backgroundColor;
    const prevBodyBg = body.style.backgroundColor;
    const prevColorScheme = html.style.colorScheme;

    html.style.backgroundColor = AMBIENT_BG;
    body.style.backgroundColor = AMBIENT_BG;
    html.style.colorScheme = "dark";

    const createdMetas: HTMLMetaElement[] = [];
    const existingThemeMetas = Array.from(
      document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
    );
    const prevContents = existingThemeMetas.map((m) => m.getAttribute("content"));

    if (existingThemeMetas.length > 0) {
      existingThemeMetas.forEach((m) => m.setAttribute("content", AMBIENT_BG));
    } else {
      const meta = document.createElement("meta");
      meta.name = "theme-color";
      meta.content = AMBIENT_BG;
      document.head.appendChild(meta);
      createdMetas.push(meta);
    }

    return () => {
      html.style.backgroundColor = prevHtmlBg;
      body.style.backgroundColor = prevBodyBg;
      html.style.colorScheme = prevColorScheme;
      existingThemeMetas.forEach((m, idx) => {
        const prev = prevContents[idx];
        if (prev === null) {
          m.removeAttribute("content");
        } else {
          m.setAttribute("content", prev);
        }
      });
      createdMetas.forEach((m) => m.remove());
    };
  }, [isAmbientMode]);

  useEffect(() => {
    if (!isAmbientMode) return;

    const loadData = () => {
      fetch("/api/weather")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d) setWeather(d as WeatherForecast);
        })
        .catch(() => {});

      fetch("/api/dashboard", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (!d) return;
          const events = Array.isArray(d.upcomingEvents)
            ? (d.upcomingEvents as UpcomingEventDTO[])
            : [];
          const picked = pickNextUpcomingEvent(events, new Date());
          setNextEvent(picked);

          if (!picked && Array.isArray(d.todayMeals) && d.todayMeals.length > 0) {
            setTodayMealTitle(String(d.todayMeals[0].title || ""));
          } else {
            setTodayMealTitle("");
          }

          if (Array.isArray(d.pinnedNotes) && d.pinnedNotes.length > 0) {
            setPinnedNote({
              title: String(d.pinnedNotes[0].title || ""),
              content: String(d.pinnedNotes[0].content || ""),
            });
          } else {
            setPinnedNote(null);
          }
        })
        .catch(() => {});
    };

    setNow(new Date());
    loadData();

    const tick = window.setInterval(() => setNow(new Date()), 1000);
    const refreshTimer = window.setInterval(loadData, 5 * 60 * 1000);

    // Subtle burn-in prevention shift every 2 minutes
    const shiftTimer = window.setInterval(() => {
      setShiftOffset({
        x: Math.round((Math.random() - 0.5) * 16),
        y: Math.round((Math.random() - 0.5) * 16),
      });
    }, 120_000);

    return () => {
      window.clearInterval(tick);
      window.clearInterval(refreshTimer);
      window.clearInterval(shiftTimer);
    };
  }, [isAmbientMode]);

  if (!isAmbientMode || !mounted) return null;

  const nextEventWhen = nextEvent
    ? formatNextEventWhenLabel(nextEvent, now)
    : "";

  return createPortal(
    <div
      role="button"
      tabIndex={0}
      onClick={() => setAmbientMode(false)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " " || e.key === "Escape") {
          setAmbientMode(false);
        }
      }}
      className="fixed inset-0 z-[200] bg-[#040814] text-white flex flex-col items-center justify-between px-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] select-none cursor-pointer overflow-hidden"
      aria-label="Salir del modo ambiente"
    >
      {/* Subtle deep-navy ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute -top-24 left-1/4 w-[28rem] h-[28rem] rounded-full bg-[#162647]/45 blur-3xl" />
        <div className="absolute -bottom-28 right-1/4 w-[26rem] h-[26rem] rounded-full bg-[#5B8FB9]/15 blur-3xl" />
      </div>

      <div aria-hidden="true" className="h-4 shrink-0" />

      <div
        className="relative z-10 w-full max-w-2xl text-center flex flex-col items-center transition-transform duration-1000"
        style={{
          transform: `translate(${shiftOffset.x}px, ${shiftOffset.y}px)`,
        }}
      >
        <div className="text-[5.25rem] sm:text-8xl md:text-[9.5rem] font-bold tracking-tight num-tabular leading-none text-white drop-shadow-[0_6px_28px_rgba(0,0,0,0.5)]">
          {formatKitchenTime(now)}
        </div>

        <p className="mt-3 text-xl sm:text-2xl md:text-3xl font-medium text-slate-300/90">
          {formatKitchenDate(now)}
        </p>

        {weather?.current && (
          <div className="mt-6 inline-flex items-center gap-2.5 px-5 py-2.5 rounded-full bg-white/[0.06] border border-white/10 backdrop-blur-md text-base sm:text-lg text-slate-200">
            <AmbientWeatherIcon name={weather.current.iconName} />
            <span className="font-bold num-tabular text-white">
              {weather.current.temperature}°C
            </span>
            <span className="text-slate-500">·</span>
            <span>{weather.current.label}</span>
            <span className="text-slate-500">·</span>
            <span className="text-slate-400">{weather.locationName}</span>
          </div>
        )}

        {nextEvent && (
          <div className="mt-7 w-full max-w-lg rounded-2xl bg-white/[0.05] border border-white/10 backdrop-blur-md px-5 py-3.5 text-left flex items-center gap-3.5 shadow-[0_12px_32px_-12px_rgba(0,0,0,0.6)]">
            <div
              className="w-1.5 self-stretch rounded-full shrink-0"
              style={{ backgroundColor: nextEvent.member_color || "#5B8FB9" }}
            />
            <div className="w-10 h-10 rounded-xl bg-white/[0.07] flex items-center justify-center shrink-0">
              <CalendarDays className="w-5 h-5 text-[#B6EADA]" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                <span>Próximo evento</span>
                {nextEventWhen && (
                  <>
                    <span className="text-slate-600">·</span>
                    <span className="text-[#B6EADA] normal-case tracking-normal font-bold num-tabular">
                      {nextEventWhen}
                    </span>
                  </>
                )}
              </div>
              <p className="mt-0.5 text-base sm:text-lg font-semibold text-white/95 truncate">
                {nextEvent.title}
              </p>
            </div>
          </div>
        )}

        {!nextEvent && todayMealTitle && (
          <div className="mt-7 w-full max-w-lg rounded-2xl bg-white/[0.05] border border-white/10 backdrop-blur-md px-5 py-3.5 text-left flex items-center gap-3.5 shadow-[0_12px_32px_-12px_rgba(0,0,0,0.6)]">
            <div className="w-10 h-10 rounded-xl bg-white/[0.07] flex items-center justify-center shrink-0">
              <UtensilsCrossed className="w-5 h-5 text-[#B6EADA]" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Menú de hoy
              </p>
              <p className="mt-0.5 text-base sm:text-lg font-semibold text-white/95 truncate">
                {todayMealTitle}
              </p>
            </div>
          </div>
        )}

        {pinnedNote && (
          <div className="mt-3 w-full max-w-lg rounded-2xl bg-amber-400/[0.08] border border-amber-300/20 backdrop-blur-md px-5 py-3 text-left flex items-center gap-3.5">
            <div className="w-9 h-9 rounded-xl bg-amber-400/15 flex items-center justify-center shrink-0">
              <StickyNote className="w-4 h-4 text-amber-300" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-amber-200 truncate">
                {pinnedNote.title}
              </p>
              {pinnedNote.content && (
                <p className="text-xs text-slate-300 truncate">{pinnedNote.content}</p>
              )}
            </div>
          </div>
        )}
      </div>

      <p className="relative z-10 text-xs sm:text-sm text-slate-500 tracking-wide">
        Toca en cualquier lugar para volver a CasaHub
      </p>
    </div>,
    document.body
  );
}
