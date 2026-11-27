import { and, asc, eq, gte, lte } from "drizzle-orm";
import { getDb, type CasaHubDb } from "@/db";
import { mealPlans, pantryItems, recipes, type ShoppingItem } from "@/db/schema";
import { addOrReactivateShoppingItem } from "@/lib/repos/shopping";
import type { RecipeIngredient } from "@/lib/recipe-importer";

export type MealSlot = "breakfast" | "lunch" | "dinner" | "snack";

export interface MealPlanDTO {
  id: number;
  plan_date: string;
  meal_slot: string;
  recipe_id: number | null;
  custom_title: string | null;
  servings: number;
  notes: string | null;
  created_at: string;
  recipe: {
    id: number;
    title: string;
    image_url: string | null;
    prep_minutes: number;
    cook_minutes: number;
    servings: number;
  } | null;
}

export interface UpsertMealInput {
  plan_date: string;
  meal_slot: MealSlot;
  recipe_id?: number | null;
  custom_title?: string | null;
  servings?: number;
  notes?: string | null;
}

export function listMealsByRange(
  start: string,
  end: string,
  db: CasaHubDb = getDb()
): MealPlanDTO[] {
  const rows = db
    .select({
      id: mealPlans.id,
      plan_date: mealPlans.plan_date,
      meal_slot: mealPlans.meal_slot,
      recipe_id: mealPlans.recipe_id,
      custom_title: mealPlans.custom_title,
      servings: mealPlans.servings,
      notes: mealPlans.notes,
      created_at: mealPlans.created_at,
      r_id: recipes.id,
      r_title: recipes.title,
      r_image: recipes.image_url,
      r_prep: recipes.prep_minutes,
      r_cook: recipes.cook_minutes,
      r_servings: recipes.servings,
    })
    .from(mealPlans)
    .leftJoin(recipes, eq(mealPlans.recipe_id, recipes.id))
    .where(and(gte(mealPlans.plan_date, start), lte(mealPlans.plan_date, end)))
    .orderBy(asc(mealPlans.plan_date), asc(mealPlans.meal_slot))
    .all();

  return rows.map((r) => ({
    id: r.id,
    plan_date: r.plan_date,
    meal_slot: r.meal_slot,
    recipe_id: r.recipe_id,
    custom_title: r.custom_title,
    servings: r.servings,
    notes: r.notes,
    created_at: r.created_at,
    recipe: r.r_id
      ? {
          id: r.r_id,
          title: r.r_title ?? "",
          image_url: r.r_image ?? null,
          prep_minutes: r.r_prep ?? 15,
          cook_minutes: r.r_cook ?? 20,
          servings: r.r_servings ?? 2,
        }
      : null,
  }));
}

export function upsertMealPlan(
  input: UpsertMealInput,
  db: CasaHubDb = getDb()
): MealPlanDTO {
  const now = new Date().toISOString();
  const existing = db
    .select()
    .from(mealPlans)
    .where(
      and(
        eq(mealPlans.plan_date, input.plan_date),
        eq(mealPlans.meal_slot, input.meal_slot)
      )
    )
    .get();

  let savedId: number;
  if (existing) {
    const updated = db
      .update(mealPlans)
      .set({
        recipe_id: input.recipe_id ?? null,
        custom_title: input.custom_title ?? null,
        servings: input.servings ?? 2,
        notes: input.notes ?? null,
      })
      .where(eq(mealPlans.id, existing.id))
      .returning()
      .get();
    savedId = updated.id;
  } else {
    const inserted = db
      .insert(mealPlans)
      .values({
        plan_date: input.plan_date,
        meal_slot: input.meal_slot,
        recipe_id: input.recipe_id ?? null,
        custom_title: input.custom_title ?? null,
        servings: input.servings ?? 2,
        notes: input.notes ?? null,
        created_at: now,
      })
      .returning()
      .get();
    savedId = inserted.id;
  }

  const found = listMealsByRange(input.plan_date, input.plan_date, db).find(
    (m) => m.id === savedId
  );
  if (!found) {
    throw new Error("No se pudo recuperar la comida guardada");
  }
  return found;
}

