import { getAllSettings } from "@/lib/repos/settings";
import { guessAisle } from "@/lib/aisles";
import type { RecipeIngredient, RecipeStep } from "@/lib/recipe-importer";

export interface MealieConfig {
  url: string;
  token: string;
}

export interface MealieRecipeCardDTO {
  id: string;
  slug: string;
  name: string;
  description: string;
  image_url: string;
  prep_minutes: number;
  cook_minutes: number;
  servings: number;
  org_url: string | null;
  tags: string[];
  ingredients: RecipeIngredient[];
  steps: RecipeStep[];
}

interface MealieRawRecipe {
  id: string;
  slug: string;
  name: string;
  description?: string | null;
  image?: string | null;
  prepTime?: string | null;
  performTime?: string | null;
  totalTime?: string | null;
  recipeServings?: number | null;
  recipeYield?: string | null;
  orgURL?: string | null;
  tags?: Array<{ name?: string }> | null;
  recipeIngredient?: Array<{
    display?: string;
    note?: string;
    quantity?: number | null;
    unit?: { name?: string } | null;
    food?: { name?: string } | null;
  }> | null;
  recipeInstructions?: Array<{
    text?: string;
    title?: string;
  }> | null;
}

function parseMinutes(val: string | null | undefined, fallback = 15): number {
  if (!val) return fallback;
  const numMatch = val.match(/(\d+)/);
  if (!numMatch) return fallback;
  const n = Number(numMatch[1]);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

export async function getMealieConfig(): Promise<MealieConfig | null> {
  const s = await getAllSettings();
  const url = (s.mealie_url || process.env.MEALIE_URL || "").trim().replace(/\/$/, "");
  const token = (s.mealie_api_token || process.env.MEALIE_API_TOKEN || "").trim();
  if (!url || !token) return null;
  return { url, token };
}

function mapMealieRecipe(raw: MealieRawRecipe): MealieRecipeCardDTO {
  const ingredients: RecipeIngredient[] = (raw.recipeIngredient ?? []).map((ing) => {
    const foodName = ing.food?.name || ing.note || ing.display || "";
    const cleanName = foodName.trim() || (ing.display || "").trim();
    return {
      name: ing.display?.trim() || cleanName,
      quantity: typeof ing.quantity === "number" && ing.quantity > 0 ? ing.quantity : null,
      unit: ing.unit?.name || "",
      aisle: guessAisle(cleanName),
    };
  });

  const steps: RecipeStep[] = (raw.recipeInstructions ?? [])
    .map((st) => (st.text || "").trim())
    .filter(Boolean)
    .map((text) => {
      const m = text.match(/(\d+)\s*(?:minutos|minuto|mins|min|minutes)\b/i);
      return m ? { text, timerMinutes: Number(m[1]) } : { text };
    });

  return {
    id: raw.id,
    slug: raw.slug,
    name: raw.name,
    description: (raw.description || "").trim(),
    image_url: `/api/mealie/image?id=${encodeURIComponent(raw.id)}`,
    prep_minutes: parseMinutes(raw.prepTime, 15),
    cook_minutes: parseMinutes(raw.performTime || raw.totalTime, 20),
    servings:
      typeof raw.recipeServings === "number" && raw.recipeServings > 0
        ? Math.round(raw.recipeServings)
        : 2,
    org_url: raw.orgURL ?? null,
    tags: (raw.tags ?? []).map((t) => t.name || "").filter(Boolean),
    ingredients,
    steps,
  };
}

export async function listMealieRecipes(q = ""): Promise<{
  connected: boolean;
  recipes: MealieRecipeCardDTO[];
  error?: string;
}> {
  const cfg = await getMealieConfig();
  if (!cfg) {
    return { connected: false, recipes: [] };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const searchParam = q.trim() ? `&search=${encodeURIComponent(q.trim())}` : "";
    const res = await fetch(
      `${cfg.url}/api/recipes?perPage=30&orderBy=updated_at&orderDirection=desc${searchParam}`,
      {
        headers: { Authorization: `Bearer ${cfg.token}` },
        signal: controller.signal,
        cache: "no-store",
      }
    );
    if (!res.ok) {
      return {
        connected: true,
        recipes: [],
        error: `Mealie respondió HTTP ${res.status}`,
      };
    }

    const json = (await res.json()) as { items?: MealieRawRecipe[] };
    const mapped = (json.items ?? []).map(mapMealieRecipe);
    return { connected: true, recipes: mapped };
  } catch (err) {
    return {
      connected: true,
      recipes: [],
      error: err instanceof Error ? err.message : "Error conectando con Mealie",
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function getMealieRecipeDetail(
  slug: string
): Promise<MealieRecipeCardDTO | null> {
  const cfg = await getMealieConfig();
  if (!cfg) return null;

  const res = await fetch(`${cfg.url}/api/recipes/${encodeURIComponent(slug)}`, {
    headers: { Authorization: `Bearer ${cfg.token}` },
    cache: "no-store",
  });
  if (!res.ok) return null;
  const raw = (await res.json()) as MealieRawRecipe;
  return mapMealieRecipe(raw);
}

export async function importUrlViaMealie(
  targetUrl: string
): Promise<{ ok: boolean; recipe?: MealieRecipeCardDTO; error?: string }> {
  const cfg = await getMealieConfig();
  if (!cfg) {
    return { ok: false, error: "Mealie no está configurado en Ajustes" };
  }

  const res = await fetch(`${cfg.url}/api/recipes/create/url`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ url: targetUrl, includeTags: true }),
  });

  if (!res.ok) {
    const text = await res.text();
    return {
      ok: false,
      error: `Mealie no pudo importar la URL (HTTP ${res.status}): ${text.slice(0, 120)}`,
    };
  }

  const slugOrJson = await res.json();
  const slug =
    typeof slugOrJson === "string"
      ? slugOrJson
      : typeof slugOrJson?.slug === "string"
        ? slugOrJson.slug
        : "";

  if (!slug) {
    return { ok: false, error: "Mealie no devolvió el slug de la receta" };
  }

  const detail = await getMealieRecipeDetail(slug);
  if (!detail) {
    return { ok: false, error: "Receta importada en Mealie, pero no se pudo leer el detalle" };
  }
  return { ok: true, recipe: detail };
}
