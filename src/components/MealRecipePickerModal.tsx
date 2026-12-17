"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ChefHat,
  Clock,
  Flame,
  RotateCcw,
  Search,
  Shuffle,
  Sparkles,
  Star,
  Trash2,
  Utensils,
  ArrowRight,
  Package,
  X,
} from "lucide-react";
import type { MealPlanDTO, MealSlot } from "@/lib/repos/meals";
import type { RecommendedRecipeDTO } from "@/lib/recipe-recommender";
import {
  DEFAULT_PICKER_FILTERS,
  extractTopTags,
  filterAndSortRecipes,
  formatTagLabel,
  getInitialMealTypeForSlot,
  hasActivePickerFilters,
  pickRandomRecipe,
  type MealTypeFilter,
  type RecipePickerFilters,
} from "@/lib/recipe-picker";

const SLOT_LABELS: Record<MealSlot, string> = {
  breakfast: "Desayuno",
  lunch: "Comida",
  dinner: "Cena",
  snack: "Merienda",
};

const MOOD_CHIPS = [
  { key: "saludable", label: "🥗 Saludable" },
  { key: "casero", label: "🍲 Casero" },
  { key: "ligero", label: "🪶 Ligero" },
  { key: "rapido", label: "⚡ Express" },
  { key: "placer_culpable", label: "😋 Capricho" },
];

const QUICK_CUSTOM_OPTIONS = [
  "Comer fuera",
  "Sobras",
  "Cena ligera",
  "Bocadillo",
  "Picoteo",
  "Pedido a domicilio",
];

function formatDateHeading(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "short",
  });
}

interface MealRecipePickerModalProps {
  editingSlot: {
    date: string;
    slot: MealSlot;
    existing?: MealPlanDTO;
  };
  recipes: RecommendedRecipeDTO[];
  servings: number;
  setServings: React.Dispatch<React.SetStateAction<number>>;
  customTitle: string;
  setCustomTitle: React.Dispatch<React.SetStateAction<string>>;
  onClose: () => void;
  onAssignRecipe: (recipe: RecommendedRecipeDTO) => Promise<void>;
  onSaveCustom: (e: React.FormEvent) => Promise<void>;
  onQuickCustomText: (title: string) => Promise<void>;
  onRemoveMeal: (id: number) => Promise<void>;
  onMoveToTomorrow?: (meal: MealPlanDTO) => Promise<void>;
  onCopyLeftoversTomorrow?: (meal: MealPlanDTO) => Promise<void>;
}

