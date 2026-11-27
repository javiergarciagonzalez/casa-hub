"use client";

import React, { useCallback, useEffect, useState } from "react";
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
import { useWallHub } from "@/context/WallHubContext";
import type { QuickVisualBasic } from "@/lib/food-visuals";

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
  const { showWallToast } = useWallHub();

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
      // Ignore transient errors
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

  const handleQuickAddBasic = async (basic: QuickVisualBasic) => {
    const res = await fetch("/api/shopping", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: basic.name,
        quantity: basic.quantity,
        aisle: basic.aisle,
      }),
    });
    if (res.ok) {
      showWallToast({
        title: `${basic.emoji} Añadido ${basic.name} a la compra`,
        subtitle: basic.quantity,
        kind: "voice",
      });
      void loadDashboard();
    }
  };

  // Uses lg:grid-cols-12 so iPad Air 4 horizontal (1180x820) displays the panoramic Bento Grid natively!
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

      {/* Middle Row: Interactive Visual Shopping List (7 cols) + Today's Meals with YouTube (5 cols) */}
      <div className="md:col-span-2 lg:col-span-7">
        <ShoppingSummaryCard
          shopping={data?.shopping ?? { pendingCount: 0, previewItems: [] }}
          onCheckItem={(id) => void handleCheckShoppingItem(id)}
          onQuickAddBasic={(b) => void handleQuickAddBasic(b)}
        />
      </div>

      <div className="md:col-span-2 lg:col-span-5">
        <TodayMealsCard meals={data?.todayMeals ?? []} />
      </div>

      {/* Bottom Row: Today's Chores / Neo (4 cols) + Upcoming Events (4 cols) + Pinned Notes (4 cols) */}
      <div className="lg:col-span-4">
        <TodayChoresCard
          chores={data?.todayChores ?? []}
          onToggle={handleToggleChore}
        />
      </div>

      <div className="lg:col-span-4">
        <UpcomingEventsCard
          events={data?.upcomingEvents ?? []}
          today={data?.today ?? ""}
        />
      </div>

      <div className="lg:col-span-4">
        <PinnedNotesCard notes={data?.pinnedNotes ?? []} />
      </div>
    </div>
  );
}
