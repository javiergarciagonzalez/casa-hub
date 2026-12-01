"use client";

import React from "react";
import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { eventOccursOnDate, formatEventDayTimeLabel } from "@/lib/calendar-utils";

export interface UpcomingEventDTO {
  id: string | number;
  title: string;
  start_at: string;
  end_at?: string | null;
  all_day: number;
  source?: "local" | "ical" | "google";
  member_name: string | null;
  member_color: string | null;
}

function getDayLabel(iso: string, index: number): string {
  if (index === 0) return "Hoy";
  if (index === 1) return "Mañana";
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString("es-ES", {
    weekday: "short",
    day: "numeric",
  });
}

function getFallbackThreeDays(today: string): string[] {
  if (!today) return [];
  const [y, m, d] = today.split("-").map(Number);
  if (!y || !m || !d) return [];
  return [0, 1, 2].map((offset) => {
    const dt = new Date(y, m - 1, d + offset);
    const yy = dt.getFullYear();
    const mm = String(dt.getMonth() + 1).padStart(2, "0");
    const dd = String(dt.getDate()).padStart(2, "0");
    return `${yy}-${mm}-${dd}`;
  });
}

export function UpcomingEventsCard({
  events,
  today,
  threeDayDates,
}: {
  events: UpcomingEventDTO[];
  today: string;
  threeDayDates?: string[];
}) {
  const days =
    threeDayDates && threeDayDates.length === 3
      ? threeDayDates
      : getFallbackThreeDays(today);

  return (
    <section className="h-full rounded-[28px] bg-white border border-stone-200/80 shadow-sm p-4 lg:p-5 flex flex-col gap-3 min-h-0">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <CalendarDays className="w-5 h-5 text-sky-500" />
          <h2 className="text-lg font-bold">Agenda (3 días)</h2>
        </div>
        <Link
          href="/calendar"
          className="text-sm font-bold text-stone-600 dark:text-[#B6EADA] hover:underline min-h-[48px] flex items-center px-2"
        >
          Calendario →
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 flex-1 min-h-0 overflow-y-auto no-scrollbar">
        {days.map((iso, idx) => {
          const dayEvents = events.filter((ev) => eventOccursOnDate(ev, iso));
          const isToday = idx === 0;

          return (
            <div
              key={iso}
              className={`rounded-2xl border p-3 flex flex-col gap-2 ${
                isToday
                  ? "bg-sky-500/10 border-sky-500/35"
                  : "bg-stone-50 dark:bg-[#0a1326] border-stone-200/80"
              }`}
            >
              <div className="flex items-center justify-between border-b border-stone-200/60 dark:border-white/10 pb-1.5">
                <span className="text-xs font-extrabold uppercase tracking-wider capitalize">
                  {getDayLabel(iso, idx)}
                </span>
                <span className="text-[11px] font-bold text-stone-500 num-tabular">
                  {dayEvents.length}
                </span>
              </div>

              {dayEvents.length === 0 ? (
                <p className="text-xs text-stone-400 py-2">Sin eventos</p>
              ) : (
                <div className="space-y-1.5">
                  {dayEvents.slice(0, 5).map((ev) => (
                    <div
                      key={String(ev.id)}
                      className="rounded-xl bg-white/85 dark:bg-[#162647]/80 border-l-4 px-2.5 py-1.5"
                      style={{ borderLeftColor: ev.member_color || "#3b82f6" }}
                    >
                      <p className="text-xs font-bold leading-snug line-clamp-2">
                        {ev.title}
                      </p>
                      <p className="text-[11px] text-stone-500 num-tabular mt-0.5">
                        {formatEventDayTimeLabel(ev, iso)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
