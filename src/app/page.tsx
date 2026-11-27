"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  UtensilsCrossed,
  Refrigerator,
  AlertTriangle,
  ChefHat,
  Plus,
} from "lucide-react";
import { WallQuickActionsCard } from "@/components/dashboard/WallQuickActionsCard";
import {
  ExpiryAlertBanner,
  type ExpiringItemDTO,
} from "@/components/dashboard/ExpiryAlertBanner";
import {
  UpcomingEventsCard,
  type UpcomingEventDTO,
} from "@/components/dashboard/UpcomingEventsCard";
import {
  ShoppingSummaryCard,
  type ShoppingSummaryDTO,
} from "@/components/dashboard/ShoppingSummaryCard";
import { VisualProductThumb } from "@/components/VisualProductThumb";
import type { MealPlanDTO } from "@/lib/repos/meals";
import type { GoogleTaskDTO } from "@/lib/google-tasks";

interface PantryPreviewDTO {
  id: number;
  name: string;
  location: string;
  quantity: number;
  unit: string;
  aisle: string;
  image_url: string | null;
  expiry_date: string | null;
  days_left: number | null;
}

interface DashboardPayload {
  today: string;
  weekStart: string;
  weekEnd: string;
  weekMeals: MealPlanDTO[];
  upcomingEvents: UpcomingEventDTO[];
  googleTasks: {
    connected: boolean;
    tasks: GoogleTaskDTO[];
  };
  shopping: ShoppingSummaryDTO;
  pantryTotal: number;
  pantryPreview: PantryPreviewDTO[];
  expiringSoon: ExpiringItemDTO[];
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
    };
  });
}

export default function HomePage() {
  const [data, setData] = useState<DashboardPayload | null>(null);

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

  const weekDays = useMemo(
    () => buildWeekDays(data?.weekStart ?? ""),
    [data?.weekStart]
  );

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
    <div className="flex flex-col gap-4 lg:gap-5">
      {data && <ExpiryAlertBanner items={data.expiringSoon} />}

      {/* 1. Full-Width Horizontal Weekly Menu Block */}
      <section className="rounded-[30px] bg-white border border-stone-200/80 shadow-sm p-4 lg:p-5 space-y-3">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2.5">
            <UtensilsCrossed className="w-5 h-5 text-amber-500" />
            <h2 className="text-lg font-extrabold">Menú Semanal</h2>
          </div>
          <Link
            href="/meals"
            className="text-sm font-bold text-stone-600 dark:text-[#B6EADA] hover:underline min-h-[44px] flex items-center px-2"
          >
            Editar semana →
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5">
          {weekDays.map((day) => {
            const isToday = day.iso === data?.today;
            const lunch = data?.weekMeals.find(
              (m) => m.plan_date === day.iso && m.meal_slot === "lunch"
            );
            const dinner = data?.weekMeals.find(
              (m) => m.plan_date === day.iso && m.meal_slot === "dinner"
            );

            return (
              <div
                key={day.iso}
                className={`rounded-2xl border p-3 flex flex-col gap-2 ${
                  isToday
                    ? "bg-amber-500/10 border-amber-500/50 ring-1 ring-amber-500/30"
                    : "bg-stone-50 dark:bg-[#0a1326] border-stone-200/80"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-stone-500">
                    {day.dayName}
                  </span>
                  <span
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-extrabold num-tabular ${
                      isToday
                        ? "bg-stone-900 text-white dark:bg-[#B6EADA] dark:text-[#060b19]"
                        : "bg-white dark:bg-[#162647] text-stone-700"
                    }`}
                  >
                    {day.dayNum}
                  </span>
                </div>

                <div className="space-y-1.5 text-xs">
                  <div className="rounded-xl bg-white/80 dark:bg-[#162647]/70 px-2.5 py-1.5">
                    <span className="text-[10px] font-bold uppercase text-stone-400 block">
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

                  <div className="rounded-xl bg-white/80 dark:bg-[#162647]/70 px-2.5 py-1.5">
                    <span className="text-[10px] font-bold uppercase text-stone-400 block">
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

      {/* 2. Shopping List (2 Columns inside, 7 cols) + Pantry (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5">
        <div className="lg:col-span-7">
          <ShoppingSummaryCard
            shopping={data?.shopping ?? { pendingCount: 0, previewItems: [] }}
            onCheckItem={(id) => void handleCheckShoppingItem(id)}
          />
        </div>

        <div className="lg:col-span-5">
          <section className="h-full rounded-[30px] bg-white border border-stone-200/80 shadow-sm p-5 lg:p-6 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Refrigerator className="w-5 h-5 text-sky-500" />
                <h2 className="text-lg font-bold">Despensa y Nevera</h2>
                <span className="px-2.5 py-0.5 text-xs font-extrabold rounded-full bg-stone-100 text-stone-700 num-tabular">
                  {data?.pantryTotal ?? 0}
                </span>
              </div>
              <Link
                href="/pantry"
                className="text-sm font-bold text-stone-600 dark:text-[#B6EADA] hover:underline min-h-[48px] flex items-center px-2"
              >
                Abrir →
              </Link>
            </div>

            {!data?.pantryPreview || data.pantryPreview.length === 0 ? (
              <div className="rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 p-5 text-center">
                <p className="font-bold text-base">Despensa vacía</p>
                <p className="text-xs text-stone-500 mt-1">
                  Añade lo que tienes en casa para evitar compras duplicadas.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {data.pantryPreview.slice(0, 6).map((item) => (
                  <Link
                    key={item.id}
                    href="/pantry"
                    className="rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 p-2.5 flex items-center gap-3 hover:bg-stone-100 transition-colors"
                  >
                    <VisualProductThumb
                      name={item.name}
                      aisle={item.aisle}
                      imageUrl={item.image_url}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-sm leading-tight truncate">
                        {item.name}
                      </p>
                      <p className="text-xs font-semibold text-stone-500 num-tabular">
                        {item.quantity} {item.unit}
                      </p>
                    </div>
                    {item.days_left !== null && item.days_left <= 3 && (
                      <span
                        className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 inline-flex items-center gap-0.5 shrink-0"
                        title="Caduca pronto"
                      >
                        <AlertTriangle className="w-3 h-3" />
                        {item.days_left <= 0 ? "Hoy" : `${item.days_left}d`}
                      </span>
                    )}
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* 3. Upcoming Google Calendar Events */}
      <UpcomingEventsCard
        events={data?.upcomingEvents ?? []}
        today={data?.today ?? ""}
      />

      {/* 4. Bottom Action & Quick Timers Footer (same height as Header) */}
      <WallQuickActionsCard />
    </div>
  );
}
