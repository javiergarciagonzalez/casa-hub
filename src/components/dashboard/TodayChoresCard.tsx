"use client";

import React from "react";
import Link from "next/link";
import { CheckCircle2, Circle, Dog, CheckSquare } from "lucide-react";

export interface TodayChoreDTO {
  id: number;
  title: string;
  category: string;
  icon: string;
  completed_today: boolean;
  assigned_member_name: string | null;
  assigned_member_color: string | null;
}

export function TodayChoresCard({
  chores,
  onToggle,
}: {
  chores: TodayChoreDTO[];
  onToggle: (id: number) => void;
}) {
  const petChores = chores.filter((c) => c.category === "pet");
  const otherChores = chores.filter((c) => c.category !== "pet");

  return (
    <section className="rounded-3xl bg-white border border-stone-200/80 shadow-sm p-5 lg:p-6 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <CheckSquare className="w-5 h-5 text-stone-500" />
          <h2 className="text-lg font-semibold">Tareas de Hoy</h2>
        </div>
        <Link
          href="/chores"
          className="text-sm font-medium text-stone-500 hover:text-stone-900 min-h-[48px] flex items-center px-2"
        >
          Todas →
        </Link>
      </div>

      {petChores.length > 0 && (
        <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-3 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
            <Dog className="w-4 h-4" />
            <span>Neo 🐶</span>
          </div>
          {petChores.map((chore) => (
            <button
              key={chore.id}
              type="button"
              onClick={() => onToggle(chore.id)}
              className="w-full min-h-[48px] px-3 py-2 rounded-xl bg-white/80 dark:bg-[#0a1326] flex items-center gap-3 text-left transition-colors"
            >
              {chore.completed_today ? (
                <CheckCircle2 className="w-6 h-6 text-emerald-500 shrink-0" />
              ) : (
                <Circle className="w-6 h-6 text-stone-400 shrink-0" />
              )}
              <span
                className={`font-medium text-sm flex-1 ${
                  chore.completed_today ? "line-through text-stone-500" : ""
                }`}
              >
                {chore.title}
              </span>
            </button>
          ))}
        </div>
      )}

      <div className="space-y-2">
        {otherChores.length === 0 && petChores.length === 0 ? (
          <p className="text-sm text-stone-500 py-4 text-center">
            No hay tareas activas para hoy.
          </p>
        ) : (
          otherChores.slice(0, 5).map((chore) => (
            <button
              key={chore.id}
              type="button"
              onClick={() => onToggle(chore.id)}
              className="w-full min-h-[48px] px-3.5 py-2.5 rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 flex items-center gap-3 text-left transition-colors"
            >
              {chore.completed_today ? (
                <CheckCircle2 className="w-6 h-6 text-emerald-500 shrink-0" />
              ) : (
                <Circle className="w-6 h-6 text-stone-400 shrink-0" />
              )}
              <span
                className={`font-medium text-sm flex-1 truncate ${
                  chore.completed_today ? "line-through text-stone-500" : ""
                }`}
              >
                {chore.title}
              </span>
              {chore.assigned_member_name && (
                <span
                  className="text-xs px-2 py-0.5 rounded-full font-medium text-white shrink-0"
                  style={{ backgroundColor: chore.assigned_member_color || "#64748b" }}
                >
                  {chore.assigned_member_name}
                </span>
              )}
            </button>
          ))
        )}
      </div>
    </section>
  );
}
