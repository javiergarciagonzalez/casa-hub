"use client";

import React, { useCallback, useEffect, useState } from "react";
import { WeatherClockCard } from "@/components/WeatherClockCard";
import {
  ExpiryAlertBanner,
  type ExpiringItemDTO,
} from "@/components/dashboard/ExpiryAlertBanner";
import {
  TodayMealsCard,
  type TodayMealDTO,
} from "@/components/dashboard/TodayMealsCard";
import {
  TodayChoresCard,
  type TodayChoreDTO,
} from "@/components/dashboard/TodayChoresCard";
import {
  UpcomingEventsCard,
  type UpcomingEventDTO,
} from "@/components/dashboard/UpcomingEventsCard";
import {
  ShoppingSummaryCard,
  type ShoppingSummaryDTO,
} from "@/components/dashboard/ShoppingSummaryCard";
import {
  PinnedNotesCard,
  type PinnedNoteDTO,
} from "@/components/dashboard/PinnedNotesCard";

interface DashboardPayload {
  today: string;
  todayMeals: TodayMealDTO[];
  upcomingEvents: UpcomingEventDTO[];
  todayChores: TodayChoreDTO[];
  shopping: ShoppingSummaryDTO;
  expiringSoon: ExpiringItemDTO[];
  pinnedNotes: PinnedNoteDTO[];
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
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [loadDashboard]);

  const handleToggleChore = async (id: number) => {
    try {
      const res = await fetch(`/api/chores/${id}/toggle`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (res.ok) {
        void loadDashboard();
      }
    } catch {
      // Ignore if endpoint is not yet ready
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-5">
      {data && <ExpiryAlertBanner items={data.expiringSoon} />}

      <div className="md:col-span-2 xl:col-span-7">
        <WeatherClockCard />
      </div>

      <div className="md:col-span-2 xl:col-span-5">
        <TodayMealsCard meals={data?.todayMeals ?? []} />
      </div>

      <div className="xl:col-span-4">
        <TodayChoresCard
          chores={data?.todayChores ?? []}
          onToggle={handleToggleChore}
        />
      </div>

      <div className="xl:col-span-4">
        <UpcomingEventsCard
          events={data?.upcomingEvents ?? []}
          today={data?.today ?? ""}
        />
      </div>

      <div className="xl:col-span-4 flex flex-col gap-5">
        <ShoppingSummaryCard
          shopping={data?.shopping ?? { pendingCount: 0, previewItems: [] }}
        />
        <PinnedNotesCard notes={data?.pinnedNotes ?? []} />
      </div>
    </div>
  );
}
