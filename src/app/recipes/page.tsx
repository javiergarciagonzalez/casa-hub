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
  Share2,
  Pencil,
  Wand2,
  Loader2,
} from "lucide-react";
import type { RecipeDTO } from "@/lib/repos/recipes";
import type { RecommendedRecipeDTO } from "@/lib/recipe-recommender";
import type { ImportedRecipeDraft } from "@/lib/recipe-importer";
import type { DiscoverRecipeDTO } from "@/lib/mealdb";
import { CookingModeModal } from "@/components/CookingModeModal";
import { guessAisle } from "@/lib/aisles";
import { shareRecipeUrl } from "@/lib/share-recipe";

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
  const sharedUrlParam =
    searchParams.get("importUrl") ||
    searchParams.get("url") ||
    searchParams.get("importText");

  const [tab, setTab] = useState<"mine" | "discover">("mine");
  const [recipes, setRecipes] = useState<RecommendedRecipeDTO[]>([]);
  const [query, setQuery] = useState("");
  const [onlyFavs, setOnlyFavs] = useState(false);
  const [toastMsg, setToastMsg] = useState("");
  const [cookingRecipe, setCookingRecipe] = useState<RecipeDTO | null>(null);

  // Discover API state (TheMealDB)
  const [discoverQuery, setDiscoverQuery] = useState("");
  const [discoverCategory, setDiscoverCategory] = useState("Chicken");
  const [discoverList, setDiscoverList] = useState<DiscoverRecipeDTO[]>([]);
  const [discoverLoading, setDiscoverLoading] = useState(false);

  // Create / Edit / Import modal state
  const [formOpen, setFormOpen] = useState(false);
  const [editingRecipeId, setEditingRecipeId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiInput, setAiInput] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [importUrl, setImportUrl] = useState("");
  const [importError, setImportError] = useState("");
  const [importing, setImporting] = useState(false);
  const [copiedShortcutEndpoint, setCopiedShortcutEndpoint] = useState(false);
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

  useEffect(() => {
    void loadRecipes();
    const onVoiceUpdate = () => void loadRecipes();
    window.addEventListener("casahub:voice-updated", onVoiceUpdate);
    return () => window.removeEventListener("casahub:voice-updated", onVoiceUpdate);
  }, [loadRecipes]);

  useEffect(() => {
    if (tab === "discover" && discoverList.length === 0) {
      void loadDiscover("", discoverCategory);
    }
  }, [tab, discoverList.length, discoverCategory, loadDiscover]);

  const openCookingMode = useCallback((recipe: RecipeDTO) => {
    setCookingRecipe(recipe);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `/recipes?cook=${recipe.id}`);
    }
  }, []);

  const closeCookingMode = useCallback(() => {
    setCookingRecipe(null);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", "/recipes");
    }
  }, []);

  const handleShareRecipe = useCallback(async (recipe: { id: number; title: string }) => {
    const result = await shareRecipeUrl(recipe);
    if (result === "copied") {
      setToastMsg(`Enlace copiado: /recipes/${recipe.id}`);
      setTimeout(() => setToastMsg(""), 2500);
    }
  }, []);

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

  useEffect(() => {
    if (!sharedUrlParam) return;
    const match = sharedUrlParam.match(/https?:\/\/[^\s<>"')]+/i);
    if (!match) return;
    const targetUrl = match[0].replace(/[.,;!?]+$/, "");

    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", "/recipes");
    }

    setToastMsg("Importando receta desde enlace...");
    void (async () => {
      try {
        const res = await fetch("/api/recipes/import", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: targetUrl, save: true }),
        });
        const data = (await res.json()) as {
          recipe?: RecipeDTO;
          alreadyExisted?: boolean;
          error?: string;
        };
        if (res.ok && data.recipe) {
          setToastMsg(
            data.alreadyExisted
              ? `"${data.recipe.title}" ya estaba en tu recetario.`
              : `Receta "${data.recipe.title}" añadida al recetario.`
          );
          void loadRecipes();
        } else {
          setImportUrl(targetUrl);
          setImportError(data.error || "No se pudo importar automáticamente");
          setImportOpen(true);
          setToastMsg("");
        }
      } catch {
        setImportUrl(targetUrl);
        setImportError("Error de conexión al importar");
        setImportOpen(true);
        setToastMsg("");
      } finally {
        window.setTimeout(() => setToastMsg(""), 4000);
      }
    })();
  }, [sharedUrlParam, loadRecipes]);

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
    setEditingRecipeId(null);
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

  const openEditForm = (recipe: RecipeDTO) => {
    setEditingRecipeId(recipe.id);
    setTitle(recipe.title);
    setImageUrl(recipe.image_url || "");
    setDescription(recipe.description || "");
    setPrepMinutes(recipe.prep_minutes);
    setCookMinutes(recipe.cook_minutes);
    setServings(recipe.servings);
    setTagsText(recipe.tags.join(", "));
    setIngredientsText(
      recipe.ingredients
        .map((i) =>
          i.quantity !== null ? `${i.quantity} ${i.unit} ${i.name}`.trim() : i.name
        )
        .join("\n")
    );
    setStepsText(recipe.steps.map((s) => s.text).join("\n"));
    setSourceUrl(recipe.source_url || "");
    setFormOpen(true);
  };

  const handleAiGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiInput.trim() || aiLoading) return;
    setAiLoading(true);
    setAiError("");
    try {
      const res = await fetch("/api/recipes/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: aiInput.trim(), save: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiError(data.error || "No se pudo generar la receta con AGY");
        return;
      }
      setAiModalOpen(false);
      setAiInput("");
      setToastMsg(`Receta "${data.recipe?.title || "Nueva"}" creada con AGY.`);
      window.setTimeout(() => setToastMsg(""), 3500);
      void loadRecipes();
    } catch {
      setAiError("Error conectando con AGY");
    } finally {
      setAiLoading(false);
    }
  };

  const runUrlImport = async (saveDirectly: boolean) => {
    if (!importUrl.trim()) return;
    setImportError("");
    setImporting(true);
    try {
      const res = await fetch("/api/recipes/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: importUrl.trim(), save: saveDirectly }),
      });
      const data = await res.json();
      if (!res.ok) {
        setImportError(data.error || "No se pudo importar la receta");
        return;
      }

      if (saveDirectly && data.recipe) {
        setImportOpen(false);
        setImportUrl("");
        setToastMsg(
          data.alreadyExisted
            ? `"${data.recipe.title}" ya estaba en tu recetario.`
            : `Receta "${data.recipe.title}" añadida a tu recetario.`
        );
        window.setTimeout(() => setToastMsg(""), 3500);
        void loadRecipes();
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

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await runUrlImport(true);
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

    const isEdit = editingRecipeId !== null;
    const res = await fetch(
      isEdit ? `/api/recipes/${editingRecipeId}` : "/api/recipes",
      {
        method: isEdit ? "PATCH" : "POST",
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
      }
    );

    if (res.ok) {
      setFormOpen(false);
      setEditingRecipeId(null);
      setToastMsg(
        isEdit
          ? `Receta "${title.trim()}" actualizada.`
          : `Receta "${title.trim()}" guardada en tu recetario.`
      );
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
    setConfirmDeleteId(null);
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
            className={`min-h-[52px] px-5 rounded-2xl border font-bold text-sm flex items-center gap-2 transition-colors ${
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
            onClick={() => setTab("discover")}
            className={`min-h-[52px] px-5 rounded-2xl border font-bold text-sm flex items-center gap-2 transition-colors ${
              tab === "discover"
                ? "bg-stone-900 text-white border-stone-900 dark:bg-[#B6EADA] dark:text-[#060b19]"
                : "bg-white border-stone-200/80 text-stone-700"
            }`}
          >
            <Globe className="w-5 h-5" />
            <span>Descubrir Recetas (API con Fotos)</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => {
              setAiError("");
              setAiModalOpen(true);
            }}
            className="min-h-[52px] px-4 rounded-2xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-900 dark:text-amber-200 border border-amber-500/35 font-bold text-sm flex items-center gap-2"
          >
            <Wand2 className="w-5 h-5" />
            Crear con AGY
          </button>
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
                  onClick={() => openCookingMode(recipe)}
                  className="rounded-[28px] bg-white border border-stone-200/80 shadow-sm overflow-hidden flex flex-col justify-between cursor-pointer hover:shadow-md transition-shadow"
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
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleToggleFavorite(recipe);
                        }}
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
                      onClick={(e) => {
                        e.stopPropagation();
                        openCookingMode(recipe);
                      }}
                      className="flex-1 min-h-[48px] rounded-2xl btn-primary font-bold text-sm flex items-center justify-center gap-2"
                    >
                      <ChefHat className="w-5 h-5" />
                      Cocinar
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openEditForm(recipe);
                      }}
                      className="min-h-[48px] min-w-[48px] rounded-2xl bg-stone-100 text-stone-700 flex items-center justify-center"
                      aria-label={`Editar ${recipe.title}`}
                      title="Editar receta"
                    >
                      <Pencil className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleShareRecipe(recipe);
                      }}
                      className="min-h-[48px] min-w-[48px] rounded-2xl bg-stone-100 text-stone-700 flex items-center justify-center"
                      aria-label={`Compartir ${recipe.title}`}
                    >
                      <Share2 className="w-5 h-5" />
                    </button>
                    {confirmDeleteId === recipe.id ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleDelete(recipe.id);
                        }}
                        className="min-h-[48px] px-3 rounded-2xl bg-rose-600 text-white font-bold text-xs flex items-center justify-center shrink-0"
                      >
                        ¿Borrar?
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirmDeleteId(recipe.id);
                        }}
                        className="min-h-[48px] min-w-[48px] rounded-2xl bg-stone-100 text-rose-600 flex items-center justify-center"
                        aria-label={`Eliminar ${recipe.title}`}
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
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
            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="submit"
                disabled={importing}
                className="flex-1 min-h-[52px] rounded-2xl btn-primary font-semibold"
              >
                {importing ? "Importando..." : "Añadir al recetario"}
              </button>
              <button
                type="button"
                disabled={importing}
                onClick={() => void runUrlImport(false)}
                className="min-h-[52px] px-4 rounded-2xl bg-stone-100 dark:bg-[#162647] font-semibold text-sm"
              >
                Revisar antes
              </button>
            </div>

            <div className="rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 p-3.5 space-y-2 text-xs text-stone-600 dark:text-slate-300">
              <div className="flex items-center justify-between gap-2">
                <p className="font-bold text-stone-800 dark:text-slate-100">
                  Enviar desde el móvil (Atajos iOS / Compartir)
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const ep =
                      typeof window !== "undefined"
                        ? `${window.location.origin}/api/recipes/import`
                        : "http://192.168.1.100:3070/api/recipes/import";
                    void navigator.clipboard?.writeText(ep);
                    setCopiedShortcutEndpoint(true);
                    window.setTimeout(() => setCopiedShortcutEndpoint(false), 2000);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#162647] border border-stone-200/80 font-semibold text-[11px]"
                >
                  {copiedShortcutEndpoint ? "¡Copiado!" : "Copiar endpoint"}
                </button>
              </div>
              <p>
                Crea un Atajo en iPhone/iPad con <strong>Mostrar en hoja para compartir</strong>{" "}
                → <strong>Obtener contenido de URL</strong> (<code>POST</code>) a{" "}
                <code className="break-all font-semibold">
                  {typeof window !== "undefined"
                    ? `${window.location.origin}/api/recipes/import`
                    : "http://192.168.1.100:3070/api/recipes/import"}
                </code>{" "}
                con JSON <code>{`{"url": Entrada, "save": true}`}</code> (o envíalo a{" "}
                <code>/api/siri</code>). En Android/Chrome, instala CasaHub como app y usa{" "}
                <strong>Compartir</strong>.
              </p>
            </div>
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
              <h3 className="text-xl font-bold">
                {editingRecipeId !== null ? "Editar receta" : "Añadir receta"}
              </h3>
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

      {/* AGY AI Recipe Generator / Reel Importer Modal */}
      {aiModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => !aiLoading && setAiModalOpen(false)}
        >
          <form
            onSubmit={handleAiGenerate}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#0f1b33] border border-stone-200/80 dark:border-[#1e3358] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Wand2 className="w-5 h-5 text-amber-500" />
                <h3 className="text-lg font-bold">Crear o Importar con AGY</h3>
              </div>
              <button
                type="button"
                disabled={aiLoading}
                onClick={() => setAiModalOpen(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-stone-100 dark:bg-[#162647] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-stone-500 dark:text-[#9bb3cc]">
              Pega un enlace de Instagram/TikTok/YouTube/web o escribe una idea (ej:{" "}
              <em>&quot;Cena rápida con calabacín y pollo en airfryer&quot;</em>).
            </p>
            <textarea
              rows={3}
              required
              value={aiInput}
              onChange={(e) => setAiInput(e.target.value)}
              placeholder="Pega un enlace o describe el plato..."
              className="w-full p-3.5 rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-sm"
            />
            {aiError && (
              <p className="text-sm text-rose-600 font-medium">{aiError}</p>
            )}
            <button
              type="submit"
              disabled={aiLoading || !aiInput.trim()}
              className="w-full min-h-[52px] rounded-2xl btn-primary font-bold flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {aiLoading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Creando receta con AGY...
                </>
              ) : (
                <>
                  <Sparkles className="w-5 h-5" />
                  Generar y guardar en recetario
                </>
              )}
            </button>
          </form>
        </div>
      )}

      {/* Cooking Mode Modal */}
      {cookingRecipe && (
        <CookingModeModal
          recipe={cookingRecipe}
          onClose={closeCookingMode}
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
