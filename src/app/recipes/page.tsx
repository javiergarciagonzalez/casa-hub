"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Search,
  Plus,
  Link2,
  Star,
  Clock,
  Users,
  ChefHat,
  Trash2,
  X,
  Sparkles,
  ShoppingCart,
  AlertTriangle,
} from "lucide-react";
import type { RecipeDTO } from "@/lib/repos/recipes";
import type { RecommendedRecipeDTO } from "@/lib/recipe-recommender";
import type { ImportedRecipeDraft } from "@/lib/recipe-importer";
import { CookingModeModal } from "@/components/CookingModeModal";
import { guessAisle } from "@/lib/aisles";

function RecipesContent() {
  const searchParams = useSearchParams();
  const cookIdParam = searchParams.get("cook");

  const [recipes, setRecipes] = useState<RecommendedRecipeDTO[]>([]);
  const [query, setQuery] = useState("");
  const [onlyFavs, setOnlyFavs] = useState(false);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [mealTypeFilter, setMealTypeFilter] = useState<string>("all");
  const [maxMinutesFilter, setMaxMinutesFilter] = useState<string>("all");
  const [prepEffortFilter, setPrepEffortFilter] = useState<string>("all");
  const [moodFilter, setMoodFilter] = useState<string>("all");
  const [dietFilter, setDietFilter] = useState<string>("all");
  const [toastMsg, setToastMsg] = useState("");
  const [cookingRecipe, setCookingRecipe] = useState<RecipeDTO | null>(null);

  // Create / Import modal state
  const [formOpen, setFormOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importUrl, setImportUrl] = useState("");
  const [importError, setImportError] = useState("");
  const [importing, setImporting] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [prepMinutes, setPrepMinutes] = useState(15);
  const [cookMinutes, setCookMinutes] = useState(20);
  const [servings, setServings] = useState(2);
  const [tagsText, setTagsText] = useState("");
  const [ingredientsText, setIngredientsText] = useState("");
  const [stepsText, setStepsText] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");

  const loadRecipes = useCallback(async () => {
    const params = new URLSearchParams();
    if (mealTypeFilter !== "all") params.set("meal_type", mealTypeFilter);
    if (maxMinutesFilter !== "all") params.set("max_minutes", maxMinutesFilter);
    if (prepEffortFilter !== "all") params.set("prep_effort", prepEffortFilter);
    if (moodFilter !== "all") params.set("mood", moodFilter);
    if (dietFilter !== "all") params.set("diet", dietFilter);

    const res = await fetch(`/api/recipes/recommend?${params.toString()}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const data = (await res.json()) as RecommendedRecipeDTO[];
      setRecipes(data);
    }
  }, [mealTypeFilter, maxMinutesFilter, prepEffortFilter, moodFilter, dietFilter]);

  useEffect(() => {
    void loadRecipes();
  }, [loadRecipes]);

  useEffect(() => {
    if (cookIdParam && recipes.length > 0) {
      const found = recipes.find((r) => String(r.id) === cookIdParam);
      if (found) setCookingRecipe(found);
    }
  }, [cookIdParam, recipes]);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const r of recipes) {
      for (const t of r.tags) set.add(t);
    }
    return Array.from(set).sort();
  }, [recipes]);

  const filteredRecipes = useMemo(() => {
    return recipes.filter((r) => {
      if (onlyFavs && r.is_favorite !== 1) return false;
      if (selectedTag && !r.tags.includes(selectedTag)) return false;
      if (query.trim()) {
        const q = query.toLowerCase().trim();
        const match =
          r.title.toLowerCase().includes(q) ||
          (r.description && r.description.toLowerCase().includes(q)) ||
          r.tags.some((t) => t.toLowerCase().includes(q));
        if (!match) return false;
      }
      return true;
    });
  }, [recipes, onlyFavs, selectedTag, query]);

  const openBlankForm = () => {
    setTitle("");
    setDescription("");
    setPrepMinutes(15);
    setCookMinutes(20);
    setServings(2);
    setTagsText("");
    setIngredientsText("");
    setStepsText("");
    setSourceUrl("");
    setFormOpen(true);
  };

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setImportError("");
    setImporting(true);
    try {
      const res = await fetch("/api/recipes/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: importUrl.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setImportError(data.error || "No se pudo importar la receta");
        return;
      }
      const draft = data as ImportedRecipeDraft;
      setTitle(draft.title);
      setDescription(draft.description);
      setPrepMinutes(draft.prep_minutes);
      setCookMinutes(draft.cook_minutes);
      setServings(draft.servings);
      setTagsText(draft.tags.join(", "));
      setIngredientsText(
        draft.ingredients
          .map((i) =>
            i.quantity !== null ? `${i.quantity} ${i.unit} ${i.name}`.trim() : i.name
          )
          .join("\n")
      );
      setStepsText(draft.steps.map((s) => s.text).join("\n"));
      setSourceUrl(draft.source_url);
      setImportOpen(false);
      setImportUrl("");
      setFormOpen(true);
    } catch {
      setImportError("Error de conexión al importar");
    } finally {
      setImporting(false);
    }
  };

  const handleCreateRecipe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const tags = tagsText
      .split(",")
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);

    const ingredients = ingredientsText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const m = line.match(/^(\d+(?:[.,]\d+)?)\s*([a-zA-Záéíóúñ]+)?\s+(.+)$/);
        if (m) {
          const qty = Number(m[1].replace(",", "."));
          const unit = m[2] || "ud";
          const name = m[3].trim();
          return { name, quantity: qty, unit, aisle: guessAisle(name) };
        }
        return { name: line, quantity: null, unit: "", aisle: guessAisle(line) };
      });

    const steps = stepsText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((text) => {
        const m = text.match(/(\d+)\s*(?:minutos|minuto|mins|min)\b/i);
        return m ? { text, timerMinutes: Number(m[1]) } : { text };
      });

    const res = await fetch("/api/recipes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: title.trim(),
        description: description.trim() || null,
        source_url: sourceUrl || null,
        prep_minutes: prepMinutes,
        cook_minutes: cookMinutes,
        servings,
        tags,
        ingredients,
        steps,
      }),
    });

    if (res.ok) {
      setFormOpen(false);
      void loadRecipes();
    }
  };

  const handleToggleFavorite = async (recipe: RecipeDTO) => {
    const nextFav = recipe.is_favorite === 1 ? 0 : 1;
    setRecipes((prev) =>
      prev.map((r) => (r.id === recipe.id ? { ...r, is_favorite: nextFav } : r))
    );
    await fetch(`/api/recipes/${recipe.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_favorite: nextFav }),
    });
  };

  const handleAddMissingToShopping = async (recipe: RecommendedRecipeDTO) => {
    for (const name of recipe.missingIngredients) {
      await fetch("/api/shopping", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          quantity: "1",
          aisle: guessAisle(name),
        }),
      });
    }
    setToastMsg(
      `Añadidos ${recipe.missingIngredients.length} ingredientes de "${recipe.title}" a la compra.`
    );
    window.setTimeout(() => setToastMsg(""), 3500);
  };

  const handleDelete = async (id: number) => {
    setRecipes((prev) => prev.filter((r) => r.id !== id));
    await fetch(`/api/recipes/${id}`, { method: "DELETE" });
  };

  return (
    <div className="space-y-6">
      {/* Header Actions & Search */}
      <div className="flex flex-col lg:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-5 h-5 text-stone-400 absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar recetas o ingredientes..."
            className="w-full min-h-[52px] pl-12 pr-4 rounded-2xl bg-white border border-stone-200/80 text-base"
          />
        </div>

        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="min-h-[52px] px-4 rounded-2xl bg-white border border-stone-200/80 font-semibold text-sm flex items-center gap-2"
          >
            <Link2 className="w-5 h-5" />
            Importar URL
          </button>
          <button
            type="button"
            onClick={openBlankForm}
            className="min-h-[52px] px-5 rounded-2xl btn-primary font-semibold text-sm flex items-center gap-2"
          >
            <Plus className="w-5 h-5" />
            Nueva receta
          </button>
        </div>
      </div>

      {/* Smart Recommender Filters */}
      <div className="rounded-3xl bg-white border border-stone-200/80 p-4 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
          <Sparkles className="w-4 h-4" />
          <span>Recomendador inteligente (prioriza despensa y lo que caduca pronto)</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          <select
            value={mealTypeFilter}
            onChange={(e) => setMealTypeFilter(e.target.value)}
            className="min-h-[44px] px-3 rounded-2xl bg-stone-100 border border-stone-200/80 text-sm font-medium"
            aria-label="Momento"
          >
            <option value="all">🍽️ Comida y Cena</option>
            <option value="comida">☀️ Para comer</option>
            <option value="cena">🌙 Para cenar</option>
          </select>

          <select
            value={maxMinutesFilter}
            onChange={(e) => setMaxMinutesFilter(e.target.value)}
            className="min-h-[44px] px-3 rounded-2xl bg-stone-100 border border-stone-200/80 text-sm font-medium"
            aria-label="Tiempo máximo"
          >
            <option value="all">⏱️ Cualquier tiempo</option>
            <option value="15">⚡ ≤ 15 min</option>
            <option value="30">🕒 ≤ 30 min</option>
          </select>

          <select
            value={prepEffortFilter}
            onChange={(e) => setPrepEffortFilter(e.target.value)}
            className="min-h-[44px] px-3 rounded-2xl bg-stone-100 border border-stone-200/80 text-sm font-medium"
            aria-label="Preparación"
          >
            <option value="all">🔪 Cualquier prep</option>
            <option value="sin_prep">👌 Sin preparación</option>
            <option value="poca_prep">🥣 Poca preparación</option>
            <option value="elaborada">👨‍🍳 Elaborada</option>
          </select>

          <select
            value={moodFilter}
            onChange={(e) => setMoodFilter(e.target.value)}
            className="min-h-[44px] px-3 rounded-2xl bg-stone-100 border border-stone-200/80 text-sm font-medium"
            aria-label="Mood"
          >
            <option value="all">✨ Cualquier mood</option>
            <option value="saludable">🥗 Saludable</option>
            <option value="rapido">⚡ Rápido</option>
            <option value="casero">🍲 Casero</option>
            <option value="ligero">🍃 Ligero</option>
            <option value="placer_culpable">🍕 Placer culpable</option>
          </select>

          <select
            value={dietFilter}
            onChange={(e) => setDietFilter(e.target.value)}
            className="min-h-[44px] px-3 rounded-2xl bg-stone-100 border border-stone-200/80 text-sm font-medium col-span-2 sm:col-span-1"
            aria-label="Dieta o enfoque"
          >
            <option value="all">🏷️ Todas las dietas</option>
            <option value="mediterranea">🫒 Mediterránea</option>
            <option value="alta_proteina">💪 Alta proteína</option>
            <option value="vegetariana">🥦 Vegetariana</option>
            <option value="apta_bebe">👶 Apta bebé / BLW</option>
            <option value="sin_gluten">🌾 Sin gluten</option>
          </select>
        </div>
      </div>

      {toastMsg && (
        <div className="rounded-2xl bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 px-4 py-3 text-sm font-medium">
          {toastMsg}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setOnlyFavs((v) => !v)}
          className={`min-h-[48px] px-4 rounded-2xl border text-sm font-semibold flex items-center gap-2 ${
            onlyFavs
              ? "bg-amber-500/20 border-amber-500 text-amber-800 dark:text-amber-200"
              : "bg-white border-stone-200/80 text-stone-700"
          }`}
        >
          <Star className={`w-4 h-4 ${onlyFavs ? "fill-amber-400" : ""}`} />
          Favoritas
        </button>

        {allTags.map((tag) => (
          <button
            key={tag}
            type="button"
            onClick={() => setSelectedTag((prev) => (prev === tag ? null : tag))}
            className={`min-h-[48px] px-4 rounded-2xl border text-sm font-medium ${
              selectedTag === tag
                ? "bg-stone-900 text-white border-stone-900 dark:bg-[#B6EADA] dark:text-[#060b19]"
                : "bg-white border-stone-200/80 text-stone-600"
            }`}
          >
            #{tag}
          </button>
        ))}
      </div>

      {/* Recipe Grid */}
      {filteredRecipes.length === 0 ? (
        <div className="rounded-3xl bg-white border border-stone-200/80 p-10 text-center text-stone-500">
          No hay recetas que coincidan con tu búsqueda.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredRecipes.map((recipe) => (
            <article
              key={recipe.id}
              className="rounded-3xl bg-white border border-stone-200/80 shadow-sm p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-xl font-bold leading-snug">{recipe.title}</h2>
                  <button
                    type="button"
                    onClick={() => void handleToggleFavorite(recipe)}
                    className="min-h-[48px] min-w-[48px] -mt-2 -mr-2 rounded-xl flex items-center justify-center"
                    aria-label="Marcar favorita"
                  >
                    <Star
                      className={`w-5 h-5 ${
                        recipe.is_favorite === 1
                          ? "fill-amber-400 text-amber-400"
                          : "text-stone-400"
                      }`}
                    />
                  </button>
                </div>

                {recipe.description && (
                  <p className="text-sm text-stone-500 line-clamp-2">
                    {recipe.description}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-stone-500">
                  <span className="inline-flex items-center gap-1 num-tabular">
                    <Clock className="w-4 h-4" />
                    {recipe.prep_minutes + recipe.cook_minutes} min
                  </span>
                  <span className="inline-flex items-center gap-1 num-tabular">
                    <Users className="w-4 h-4" />
                    {recipe.servings} raciones
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-stone-100 text-stone-600">
                    {recipe.meal_type === "comida"
                      ? "Comida"
                      : recipe.meal_type === "cena"
                        ? "Cena"
                        : "Comida/Cena"}
                  </span>
                  {recipe.pantryMatches.length > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold">
                      ✓ {recipe.pantryMatches.length}/{recipe.ingredients.length} en casa
                    </span>
                  )}
                </div>

                {recipe.expiringMatches.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {recipe.expiringMatches.map((em) => (
                      <span
                        key={em.name}
                        className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-200"
                      >
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Aprovecha {em.name} ({em.days_left <= 0 ? "hoy" : `${em.days_left}d`})
                      </span>
                    ))}
                  </div>
                )}

                {recipe.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {recipe.tags.map((t) => (
                      <span
                        key={t}
                        className="text-xs px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-600"
                      >
                        #{t}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-stone-200/80">
                <button
                  type="button"
                  onClick={() => setCookingRecipe(recipe)}
                  className="flex-1 min-h-[48px] rounded-2xl btn-primary font-semibold text-sm flex items-center justify-center gap-2"
                >
                  <ChefHat className="w-5 h-5" />
                  Cocinar
                </button>
                {recipe.missingIngredients.length > 0 && (
                  <button
                    type="button"
                    onClick={() => void handleAddMissingToShopping(recipe)}
                    className="min-h-[48px] px-3 rounded-2xl bg-sky-500/15 text-sky-700 dark:text-sky-300 text-xs font-semibold flex items-center gap-1.5"
                    title="Añadir ingredientes que faltan a la compra"
                  >
                    <ShoppingCart className="w-4 h-4" />
                    <span>+{recipe.missingIngredients.length}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleDelete(recipe.id)}
                  className="min-h-[48px] min-w-[48px] rounded-2xl bg-stone-100 text-rose-600 flex items-center justify-center"
                  aria-label={`Eliminar ${recipe.title}`}
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Import URL Modal */}
      {importOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setImportOpen(false)}
        >
          <form
            onSubmit={handleImportSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl bg-white border border-stone-200/80 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">Importar receta desde URL</h3>
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="min-h-[48px] min-w-[48px] rounded-xl bg-stone-100 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              type="url"
              required
              value={importUrl}
              onChange={(e) => setImportUrl(e.target.value)}
              placeholder="https://www.ejemplo.com/receta..."
              className="w-full min-h-[52px] px-4 rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-base"
            />
            {importError && (
              <p className="text-sm text-rose-600 font-medium">{importError}</p>
            )}
            <button
              type="submit"
              disabled={importing}
              className="w-full min-h-[52px] rounded-2xl btn-primary font-semibold"
            >
              {importing ? "Extrayendo receta..." : "Extraer receta"}
            </button>
          </form>
        </div>
      )}

      {/* New / Draft Recipe Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setFormOpen(false)}
        >
          <form
            onSubmit={handleCreateRecipe}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white border border-stone-200/80 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-bold">Guardar receta</h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="min-h-[48px] min-w-[48px] rounded-xl bg-stone-100 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Título de la receta"
              className="w-full min-h-[48px] px-4 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80"
            />

            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Descripción corta (opcional)"
              className="w-full min-h-[48px] px-4 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80"
            />

            <div className="grid grid-cols-3 gap-3">
              <label className="text-xs font-semibold text-stone-500">
                Prep (min)
                <input
                  type="number"
                  min={0}
                  value={prepMinutes}
                  onChange={(e) => setPrepMinutes(Number(e.target.value))}
                  className="mt-1 w-full min-h-[48px] px-3 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-base num-tabular"
                />
              </label>
              <label className="text-xs font-semibold text-stone-500">
                Cocción (min)
                <input
                  type="number"
                  min={0}
                  value={cookMinutes}
                  onChange={(e) => setCookMinutes(Number(e.target.value))}
                  className="mt-1 w-full min-h-[48px] px-3 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-base num-tabular"
                />
              </label>
              <label className="text-xs font-semibold text-stone-500">
                Raciones
                <input
                  type="number"
                  min={1}
                  value={servings}
                  onChange={(e) => setServings(Number(e.target.value))}
                  className="mt-1 w-full min-h-[48px] px-3 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-base num-tabular"
                />
              </label>
            </div>

            <input
              type="text"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="Etiquetas separadas por comas (ej: rápida, cena)"
              className="w-full min-h-[48px] px-4 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80"
            />

            <label className="block text-xs font-semibold text-stone-500">
              Ingredientes (uno por línea, ej: 200 g Pasta)
              <textarea
                rows={4}
                value={ingredientsText}
                onChange={(e) => setIngredientsText(e.target.value)}
                className="mt-1 w-full p-3 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-sm"
              />
            </label>

            <label className="block text-xs font-semibold text-stone-500">
              Pasos (uno por línea; si incluye &quot;15 min&quot; detecta timer)
              <textarea
                rows={4}
                value={stepsText}
                onChange={(e) => setStepsText(e.target.value)}
                className="mt-1 w-full p-3 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-sm"
              />
            </label>

            <button
              type="submit"
              className="w-full min-h-[52px] rounded-2xl btn-primary font-semibold"
            >
              Guardar en el recetario
            </button>
          </form>
        </div>
      )}

      {/* Cooking Mode Modal */}
      {cookingRecipe && (
        <CookingModeModal
          recipe={cookingRecipe}
          onClose={() => setCookingRecipe(null)}
        />
      )}
    </div>
  );
}

export default function RecipesPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-3xl bg-white border border-stone-200/80 p-8 text-center text-stone-500">
          Cargando recetario...
        </div>
      }
    >
      <RecipesContent />
    </Suspense>
  );
}
