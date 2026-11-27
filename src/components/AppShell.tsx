"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ShoppingCart,
  BookOpen,
  UtensilsCrossed,
  Refrigerator,
  CalendarDays,
  CheckSquare,
  Settings,
  Sun,
  Moon,
  MoonStar,
  MoreHorizontal,
  X,
  CloudSun,
  Cloud,
  CloudRain,
  CloudFog,
  Snowflake,
  CloudLightning,
  CloudDrizzle,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { useWallHub } from "@/context/WallHubContext";
import { ActiveTimersBar } from "@/components/ActiveTimersBar";
import { AmbientScreensaver } from "@/components/AmbientScreensaver";
import { VoiceCommandButton } from "@/components/VoiceCommandModal";
import {
  KitchenYoutubeButton,
  KitchenYoutubeDrawer,
} from "@/components/KitchenYoutubeDrawer";
import type { WeatherForecast, WmoMapping } from "@/lib/weather";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Inicio", icon: LayoutDashboard },
  { href: "/shopping", label: "Compra", icon: ShoppingCart },
  { href: "/recipes", label: "Recetas", icon: BookOpen },
  { href: "/meals", label: "Menú", icon: UtensilsCrossed },
  { href: "/pantry", label: "Despensa", icon: Refrigerator },
  { href: "/calendar", label: "Agenda", icon: CalendarDays },
  { href: "/chores", label: "Tareas", icon: CheckSquare },
  { href: "/settings", label: "Ajustes", icon: Settings },
];

const MOBILE_PRIMARY_HREFS = ["/", "/shopping", "/meals", "/calendar"];

const PAGE_TITLES: Record<string, string> = {
  "/shopping": "Lista de la Compra",
  "/recipes": "Recetario",
  "/meals": "Planificador Semanal",
  "/pantry": "Despensa y Nevera",
  "/calendar": "Agenda Familiar",
  "/chores": "Tareas (Google Tasks)",
  "/settings": "Ajustes y Conexiones",
};

