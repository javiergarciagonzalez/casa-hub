"use client";

import React, { useEffect, useMemo, useState } from "react";
import { CalendarPlus, Check, Minus, Plus, X } from "lucide-react";
import type { RecipeDTO } from "@/lib/repos/recipes";
import type { MealSlot } from "@/lib/repos/meals";
import { getTodayIsoDate } from "@/lib/formatters";

const MEAL_SLOTS: Array<{ key: MealSlot; label: string }> = [
  { key: "breakfast", label: "Desayuno" },
  { key: "lunch", label: "Comida" },
  { key: "dinner", label: "Cena" },
];

function buildNextDays(count: number) {
  const now = new Date();
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(base);
    d.setDate(d.getDate() + i);
    const iso = getTodayIsoDate(d);
    const label =
      i === 0
        ? "Hoy"
        : i === 1
          ? "Mañana"
          : d.toLocaleDateString("es-ES", { weekday: "short" });
    return {
      iso,
      label,
      dayNum: d.getDate(),
      monthShort: d.toLocaleDateString("es-ES", { month: "short" }),
    };
  });
}

interface AddRecipeToMealModalProps {
  open: boolean;
  recipe: RecipeDTO;
  defaultServings?: number;
  onClose: () => void;
  onAdded?: (info: { date: string; slot: MealSlot }) => void;
}

export function AddRecipeToMealModal({
  open,
  recipe,
  defaultServings,
  onClose,
  onAdded,
}: AddRecipeToMealModalProps) {
  const nextDays = useMemo(() => buildNextDays(8), []);
  const [selectedDate, setSelectedDate] = useState(() => getTodayIsoDate());
  const [selectedSlot, setSelectedSlot] = useState<MealSlot>(() =>
    recipe.meal_type === "cena" ? "dinner" : "lunch"
  );
  const [servings, setServings] = useState(
    defaultServings || recipe.servings || 2
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setSelectedDate(getTodayIsoDate());
    setSelectedSlot(recipe.meal_type === "cena" ? "dinner" : "lunch");
    setServings(defaultServings || recipe.servings || 2);
    setError("");
  }, [open, recipe.id, recipe.meal_type, recipe.servings, defaultServings]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDate) return;
    setSaving(true);
    setError("");

    try {
      const res = await fetch("/api/meals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan_date: selectedDate,
          meal_slot: selectedSlot,
          recipe_id: recipe.id,
          servings,
        }),
      });
      if (!res.ok) {
        throw new Error("No se pudo añadir al menú semanal");
      }
      onAdded?.({ date: selectedDate, slot: selectedSlot });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al guardar");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[90] bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#0f1b33] border border-stone-200/80 dark:border-[#1e3358] p-5 sm:p-6 space-y-4 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-10 h-10 rounded-2xl bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
              <CalendarPlus className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h3 className="text-lg font-bold leading-tight">
                Añadir al menú semanal
              </h3>
              <p className="text-xs text-stone-500 dark:text-[#9bb3cc] truncate">
                {recipe.title}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-stone-100 dark:bg-[#162647] flex items-center justify-center shrink-0"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick Days Grid */}
        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-[#9bb3cc] block">
            ¿Qué día quieres comerla?
          </label>
          <div className="grid grid-cols-4 gap-2">
            {nextDays.map((day) => {
              const active = selectedDate === day.iso;
              return (
                <button
                  key={day.iso}
                  type="button"
                  onClick={() => setSelectedDate(day.iso)}
                  className={`min-h-[56px] p-2 rounded-2xl border flex flex-col items-center justify-center transition-colors ${
                    active
                      ? "bg-stone-900 text-white dark:bg-[#B6EADA] dark:text-[#060b19] border-transparent font-extrabold"
                      : "bg-stone-50 dark:bg-[#0a1326] border-stone-200/80 dark:border-[#1e3358] text-stone-700 dark:text-[#f4fbf9]"
                  }`}
                >
                  <span className="text-[11px] uppercase tracking-wider opacity-80">
                    {day.label}
                  </span>
                  <span className="text-sm font-bold num-tabular">
                    {day.dayNum} {day.monthShort}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 pt-1">
            <span className="text-xs font-semibold text-stone-500 dark:text-[#9bb3cc]">
              Otra fecha:
            </span>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="flex-1 min-h-[44px] px-3 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 dark:border-[#1e3358] text-sm font-semibold num-tabular"
            />
          </div>
        </div>

        {/* Meal Slot */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-[#9bb3cc] block">
            Momento del día
          </label>
          <div className="grid grid-cols-3 gap-2">
            {MEAL_SLOTS.map((slot) => (
              <button
                key={slot.key}
                type="button"
                onClick={() => setSelectedSlot(slot.key)}
                className={`min-h-[46px] rounded-2xl text-sm font-bold border transition-colors ${
                  selectedSlot === slot.key
                    ? "bg-stone-900 text-white dark:bg-[#B6EADA] dark:text-[#060b19] border-transparent"
                    : "bg-stone-50 dark:bg-[#0a1326] border-stone-200/80 dark:border-[#1e3358] text-stone-700 dark:text-[#9bb3cc]"
                }`}
              >
                {slot.label}
              </button>
            ))}
          </div>
        </div>

        {/* Servings */}
        <div className="flex items-center justify-between rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 dark:border-[#1e3358] px-4 py-2">
          <span className="text-sm font-semibold">Raciones</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setServings((s) => Math.max(1, s - 1))}
              className="w-10 h-10 rounded-xl bg-white dark:bg-[#162647] flex items-center justify-center"
              aria-label="Menos raciones"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="w-8 text-center font-bold num-tabular">
              {servings}
            </span>
            <button
              type="button"
              onClick={() => setServings((s) => s + 1)}
              className="w-10 h-10 rounded-xl bg-white dark:bg-[#162647] flex items-center justify-center"
              aria-label="Más raciones"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>

        {error && (
          <p className="text-xs font-semibold text-rose-600 dark:text-rose-300">
            {error}
          </p>
        )}

        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] px-4 rounded-2xl bg-stone-100 dark:bg-[#162647] font-semibold text-sm"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex-1 min-h-[48px] px-5 rounded-2xl btn-primary font-bold text-sm flex items-center justify-center gap-2"
          >
            <Check className="w-4 h-4" />
            {saving ? "Guardando..." : "Guardar en el menú"}
          </button>
        </div>
      </form>
    </div>
  );
}