export function deleteMealPlan(id: number, db: CasaHubDb = getDb()): boolean {
  const existing = db.select().from(mealPlans).where(eq(mealPlans.id, id)).get();
  if (!existing) return false;
  db.delete(mealPlans).where(eq(mealPlans.id, id)).run();
  return true;
}

function addDaysIso(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const dd = String(dt.getDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export function copyPreviousWeekMeals(
  targetStart: string,
  db: CasaHubDb = getDb()
): number {
  const prevStart = addDaysIso(targetStart, -7);
  const prevEnd = addDaysIso(targetStart, -1);
  const prevMeals = listMealsByRange(prevStart, prevEnd, db);
  let count = 0;
  for (const meal of prevMeals) {
    const newDate = addDaysIso(meal.plan_date, 7);
    upsertMealPlan(
      {
        plan_date: newDate,
        meal_slot: meal.meal_slot as MealSlot,
        recipe_id: meal.recipe_id,
        custom_title: meal.custom_title,
        servings: meal.servings,
        notes: meal.notes,
      },
      db
    );
    count++;
  }
  return count;
}

export function sendMealsToShopping(
  start: string,
  end: string,
  db: CasaHubDb = getDb()
): { addedCount: number; skippedFromPantryCount: number; items: ShoppingItem[] } {
  const rows = db
    .select({
      meal_servings: mealPlans.servings,
      recipe_servings: recipes.servings,
      ingredients_json: recipes.ingredients_json,
    })
    .from(mealPlans)
    .innerJoin(recipes, eq(mealPlans.recipe_id, recipes.id))
    .where(and(gte(mealPlans.plan_date, start), lte(mealPlans.plan_date, end)))
    .all();

  const aggregated = new Map<
    string,
    { name: string; quantity: number | null; unit: string; aisle: string }
  >();

  for (const row of rows) {
    let ingredients: RecipeIngredient[] = [];
    try {
      ingredients = JSON.parse(row.ingredients_json || "[]");
    } catch {
      ingredients = [];
    }

    const baseServings = row.recipe_servings > 0 ? row.recipe_servings : 2;
    const factor = (row.meal_servings > 0 ? row.meal_servings : 2) / baseServings;

    for (const ing of ingredients) {
      if (!ing.name?.trim()) continue;
      const key = `${ing.name.trim().toLowerCase()}::${(ing.unit || "").trim().toLowerCase()}`;
      const scaledQty =
        ing.quantity !== null && Number.isFinite(ing.quantity)
          ? Number((ing.quantity * factor).toFixed(2))
          : null;

      const existing = aggregated.get(key);
      if (existing) {
        if (existing.quantity !== null && scaledQty !== null) {
          existing.quantity = Number((existing.quantity + scaledQty).toFixed(2));
        }
      } else {
        aggregated.set(key, {
          name: ing.name.trim(),
          quantity: scaledQty,
          unit: (ing.unit || "").trim(),
          aisle: ing.aisle || "otros",
        });
      }
    }
  }

  const normStr = (s: string) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim();

  const pantryNames = db
    .select({ name: pantryItems.name, quantity: pantryItems.quantity })
    .from(pantryItems)
    .all()
    .filter((p) => p.quantity > 0)
    .map((p) => normStr(p.name));

  const isInPantry = (ingName: string) => {
    const n = normStr(ingName);
    if (!n) return false;
    return pantryNames.some((p) => p === n || p.includes(n) || n.includes(p));
  };

  const items: ShoppingItem[] = [];
  let skippedFromPantryCount = 0;

  for (const ing of aggregated.values()) {
    if (isInPantry(ing.name)) {
      skippedFromPantryCount++;
      continue;
    }
    const qtyStr =
      ing.quantity !== null
        ? `${ing.quantity}${ing.unit ? ` ${ing.unit}` : ""}`
        : ing.unit || "1";
    const saved = addOrReactivateShoppingItem(
      {
        name: ing.name,
        quantity: qtyStr,
        aisle: ing.aisle,
      },
      db
    );
    items.push(saved);
  }

  return { addedCount: items.length, skippedFromPantryCount, items };
}
