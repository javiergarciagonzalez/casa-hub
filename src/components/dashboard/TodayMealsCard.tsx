"use client";

import React from "react";
import Link from "next/link";
import { UtensilsCrossed, ChefHat, Plus, Youtube } from "lucide-react";
import { useWallHub } from "@/context/WallHubContext";

export interface TodayMealDTO {
  id: number;
  meal_slot: string;
  title: string;
  recipe_id: number | null;
  image_url?: string | null;
  servings: number;
}

const SLOTS: Array<{ key: string; label: string; emoji: string }> = [
  { key: "breakfast", label: "Desayuno", emoji: "☕" },
  { key: "lunch", label: "Comida", emoji: "🍽️" },
  { key: "dinner", label: "Cena", emoji: "🌙" },
];

export function TodayMealsCard({ meals }: { meals: TodayMealDTO[] }) {
  const { openYoutube } = useWallHub();

  return (
    <section className="rounded-[30px] bg-white border border-stone-200/80 shadow-sm p-5 lg:p-6 flex flex-col justify-between gap-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <UtensilsCrossed className="w-5 h-5 text-amber-500" />
          <h2 className="text-lg font-bold">Menú de Hoy</h2>
        </div>
        <Link
          href="/meals"
          className="text-sm font-bold text-stone-600 dark:text-[#B6EADA] hover:underline min-h-[48px] flex items-center px-2"
        >
          Semana →
        </Link>
      </div>

      <div className="space-y-2.5">
        {SLOTS.map((slot) => {
          const meal = meals.find((m) => m.meal_slot === slot.key);
          return (
            <div
              key={slot.key}
              className="flex items-center justify-between gap-3 rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 px-3.5 py-3 min-h-[68px]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-2xl bg-white dark:bg-[#162647] border border-stone-200/80 flex items-center justify-center text-2xl shrink-0">
                  {slot.emoji}
                </div>
                <div className="min-w-0">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500 block">
                    {slot.label}
                  </span>
                  {meal ? (
                    <p className="font-bold text-base truncate">{meal.title}</p>
                  ) : (
                    <p className="text-sm text-stone-500">Sin planificar</p>
                  )}
                </div>
              </div>

              {meal ? (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      openYoutube({ query: `receta ${meal.title} paso a paso` })
                    }
                    className="min-h-[48px] min-w-[48px] px-3 rounded-xl bg-rose-500/12 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/25 font-semibold text-xs flex items-center justify-center gap-1"
                    title={`Buscar "${meal.title}" en YouTube`}
                  >
                    <Youtube className="w-4 h-4" />
                    <span className="hidden sm:inline">Vídeo</span>
                  </button>
                  {meal.recipe_id && (
                    <Link
                      href={`/recipes?cook=${meal.recipe_id}`}
                      className="min-h-[48px] px-3.5 rounded-xl btn-primary text-sm font-bold flex items-center gap-1.5"
                    >
                      <ChefHat className="w-4 h-4" />
                      <span>Cocinar</span>
                    </Link>
                  )}
                </div>
              ) : (
                <Link
                  href="/meals"
                  className="min-h-[48px] min-w-[48px] rounded-xl bg-white dark:bg-[#162647] border border-stone-200/80 flex items-center justify-center text-stone-500 shrink-0"
                  aria-label={`Planificar ${slot.label}`}
                >
                  <Plus className="w-5 h-5" />
                </Link>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
