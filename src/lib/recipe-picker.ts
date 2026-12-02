import type { RecommendedRecipeDTO } from "@/lib/recipe-recommender";
import type { MealSlot } from "@/lib/repos/meals";

export type MealTypeFilter = "all" | "comida" | "cena";

export interface RecipePickerFilters {
  query: string;
  mealType: MealTypeFilter;
  quickOnly: boolean;
  favoriteOnly: boolean;
  pantryOnly: boolean;
  mood: string;
  tag: string;
}

export const DEFAULT_PICKER_FILTERS: RecipePickerFilters = {
  query: "",
  mealType: "all",
  quickOnly: false,
  favoriteOnly: false,
  pantryOnly: false,
  mood: "all",
  tag: "all",
};

export function normalizeSearchText(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function getInitialMealTypeForSlot(slot: MealSlot): MealTypeFilter {
  if (slot === "lunch") return "comida";
  if (slot === "dinner") return "cena";
  return "all";
}

export function hasActivePickerFilters(filters: RecipePickerFilters): boolean {
  return (
    filters.query.trim().length > 0 ||
    filters.mealType !== "all" ||
    filters.quickOnly ||
    filters.favoriteOnly ||
    filters.pantryOnly ||
    filters.mood !== "all" ||
    filters.tag !== "all"
  );
}

export function filterAndSortRecipes(
  recipes: RecommendedRecipeDTO[],
  filters: RecipePickerFilters
): RecommendedRecipeDTO[] {
  const q = normalizeSearchText(filters.query);

  const filtered = recipes.filter((r) => {
    if (filters.mealType !== "all") {
      if (r.meal_type !== "ambos" && r.meal_type !== filters.mealType) {
        return false;
      }
    }

    if (filters.quickOnly) {
      if (r.prep_minutes + r.cook_minutes > 25) {
        return false;
      }
    }

    if (filters.favoriteOnly && r.is_favorite !== 1) {
      return false;
    }

    if (filters.pantryOnly) {
      if (r.coveragePercent < 40 && r.expiringMatches.length === 0) {
        return false;
      }
    }

    if (filters.mood !== "all" && r.mood !== filters.mood) {
      return false;
    }

    if (filters.tag !== "all") {
      const targetTag = normalizeSearchText(filters.tag);
      const hasTag = r.tags.some((t) => normalizeSearchText(t) === targetTag);
      if (!hasTag) return false;
    }

    if (q) {
      const titleMatch = normalizeSearchText(r.title).includes(q);
      const descMatch = r.description
        ? normalizeSearchText(r.description).includes(q)
        : false;
      const cuisineMatch = normalizeSearchText(r.cuisine || "").includes(q);
      const tagMatch = r.tags.some((t) => normalizeSearchText(t).includes(q));
      const ingredientMatch = r.ingredients.some((ing) =>
        normalizeSearchText(ing.name).includes(q)
      );
      if (
        !titleMatch &&
        !descMatch &&
        !cuisineMatch &&
        !tagMatch &&
        !ingredientMatch
      ) {
        return false;
      }
    }

    return true;
  });

  // Sort: expiring/pantry score first, then favorites, then shorter time
  return [...filtered].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.is_favorite !== a.is_favorite) return b.is_favorite - a.is_favorite;
    return a.prep_minutes + a.cook_minutes - (b.prep_minutes + b.cook_minutes);
  });
}

export function pickRandomRecipe(
  recipes: RecommendedRecipeDTO[],
  excludeId?: number | null
): RecommendedRecipeDTO | null {
  if (recipes.length === 0) return null;
  if (recipes.length === 1) return recipes[0];
  const pool =
    excludeId != null ? recipes.filter((r) => r.id !== excludeId) : recipes;
  const source = pool.length > 0 ? pool : recipes;
  const index = Math.floor(Math.random() * source.length);
  return source[index] ?? null;
}

const IGNORED_TAGS = new Set(["comida", "cena", "ambos", "española"]);

export function extractTopTags(
  recipes: RecommendedRecipeDTO[],
  limit = 8
): Array<{ tag: string; count: number }> {
  const counts = new Map<string, { tag: string; count: number }>();

  for (const r of recipes) {
    for (const rawTag of r.tags) {
      const norm = normalizeSearchText(rawTag);
      if (!norm || IGNORED_TAGS.has(norm)) continue;
      const existing = counts.get(norm);
      if (existing) {
        existing.count += 1;
      } else {
        counts.set(norm, { tag: rawTag, count: 1 });
      }
    }
  }

  return Array.from(counts.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

export function formatTagLabel(tag: string): string {
  const clean = tag.replace(/_/g, " ");
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}
