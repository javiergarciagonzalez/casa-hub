"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  ShoppingCart,
  Plus,
  Utensils,
  Sparkles,
  CalendarDays,
  Coffee,
  Loader2,
  X,
  Check,
} from "lucide-react";
import type { MealPlanDTO, MealSlot } from "@/lib/repos/meals";
import type { RecommendedRecipeDTO } from "@/lib/recipe-recommender";
import type { UnifiedCalendarEvent } from "@/lib/repos/calendar";
import { eventOccursOnDate } from "@/lib/calendar-utils";
import { getTodayIsoDate } from "@/lib/formatters";
import { MealRecipePickerModal } from "@/components/MealRecipePickerModal";

const ALL_SLOTS: Array<{ key: MealSlot; label: string }> = [
  { key: "breakfast", label: "Desayuno" },
  { key: "lunch", label: "Comida" },
  { key: "dinner", label: "Cena" },
];

interface ProposedMealSlot {
  plan_date: string;
  meal_slot: "lunch" | "dinner";
  recipe_id: number | null;
  recipe_title: string;
  reason: string;
}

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

function addDaysIso(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return toIso(dt);
}

function MealsPageContent() {
  const searchParams = useSearchParams();
  const dateParam = searchParams.get("date");
  const slotParam = searchParams.get("slot") as MealSlot | null;

  const [weekStart, setWeekStart] = useState<Date>(() => getMondayOfWeek(new Date()));
  const [meals, setMeals] = useState<MealPlanDTO[]>([]);
  const [recipes, setRecipes] = useState<RecommendedRecipeDTO[]>([]);
  const [weekEvents, setWeekEvents] = useState<UnifiedCalendarEvent[]>([]);
  const [showBreakfast, setShowBreakfast] = useState(false);
  const [toast, setToast] = useState("");
  const [proposeOpen, setProposeOpen] = useState(false);
  const [proposeLoading, setProposeLoading] = useState(false);
  const [proposeSummary, setProposeSummary] = useState("");
  const [proposals, setProposals] = useState<ProposedMealSlot[]>([]);
  const [applyingProposals, setApplyingProposals] = useState(false);
  const [consumedQueryOpen, setConsumedQueryOpen] = useState(false);

  // Modal state
  const [editingSlot, setEditingSlot] = useState<{
    date: string;
    slot: MealSlot;
    existing?: MealPlanDTO;
  } | null>(null);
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
    const [mealsRes, eventsRes] = await Promise.all([
      fetch(`/api/meals?start=${startIso}&end=${endIso}`, { cache: "no-store" }),
      fetch(`/api/calendar/events?start=${startIso}&end=${endIso}`, { cache: "no-store" }),
    ]);
    if (mealsRes.ok) {
      setMeals((await mealsRes.json()) as MealPlanDTO[]);
    }
    if (eventsRes.ok) {
      setWeekEvents((await eventsRes.json()) as UnifiedCalendarEvent[]);
    }
  }, [startIso, endIso]);

  const loadRecipes = useCallback(async () => {
    const res = await fetch("/api/recipes/recommend", { cache: "no-store" });
    if (res.ok) {
      setRecipes((await res.json()) as RecommendedRecipeDTO[]);
    }
  }, []);

  useEffect(() => {
    void loadMeals();
  }, [loadMeals]);

  useEffect(() => {
    void loadRecipes();
  }, [loadRecipes]);

  useEffect(() => {
    if (consumedQueryOpen || !dateParam || !slotParam) return;
    if (!["breakfast", "lunch", "dinner", "snack"].includes(slotParam)) return;
    if (slotParam === "breakfast") setShowBreakfast(true);
    const existing = meals.find(
      (m) => m.plan_date === dateParam && m.meal_slot === slotParam
    );
    setEditingSlot({ date: dateParam, slot: slotParam, existing });
    setCustomTitle(existing?.custom_title || "");
    setServings(existing?.servings || 2);
    setConsumedQueryOpen(true);
  }, [dateParam, slotParam, meals, consumedQueryOpen]);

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
  };

  const handleAssignRecipe = async (recipe: RecommendedRecipeDTO) => {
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

  const handleQuickCustomText = async (title: string) => {
    if (!editingSlot || !title.trim()) return;
    await fetch("/api/meals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        plan_date: editingSlot.date,
        meal_slot: editingSlot.slot,
        recipe_id: null,
        custom_title: title.trim(),
        servings,
      }),
    });
    setEditingSlot(null);
    void loadMeals();
  };

  const handleSaveCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    await handleQuickCustomText(customTitle);
  };

  const handleRemoveMeal = async (id: number) => {
    const res = await fetch(`/api/meals/${id}`, { method: "DELETE" });
    setEditingSlot(null);
    if (res.ok) {
      const data = (await res.json().catch(() => ({}))) as {
        removedFromShoppingCount?: number;
        updatedShoppingCount?: number;
      };
      const totalChanged =
        (data.removedFromShoppingCount ?? 0) + (data.updatedShoppingCount ?? 0);
      if (totalChanged > 0) {
        showToast(
          `Plato quitado · ${totalChanged} ingrediente(s) actualizados en la compra`
        );
      }
    }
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

  const handleMoveToTomorrow = async (meal: MealPlanDTO) => {
    const nextDate = addDaysIso(meal.plan_date, 1);
    await fetch("/api/meals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        plan_date: nextDate,
        meal_slot: meal.meal_slot,
        recipe_id: meal.recipe_id,
        custom_title: meal.custom_title,
        servings: meal.servings,
      }),
    });
    await fetch(`/api/meals/${meal.id}`, { method: "DELETE" });
    setEditingSlot(null);
    showToast("Plato movido a mañana");
    void loadMeals();
  };

  const handleCopyLeftoversTomorrow = async (meal: MealPlanDTO) => {
    const nextDate = addDaysIso(meal.plan_date, 1);
    const baseTitle = meal.recipe?.title || meal.custom_title || "Comida";
    await fetch("/api/meals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        plan_date: nextDate,
        meal_slot: "lunch",
        recipe_id: null,
        custom_title: `Sobras: ${baseTitle}`,
        servings: meal.servings,
      }),
    });
    setEditingSlot(null);
    showToast("Sobras apuntadas para mañana al mediodía");
    void loadMeals();
  };

  const handleProposeWeek = async () => {
    setProposeOpen(true);
    setProposeLoading(true);
    setProposeSummary("");
    setProposals([]);
    try {
      const res = await fetch("/api/meals/propose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ start: startIso }),
      });
      const data = await res.json();
      if (res.ok) {
        setProposeSummary(data.summary || "");
        setProposals(data.proposals || []);
      } else {
        setProposeSummary(data.error || "No se pudo proponer la semana");
      }
    } finally {
      setProposeLoading(false);
    }
  };

  const handleApplyProposals = async () => {
    if (proposals.length === 0 || applyingProposals) return;
    setApplyingProposals(true);
    try {
      const res = await fetch("/api/meals/propose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apply: true, proposals }),
      });
      if (res.ok) {
        const data = await res.json();
        setProposeOpen(false);
        showToast(`¡Menú aplicado! (${data.applied} comidas añadidas)`);
        void loadMeals();
      }
    } finally {
      setApplyingProposals(false);
    }
  };

  const visibleSlots = showBreakfast
    ? ALL_SLOTS
    : ALL_SLOTS.filter((s) => s.key !== "breakfast");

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
            onClick={() => setShowBreakfast((v) => !v)}
            className={`min-h-[48px] px-3.5 rounded-2xl border font-semibold text-sm flex items-center gap-2 ${
              showBreakfast
                ? "bg-stone-900 text-white border-stone-900 dark:bg-[#B6EADA] dark:text-[#060b19]"
                : "bg-stone-100 border-stone-200/80 text-stone-700"
            }`}
          >
            <Coffee className="w-4 h-4" />
            Desayuno
          </button>
          <button
            type="button"
            onClick={() => void handleProposeWeek()}
            className="min-h-[48px] px-4 rounded-2xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-900 dark:text-amber-200 border border-amber-500/35 font-bold text-sm flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4" />
            Proponer semana (AGY)
          </button>
          <button
            type="button"
            onClick={() => void handleCopyPrevious()}
            className="min-h-[48px] px-4 rounded-2xl bg-stone-100 hover:bg-stone-200 font-semibold text-sm flex items-center gap-2"
          >
            <Copy className="w-4 h-4" />
            Copiar anterior
          </button>
          <button
            type="button"
            onClick={() => void handleSendToShopping()}
            className="min-h-[48px] px-5 rounded-2xl btn-primary font-semibold text-sm flex items-center gap-2"
          >
            <ShoppingCart className="w-5 h-5" />
            Enviar a la compra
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
          const dayEvents = weekEvents.filter((ev) => eventOccursOnDate(ev, day.iso));
          return (
            <section
              key={day.iso}
              className={`h-full rounded-3xl bg-white border p-3 flex flex-col gap-2.5 min-h-0 ${
                isToday
                  ? "border-stone-900 dark:border-[#B6EADA] ring-2 ring-stone-900/10 dark:ring-[#B6EADA]/20"
                  : "border-stone-200/80"
              }`}
            >
              <div className="shrink-0 flex items-center justify-between px-1 gap-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-stone-500">
                    {day.dayName}
                  </span>
                  {dayEvents.length > 0 && (
                    <span
                      className="px-1.5 py-0.5 rounded-md bg-sky-500/15 text-sky-700 dark:text-sky-300 text-[10px] font-bold inline-flex items-center gap-0.5"
                      title={dayEvents.map((e) => e.title).join(" · ")}
                    >
                      <CalendarDays className="w-2.5 h-2.5" />
                      {dayEvents.length}
                    </span>
                  )}
                </div>
                <span
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-extrabold num-tabular shrink-0 ${
                    isToday
                      ? "bg-stone-900 text-white dark:bg-[#B6EADA] dark:text-[#060b19]"
                      : "bg-stone-100 text-stone-700"
                  }`}
                >
                  {day.dayNum}
                </span>
              </div>

              <div className="flex-1 min-h-0 flex flex-col gap-2">
                {visibleSlots.map((slot) => {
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
                      className="flex-1 min-h-[112px] w-full p-2 rounded-2xl border border-dashed border-stone-200/80 flex flex-col gap-1.5 overflow-hidden"
                    >
                      <span className="shrink-0 text-[11px] font-extrabold uppercase tracking-wider text-stone-500 px-0.5 truncate">
                        {slot.label}
                      </span>
                      <div className="flex-1 min-h-0 grid grid-rows-2 gap-1.5 w-full">
                        <button
                          type="button"
                          onClick={() => openSlotModal(day.iso, slot.key, meal)}
                          className="min-h-[36px] w-full px-2 py-1 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold leading-tight text-center flex items-center justify-center gap-1.5 transition-colors"
                          title={`Añadir receta (${slot.label})`}
                        >
                          <Plus className="w-3.5 h-3.5 shrink-0" />
                          <span>Añadir receta</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleQuickEatingOut(day.iso, slot.key)}
                          className="min-h-[36px] w-full px-2 py-1 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-200 text-xs font-bold leading-tight text-center flex items-center justify-center gap-1.5 transition-colors"
                          title="Marcar Comer fuera"
                        >
                          <Utensils className="w-3.5 h-3.5 shrink-0" />
                          <span>Comer fuera</span>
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
        <MealRecipePickerModal
          editingSlot={editingSlot}
          recipes={recipes}
          servings={servings}
          setServings={setServings}
          customTitle={customTitle}
          setCustomTitle={setCustomTitle}
          onClose={() => setEditingSlot(null)}
          onAssignRecipe={handleAssignRecipe}
          onSaveCustom={handleSaveCustom}
          onQuickCustomText={handleQuickCustomText}
          onRemoveMeal={handleRemoveMeal}
          onMoveToTomorrow={handleMoveToTomorrow}
          onCopyLeftoversTomorrow={handleCopyLeftoversTomorrow}
        />
      )}

      {/* AGY Weekly Proposal Modal */}
      {proposeOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !proposeLoading && setProposeOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[88dvh] rounded-3xl bg-white dark:bg-[#0f1b33] border border-stone-200/80 dark:border-[#1e3358] p-6 flex flex-col gap-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-500" />
                <h3 className="text-xl font-bold">Propuesta de Menú Semanal</h3>
              </div>
              <button
                type="button"
                onClick={() => setProposeOpen(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-stone-100 dark:bg-[#162647] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {proposeLoading ? (
              <div className="py-12 flex flex-col items-center gap-3 text-stone-500">
                <Loader2 className="w-8 h-8 animate-spin text-amber-500" />
                <p className="text-sm font-semibold">
                  Analizando nevera, caducidades, tiempo y agenda con AGY...
                </p>
              </div>
            ) : (
              <>
                {proposeSummary && (
                  <p className="text-sm text-stone-600 dark:text-[#9bb3cc] bg-amber-500/10 border border-amber-500/25 rounded-2xl px-4 py-3">
                    {proposeSummary}
                  </p>
                )}

                <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                  {proposals.map((p, idx) => (
                    <div
                      key={`${p.plan_date}-${p.meal_slot}-${idx}`}
                      className="rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 px-4 py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
                          {p.plan_date} · {p.meal_slot === "lunch" ? "Comida" : "Cena"}
                        </p>
                        <p className="font-bold text-sm truncate">{p.recipe_title}</p>
                        <p className="text-xs text-emerald-700 dark:text-emerald-300 truncate">
                          {p.reason}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setProposals((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="min-h-[38px] min-w-[38px] rounded-xl text-stone-400 hover:text-rose-500 flex items-center justify-center shrink-0"
                        title="Descartar este plato"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>

                {proposals.length > 0 && (
                  <button
                    type="button"
                    disabled={applyingProposals}
                    onClick={() => void handleApplyProposals()}
                    className="w-full min-h-[52px] rounded-2xl btn-primary font-bold text-sm flex items-center justify-center gap-2"
                  >
                    <Check className="w-5 h-5" />
                    {applyingProposals
                      ? "Aplicando al menú..."
                      : `Aplicar ${proposals.length} platos al menú semanal`}
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function MealsPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-3xl bg-white border border-stone-200/80 p-10 text-center text-stone-500">
          Cargando planificador...
        </div>
      }
    >
      <MealsPageContent />
    </Suspense>
  );
}
