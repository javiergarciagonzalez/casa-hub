import { guessAisle } from "@/lib/aisles";
import type { RecipeIngredient, RecipeStep } from "@/lib/recipe-importer";

export interface DiscoverRecipeDTO {
  externalId: string;
  title: string;
  category: string;
  area: string;
  image_url: string;
  instructions: string;
  source_url: string | null;
  youtube_url: string | null;
  ingredients: RecipeIngredient[];
  steps: RecipeStep[];
}

interface MealDbRaw {
  idMeal: string;
  strMeal: string;
  strCategory?: string;
  strArea?: string;
  strInstructions?: string;
  strMealThumb?: string;
  strSource?: string;
  strYoutube?: string;
  [key: string]: unknown;
}

const ES_TO_EN_HINTS: Record<string, string> = {
  pollo: "chicken",
  ternera: "beef",
  carne: "beef",
  cerdo: "pork",
  pasta: "pasta",
  espagueti: "spaghetti",
  lasana: "lasagna",
  lasaña: "lasagna",
  salmon: "salmon",
  salmón: "salmon",
  pescado: "fish",
  atun: "tuna",
  atún: "tuna",
  arroz: "rice",
  paella: "paella",
  tortilla: "omelette",
  ensalada: "salad",
  sopa: "soup",
  pizza: "pizza",
  hamburguesa: "burger",
  postre: "dessert",
  tarta: "cake",
  chocolate: "chocolate",
  vegetariano: "vegetarian",
  marisco: "seafood",
  gambas: "shrimp",
};

function mapMealDbRaw(m: MealDbRaw): DiscoverRecipeDTO {
  const ingredients: RecipeIngredient[] = [];
  for (let i = 1; i <= 20; i++) {
    const ing = String(m[`strIngredient${i}`] ?? "").trim();
    const measure = String(m[`strMeasure${i}`] ?? "").trim();
    if (!ing) continue;
    ingredients.push({
      name: measure ? `${measure} ${ing}`.trim() : ing,
      quantity: null,
      unit: "",
      aisle: guessAisle(ing),
    });
  }

  const rawInst = (m.strInstructions || "").trim();
  const steps: RecipeStep[] = rawInst
    .split(/\r?\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 3)
    .map((text) => {
      const match = text.match(/(\d+)\s*(?:minutes|minute|mins|min|minutos|minuto)\b/i);
      return match ? { text, timerMinutes: Number(match[1]) } : { text };
    });

  return {
    externalId: m.idMeal,
    title: m.strMeal,
    category: m.strCategory || "Cocina",
    area: m.strArea || "Internacional",
    image_url: m.strMealThumb || "",
    instructions: rawInst,
    source_url: m.strSource || m.strYoutube || null,
    youtube_url: m.strYoutube || null,
    ingredients,
    steps,
  };
}

export async function discoverRecipesFromApi(opts: {
  q?: string;
  category?: string;
}): Promise<DiscoverRecipeDTO[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);

  try {
    const qRaw = (opts.q || "").trim().toLowerCase();
    const mappedQuery = ES_TO_EN_HINTS[qRaw] || qRaw;

    if (opts.category && !mappedQuery) {
      const filterRes = await fetch(
        `https://www.themealdb.com/api/json/v1/1/filter.php?c=${encodeURIComponent(
          opts.category
        )}`,
        { signal: controller.signal }
      );
      if (!filterRes.ok) return [];
      const filterJson = (await filterRes.json()) as {
        meals?: Array<{ idMeal: string }>;
      };
      const topIds = (filterJson.meals ?? []).slice(0, 9).map((m) => m.idMeal);
      const details = await Promise.all(
        topIds.map(async (id) => {
          const r = await fetch(
            `https://www.themealdb.com/api/json/v1/1/lookup.php?i=${encodeURIComponent(id)}`,
            { signal: controller.signal }
          );
          if (!r.ok) return null;
          const j = (await r.json()) as { meals?: MealDbRaw[] };
          return j.meals?.[0] ? mapMealDbRaw(j.meals[0]) : null;
        })
      );
      return details.filter((d): d is DiscoverRecipeDTO => d !== null);
    }

    const searchTerm = mappedQuery || "chicken";
    const res = await fetch(
      `https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(
        searchTerm
      )}`,
      { signal: controller.signal }
    );
    if (!res.ok) return [];
    const json = (await res.json()) as { meals?: MealDbRaw[] | null };
    return (json.meals ?? []).slice(0, 12).map(mapMealDbRaw);
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}
