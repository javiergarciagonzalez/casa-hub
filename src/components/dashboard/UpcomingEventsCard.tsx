"use client";

import React from "react";
import Link from "next/link";
import { CalendarDays } from "lucide-react";

export interface UpcomingEventDTO {
  id: number;
  title: string;
  start_at: string;
  all_day: number;
  member_name: string | null;
  member_color: string | null;
}

function formatEventTime(startAt: string, allDay: number, today: string): string {
  const datePart = startAt.slice(0, 10);
  const dayLabel = datePart === today ? "Hoy" : "Mañana";
  if (allDay || startAt.length <= 10) {
    return `${dayLabel} · Todo el día`;
  }
  const timePart = startAt.slice(11, 16);
  return `${dayLabel} · ${timePart}`;
}

export function UpcomingEventsCard({
  events,
  today,
}: {
  events: UpcomingEventDTO[];
  today: string;
}) {
  return (
    <section className="rounded-3xl bg-white border border-stone-200/80 shadow-sm p-5 lg:p-6 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <CalendarDays className="w-5 h-5 text-stone-500" />
          <h2 className="text-lg font-semibold">Próximos Eventos</h2>
        </div>
        <Link
          href="/calendar"
          className="text-sm font-medium text-stone-500 hover:text-stone-900 min-h-[48px] flex items-center px-2"
        >
          Agenda →
        </Link>
      </div>

      {events.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 p-6 text-center">
          <p className="text-sm text-stone-500">Sin eventos para hoy ni mañana.</p>
          <Link
            href="/calendar"
            className="mt-3 min-h-[48px] px-4 rounded-xl bg-stone-200/70 text-sm font-semibold flex items-center"
          >
            Añadir evento
          </Link>
        </div>
      ) : (
        <div className="space-y-2.5">
          {events.map((ev) => (
            <div
              key={ev.id}
              className="flex items-center gap-3 rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 px-4 py-3"
            >
              <span
                className="w-3 h-3 rounded-full shrink-0"
                style={{ backgroundColor: ev.member_color || "#64748b" }}
              />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-sm truncate">{ev.title}</p>
                <p className="text-xs text-stone-500 num-tabular">
                  {formatEventTime(ev.start_at, ev.all_day, today)}
                  {ev.member_name ? ` · ${ev.member_name}` : ""}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