function HeaderWeatherIcon({ name }: { name: WmoMapping["iconName"] }) {
  const cls = "w-5 h-5 shrink-0";
  switch (name) {
    case "Sun":
      return <Sun className={`${cls} text-amber-500`} />;
    case "Moon":
      return <Moon className={`${cls} text-indigo-300`} />;
    case "Cloud":
      return <Cloud className={`${cls} text-slate-400`} />;
    case "CloudFog":
      return <CloudFog className={`${cls} text-slate-400`} />;
    case "CloudRain":
      return <CloudRain className={`${cls} text-sky-500`} />;
    case "CloudDrizzle":
      return <CloudDrizzle className={`${cls} text-sky-400`} />;
    case "Snowflake":
      return <Snowflake className={`${cls} text-cyan-400`} />;
    case "CloudLightning":
      return <CloudLightning className={`${cls} text-violet-500`} />;
    default:
      return <CloudSun className={`${cls} text-amber-400`} />;
  }
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { theme, toggleTheme, isAmbientMode, setAmbientMode, settings } = useApp();
  const { sseConnected } = useWallHub();
  const [moreOpen, setMoreOpen] = useState(false);
  const [clockText, setClockText] = useState("");
  const [dateShort, setDateShort] = useState("");
  const [weather, setWeather] = useState<WeatherForecast | null>(null);

  useEffect(() => {
    const idleMins = Number(settings.ambient_idle_minutes || "0");
    if (!Number.isFinite(idleMins) || idleMins <= 0 || isAmbientMode) return;

    let timer: number;
    const resetTimer = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        setAmbientMode(true);
      }, idleMins * 60 * 1000);
    };

    resetTimer();
    const events = ["pointerdown", "keydown", "touchstart"] as const;
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));

    return () => {
      window.clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [settings.ambient_idle_minutes, isAmbientMode, setAmbientMode]);

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setClockText(
        now.toLocaleTimeString("es-ES", {
          hour: "2-digit",
          minute: "2-digit",
        })
      );
      setDateShort(
        now.toLocaleDateString("es-ES", {
          weekday: "short",
          day: "numeric",
          month: "short",
        })
      );
    };
    updateClock();
    const id = window.setInterval(updateClock, 10_000);
    return () => window.clearInterval(id);
  }, []);

  const loadWeather = useCallback(async () => {
    try {
      const res = await fetch("/api/weather");
      if (res.ok) {
        setWeather((await res.json()) as WeatherForecast);
      }
    } catch {
      // Silent fallback
    }
  }, []);

  useEffect(() => {
    void loadWeather();
    const id = window.setInterval(() => void loadWeather(), 15 * 60 * 1000);
    return () => window.clearInterval(id);
  }, [loadWeather]);

  const pageTitle = PAGE_TITLES[pathname];
  const mobilePrimary = NAV_ITEMS.filter((item) =>
    MOBILE_PRIMARY_HREFS.includes(item.href)
  );
  const mobileSecondary = NAV_ITEMS.filter(
    (item) => !MOBILE_PRIMARY_HREFS.includes(item.href)
  );

  return (
    <div className="min-h-screen text-stone-900 flex flex-col lg:flex-row overflow-x-clip">
      {/* iPad Air 4 Landscape (1180x820) Tactile Side Rail */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[88px] lg:fixed lg:top-3 lg:bottom-3 lg:left-3 z-30 liquid-glass rounded-[30px] py-3 items-center justify-between">
        <div className="flex flex-col items-center gap-1.5 w-full px-2 overflow-y-auto no-scrollbar">
          <button
            type="button"
            onClick={() => {
              if (typeof window !== "undefined") {
                const url = new URL(window.location.href);
                url.searchParams.set("_refresh", String(Date.now()));
                window.location.replace(url.toString());
              }
            }}
            className="mb-1 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-stone-900 to-stone-700 text-white dark:from-[#B6EADA] dark:to-emerald-300 dark:text-[#060b19] font-black text-base tracking-tighter shadow-md shrink-0 ring-1 ring-black/10 dark:ring-white/20"
            aria-label="CasaHub · Recargar aplicación"
            title="Toca para recargar CasaHub (hard refresh)"
          >
            CH
          </button>
          {NAV_ITEMS.filter((item) => item.href !== "/settings").map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center w-full min-h-[60px] rounded-2xl px-1 py-1.5 transition-all ${
                  active
                    ? "bg-stone-900 text-white shadow-md dark:bg-[#B6EADA] dark:text-[#060b19] font-bold"
                    : "text-stone-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-white/10"
                }`}
              >
                <Icon className="w-6 h-6 shrink-0" />
                <span className="text-[11px] font-semibold mt-1 leading-tight text-center">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>

        {/* Settings pinned at the bottom of the side rail */}
        <div className="w-full px-2 pt-2 border-t border-stone-200/50 dark:border-white/10">
          {NAV_ITEMS.filter((item) => item.href === "/settings").map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center w-full min-h-[56px] rounded-2xl px-1 py-1.5 transition-all ${
                  active
                    ? "bg-stone-900 text-white shadow-md dark:bg-[#B6EADA] dark:text-[#060b19] font-bold"
                    : "text-stone-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-white/10"
                }`}
              >
                <Icon className="w-6 h-6 shrink-0" />
                <span className="text-[11px] font-semibold mt-1 leading-tight text-center">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col lg:pl-[104px] min-w-0">
        {/* Top Compact Floating Glass Header with Live Clock + Weather */}
        <header className="sticky top-0 lg:top-3 z-20 h-16 lg:mx-5 lg:rounded-2xl liquid-glass border-x-0 border-t-0 lg:border px-4 lg:px-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {/* Live Clock + Date */}
            <div className="flex items-baseline gap-2 shrink-0">
              <span
                className={`w-2 h-2 rounded-full self-center ${
                  sseConnected ? "bg-emerald-500" : "bg-stone-400"
                }`}
                title={sseConnected ? "Sincronizado en vivo con Siri" : "Conectando..."}
              />
              <span className="num-tabular text-2xl lg:text-3xl font-extrabold tracking-tight">
                {clockText || "--:--"}
              </span>
              {dateShort && (
                <span className="hidden sm:inline text-xs lg:text-sm font-semibold text-stone-500 capitalize">
                  {dateShort}
                </span>
              )}
            </div>

            {/* Compact Weather Pill right in Header */}
            {weather?.current && (
              <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-stone-100 text-stone-800 dark:text-slate-100 shrink-0">
                <HeaderWeatherIcon name={weather.current.iconName} />
                <span className="font-extrabold text-sm lg:text-base num-tabular">
                  {weather.current.temperature}°C
                </span>
                <span className="hidden xl:inline text-xs font-medium text-stone-500">
                  {weather.current.label} · {weather.locationName}
                </span>
              </div>
            )}

            {/* Subpage Title (not shown on "/") */}
            {pageTitle && (
              <h1 className="hidden xl:block text-base font-bold text-stone-500 truncate border-l border-stone-300/60 dark:border-white/15 pl-3">
                {pageTitle}
              </h1>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <VoiceCommandButton />
            <KitchenYoutubeButton />
            <ActiveTimersBar />

            <button
              type="button"
              onClick={() => setAmbientMode(true)}
              className="min-h-[48px] min-w-[48px] px-3 rounded-2xl flex items-center justify-center gap-2 bg-stone-100 text-stone-700 hover:bg-stone-200 transition-colors"
              aria-label="Activar modo ambiente"
              title="Modo ambiente"
            >
              <MoonStar className="w-5 h-5" />
              <span className="hidden xl:inline text-sm font-medium">Reposo</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className="min-h-[48px] min-w-[48px] rounded-2xl flex items-center justify-center bg-stone-100 text-stone-700 hover:bg-stone-200 transition-colors"
              aria-label={
                theme === "dark" ? "Cambiar a modo claro" : "Cambiar a modo oscuro"
              }
              title={theme === "dark" ? "Modo claro" : "Modo oscuro"}
            >
              {theme === "dark" ? (
                <Sun className="w-5 h-5 text-amber-300" />
              ) : (
                <Moon className="w-5 h-5" />
              )}
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-3 sm:p-4 lg:px-5 lg:pt-6 lg:pb-3 pb-24 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile / Portrait Bottom Dock */}
      <nav
        aria-label="Navegación principal"
        className="lg:hidden fixed bottom-2 inset-x-3 z-30 liquid-glass rounded-[26px] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 h-16">
          {mobilePrimary.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center min-h-[48px] gap-0.5 ${
                  active
                    ? "text-stone-900 dark:text-[#B6EADA] font-semibold"
                    : "text-stone-500"
                }`}
              >
                <Icon className="w-6 h-6" />
                <span className="text-[11px]">{item.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className="flex flex-col items-center justify-center min-h-[48px] gap-0.5 text-stone-500"
            aria-label="Más secciones"
          >
            <MoreHorizontal className="w-6 h-6" />
            <span className="text-[11px]">Más</span>
          </button>
        </div>
      </nav>

      {/* Mobile "Más" Drawer */}
      {moreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/50 flex items-end justify-center"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="w-full bg-white rounded-t-3xl p-5 pb-8 border-t border-stone-200/80 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Más secciones</h2>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl bg-stone-100"
                aria-label="Cerrar menú"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {mobileSecondary.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    className={`flex items-center gap-3 min-h-[56px] px-4 rounded-2xl border transition-colors ${
                      active
                        ? "bg-stone-900 text-white border-stone-900 dark:bg-[#162647] dark:text-[#B6EADA] dark:border-[#1e3358]"
                        : "bg-stone-50 border-stone-200/80 text-stone-700"
                    }`}
                  >
                    <Icon className="w-5 h-5 shrink-0" />
                    <span className="font-medium text-sm">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <KitchenYoutubeDrawer />
      <AmbientScreensaver />
    </div>
  );
}
