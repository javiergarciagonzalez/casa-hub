import { desc, eq } from "drizzle-orm";
import { getDb, type CasaHubDb } from "@/db";
import { recipes, type Recipe } from "@/db/schema";
import type { RecipeIngredient, RecipeStep } from "@/lib/recipe-importer";

export interface RecipeDTO {
  id: number;
  title: string;
  description: string | null;
  image_url: string | null;
  source_url: string | null;
  prep_minutes: number;
  cook_minutes: number;
  servings: number;
  meal_type: string;
  prep_effort: string;
  mood: string;
  cuisine: string;
  tags: string[];
  ingredients: RecipeIngredient[];
  steps: RecipeStep[];
  is_favorite: number;
  created_at: string;
  updated_at: string;
}

export interface CreateRecipeInput {
  title: string;
  description?: string | null;
  image_url?: string | null;
  source_url?: string | null;
  prep_minutes?: number;
  cook_minutes?: number;
  servings?: number;
  meal_type?: string;
  prep_effort?: string;
  mood?: string;
  cuisine?: string;
  tags?: string[];
  ingredients?: RecipeIngredient[];
  steps?: RecipeStep[];
  is_favorite?: number | boolean;
}

function toDto(row: Recipe): RecipeDTO {
  let tags: string[] = [];
  let ingredients: RecipeIngredient[] = [];
  let steps: RecipeStep[] = [];
  try {
    tags = JSON.parse(row.tags_json || "[]");
  } catch {}
  try {
    ingredients = JSON.parse(row.ingredients_json || "[]");
  } catch {}
  try {
    steps = JSON.parse(row.steps_json || "[]");
  } catch {}

  return {
    id: row.id,
    title: row.title,
    description: row.description,
    image_url: row.image_url,
    source_url: row.source_url,
    prep_minutes: row.prep_minutes,
    cook_minutes: row.cook_minutes,
    servings: row.servings,
    meal_type: row.meal_type || "ambos",
    prep_effort: row.prep_effort || "poca_prep",
    mood: row.mood || "casero",
    cuisine: row.cuisine || "española",
    tags,
    ingredients,
    steps,
    is_favorite: row.is_favorite,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export function listRecipes(
  filters?: { q?: string; tag?: string; favorite?: boolean },
  db: CasaHubDb = getDb()
): RecipeDTO[] {
  const rows = db
    .select()
    .from(recipes)
    .orderBy(desc(recipes.is_favorite), desc(recipes.updated_at))
    .all();

  let list = rows.map(toDto);

  if (filters?.q) {
    const q = filters.q.toLowerCase().trim();
    list = list.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        (r.description && r.description.toLowerCase().includes(q)) ||
        r.tags.some((t) => t.toLowerCase().includes(q))
    );
  }

  if (filters?.tag) {
    const tag = filters.tag.toLowerCase().trim();
    list = list.filter((r) => r.tags.some((t) => t.toLowerCase() === tag));
  }

  if (filters?.favorite) {
    list = list.filter((r) => r.is_favorite === 1);
  }

  return list;
}

export function getRecipeById(id: number, db: CasaHubDb = getDb()): RecipeDTO | null {
  const row = db.select().from(recipes).where(eq(recipes.id, id)).get();
  return row ? toDto(row) : null;
}

export function findRecipeBySourceUrl(
  sourceUrl: string,
  db: CasaHubDb = getDb()
): RecipeDTO | null {
  const clean = sourceUrl.trim().replace(/\/+$/, "");
  if (!clean) return null;
  const rows = db.select().from(recipes).all();
  const found = rows.find((r) => {
    if (!r.source_url) return false;
    return r.source_url.trim().replace(/\/+$/, "") === clean;
  });
  return found ? toDto(found) : null;
}

export function createRecipe(
  input: CreateRecipeInput,
  db: CasaHubDb = getDb()
): RecipeDTO {
  const now = new Date().toISOString();
  const row = db
    .insert(recipes)
    .values({
      title: input.title.trim(),
      description: input.description ?? null,
      image_url: input.image_url ?? null,
      source_url: input.source_url ?? null,
      prep_minutes: input.prep_minutes ?? 15,
      cook_minutes: input.cook_minutes ?? 20,
      servings: input.servings ?? 2,
      meal_type: input.meal_type ?? "ambos",
      prep_effort: input.prep_effort ?? "poca_prep",
      mood: input.mood ?? "casero",
      cuisine: input.cuisine ?? "española",
      tags_json: JSON.stringify(input.tags ?? []),
      ingredients_json: JSON.stringify(input.ingredients ?? []),
      steps_json: JSON.stringify(input.steps ?? []),
      is_favorite: input.is_favorite ? 1 : 0,
      created_at: now,
      updated_at: now,
    })
    .returning()
    .get();
  return toDto(row);
}

export function updateRecipe(
  id: number,
  input: Partial<CreateRecipeInput>,
  db: CasaHubDb = getDb()
): RecipeDTO | null {
  const existing = db.select().from(recipes).where(eq(recipes.id, id)).get();
  if (!existing) return null;

  const updates: Partial<typeof recipes.$inferInsert> = {
    updated_at: new Date().toISOString(),
  };
  if (input.title !== undefined) updates.title = input.title.trim();
  if (input.description !== undefined) updates.description = input.description;
  if (input.image_url !== undefined) updates.image_url = input.image_url;
  if (input.source_url !== undefined) updates.source_url = input.source_url;
  if (input.prep_minutes !== undefined) updates.prep_minutes = input.prep_minutes;
  if (input.cook_minutes !== undefined) updates.cook_minutes = input.cook_minutes;
  if (input.servings !== undefined) updates.servings = input.servings;
  if (input.tags !== undefined) updates.tags_json = JSON.stringify(input.tags);
  if (input.ingredients !== undefined)
    updates.ingredients_json = JSON.stringify(input.ingredients);
  if (input.steps !== undefined) updates.steps_json = JSON.stringify(input.steps);
  if (input.is_favorite !== undefined)
    updates.is_favorite = input.is_favorite ? 1 : 0;

  const updated = db
    .update(recipes)
    .set(updates)
    .where(eq(recipes.id, id))
    .returning()
    .get();
  return toDto(updated);
}

export function deleteRecipe(id: number, db: CasaHubDb = getDb()): boolean {
  const existing = db.select().from(recipes).where(eq(recipes.id, id)).get();
  if (!existing) return false;
  db.delete(recipes).where(eq(recipes.id, id)).run();
  return true;
}
