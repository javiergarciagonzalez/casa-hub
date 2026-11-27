"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import QRCode from "qrcode";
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
  QrCode,
  Globe,
  BookmarkPlus,
} from "lucide-react";
import type { RecipeDTO } from "@/lib/repos/recipes";
import type { RecommendedRecipeDTO } from "@/lib/recipe-recommender";
import type { ImportedRecipeDraft } from "@/lib/recipe-importer";
import type { DiscoverRecipeDTO } from "@/lib/mealdb";
import type { MealieRecipeCardDTO } from "@/lib/mealie";
import { CookingModeModal } from "@/components/CookingModeModal";
import { guessAisle } from "@/lib/aisles";
import Link from "next/link";

const API_CATEGORIES = [
  { key: "Chicken", label: "🍗 Pollo" },
  { key: "Pasta", label: "🍝 Pasta" },
  { key: "Beef", label: "🥩 Ternera" },
  { key: "Seafood", label: "🐟 Pescado y Marisco" },
  { key: "Vegetarian", label: "🥗 Vegetariano" },
  { key: "Dessert", label: "🍰 Postres" },
];

function RecipesContent() {
  const searchParams = useSearchParams();
  const cookIdParam = searchParams.get("cook");
  const newParam = searchParams.get("new");

  const [tab, setTab] = useState<"mine" | "mealie" | "discover">("mine");
  const [recipes, setRecipes] = useState<RecommendedRecipeDTO[]>([]);
  const [query, setQuery] = useState("");
  const [onlyFavs, setOnlyFavs] = useState(false);
  const [toastMsg, setToastMsg] = useState("");
  const [cookingRecipe, setCookingRecipe] = useState<RecipeDTO | null>(null);

  // Mealie NAS state
  const [mealieConnected, setMealieConnected] = useState<boolean | null>(null);
  const [mealieRecipes, setMealieRecipes] = useState<MealieRecipeCardDTO[]>([]);
  const [mealieQuery, setMealieQuery] = useState("");
  const [mealieImportUrl, setMealieImportUrl] = useState("");
  const [mealieLoading, setMealieLoading] = useState(false);
  const [mealieImporting, setMealieImporting] = useState(false);

  // Discover API state (TheMealDB)
  const [discoverQuery, setDiscoverQuery] = useState("");
  const [discoverCategory, setDiscoverCategory] = useState("Chicken");
  const [discoverList, setDiscoverList] = useState<DiscoverRecipeDTO[]>([]);
  const [discoverLoading, setDiscoverLoading] = useState(false);

  // Create / Import modal state
  const [formOpen, setFormOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importUrl, setImportUrl] = useState("");
  const [importError, setImportError] = useState("");
  const [importing, setImporting] = useState(false);
  const [mobileQrSvg, setMobileQrSvg] = useState("");

  const [title, setTitle] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [description, setDescription] = useState("");
  const [prepMinutes, setPrepMinutes] = useState(15);
  const [cookMinutes, setCookMinutes] = useState(20);
  const [servings, setServings] = useState(2);
  const [tagsText, setTagsText] = useState("");
  const [ingredientsText, setIngredientsText] = useState("");
  const [stepsText, setStepsText] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");

  const loadRecipes = useCallback(async () => {
    const res = await fetch("/api/recipes/recommend", { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as RecommendedRecipeDTO[];
      setRecipes(data);
    }
  }, []);

  const loadDiscover = useCallback(async (q: string, category: string) => {
    setDiscoverLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      else if (category) params.set("category", category);

      const res = await fetch(`/api/recipes/discover?${params.toString()}`);
      if (res.ok) {
        const data = (await res.json()) as { recipes: DiscoverRecipeDTO[] };
        setDiscoverList(data.recipes || []);
      }
    } finally {
      setDiscoverLoading(false);
    }
  }, []);

  const loadMealie = useCallback(async (q = "") => {
    setMealieLoading(true);
    try {
      const url = q.trim()
        ? `/api/mealie/recipes?q=${encodeURIComponent(q.trim())}`
        : "/api/mealie/recipes";
      const res = await fetch(url, { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as {
          connected: boolean;
          recipes: MealieRecipeCardDTO[];
        };
        setMealieConnected(data.connected);
        setMealieRecipes(data.recipes || []);
      }
    } finally {
      setMealieLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRecipes();
    const onVoiceUpdate = () => void loadRecipes();
    window.addEventListener("casahub:voice-updated", onVoiceUpdate);
    return () => window.removeEventListener("casahub:voice-updated", onVoiceUpdate);
  }, [loadRecipes]);

  useEffect(() => {
    if (tab === "mealie" && mealieConnected === null) {
      void loadMealie("");
    }
  }, [tab, mealieConnected, loadMealie]);

  useEffect(() => {
    if (tab === "discover" && discoverList.length === 0) {
      void loadDiscover("", discoverCategory);
    }
  }, [tab, discoverList.length, discoverCategory, loadDiscover]);

  useEffect(() => {
    if (cookIdParam && recipes.length > 0) {
      const found = recipes.find((r) => String(r.id) === cookIdParam);
      if (found) setCookingRecipe(found);
    }
  }, [cookIdParam, recipes]);

  useEffect(() => {
    if (newParam === "1") {
      setFormOpen(true);
    }
  }, [newParam]);

  // Generate QR code pointing to /recipes?new=1 so user can scan with iPhone
  useEffect(() => {
    if (!formOpen || typeof window === "undefined") return;
    const mobileUrl = `${window.location.origin}/recipes?new=1`;
    QRCode.toString(mobileUrl, {
      type: "svg",
      margin: 1,
      width: 148,
      color: { dark: "#0f1b33", light: "#ffffff" },
    })
      .then((svg) => setMobileQrSvg(svg))
      .catch(() => setMobileQrSvg(""));
  }, [formOpen]);

  const filteredRecipes = useMemo(() => {
    return recipes.filter((r) => {
      if (onlyFavs && r.is_favorite !== 1) return false;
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
  }, [recipes, onlyFavs, query]);

  const openBlankForm = () => {
    setTitle("");
    setImageUrl("");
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
      setImageUrl(draft.image_url || "");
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
        image_url: imageUrl.trim() || null,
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
      setToastMsg(`Receta "${title.trim()}" guardada en tu recetario.`);
      window.setTimeout(() => setToastMsg(""), 3500);
      void loadRecipes();
    }
  };

  const handleSaveDiscoveredRecipe = async (item: DiscoverRecipeDTO) => {
    const res = await fetch("/api/recipes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: item.title,
        description: `${item.category} · ${item.area}`,
        image_url: item.image_url,
        source_url: item.source_url,
        prep_minutes: 15,
        cook_minutes: 25,
        servings: 2,
        tags: [item.category.toLowerCase(), item.area.toLowerCase()],
        ingredients: item.ingredients,
        steps: item.steps,
      }),
    });
    if (res.ok) {
      setToastMsg(`"${item.title}" guardada en Mi Recetario.`);
      window.setTimeout(() => setToastMsg(""), 3500);
      void loadRecipes();
    }
  };

  const handleImportViaMealie = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mealieImportUrl.trim()) return;
    setMealieImporting(true);
    try {
      const res = await fetch("/api/mealie/import-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: mealieImportUrl.trim(), saveToCasaHub: true }),
      });
      const data = await res.json();
      if (res.ok) {
        setMealieImportUrl("");
        setToastMsg(`Importada "${data.recipe?.name}" con Mealie y guardada en tu recetario.`);
        window.setTimeout(() => setToastMsg(""), 4000);
        void loadMealie(mealieQuery);
        void loadRecipes();
      } else {
        setToastMsg(data.error || "Error importando desde Mealie");
        window.setTimeout(() => setToastMsg(""), 4000);
      }
    } finally {
      setMealieImporting(false);
    }
  };

  const handleCookMealieRecipe = async (item: MealieRecipeCardDTO) => {
    const res = await fetch(`/api/mealie/recipes?slug=${encodeURIComponent(item.slug)}`);
    const detail = res.ok
      ? ((await res.json()) as { recipe?: MealieRecipeCardDTO }).recipe ?? item
      : item;

    setCookingRecipe({
      id: -1,
      title: detail.name,
      description: detail.description || null,
      image_url: detail.image_url,
      source_url: detail.org_url,
      prep_minutes: detail.prep_minutes,
      cook_minutes: detail.cook_minutes,
      servings: detail.servings,
      meal_type: "ambos",
      prep_effort: "poca_prep",
      mood: "casero",
      cuisine: "española",
      tags: detail.tags,
      ingredients: detail.ingredients,
      steps: detail.steps,
      is_favorite: 0,
      created_at: "",
      updated_at: "",
    });
  };

  const handleSaveMealieToCasaHub = async (item: MealieRecipeCardDTO) => {
    const resDetail = await fetch(`/api/mealie/recipes?slug=${encodeURIComponent(item.slug)}`);
    const detail = resDetail.ok
      ? ((await resDetail.json()) as { recipe?: MealieRecipeCardDTO }).recipe ?? item
      : item;

    const res = await fetch("/api/recipes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: detail.name,
        description: detail.description || null,
        image_url: detail.image_url,
        source_url: detail.org_url,
        prep_minutes: detail.prep_minutes,
        cook_minutes: detail.cook_minutes,
        servings: detail.servings,
        tags: detail.tags,
        ingredients: detail.ingredients,
        steps: detail.steps,
      }),
    });
    if (res.ok) {
      setToastMsg(`"${detail.name}" guardada en Mi Recetario.`);
      window.setTimeout(() => setToastMsg(""), 3500);
      void loadRecipes();
    }
  };

  const handleCookDiscovered = (item: DiscoverRecipeDTO) => {
    const tempRecipe: RecipeDTO = {
      id: -1,
      title: item.title,
      description: `${item.category} · ${item.area}`,
      image_url: item.image_url,
      source_url: item.source_url,
      prep_minutes: 15,
      cook_minutes: 25,
      servings: 2,
      meal_type: "ambos",
      prep_effort: "poca_prep",
      mood: "casero",
      cuisine: item.area,
      tags: [item.category],
      ingredients: item.ingredients,
      steps: item.steps,
      is_favorite: 0,
      created_at: "",
      updated_at: "",
    };
    setCookingRecipe(tempRecipe);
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

  const handleDelete = async (id: number) => {
    setRecipes((prev) => prev.filter((r) => r.id !== id));
    await fetch(`/api/recipes/${id}`, { method: "DELETE" });
  };

  return (
    <div className="space-y-5">
      {/* Top Mode Switcher + Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab("mine")}
            className={`min-h-[52px] px-4 rounded-2xl border font-bold text-sm flex items-center gap-2 transition-colors ${
              tab === "mine"
                ? "bg-stone-900 text-white border-stone-900 dark:bg-[#B6EADA] dark:text-[#060b19]"
                : "bg-white border-stone-200/80 text-stone-700"
            }`}
          >
            <ChefHat className="w-5 h-5" />
            <span>Mi Recetario ({recipes.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setTab("mealie")}
            className={`min-h-[52px] px-4 rounded-2xl border font-bold text-sm flex items-center gap-2 transition-colors ${
              tab === "mealie"
                ? "bg-stone-900 text-white border-stone-900 dark:bg-[#B6EADA] dark:text-[#060b19]"
                : "bg-white border-stone-200/80 text-stone-700"
            }`}
          >
            <Sparkles className="w-5 h-5 text-amber-500" />
            <span>Mealie (NAS)</span>
          </button>

          <button
            type="button"
            onClick={() => setTab("discover")}
            className={`min-h-[52px] px-4 rounded-2xl border font-bold text-sm flex items-center gap-2 transition-colors ${
              tab === "discover"
                ? "bg-stone-900 text-white border-stone-900 dark:bg-[#B6EADA] dark:text-[#060b19]"
                : "bg-white border-stone-200/80 text-stone-700"
            }`}
          >
            <Globe className="w-5 h-5" />
            <span>Descubrir (API)</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-2.5">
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
            className="min-h-[52px] px-5 rounded-2xl btn-primary font-bold text-sm flex items-center gap-2"
          >
            <Plus className="w-5 h-5" />
            Nueva receta (+ QR móvil)
          </button>
        </div>
      </div>

      {toastMsg && (
        <div className="rounded-2xl bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 px-4 py-3 text-sm font-semibold">
          {toastMsg}
        </div>
      )}

      {tab === "mine" ? (
        <>
          {/* Search + Favorites */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-5 h-5 text-stone-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar en mi recetario..."
                className="w-full min-h-[52px] pl-12 pr-4 rounded-2xl bg-white border border-stone-200/80 text-base"
              />
            </div>
            <button
              type="button"
              onClick={() => setOnlyFavs((v) => !v)}
              className={`min-h-[52px] px-5 rounded-2xl border text-sm font-bold flex items-center gap-2 ${
                onlyFavs
                  ? "bg-amber-500/20 border-amber-500 text-amber-800 dark:text-amber-200"
                  : "bg-white border-stone-200/80 text-stone-700"
              }`}
            >
              <Star className={`w-4 h-4 ${onlyFavs ? "fill-amber-400" : ""}`} />
              Favoritas
            </button>
          </div>

          {/* Visual Photo Grid */}
          {filteredRecipes.length === 0 ? (
            <div className="rounded-3xl bg-white border border-stone-200/80 p-10 text-center space-y-3">
              <p className="text-lg font-bold">No hay recetas aquí todavía</p>
              <p className="text-sm text-stone-500">
                Explora la pestaña “Descubrir Recetas (API con Fotos)” o añade una desde el móvil.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredRecipes.map((recipe) => (
                <article
                  key={recipe.id}
                  className="rounded-[28px] bg-white border border-stone-200/80 shadow-sm overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    {/* Visual Hero Photo */}
                    <div className="relative h-44 w-full bg-gradient-to-br from-amber-400/25 via-orange-400/20 to-rose-400/25 overflow-hidden">
                      {recipe.image_url ? (
                        <img
                          src={recipe.image_url}
                          alt={recipe.title}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-6xl select-none">
                          🍲
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleToggleFavorite(recipe)}
                        className="absolute top-3 right-3 w-11 h-11 rounded-full bg-black/45 backdrop-blur-md text-white flex items-center justify-center"
                        aria-label="Marcar favorita"
                      >
                        <Star
                          className={`w-5 h-5 ${
                            recipe.is_favorite === 1
                              ? "fill-amber-400 text-amber-400"
                              : "text-white"
                          }`}
                        />
                      </button>
                      <span className="absolute bottom-3 left-3 px-3 py-1 rounded-full bg-black/60 backdrop-blur-md text-white text-xs font-bold inline-flex items-center gap-1.5 num-tabular">
                        <Clock className="w-3.5 h-3.5" />
                        {recipe.prep_minutes + recipe.cook_minutes} min
                      </span>
                    </div>

                    <div className="p-4 space-y-2">
                      <h2 className="text-lg font-extrabold leading-snug">
                        {recipe.title}
                      </h2>
                      {recipe.description && (
                        <p className="text-sm text-stone-500 line-clamp-2">
                          {recipe.description}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-stone-500">
                        <span className="inline-flex items-center gap-1 num-tabular">
                          <Users className="w-3.5 h-3.5" />
                          {recipe.servings} raciones
                        </span>
                        {recipe.pantryMatches.length > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                            ✓ {recipe.pantryMatches.length}/{recipe.ingredients.length} en casa
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="px-4 pb-4 pt-2 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCookingRecipe(recipe)}
                      className="flex-1 min-h-[48px] rounded-2xl btn-primary font-bold text-sm flex items-center justify-center gap-2"
                    >
                      <ChefHat className="w-5 h-5" />
                      Cocinar
                    </button>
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
        </>
      ) : tab === "mealie" ? (
        <div className="space-y-4">
          {mealieConnected === false ? (
            <div className="rounded-[28px] bg-white border border-stone-200/80 p-8 text-center space-y-3">
              <Sparkles className="w-10 h-10 mx-auto text-amber-500" />
              <h2 className="text-xl font-bold">Conecta Mealie en tu NAS</h2>
              <p className="text-sm text-stone-500 max-w-xl mx-auto">
                Mealie incluye <code>recipe-scrapers</code> para extraer ingredientes,
                pasos y fotos de webs españolas (Directo al Paladar, Recetas de Rechupete,
                Bon Viveur, Javi Recetas...). Configura su URL y API Token en Ajustes.
              </p>
              <Link
                href="/settings"
                className="inline-flex min-h-[48px] px-5 rounded-2xl btn-primary font-bold items-center"
              >
                Configurar Mealie en Ajustes →
              </Link>
            </div>
          ) : (
            <>
              <div className="rounded-[28px] bg-white border border-stone-200/80 p-4 grid grid-cols-1 lg:grid-cols-2 gap-3">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void loadMealie(mealieQuery);
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={mealieQuery}
                    onChange={(e) => setMealieQuery(e.target.value)}
                    placeholder="Buscar en tus recetas de Mealie..."
                    className="flex-1 min-h-[48px] px-4 rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-sm"
                  />
                  <button
                    type="submit"
                    className="min-h-[48px] px-4 rounded-2xl bg-stone-100 font-bold text-sm"
                  >
                    Buscar
                  </button>
                </form>

                <form onSubmit={handleImportViaMealie} className="flex gap-2">
                  <input
                    type="url"
                    required
                    value={mealieImportUrl}
                    onChange={(e) => setMealieImportUrl(e.target.value)}
                    placeholder="Pega URL española (directoalpaladar, bonviveur...)"
                    className="flex-1 min-h-[48px] px-4 rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={mealieImporting}
                    className="min-h-[48px] px-4 rounded-2xl btn-primary font-bold text-sm shrink-0"
                  >
                    {mealieImporting ? "Importando..." : "Importar URL"}
                  </button>
                </form>
              </div>

              {mealieLoading ? (
                <div className="rounded-3xl bg-white border border-stone-200/80 p-10 text-center text-stone-500">
                  Cargando recetas de Mealie...
                </div>
              ) : mealieRecipes.length === 0 ? (
                <div className="rounded-3xl bg-white border border-stone-200/80 p-10 text-center text-stone-500">
                  No hay recetas en Mealie todavía. Pega una URL arriba para importarla.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {mealieRecipes.map((item) => (
                    <article
                      key={item.id}
                      className="rounded-[28px] bg-white border border-stone-200/80 shadow-sm overflow-hidden flex flex-col justify-between"
                    >
                      <div>
                        <div className="relative h-44 w-full bg-stone-900">
                          <img
                            src={item.image_url}
                            alt={item.name}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="p-4 space-y-1.5">
                          <h3 className="text-lg font-extrabold leading-snug">
                            {item.name}
                          </h3>
                          {item.description && (
                            <p className="text-xs text-stone-500 line-clamp-2">
                              {item.description}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="px-4 pb-4 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleCookMealieRecipe(item)}
                          className="flex-1 min-h-[48px] rounded-2xl btn-primary font-bold text-sm flex items-center justify-center gap-2"
                        >
                          <ChefHat className="w-4 h-4" />
                          Cocinar
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleSaveMealieToCasaHub(item)}
                          className="min-h-[48px] px-4 rounded-2xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold text-sm flex items-center gap-1.5"
                        >
                          <BookmarkPlus className="w-4 h-4" />
                          Guardar
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      ) : (
        /* Discover Recipes from TheMealDB API */
        <div className="space-y-4">
          <div className="rounded-[28px] bg-white border border-stone-200/80 shadow-sm p-4 space-y-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void loadDiscover(discoverQuery, discoverCategory);
              }}
              className="flex gap-2"
            >
              <div className="relative flex-1">
                <Search className="w-5 h-5 text-stone-400 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={discoverQuery}
                  onChange={(e) => setDiscoverQuery(e.target.value)}
                  placeholder="Buscar receta (ej: pollo, pasta, salmón, paella, pizza...)"
                  className="w-full min-h-[52px] pl-12 pr-4 rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-base"
                />
              </div>
              <button
                type="submit"
                disabled={discoverLoading}
                className="min-h-[52px] px-6 rounded-2xl btn-primary font-bold"
              >
                {discoverLoading ? "Buscando..." : "Buscar"}
              </button>
            </form>

            <div className="flex flex-wrap gap-2">
              {API_CATEGORIES.map((cat) => (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => {
                    setDiscoverCategory(cat.key);
                    setDiscoverQuery("");
                    void loadDiscover("", cat.key);
                  }}
                  className={`min-h-[44px] px-4 rounded-2xl border text-sm font-bold ${
                    !discoverQuery && discoverCategory === cat.key
                      ? "bg-stone-900 text-white border-stone-900 dark:bg-[#B6EADA] dark:text-[#060b19]"
                      : "bg-stone-50 dark:bg-[#0a1326] border-stone-200/80"
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {discoverLoading ? (
            <div className="rounded-3xl bg-white border border-stone-200/80 p-10 text-center text-stone-500">
              Cargando recetas reales con fotos...
            </div>
          ) : discoverList.length === 0 ? (
            <div className="rounded-3xl bg-white border border-stone-200/80 p-10 text-center text-stone-500">
              No se encontraron recetas. Prueba otra categoría o ingrediente.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {discoverList.map((item) => (
                <article
                  key={item.externalId}
                  className="rounded-[28px] bg-white border border-stone-200/80 shadow-sm overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className="relative h-48 w-full bg-stone-900">
                      <img
                        src={item.image_url}
                        alt={item.title}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute bottom-3 left-3 px-3 py-1 rounded-full bg-black/65 backdrop-blur-md text-white text-xs font-bold">
                        {item.category} · {item.area}
                      </span>
                    </div>
                    <div className="p-4 space-y-1.5">
                      <h3 className="text-lg font-extrabold leading-snug">
                        {item.title}
                      </h3>
                      <p className="text-xs text-stone-500 font-medium">
                        {item.ingredients.length} ingredientes · {item.steps.length} pasos
                      </p>
                    </div>
                  </div>

                  <div className="px-4 pb-4 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCookDiscovered(item)}
                      className="flex-1 min-h-[48px] rounded-2xl btn-primary font-bold text-sm flex items-center justify-center gap-2"
                    >
                      <ChefHat className="w-4 h-4" />
                      Cocinar
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSaveDiscoveredRecipe(item)}
                      className="min-h-[48px] px-4 rounded-2xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold text-sm flex items-center gap-1.5"
                    >
                      <BookmarkPlus className="w-4 h-4" />
                      Guardar
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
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

      {/* New / Manual Recipe Modal + Mobile QR Code */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setFormOpen(false)}
        >
          <form
            onSubmit={handleCreateRecipe}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white border border-stone-200/80 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-bold">Añadir receta</h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="min-h-[48px] min-w-[48px] rounded-xl bg-stone-100 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Mobile QR Banner */}
            {mobileQrSvg && (
              <div className="rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 p-3.5 flex items-center gap-4">
                <div
                  className="w-24 h-24 rounded-xl bg-white p-1.5 border border-stone-200 shrink-0 flex items-center justify-center [&>svg]:w-full [&>svg]:h-full"
                  dangerouslySetInnerHTML={{ __html: mobileQrSvg }}
                />
                <div className="space-y-1">
                  <p className="font-bold text-sm flex items-center gap-1.5">
                    <QrCode className="w-4 h-4 text-emerald-500" />
                    ¿Más cómodo desde el móvil?
                  </p>
                  <p className="text-xs text-stone-500">
                    Escanea este QR con la cámara de tu iPhone para abrir este formulario
                    directamente en tu teléfono y escribir o pegar la receta más rápido.
                  </p>
                </div>
              </div>
            )}

            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Título de la receta"
              className="w-full min-h-[48px] px-4 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80"
            />

            <input
              type="url"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="URL de foto (opcional)"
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
              className="w-full min-h-[52px] rounded-2xl btn-primary font-semibold flex items-center justify-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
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
