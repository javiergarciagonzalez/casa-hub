"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Circle } from "lucide-react";
import { WeatherClockCard } from "@/components/WeatherClockCard";
import { WallQuickActionsCard } from "@/components/dashboard/WallQuickActionsCard";
import {
  ExpiryAlertBanner,
  type ExpiringItemDTO,
} from "@/components/dashboard/ExpiryAlertBanner";
import {
  TodayMealsCard,
  type TodayMealDTO,
} from "@/components/dashboard/TodayMealsCard";
import {
  UpcomingEventsCard,
  type UpcomingEventDTO,
} from "@/components/dashboard/UpcomingEventsCard";
import {
  ShoppingSummaryCard,
  type ShoppingSummaryDTO,
} from "@/components/dashboard/ShoppingSummaryCard";
import type { GoogleTaskDTO } from "@/lib/google-tasks";

interface DashboardPayload {
  today: string;
  todayMeals: TodayMealDTO[];
  upcomingEvents: UpcomingEventDTO[];
  googleTasks: {
    connected: boolean;
    tasks: GoogleTaskDTO[];
  };
  shopping: ShoppingSummaryDTO;
  expiringSoon: ExpiringItemDTO[];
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

  const handleToggleGoogleTask = async (task: GoogleTaskDTO) => {
    await fetch(`/api/google/tasks/${encodeURIComponent(task.id)}/toggle`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ taskListId: task.taskListId, completed: true }),
    });
    void loadDashboard();
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4 lg:gap-5">
      {data && <ExpiryAlertBanner items={data.expiringSoon} />}

      {/* Top Row: XXL Clock & Weather (7 cols) + Quick Wall Actions & Timers (5 cols) */}
      <div className="md:col-span-2 lg:col-span-7">
        <WeatherClockCard />
      </div>

      <div className="md:col-span-2 lg:col-span-5">
        <WallQuickActionsCard />
      </div>

      {/* Middle Row: Shopping List (6 cols) + Today's Meals (6 cols) */}
      <div className="lg:col-span-6">
        <ShoppingSummaryCard
          shopping={data?.shopping ?? { pendingCount: 0, previewItems: [] }}
          onCheckItem={(id) => void handleCheckShoppingItem(id)}
        />
      </div>

      <div className="lg:col-span-6">
        <TodayMealsCard meals={data?.todayMeals ?? []} />
      </div>

      {/* Bottom Row: Google Calendar Upcoming Events + Google Tasks (if connected) */}
      <div className={data?.googleTasks?.connected ? "lg:col-span-7" : "lg:col-span-12"}>
        <UpcomingEventsCard
          events={data?.upcomingEvents ?? []}
          today={data?.today ?? ""}
        />
      </div>

      {data?.googleTasks?.connected && (
        <div className="lg:col-span-5">
          <section className="rounded-[30px] bg-white border border-stone-200/80 shadow-sm p-5 lg:p-6 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-sky-500" />
                <h2 className="text-lg font-bold">Google Tasks</h2>
              </div>
              <Link
                href="/chores"
                className="text-sm font-bold text-stone-600 dark:text-[#B6EADA] min-h-[48px] flex items-center px-2"
              >
                Ver todas →
              </Link>
            </div>

            {data.googleTasks.tasks.length === 0 ? (
              <p className="text-sm text-stone-500 py-3">
                ¡Sin tareas pendientes en Google Tasks!
              </p>
            ) : (
              <div className="space-y-2">
                {data.googleTasks.tasks.map((task) => (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => void handleToggleGoogleTask(task)}
                    className="w-full min-h-[54px] px-3.5 py-2.5 rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 flex items-center gap-3 text-left hover:bg-emerald-500/10"
                  >
                    <Circle className="w-5 h-5 text-stone-400 shrink-0" />
                    <span className="font-semibold text-sm flex-1 truncate">
                      {task.title}
                    </span>
                    {task.due && (
                      <span className="text-xs text-stone-500 num-tabular shrink-0">
                        {task.due}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
