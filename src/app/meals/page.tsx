"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  ShoppingCart,
  Plus,
  ChefHat,
  Trash2,
  X,
  Search,
  Utensils,
} from "lucide-react";
import type { MealPlanDTO, MealSlot } from "@/lib/repos/meals";
import type { RecipeDTO } from "@/lib/repos/recipes";
import { getTodayIsoDate } from "@/lib/formatters";

const SLOTS: Array<{ key: MealSlot; label: string }> = [
  { key: "breakfast", label: "Desayuno" },
  { key: "lunch", label: "Comida" },
  { key: "dinner", label: "Cena" },
];

function getMondayOfWeek(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

function toIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export default function MealsPage() {
  const [weekStart, setWeekStart] = useState<Date>(() => getMondayOfWeek(new Date()));
  const [meals, setMeals] = useState<MealPlanDTO[]>([]);
  const [recipes, setRecipes] = useState<RecipeDTO[]>([]);
  const [toast, setToast] = useState("");

  // Modal state
  const [editingSlot, setEditingSlot] = useState<{
    date: string;
    slot: MealSlot;
    existing?: MealPlanDTO;
  } | null>(null);
  const [recipeSearch, setRecipeSearch] = useState("");
  const [customTitle, setCustomTitle] = useState("");
  const [servings, setServings] = useState(2);

  const todayIso = useMemo(() => getTodayIsoDate(), []);

  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(weekStart);
      d.setDate(d.getDate() + i);
      return {
        iso: toIso(d),
        dayName: d.toLocaleDateString("es-ES", { weekday: "short" }),
        dayNum: d.getDate(),
        monthShort: d.toLocaleDateString("es-ES", { month: "short" }),
      };
    });
  }, [weekStart]);

  const startIso = weekDays[0].iso;
  const endIso = weekDays[6].iso;

  const loadMeals = useCallback(async () => {
    const res = await fetch(`/api/meals?start=${startIso}&end=${endIso}`, {
      cache: "no-store",
    });
    if (res.ok) {
      setMeals((await res.json()) as MealPlanDTO[]);
    }
  }, [startIso, endIso]);

  const loadRecipes = useCallback(async () => {
    const res = await fetch("/api/recipes", { cache: "no-store" });
    if (res.ok) {
      setRecipes((await res.json()) as RecipeDTO[]);
    }
  }, []);

  useEffect(() => {
    void loadMeals();
  }, [loadMeals]);

  useEffect(() => {
    void loadRecipes();
  }, [loadRecipes]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  };

  const shiftWeek = (days: number) => {
    setWeekStart((prev) => {
      const next = new Date(prev);
      next.setDate(next.getDate() + days);
      return next;
    });
  };

  const handleCopyPrevious = async () => {
    const res = await fetch("/api/meals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "copy-previous", targetStart: startIso }),
    });
    if (res.ok) {
      const data = await res.json();
      showToast(`Copiadas ${data.copiedCount} comidas de la semana anterior`);
      void loadMeals();
    }
  };

  const handleSendToShopping = async () => {
    const res = await fetch("/api/meals/to-shopping", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ start: startIso, end: endIso }),
    });
    if (res.ok) {
      const data = await res.json();
      const skippedMsg =
        data.skippedFromPantryCount > 0
          ? ` (${data.skippedFromPantryCount} omitidos porque ya están en tu despensa)`
          : "";
      showToast(
        `Se añadieron ${data.addedCount} ingredientes a la lista de la compra${skippedMsg}`
      );
    }
  };

  const openSlotModal = (date: string, slot: MealSlot, existing?: MealPlanDTO) => {
    setEditingSlot({ date, slot, existing });
    setCustomTitle(existing?.custom_title || "");
    setServings(existing?.servings || 2);
    setRecipeSearch("");
  };

  const handleAssignRecipe = async (recipe: RecipeDTO) => {
    if (!editingSlot) return;
    await fetch("/api/meals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        plan_date: editingSlot.date,
        meal_slot: editingSlot.slot,
        recipe_id: recipe.id,
        servings,
      }),
    });
    setEditingSlot(null);
    void loadMeals();
  };

  const handleSaveCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSlot || !customTitle.trim()) return;
    await fetch("/api/meals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        plan_date: editingSlot.date,
        meal_slot: editingSlot.slot,
        recipe_id: null,
        custom_title: customTitle.trim(),
        servings,
      }),
    });
    setEditingSlot(null);
    void loadMeals();
  };

  const handleRemoveMeal = async (id: number) => {
    await fetch(`/api/meals/${id}`, { method: "DELETE" });
    setEditingSlot(null);
    void loadMeals();
  };

  const handleQuickEatingOut = async (date: string, slot: MealSlot) => {
    await fetch("/api/meals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        plan_date: date,
        meal_slot: slot,
        recipe_id: null,
        custom_title: "Fuera de casa",
        servings: 2,
      }),
    });
    void loadMeals();
  };

  const filteredRecipes = useMemo(() => {
    if (!recipeSearch.trim()) return recipes;
    const q = recipeSearch.toLowerCase().trim();
    return recipes.filter((r) => r.title.toLowerCase().includes(q));
  }, [recipes, recipeSearch]);

  return (
    <div className="flex flex-col gap-4 lg:h-[calc(100dvh-6.25rem)]">
      {/* Header Controls */}
      <div className="shrink-0 rounded-3xl bg-white border border-stone-200/80 shadow-sm p-3.5 lg:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => shiftWeek(-7)}
            className="min-h-[48px] min-w-[48px] rounded-2xl bg-stone-100 flex items-center justify-center"
            aria-label="Semana anterior"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setWeekStart(getMondayOfWeek(new Date()))}
            className="min-h-[48px] px-4 rounded-2xl bg-stone-100 font-semibold text-sm"
          >
            Hoy
          </button>
          <button
            type="button"
            onClick={() => shiftWeek(7)}
            className="min-h-[48px] min-w-[48px] rounded-2xl bg-stone-100 flex items-center justify-center"
            aria-label="Semana siguiente"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
          <span className="ml-2 font-bold text-base sm:text-lg num-tabular">
            {weekDays[0].dayNum} {weekDays[0].monthShort} – {weekDays[6].dayNum}{" "}
            {weekDays[6].monthShort}
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void handleCopyPrevious()}
            className="min-h-[48px] px-4 rounded-2xl bg-stone-100 hover:bg-stone-200 font-semibold text-sm flex items-center gap-2"
          >
            <Copy className="w-4 h-4" />
            Copiar semana anterior
          </button>
          <button
            type="button"
            onClick={() => void handleSendToShopping()}
            className="min-h-[48px] px-5 rounded-2xl btn-primary font-semibold text-sm flex items-center gap-2"
          >
            <ShoppingCart className="w-5 h-5" />
            Enviar ingredientes a la compra
          </button>
        </div>
      </div>

      {toast && (
        <div className="rounded-2xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-800 dark:text-emerald-200 px-4 py-3 font-semibold text-sm">
          {toast}
        </div>
      )}

      {/* Weekly Grid (7 cols full-height on iPad/Desktop) */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-7 gap-3">
        {weekDays.map((day) => {
          const isToday = day.iso === todayIso;
          return (
            <section
              key={day.iso}
              className={`h-full rounded-3xl bg-white border p-3 flex flex-col gap-2.5 min-h-0 ${
                isToday
                  ? "border-stone-900 dark:border-[#B6EADA] ring-2 ring-stone-900/10 dark:ring-[#B6EADA]/20"
                  : "border-stone-200/80"
              }`}
            >
              <div className="shrink-0 flex items-center justify-between px-1">
                <span className="text-xs font-extrabold uppercase tracking-wider text-stone-500">
                  {day.dayName}
                </span>
                <span
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-extrabold num-tabular ${
                    isToday
                      ? "bg-stone-900 text-white dark:bg-[#B6EADA] dark:text-[#060b19]"
                      : "bg-stone-100 text-stone-700"
                  }`}
                >
                  {day.dayNum}
                </span>
              </div>

              <div className="flex-1 min-h-0 flex flex-col gap-2">
                {SLOTS.map((slot) => {
                  const meal = meals.find(
                    (m) => m.plan_date === day.iso && m.meal_slot === slot.key
                  );
                  const title = meal?.recipe?.title || meal?.custom_title;

                  return title ? (
                    <button
                      key={slot.key}
                      type="button"
                      onClick={() => openSlotModal(day.iso, slot.key, meal)}
                      className="flex-1 min-h-[96px] w-full p-2.5 rounded-2xl border text-left flex flex-col justify-between gap-1.5 transition-colors bg-stone-50 dark:bg-[#0a1326] border-stone-200/80 hover:bg-stone-100 overflow-hidden"
                    >
                      <div className="flex items-center justify-between gap-1 w-full">
                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-stone-500">
                          {slot.label}
                        </span>
                        {meal?.servings ? (
                          <span className="text-[10px] font-bold text-stone-400 num-tabular">
                            {meal.servings}r
                          </span>
                        ) : null}
                      </div>
                      {meal?.recipe?.image_url && (
                        <img
                          src={meal.recipe.image_url}
                          alt={title}
                          loading="lazy"
                          className="w-full h-14 object-cover rounded-xl shrink-0"
                        />
                      )}
                      <span className="text-sm font-bold leading-snug line-clamp-3">
                        {title}
                      </span>
                    </button>
                  ) : (
                    <div
                      key={slot.key}
                      className="flex-1 min-h-[96px] w-full p-2.5 rounded-2xl border border-dashed border-stone-200/80 flex flex-col justify-between gap-2 overflow-hidden"
                    >
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-stone-500 px-0.5 truncate">
                        {slot.label}
                      </span>
                      <div className="grid grid-cols-2 gap-1.5 w-full mt-auto">
                        <button
                          type="button"
                          onClick={() => openSlotModal(day.iso, slot.key, meal)}
                          className="min-w-0 min-h-[44px] px-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold flex items-center justify-center gap-1"
                          title={`Añadir ${slot.label}`}
                        >
                          <Plus className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">Añadir</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleQuickEatingOut(day.iso, slot.key)}
                          className="min-w-0 min-h-[44px] px-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-200 text-xs font-bold flex items-center justify-center gap-1"
                          title="Marcar Fuera de casa"
                        >
                          <Utensils className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">Fuera</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {/* Slot Assignment Modal */}
      {editingSlot && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setEditingSlot(null)}
        >
          <div
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl bg-white border border-stone-200/80 p-6 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold">
                  {SLOTS.find((s) => s.key === editingSlot.slot)?.label} ·{" "}
                  {editingSlot.date}
                </h3>
                {editingSlot.existing && (
                  <p className="text-sm text-stone-500">
                    Actual:{" "}
                    {editingSlot.existing.recipe?.title ||
                      editingSlot.existing.custom_title}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setEditingSlot(null)}
                className="min-h-[48px] min-w-[48px] rounded-xl bg-stone-100 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quick actions if already assigned */}
            {editingSlot.existing && (
              <div className="flex gap-2">
                {editingSlot.existing.recipe_id && (
                  <Link
                    href={`/recipes?cook=${editingSlot.existing.recipe_id}`}
                    className="flex-1 min-h-[48px] rounded-2xl btn-primary font-semibold text-sm flex items-center justify-center gap-2"
                  >
                    <ChefHat className="w-4 h-4" />
                    Abrir Modo Cocina
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => void handleRemoveMeal(editingSlot.existing!.id)}
                  className="min-h-[48px] px-4 rounded-2xl bg-rose-500/15 text-rose-600 font-semibold text-sm flex items-center gap-2"
                >
                  <Trash2 className="w-4 h-4" />
                  Quitar
                </button>
              </div>
            )}

            {/* Servings selector */}
            <div className="flex items-center justify-between rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 px-4 py-2.5">
              <span className="text-sm font-semibold">Raciones</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setServings((s) => Math.max(1, s - 1))}
                  className="w-10 h-10 rounded-xl bg-white dark:bg-[#162647] font-bold"
                >
                  -
                </button>
                <span className="w-8 text-center font-bold num-tabular">
                  {servings}
                </span>
                <button
                  type="button"
                  onClick={() => setServings((s) => s + 1)}
                  className="w-10 h-10 rounded-xl bg-white dark:bg-[#162647] font-bold"
                >
                  +
                </button>
              </div>
            </div>

            {/* Free text form */}
            <form onSubmit={handleSaveCustom} className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                Texto libre (ej: Sobras, Cena fuera)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="Escribir comida..."
                  className="flex-1 min-h-[48px] px-4 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80"
                />
                <button
                  type="submit"
                  className="min-h-[48px] px-4 rounded-xl btn-primary font-semibold text-sm"
                >
                  Guardar
                </button>
              </div>
            </form>

            {/* Recipe picker */}
            <div className="space-y-2.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-stone-500 block">
                O elegir receta del recetario
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={recipeSearch}
                  onChange={(e) => setRecipeSearch(e.target.value)}
                  placeholder="Buscar receta..."
                  className="w-full min-h-[48px] pl-10 pr-4 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-sm"
                />
              </div>

              <div className="max-h-56 overflow-y-auto space-y-1.5">
                {filteredRecipes.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => void handleAssignRecipe(r)}
                    className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-stone-50 dark:bg-[#0a1326] hover:bg-stone-100 border border-stone-200/80 text-left flex items-center justify-between gap-2"
                  >
                    <span className="font-semibold text-sm truncate">{r.title}</span>
                    <span className="text-xs text-stone-500 num-tabular shrink-0">
                      {r.prep_minutes + r.cook_minutes}m
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
