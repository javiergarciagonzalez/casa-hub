"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  UtensilsCrossed,
  ChefHat,
  Plus,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { WallQuickActionsCard } from "@/components/dashboard/WallQuickActionsCard";
import {
  UpcomingEventsCard,
  type UpcomingEventDTO,
} from "@/components/dashboard/UpcomingEventsCard";
import {
  ShoppingSummaryCard,
  type ShoppingSummaryDTO,
} from "@/components/dashboard/ShoppingSummaryCard";
import type { MealPlanDTO } from "@/lib/repos/meals";

interface DashboardPayload {
  today: string;
  threeDayDates: string[];
  weekStart: string;
  weekEnd: string;
  weekMeals: MealPlanDTO[];
  upcomingEvents: UpcomingEventDTO[];
  shopping: ShoppingSummaryDTO;
}

function shiftIsoDate(iso: string, days: number): string {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const dd = String(dt.getDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

function buildWeekDays(weekStartIso: string) {
  if (!weekStartIso) return [];
  const [y, m, d] = weekStartIso.split("-").map(Number);
  const start = new Date(y, m - 1, d);
  return Array.from({ length: 7 }, (_, i) => {
    const dt = new Date(start);
    dt.setDate(dt.getDate() + i);
    const yy = dt.getFullYear();
    const mm = String(dt.getMonth() + 1).padStart(2, "0");
    const dd = String(dt.getDate()).padStart(2, "0");
    return {
      iso: `${yy}-${mm}-${dd}`,
      dayName: dt.toLocaleDateString("es-ES", { weekday: "short" }),
      dayNum: dt.getDate(),
      monthShort: dt.toLocaleDateString("es-ES", { month: "short" }),
    };
  });
}

export default function HomePage() {
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [weekOffset, setWeekOffset] = useState(0);
  const [customWeekMeals, setCustomWeekMeals] = useState<MealPlanDTO[] | null>(
    null
  );
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      if (res.ok) {
        const json = (await res.json()) as DashboardPayload;
        setData(json);
      }
    } catch {
      // Ignore transient errors
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
    const interval = window.setInterval(() => void loadDashboard(), 2 * 60 * 1000);
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void loadDashboard();
      }
    };
    const onVoiceUpdate = () => {
      void loadDashboard();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("casahub:voice-updated", onVoiceUpdate);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("casahub:voice-updated", onVoiceUpdate);
    };
  }, [loadDashboard]);

  const activeWeekStart = useMemo(() => {
    if (!data?.weekStart) return "";
    return weekOffset === 0
      ? data.weekStart
      : shiftIsoDate(data.weekStart, weekOffset * 7);
  }, [data?.weekStart, weekOffset]);

  const weekDays = useMemo(
    () => buildWeekDays(activeWeekStart),
    [activeWeekStart]
  );

  useEffect(() => {
    if (weekOffset === 0 || !activeWeekStart) {
      setCustomWeekMeals(null);
      return;
    }
    const endIso = shiftIsoDate(activeWeekStart, 6);
    let cancelled = false;
    fetch(`/api/meals?start=${activeWeekStart}&end=${endIso}`, {
      cache: "no-store",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((meals) => {
        if (!cancelled && Array.isArray(meals)) {
          setCustomWeekMeals(meals as MealPlanDTO[]);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [weekOffset, activeWeekStart]);

  const displayedMeals =
    weekOffset === 0 ? (data?.weekMeals ?? []) : (customWeekMeals ?? []);

  const handleWeekTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    const t = e.touches[0];
    if (!t) return;
    touchStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleWeekTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start) return;
    const t = e.changedTouches[0];
    if (!t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      setWeekOffset((prev) => prev + (dx < 0 ? 1 : -1));
    }
  };

  const handleCheckShoppingItem = async (id: number) => {
    setData((prev) =>
      prev
        ? {
            ...prev,
            shopping: {
              pendingCount: Math.max(0, prev.shopping.pendingCount - 1),
              previewItems: prev.shopping.previewItems.filter((i) => i.id !== id),
            },
          }
        : prev
    );
    await fetch(`/api/shopping/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_checked: 1 }),
    });
    void loadDashboard();
  };

  return (
    <div className="flex flex-col gap-3 lg:flex-1 lg:h-full lg:min-h-0 lg:overflow-hidden">
      {/* 1. Full-Width Horizontal Weekly Menu Block */}
      <section
        onTouchStart={handleWeekTouchStart}
        onTouchEnd={handleWeekTouchEnd}
        className="shrink-0 rounded-[28px] bg-white border border-stone-200/80 shadow-sm p-3.5 lg:p-4 space-y-2.5 touch-pan-y"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2 flex-wrap">
            <UtensilsCrossed className="w-5 h-5 text-amber-500" />
            <h2 className="text-base lg:text-lg font-extrabold">Menú Semanal</h2>
            {weekDays.length === 7 && (
              <div className="flex items-center gap-1 ml-1">
                <button
                  type="button"
                  onClick={() => setWeekOffset((w) => w - 1)}
                  className="w-9 h-9 rounded-xl bg-stone-100 dark:bg-[#162647] flex items-center justify-center"
                  aria-label="Semana anterior"
                  title="Semana anterior"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs font-bold text-stone-500 dark:text-[#9bb3cc] px-1.5 num-tabular">
                  {weekDays[0].dayNum} {weekDays[0].monthShort} –{" "}
                  {weekDays[6].dayNum} {weekDays[6].monthShort}
                </span>
                <button
                  type="button"
                  onClick={() => setWeekOffset((w) => w + 1)}
                  className="w-9 h-9 rounded-xl bg-stone-100 dark:bg-[#162647] flex items-center justify-center"
                  aria-label="Semana siguiente"
                  title="Semana siguiente"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                {weekOffset !== 0 && (
                  <button
                    type="button"
                    onClick={() => setWeekOffset(0)}
                    className="h-9 px-2.5 rounded-xl bg-amber-500/15 text-amber-800 dark:text-amber-200 text-xs font-bold"
                  >
                    Hoy
                  </button>
                )}
              </div>
            )}
          </div>
          <Link
            href="/meals"
            className="text-xs lg:text-sm font-bold text-stone-600 dark:text-[#B6EADA] hover:underline flex items-center px-2 py-1"
          >
            Editar semana →
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2">
          {weekDays.map((day) => {
            const isToday = day.iso === data?.today;
            const lunch = displayedMeals.find(
              (m) => m.plan_date === day.iso && m.meal_slot === "lunch"
            );
            const dinner = displayedMeals.find(
              (m) => m.plan_date === day.iso && m.meal_slot === "dinner"
            );

            return (
              <div
                key={day.iso}
                className={`rounded-2xl border p-2.5 flex flex-col gap-1.5 ${
                  isToday
                    ? "bg-amber-500/10 border-amber-500/50 ring-1 ring-amber-500/30"
                    : "bg-stone-50 dark:bg-[#0a1326] border-stone-200/80"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-stone-500">
                    {day.dayName}
                  </span>
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-extrabold num-tabular ${
                      isToday
                        ? "bg-stone-900 text-white dark:bg-[#B6EADA] dark:text-[#060b19]"
                        : "bg-white dark:bg-[#162647] text-stone-700"
                    }`}
                  >
                    {day.dayNum}
                  </span>
                </div>

                <div className="space-y-1 text-xs">
                  <div className="rounded-lg bg-white/80 dark:bg-[#162647]/70 px-2 py-1">
                    <span className="text-[9px] font-bold uppercase text-stone-400 block leading-none mb-0.5">
                      Comida
                    </span>
                    {lunch ? (
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-bold line-clamp-1">
                          {lunch.recipe?.title || lunch.custom_title}
                        </span>
                        {lunch.recipe_id && (
                          <Link
                            href={`/recipes?cook=${lunch.recipe_id}`}
                            className="text-emerald-600 dark:text-[#B6EADA] shrink-0"
                            title="Cocinar"
                          >
                            <ChefHat className="w-3.5 h-3.5" />
                          </Link>
                        )}
                      </div>
                    ) : (
                      <Link
                        href="/meals"
                        className="text-stone-400 inline-flex items-center gap-0.5"
                      >
                        <Plus className="w-3 h-3" /> Añadir
                      </Link>
                    )}
                  </div>

                  <div className="rounded-lg bg-white/80 dark:bg-[#162647]/70 px-2 py-1">
                    <span className="text-[9px] font-bold uppercase text-stone-400 block leading-none mb-0.5">
                      Cena
                    </span>
                    {dinner ? (
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-bold line-clamp-1">
                          {dinner.recipe?.title || dinner.custom_title}
                        </span>
                        {dinner.recipe_id && (
                          <Link
                            href={`/recipes?cook=${dinner.recipe_id}`}
                            className="text-emerald-600 dark:text-[#B6EADA] shrink-0"
                            title="Cocinar"
                          >
                            <ChefHat className="w-3.5 h-3.5" />
                          </Link>
                        )}
                      </div>
                    ) : (
                      <Link
                        href="/meals"
                        className="text-stone-400 inline-flex items-center gap-0.5"
                      >
                        <Plus className="w-3 h-3" /> Añadir
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 2. Middle Fill-Height Row: Shopping List (2 cols) + 3-Day Calendar */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        <div className="lg:col-span-6 min-h-0">
          <ShoppingSummaryCard
            shopping={data?.shopping ?? { pendingCount: 0, previewItems: [] }}
            onCheckItem={(id) => void handleCheckShoppingItem(id)}
          />
        </div>

        <div className="lg:col-span-6 min-h-0">
          <UpcomingEventsCard
            events={data?.upcomingEvents ?? []}
            today={data?.today ?? ""}
            threeDayDates={data?.threeDayDates}
          />
        </div>
      </div>

      {/* 3. Sticky Bottom Action & Quick Timers Footer (same height as Header) */}
      <WallQuickActionsCard />
    </div>
  );
}
