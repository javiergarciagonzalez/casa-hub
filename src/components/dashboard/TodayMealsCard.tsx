"use client";

import React from "react";
import Link from "next/link";
import { UtensilsCrossed, ChefHat, Plus } from "lucide-react";

export interface TodayMealDTO {
  id: number;
  meal_slot: string;
  title: string;
  recipe_id: number | null;
  servings: number;
}

const SLOTS: Array<{ key: string; label: string }> = [
  { key: "breakfast", label: "Desayuno" },
  { key: "lunch", label: "Comida" },
  { key: "dinner", label: "Cena" },
];

export function TodayMealsCard({ meals }: { meals: TodayMealDTO[] }) {
  return (
    <section className="rounded-3xl bg-white border border-stone-200/80 shadow-sm p-5 lg:p-6 flex flex-col justify-between gap-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <UtensilsCrossed className="w-5 h-5 text-stone-500" />
          <h2 className="text-lg font-semibold">Menú de Hoy</h2>
        </div>
        <Link
          href="/meals"
          className="text-sm font-medium text-stone-500 hover:text-stone-900 min-h-[48px] flex items-center px-2"
        >
          Ver semana →
        </Link>
      </div>

      <div className="space-y-2.5">
        {SLOTS.map((slot) => {
          const meal = meals.find((m) => m.meal_slot === slot.key);
          return (
            <div
              key={slot.key}
              className="flex items-center justify-between gap-3 rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 px-4 py-3 min-h-[60px]"
            >
              <div className="min-w-0">
                <span className="text-xs font-semibold uppercase tracking-wider text-stone-500 block">
                  {slot.label}
                </span>
                {meal ? (
                  <p className="font-semibold text-base truncate">{meal.title}</p>
                ) : (
                  <p className="text-sm text-stone-500">Sin planificar</p>
                )}
              </div>

              {meal?.recipe_id ? (
                <Link
                  href={`/recipes?cook=${meal.recipe_id}`}
                  className="min-h-[48px] px-3.5 rounded-xl btn-primary text-sm font-semibold flex items-center gap-1.5 shrink-0"
                >
                  <ChefHat className="w-4 h-4" />
                  Cocinar
                </Link>
              ) : !meal ? (
                <Link
                  href="/meals"
                  className="min-h-[48px] min-w-[48px] rounded-xl bg-white dark:bg-[#162647] border border-stone-200/80 flex items-center justify-center text-stone-500 shrink-0"
                  aria-label={`Planificar ${slot.label}`}
                >
                  <Plus className="w-5 h-5" />
                </Link>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}
