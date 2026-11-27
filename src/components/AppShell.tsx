"use client";

import React, { useEffect, useState } from "react";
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
  StickyNote,
  Settings,
  Sun,
  Moon,
  MoonStar,
  MoreHorizontal,
  X,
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
  { href: "/notes", label: "Notas", icon: StickyNote },
  { href: "/settings", label: "Ajustes", icon: Settings },
];

const MOBILE_PRIMARY_HREFS = ["/", "/shopping", "/meals", "/chores"];

const PAGE_TITLES: Record<string, string> = {
  "/": "Cocina · Panel de Pared",
  "/shopping": "Lista de la Compra",
  "/recipes": "Recetario",
  "/meals": "Planificador Semanal",
  "/pantry": "Despensa y Nevera",
  "/calendar": "Agenda Familiar",
  "/chores": "Tareas y Rutinas",
  "/notes": "Tablón y Datos de Casa",
  "/settings": "Ajustes y Oye Siri",
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { theme, toggleTheme, isAmbientMode, setAmbientMode, settings } = useApp();
  const { sseConnected } = useWallHub();
  const [moreOpen, setMoreOpen] = useState(false);
  const [clockText, setClockText] = useState("");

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
    };
    updateClock();
    const id = window.setInterval(updateClock, 10_000);
    return () => window.clearInterval(id);
  }, []);

  const currentTitle = PAGE_TITLES[pathname] ?? "CasaHub";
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
          <Link
            href="/"
            className="mb-1 flex h-12 w-12 items-center justify-center rounded-2xl bg-stone-900 text-white dark:bg-[#B6EADA] dark:text-[#060b19] font-extrabold text-lg shadow-md shrink-0"
            aria-label="CasaHub Inicio"
          >
            CH
          </Link>
          {NAV_ITEMS.map((item) => {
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
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col lg:pl-[104px] min-w-0">
        {/* Top Compact Floating Glass Header */}
        <header className="sticky top-0 lg:top-3 z-20 h-16 lg:mx-5 lg:rounded-2xl liquid-glass border-x-0 border-t-0 lg:border px-4 lg:px-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <h1 className="text-lg lg:text-xl font-bold truncate">{currentTitle}</h1>
            {clockText && (
              <span className="num-tabular text-sm font-bold px-2.5 py-1 rounded-xl bg-stone-100 text-stone-700 inline-flex items-center gap-1.5">
                <span
                  className={`w-2 h-2 rounded-full ${
                    sseConnected ? "bg-emerald-500" : "bg-stone-400"
                  }`}
                  title={sseConnected ? "Sincronizado en vivo con Siri" : "Conectando..."}
                />
                {clockText}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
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
        <main className="flex-1 p-4 sm:p-5 pb-24 lg:pb-6 max-w-[1600px] w-full mx-auto">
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
