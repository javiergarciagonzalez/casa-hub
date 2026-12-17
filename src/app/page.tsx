"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  UtensilsCrossed,
  ChefHat,
  Plus,
  ChevronLeft,
  ChevronRight,
  Snowflake,
  StickyNote,
  CheckCircle2,
  Film,
  Home,
} from "lucide-react";
import { WallQuickActionsCard } from "@/components/dashboard/WallQuickActionsCard";
import { ExpiryAlertBanner, type ExpiringItemDTO } from "@/components/dashboard/ExpiryAlertBanner";
import {
  UpcomingEventsCard,
  type UpcomingEventDTO,
} from "@/components/dashboard/UpcomingEventsCard";
import {
  ShoppingSummaryCard,
  type ShoppingSummaryDTO,
} from "@/components/dashboard/ShoppingSummaryCard";
import type { MealPlanDTO } from "@/lib/repos/meals";

interface PinnedNoteSummary {
  id: number;
  title: string;
  content: string;
  color: string;
}

interface PendingChoreSummary {
  id: number;
  title: string;
}

interface DashboardPayload {
  today: string;
  threeDayDates: string[];
  weekStart: string;
  weekEnd: string;
  weekMeals: MealPlanDTO[];
  todayMeals?: Array<{
    id: number;
    meal_slot: string;
    title: string;
    recipe_id: number | null;
    servings: number;
  }>;
  upcomingEvents: UpcomingEventDTO[];
  shopping: ShoppingSummaryDTO;
  expiringSoon?: ExpiringItemDTO[];
  pinnedNotes?: PinnedNoteSummary[];
  pendingChores?: PendingChoreSummary[];
  freezerItems?: string[];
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
  const [homeStatus, setHomeStatus] = useState<{
    ha?: { configured: boolean; entities: Array<{ entity_id: string; name: string; state: string; unit?: string }> };
    overseerr?: { configured: boolean; items: Array<{ id: number; title: string; status: string }> };
  } | null>(null);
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
    fetch("/api/integrations/home-status")
      .then((r) => (r.ok ? r.json() : null))
      .then((hs) => {
        if (hs) setHomeStatus(hs);
      })
      .catch(() => {});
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

  const handleQuickAddShopping = async (item: {
    name: string;
    quantity: string;
    aisle: string;
  }) => {
    await fetch("/api/shopping", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(item),
    });
    void loadDashboard();
  };

  const handleToggleQuickChore = async (choreId: number) => {
    setData((prev) =>
      prev
        ? {
            ...prev,
            pendingChores: (prev.pendingChores ?? []).filter((c) => c.id !== choreId),
          }
        : prev
    );
    await fetch(`/api/chores/${choreId}/toggle`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    void loadDashboard();
  };

  const contextualBanner = useMemo(() => {
    const hour = new Date().getHours();
    const todayMeals = data?.todayMeals ?? [];
    const freezer = data?.freezerItems ?? [];
    const mealText = todayMeals.map((m) => m.title.toLowerCase()).join(" ");
    const defrostHint = freezer.find((f) => {
      const words = f.toLowerCase().split(/\s+/).filter((w) => w.length >= 4);
      return words.some((w) => mealText.includes(w));
    });

    const activeMeal =
      hour >= 17
        ? todayMeals.find((m) => m.meal_slot === "dinner" && m.recipe_id)
        : todayMeals.find((m) => m.meal_slot === "lunch" && m.recipe_id) ||
          todayMeals.find((m) => m.recipe_id);

    return { hour, defrostHint, activeMeal };
  }, [data?.todayMeals, data?.freezerItems]);

  return (
    <div className="flex flex-col gap-3 lg:flex-1 lg:h-full lg:min-h-0 lg:overflow-hidden">
      {/* Contextual Top Strip: Expiry alerts, Defrost hint, Active Meal CTA, Pinned Note, Routine */}
      {((data?.expiringSoon?.length ?? 0) > 0 ||
        contextualBanner.defrostHint ||
        contextualBanner.activeMeal ||
        (data?.pinnedNotes?.length ?? 0) > 0 ||
        (data?.pendingChores?.length ?? 0) > 0 ||
        (homeStatus?.ha?.entities?.length ?? 0) > 0 ||
        (homeStatus?.overseerr?.items?.length ?? 0) > 0) && (
        <div className="shrink-0 flex flex-wrap items-center gap-2">
          {(data?.expiringSoon?.length ?? 0) > 0 && (
            <div className="flex-1 min-w-[260px]">
              <ExpiryAlertBanner items={data!.expiringSoon!} />
            </div>
          )}

          {contextualBanner.defrostHint && (
            <Link
              href="/pantry"
              className="min-h-[48px] px-4 py-2 rounded-2xl bg-sky-500/15 border border-sky-500/35 text-sky-900 dark:text-sky-200 text-xs sm:text-sm font-bold flex items-center gap-2"
            >
              <Snowflake className="w-4 h-4 shrink-0" />
              <span>Saca {contextualBanner.defrostHint} del congelador</span>
            </Link>
          )}

          {contextualBanner.activeMeal?.recipe_id && (
            <Link
              href={`/recipes?cook=${contextualBanner.activeMeal.recipe_id}`}
              className="min-h-[48px] px-4 py-2 rounded-2xl btn-primary text-xs sm:text-sm font-bold flex items-center gap-2 shadow-sm"
            >
              <ChefHat className="w-4 h-4 shrink-0" />
              <span>Cocinar hoy: {contextualBanner.activeMeal.title}</span>
            </Link>
          )}

          {data?.pinnedNotes?.[0] && (
            <Link
              href="/notes"
              className="min-h-[48px] max-w-xs px-3.5 py-2 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-900 dark:text-amber-200 text-xs font-semibold flex items-center gap-2"
              title={data.pinnedNotes[0].content}
            >
              <StickyNote className="w-4 h-4 shrink-0" />
              <span className="truncate">{data.pinnedNotes[0].title}</span>
            </Link>
          )}

          {data?.pendingChores?.[0] && (
            <button
              type="button"
              onClick={() => void handleToggleQuickChore(data.pendingChores![0].id)}
              className="min-h-[48px] px-3.5 py-2 rounded-2xl bg-emerald-500/12 border border-emerald-500/30 text-emerald-800 dark:text-emerald-200 text-xs font-bold flex items-center gap-2"
              title="Toca para marcar como hecho hoy"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{data.pendingChores[0].title}</span>
            </button>
          )}

          {homeStatus?.ha?.entities?.[0] && (
            <span className="min-h-[40px] px-3 py-1.5 rounded-2xl bg-stone-100 dark:bg-[#162647] text-xs font-semibold flex items-center gap-1.5">
              <Home className="w-3.5 h-3.5 text-sky-500" />
              {homeStatus.ha.entities[0].name}: {homeStatus.ha.entities[0].state}
              {homeStatus.ha.entities[0].unit || ""}
            </span>
          )}

          {homeStatus?.overseerr?.items?.[0] && (
            <span className="min-h-[40px] px-3 py-1.5 rounded-2xl bg-stone-100 dark:bg-[#162647] text-xs font-semibold flex items-center gap-1.5">
              <Film className="w-3.5 h-3.5 text-violet-500" />
              {homeStatus.overseerr.items[0].title}
            </span>
          )}
        </div>
      )}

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
                        href={`/meals?date=${day.iso}&slot=lunch`}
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
                        href={`/meals?date=${day.iso}&slot=dinner`}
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
            onQuickAdd={handleQuickAddShopping}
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