export function MealRecipePickerModal({
  editingSlot,
  recipes,
  servings,
  setServings,
  customTitle,
  setCustomTitle,
  onClose,
  onAssignRecipe,
  onSaveCustom,
  onQuickCustomText,
  onRemoveMeal,
  onMoveToTomorrow,
  onCopyLeftoversTomorrow,
}: MealRecipePickerModalProps) {
  const [mode, setMode] = useState<"recipes" | "custom">(() =>
    editingSlot.existing && !editingSlot.existing.recipe_id ? "custom" : "recipes"
  );
  const [filters, setFilters] = useState<RecipePickerFilters>(() => ({
    ...DEFAULT_PICKER_FILTERS,
    mealType: getInitialMealTypeForSlot(editingSlot.slot),
  }));
  const [spotlightRecipe, setSpotlightRecipe] =
    useState<RecommendedRecipeDTO | null>(null);
  const [submittingId, setSubmittingId] = useState<number | null>(null);

  useEffect(() => {
    setFilters({
      ...DEFAULT_PICKER_FILTERS,
      mealType: getInitialMealTypeForSlot(editingSlot.slot),
    });
    setSpotlightRecipe(null);
    setMode(
      editingSlot.existing && !editingSlot.existing.recipe_id ? "custom" : "recipes"
    );
  }, [editingSlot]);

  const topTags = useMemo(() => extractTopTags(recipes, 8), [recipes]);

  const filteredRecipes = useMemo(
    () => filterAndSortRecipes(recipes, filters),
    [recipes, filters]
  );

  const anyFilterActive = hasActivePickerFilters(filters);

  const handleSurpriseMe = () => {
    const pool = filteredRecipes.length > 0 ? filteredRecipes : recipes;
    const picked = pickRandomRecipe(pool, spotlightRecipe?.id);
    setSpotlightRecipe(picked);
  };

  const handleSelectRecipe = async (recipe: RecommendedRecipeDTO) => {
    setSubmittingId(recipe.id);
    try {
      await onAssignRecipe(recipe);
    } finally {
      setSubmittingId(null);
    }
  };

  const resetAllFilters = () => {
    setFilters(DEFAULT_PICKER_FILTERS);
    setSpotlightRecipe(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl h-[92dvh] sm:h-[88dvh] rounded-3xl bg-white dark:bg-[#0f1b33] border border-stone-200/80 dark:border-[#1e3358] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Fixed Header */}
        <div className="shrink-0 p-4 sm:p-5 border-b border-stone-200/80 dark:border-[#1e3358] space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-1 rounded-xl bg-stone-900 text-white dark:bg-[#B6EADA] dark:text-[#060b19] text-xs font-extrabold uppercase tracking-wider">
                  {SLOT_LABELS[editingSlot.slot]}
                </span>
                <h3 className="text-lg sm:text-xl font-bold capitalize truncate">
                  {formatDateHeading(editingSlot.date)}
                </h3>
              </div>
              {editingSlot.existing && (
                <p className="text-sm text-stone-500 dark:text-[#9bb3cc] mt-1 truncate">
                  Actual:{" "}
                  <span className="font-semibold text-stone-800 dark:text-[#f4fbf9]">
                    {editingSlot.existing.recipe?.title ||
                      editingSlot.existing.custom_title}
                  </span>
                </p>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* Inline Servings Control */}
              <div className="hidden sm:flex items-center gap-1.5 rounded-2xl bg-stone-100 dark:bg-[#0a1326] border border-stone-200/80 dark:border-[#1e3358] px-2.5 py-1">
                <span className="text-xs font-semibold text-stone-500 dark:text-[#9bb3cc] px-1">
                  Raciones
                </span>
                <button
                  type="button"
                  onClick={() => setServings((s) => Math.max(1, s - 1))}
                  className="w-9 h-9 rounded-xl bg-white dark:bg-[#162647] font-bold text-base flex items-center justify-center"
                  aria-label="Menos raciones"
                >
                  -
                </button>
                <span className="w-7 text-center font-bold text-sm num-tabular">
                  {servings}
                </span>
                <button
                  type="button"
                  onClick={() => setServings((s) => s + 1)}
                  className="w-9 h-9 rounded-xl bg-white dark:bg-[#162647] font-bold text-base flex items-center justify-center"
                  aria-label="Más raciones"
                >
                  +
                </button>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="min-h-[48px] min-w-[48px] rounded-2xl bg-stone-100 dark:bg-[#162647] flex items-center justify-center"
                aria-label="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Mobile servings + existing actions + mode tabs */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 bg-stone-100 dark:bg-[#0a1326] p-1 rounded-2xl">
              <button
                type="button"
                onClick={() => setMode("recipes")}
                className={`min-h-[40px] px-4 rounded-xl text-sm font-bold transition-colors ${
                  mode === "recipes"
                    ? "bg-white dark:bg-[#162647] text-stone-900 dark:text-[#f4fbf9] shadow-sm"
                    : "text-stone-500 dark:text-[#9bb3cc]"
                }`}
              >
                Elegir receta ({recipes.length})
              </button>
              <button
                type="button"
                onClick={() => setMode("custom")}
                className={`min-h-[40px] px-4 rounded-xl text-sm font-bold transition-colors ${
                  mode === "custom"
                    ? "bg-white dark:bg-[#162647] text-stone-900 dark:text-[#f4fbf9] shadow-sm"
                    : "text-stone-500 dark:text-[#9bb3cc]"
                }`}
              >
                Texto libre
              </button>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {/* Servings on small screens */}
              <div className="flex sm:hidden items-center gap-1 rounded-2xl bg-stone-100 dark:bg-[#0a1326] px-2 py-1">
                <button
                  type="button"
                  onClick={() => setServings((s) => Math.max(1, s - 1))}
                  className="w-9 h-9 rounded-xl bg-white dark:bg-[#162647] font-bold"
                >
                  -
                </button>
                <span className="px-2 text-xs font-bold num-tabular">
                  {servings} rac.
                </span>
                <button
                  type="button"
                  onClick={() => setServings((s) => s + 1)}
                  className="w-9 h-9 rounded-xl bg-white dark:bg-[#162647] font-bold"
                >
                  +
                </button>
              </div>

              {editingSlot.existing?.recipe_id && (
                <Link
                  href={`/recipes?cook=${editingSlot.existing.recipe_id}`}
                  className="min-h-[44px] px-3.5 rounded-2xl btn-primary font-semibold text-xs sm:text-sm flex items-center gap-1.5"
                >
                  <ChefHat className="w-4 h-4" />
                  Modo Cocina
                </Link>
              )}
              {editingSlot.existing && onMoveToTomorrow && (
                <button
                  type="button"
                  onClick={() => void onMoveToTomorrow(editingSlot.existing!)}
                  className="min-h-[44px] px-3 rounded-2xl bg-sky-500/15 text-sky-700 dark:text-sky-300 font-semibold text-xs sm:text-sm flex items-center gap-1.5"
                  title="Mover este plato a mañana"
                >
                  <ArrowRight className="w-4 h-4" />
                  <span className="hidden sm:inline">Mover a mañana</span>
                </button>
              )}
              {editingSlot.existing && onCopyLeftoversTomorrow && (
                <button
                  type="button"
                  onClick={() => void onCopyLeftoversTomorrow(editingSlot.existing!)}
                  className="min-h-[44px] px-3 rounded-2xl bg-amber-500/15 text-amber-800 dark:text-amber-200 font-semibold text-xs sm:text-sm flex items-center gap-1.5"
                  title="Guardar sobras para mañana al mediodía"
                >
                  <Package className="w-4 h-4" />
                  <span className="hidden sm:inline">Sobras mañana</span>
                </button>
              )}
              {editingSlot.existing && (
                <button
                  type="button"
                  onClick={() => void onRemoveMeal(editingSlot.existing!.id)}
                  className="min-h-[44px] px-3.5 rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-300 font-semibold text-xs sm:text-sm flex items-center gap-1.5"
                >
                  <Trash2 className="w-4 h-4" />
                  Quitar
                </button>
              )}
            </div>
          </div>
        </div>

        {mode === "custom" ? (
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-[#9bb3cc]">
                Opciones rápidas de un toque
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {QUICK_CUSTOM_OPTIONS.map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => void onQuickCustomText(option)}
                    className="min-h-[52px] px-4 rounded-2xl bg-stone-100 dark:bg-[#0a1326] hover:bg-stone-200 dark:hover:bg-[#162647] border border-stone-200/80 dark:border-[#1e3358] font-semibold text-sm text-left flex items-center gap-2"
                  >
                    <Utensils className="w-4 h-4 text-stone-500 dark:text-[#5B8FB9] shrink-0" />
                    <span>{option}</span>
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={onSaveCustom} className="space-y-3">
              <label className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-[#9bb3cc] block">
                O escribe una comida personalizada
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="Ej: Lentejas de la abuela, Sobras del domingo..."
                  className="flex-1 min-h-[48px] px-4 rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 dark:border-[#1e3358] text-sm"
                />
                <button
                  type="submit"
                  className="min-h-[48px] px-6 rounded-2xl btn-primary font-bold text-sm"
                >
                  Guardar en el menú
                </button>
              </div>
            </form>
          </div>
        ) : (
          <>
            {/* Search & Filters Bar */}
            <div className="shrink-0 px-4 sm:px-5 pt-3.5 pb-3 border-b border-stone-200/60 dark:border-[#1e3358] space-y-2.5 bg-stone-50/70 dark:bg-[#0a1326]/60">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={filters.query}
                    onChange={(e) =>
                      setFilters((f) => ({ ...f, query: e.target.value }))
                    }
                    placeholder="Buscar por plato, ingrediente (pollo, arroz...) o etiqueta..."
                    className="w-full min-h-[48px] pl-10 pr-10 rounded-2xl bg-white dark:bg-[#0f1b33] border border-stone-200/80 dark:border-[#1e3358] text-sm"
                  />
                  {filters.query && (
                    <button
                      type="button"
                      onClick={() => setFilters((f) => ({ ...f, query: "" }))}
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-xl bg-stone-100 dark:bg-[#162647] flex items-center justify-center"
                      aria-label="Limpiar búsqueda"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleSurpriseMe}
                  className="min-h-[48px] px-4 rounded-2xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-200 border border-amber-500/30 font-bold text-sm flex items-center gap-2 shrink-0"
                  title="Proponer una receta aleatoria para inspirarte"
                >
                  <Shuffle className="w-4 h-4" />
                  <span className="hidden sm:inline">Sorpréndeme</span>
                </button>
              </div>

              {/* Filter Chips Row 1: Moment + Quick + Favorites + Pantry + Moods */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {(
                  [
                    { key: "all", label: "Todas" },
                    { key: "comida", label: "☀️ Comida" },
                    { key: "cena", label: "🌙 Cena" },
                  ] as Array<{ key: MealTypeFilter; label: string }>
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() =>
                      setFilters((f) => ({ ...f, mealType: item.key }))
                    }
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-bold shrink-0 border transition-colors ${
                      filters.mealType === item.key
                        ? "bg-stone-900 text-white dark:bg-[#B6EADA] dark:text-[#060b19] border-transparent"
                        : "bg-white dark:bg-[#0f1b33] border-stone-200/80 dark:border-[#1e3358] text-stone-700 dark:text-[#9bb3cc]"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}

                <span className="w-px h-5 bg-stone-300 dark:bg-[#1e3358] mx-0.5 shrink-0" />

                <button
                  type="button"
                  onClick={() =>
                    setFilters((f) => ({ ...f, quickOnly: !f.quickOnly }))
                  }
                  className={`min-h-[38px] px-3 rounded-xl text-xs font-bold shrink-0 border transition-colors ${
                    filters.quickOnly
                      ? "bg-emerald-600 text-white border-transparent"
                      : "bg-white dark:bg-[#0f1b33] border-stone-200/80 dark:border-[#1e3358] text-stone-700 dark:text-[#9bb3cc]"
                  }`}
                >
                  ⚡ ≤ 25 min
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setFilters((f) => ({ ...f, pantryOnly: !f.pantryOnly }))
                  }
                  className={`min-h-[38px] px-3 rounded-xl text-xs font-bold shrink-0 border transition-colors ${
                    filters.pantryOnly
                      ? "bg-emerald-600 text-white border-transparent"
                      : "bg-white dark:bg-[#0f1b33] border-stone-200/80 dark:border-[#1e3358] text-stone-700 dark:text-[#9bb3cc]"
                  }`}
                >
                  🥦 En despensa
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setFilters((f) => ({ ...f, favoriteOnly: !f.favoriteOnly }))
                  }
                  className={`min-h-[38px] px-3 rounded-xl text-xs font-bold shrink-0 border transition-colors ${
                    filters.favoriteOnly
                      ? "bg-amber-500 text-white border-transparent"
                      : "bg-white dark:bg-[#0f1b33] border-stone-200/80 dark:border-[#1e3358] text-stone-700 dark:text-[#9bb3cc]"
                  }`}
                >
                  ⭐ Favoritas
                </button>

                {MOOD_CHIPS.map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() =>
                      setFilters((f) => ({
                        ...f,
                        mood: f.mood === m.key ? "all" : m.key,
                      }))
                    }
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-bold shrink-0 border transition-colors ${
                      filters.mood === m.key
                        ? "bg-stone-900 text-white dark:bg-[#5B8FB9] dark:text-white border-transparent"
                        : "bg-white dark:bg-[#0f1b33] border-stone-200/80 dark:border-[#1e3358] text-stone-700 dark:text-[#9bb3cc]"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {/* Filter Chips Row 2: Popular Tags + Counter */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {topTags.map(({ tag }) => {
                    const active = filters.tag === tag;
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() =>
                          setFilters((f) => ({
                            ...f,
                            tag: active ? "all" : tag,
                          }))
                        }
                        className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-bold shrink-0 border transition-colors ${
                          active
                            ? "bg-stone-800 text-white dark:bg-[#B6EADA] dark:text-[#060b19] border-transparent"
                            : "bg-stone-100/80 dark:bg-[#162647]/70 border-stone-200/60 dark:border-[#1e3358] text-stone-600 dark:text-[#9bb3cc]"
                        }`}
                      >
                        #{formatTagLabel(tag)}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2 shrink-0 text-xs text-stone-500 dark:text-[#9bb3cc]">
                  <span className="font-semibold num-tabular">
                    {filteredRecipes.length} recetas
                  </span>
                  {anyFilterActive && (
                    <button
                      type="button"
                      onClick={resetAllFilters}
                      className="inline-flex items-center gap-1 font-bold text-stone-700 dark:text-[#B6EADA] underline underline-offset-2"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Limpiar
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Scrollable Recipe Inspiration Grid */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              {/* Spotlight "Sorpréndeme" Card */}
              {spotlightRecipe && (
                <div className="rounded-2xl border-2 border-amber-400/70 dark:border-amber-400/50 bg-amber-500/10 p-3 sm:p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5">
                  {spotlightRecipe.image_url ? (
                    <img
                      src={spotlightRecipe.image_url}
                      alt={spotlightRecipe.title}
                      className="w-full sm:w-32 h-28 sm:h-24 object-cover rounded-xl shrink-0"
                    />
                  ) : (
                    <div className="w-full sm:w-32 h-24 rounded-xl bg-amber-500/20 flex items-center justify-center shrink-0">
                      <Sparkles className="w-7 h-7 text-amber-600 dark:text-amber-300" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                      <Sparkles className="w-3.5 h-3.5" />
                      Sugerencia para ti
                    </div>
                    <h4 className="font-bold text-base truncate">
                      {spotlightRecipe.title}
                    </h4>
                    <p className="text-xs text-stone-600 dark:text-[#9bb3cc] line-clamp-2">
                      {spotlightRecipe.description ||
                        spotlightRecipe.ingredients
                          .slice(0, 4)
                          .map((i) => i.name)
                          .join(" · ")}
                    </p>
                  </div>
                  <div className="flex sm:flex-col gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleSelectRecipe(spotlightRecipe)}
                      disabled={submittingId === spotlightRecipe.id}
                      className="flex-1 min-h-[44px] px-4 rounded-xl btn-primary font-bold text-sm"
                    >
                      Elegir esta
                    </button>
                    <button
                      type="button"
                      onClick={handleSurpriseMe}
                      className="min-h-[44px] px-3 rounded-xl bg-white dark:bg-[#162647] border border-stone-200/80 dark:border-[#1e3358] font-semibold text-xs flex items-center justify-center gap-1"
                    >
                      <Shuffle className="w-3.5 h-3.5" />
                      Otra
                    </button>
                  </div>
                </div>
              )}

              {filteredRecipes.length === 0 ? (
                <div className="py-12 text-center space-y-3">
                  <p className="text-base font-bold text-stone-700 dark:text-[#f4fbf9]">
                    No hay recetas que coincidan con estos filtros
                  </p>
                  <p className="text-sm text-stone-500 dark:text-[#9bb3cc]">
                    Prueba a quitar algún filtro o busca por otro ingrediente.
                  </p>
                  <div className="flex justify-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={resetAllFilters}
                      className="min-h-[48px] px-5 rounded-2xl btn-primary font-semibold text-sm"
                    >
                      Ver todas las recetas
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode("custom")}
                      className="min-h-[48px] px-5 rounded-2xl bg-stone-100 dark:bg-[#162647] font-semibold text-sm"
                    >
                      Escribir texto libre
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {filteredRecipes.map((r) => {
                    const totalMin = r.prep_minutes + r.cook_minutes;
                    const hasExpiring = r.expiringMatches.length > 0;
                    const isSaving = submittingId === r.id;

                    return (
                      <button
                        key={r.id}
                        type="button"
                        disabled={isSaving}
                        onClick={() => void handleSelectRecipe(r)}
                        className="group text-left rounded-2xl border border-stone-200/80 dark:border-[#1e3358] bg-stone-50/80 dark:bg-[#0a1326] hover:border-stone-400 dark:hover:border-[#5B8FB9] overflow-hidden flex flex-col transition-all shadow-sm"
                      >
                        {/* Image Header */}
                        <div className="relative h-28 w-full bg-stone-200/60 dark:bg-[#162647] overflow-hidden shrink-0">
                          {r.image_url ? (
                            <img
                              src={r.image_url}
                              alt={r.title}
                              loading="lazy"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-stone-200 to-stone-100 dark:from-[#162647] dark:to-[#0f1b33]">
                              <Utensils className="w-7 h-7 text-stone-400 dark:text-[#5B8FB9]" />
                            </div>
                          )}

                          {/* Top badges */}
                          <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-1">
                            <span className="px-2 py-0.5 rounded-lg bg-black/65 text-white text-[11px] font-bold num-tabular flex items-center gap-1 backdrop-blur-sm">
                              <Clock className="w-3 h-3" />
                              {totalMin}m
                            </span>
                            {r.is_favorite === 1 && (
                              <span
                                className="w-7 h-7 rounded-lg bg-black/65 text-amber-400 flex items-center justify-center backdrop-blur-sm"
                                title="Favorita"
                              >
                                <Star className="w-3.5 h-3.5 fill-amber-400" />
                              </span>
                            )}
                          </div>

                          {/* Pantry / Expiring badge */}
                          {(hasExpiring || r.coveragePercent >= 50) && (
                            <div className="absolute bottom-2 left-2">
                              {hasExpiring ? (
                                <span className="px-2 py-0.5 rounded-lg bg-amber-500 text-white text-[10px] font-extrabold uppercase tracking-wide flex items-center gap-1 shadow-sm">
                                  <Flame className="w-3 h-3" />
                                  Caduca pronto
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-lg bg-emerald-600/90 text-white text-[10px] font-bold shadow-sm">
                                  {r.coveragePercent}% en despensa
                                </span>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Card Body */}
                        <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                          <div>
                            <h4 className="font-bold text-sm leading-snug line-clamp-2 text-stone-900 dark:text-[#f4fbf9]">
                              {r.title}
                            </h4>
                            <p className="text-[11px] text-stone-500 dark:text-[#9bb3cc] line-clamp-1 mt-1">
                              {r.ingredients
                                .slice(0, 3)
                                .map((i) => i.name)
                                .join(" · ") || r.description}
                            </p>
                          </div>

                          <div className="flex flex-wrap gap-1">
                            {r.tags.slice(0, 3).map((tag) => (
                              <span
                                key={tag}
                                className="px-2 py-0.5 rounded-md bg-stone-200/70 dark:bg-[#162647] text-[10px] font-semibold text-stone-700 dark:text-[#9bb3cc]"
                              >
                                {formatTagLabel(tag)}
                              </span>
                            ))}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
