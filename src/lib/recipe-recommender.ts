import type { CasaHubDb } from "@/db";
import { getDb } from "@/db";
import { listPantryItems } from "@/lib/repos/pantry";
import { listRecipes, type RecipeDTO } from "@/lib/repos/recipes";
import { listFavoriteProducts } from "@/lib/repos/favorites";
import { listShoppingItems } from "@/lib/repos/shopping";
import { normalizeText } from "@/lib/voice-commands";

export interface RecommendFilters {
  meal_type?: string; // "comida" | "cena" | "all"
  max_minutes?: number | null;
  prep_effort?: string; // "sin_prep" | "poca_prep" | "elaborada" | "all"
  mood?: string; // "saludable" | "rapido" | "casero" | "ligero" | "placer_culpable" | "all"
  diet?: string; // "vegetariana" | "alta_proteina" | "mediterranea" | "apta_bebe" | "sin_gluten" | "all"
}

export interface ExpiringMatch {
  name: string;
  days_left: number;
}

export interface RecommendedRecipeDTO extends RecipeDTO {
  score: number;
  expiringMatches: ExpiringMatch[];
  pantryMatches: string[];
  favoriteMatches: string[];
  missingIngredients: string[];
  coveragePercent: number;
}

function tokensMatch(ingredientName: string, itemName: string): boolean {
  const ingNorm = normalizeText(ingredientName);
  const itemNorm = normalizeText(itemName);
  if (!ingNorm || !itemNorm) return false;
  if (ingNorm.includes(itemNorm) || itemNorm.includes(ingNorm)) return true;

  // Word overlap on meaningful words (>= 4 chars)
  const ingWords = ingNorm.split(" ").filter((w) => w.length >= 4);
  const itemWords = itemNorm.split(" ").filter((w) => w.length >= 4);
  return ingWords.some((w) => itemWords.some((iw) => iw === w || iw.startsWith(w) || w.startsWith(iw)));
}

export function recommendRecipes(
  filters: RecommendFilters = {},
  db: CasaHubDb = getDb()
): RecommendedRecipeDTO[] {
  const allRecipes = listRecipes(undefined, db);
  const pantry = listPantryItems("all", db);
  const favorites = listFavoriteProducts(db);
  const shopping = listShoppingItems(db);

  const stapleNames = [
    ...favorites.map((f) => f.name),
    ...shopping.staples.map((s) => s.name),
  ];

  const filtered = allRecipes.filter((r) => {
    if (filters.meal_type && filters.meal_type !== "all") {
      if (r.meal_type !== "ambos" && r.meal_type !== filters.meal_type) return false;
    }
    if (filters.max_minutes && filters.max_minutes > 0) {
      if (r.prep_minutes + r.cook_minutes > filters.max_minutes) return false;
    }
    if (filters.prep_effort && filters.prep_effort !== "all") {
      if (r.prep_effort !== filters.prep_effort) return false;
    }
    if (filters.mood && filters.mood !== "all") {
      if (r.mood !== filters.mood) return false;
    }
    if (filters.diet && filters.diet !== "all") {
      if (!r.tags.some((t) => t.toLowerCase() === filters.diet!.toLowerCase())) return false;
    }
    return true;
  });

  const scored: RecommendedRecipeDTO[] = filtered.map((recipe) => {
    let score = recipe.is_favorite === 1 ? 8 : 0;
    const expiringMatches: ExpiringMatch[] = [];
    const pantryMatches: string[] = [];
    const favoriteMatches: string[] = [];
    const missingIngredients: string[] = [];

    for (const ing of recipe.ingredients) {
      const pantryHit = pantry.find((p) => tokensMatch(ing.name, p.name));
      if (pantryHit) {
        pantryMatches.push(ing.name);
        if (pantryHit.days_left !== null && pantryHit.days_left <= 3) {
          score += 45;
          expiringMatches.push({ name: pantryHit.name, days_left: pantryHit.days_left });
        } else if (pantryHit.days_left !== null && pantryHit.days_left <= 7) {
          score += 25;
          expiringMatches.push({ name: pantryHit.name, days_left: pantryHit.days_left });
        } else {
          score += 12;
        }
      } else {
        missingIngredients.push(ing.name);
      }

      if (stapleNames.some((fav) => tokensMatch(ing.name, fav))) {
        favoriteMatches.push(ing.name);
        score += 6;
      }
    }

    const total = recipe.ingredients.length || 1;
    const coveragePercent = Math.round((pantryMatches.length / total) * 100);
    score += Math.round(coveragePercent * 0.2);

    return {
      ...recipe,
      score,
      expiringMatches,
      pantryMatches,
      favoriteMatches,
      missingIngredients,
      coveragePercent,
    };
  });

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.coveragePercent - a.coveragePercent;
  });

  return scored;
}
