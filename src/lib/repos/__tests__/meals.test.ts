import { describe, it, expect } from "vitest";
import { initDatabase } from "@/db";
import {
  deleteMealPlanAndSyncShopping,
  listMealsByRange,
  sendMealsToShopping,
  upsertMealPlan,
} from "../meals";
import { listShoppingItems } from "../shopping";

describe("Meals Repository", () => {
  it("upserts meal plans, queries by range, and sends recipe ingredients to shopping list", () => {
    const { db, sqlite } = initDatabase(":memory:");

    // Seeded recipe 1 is Tortilla de patatas (servings = 4, ingredients include Patatas)
    const meal = upsertMealPlan(
      {
        plan_date: "2026-11-23",
        meal_slot: "dinner",
        recipe_id: 1,
        servings: 4,
      },
      db
    );
    expect(meal.recipe?.title).toBe("Tortilla de patatas");

    // Upsert same slot updates it
    const updated = upsertMealPlan(
      {
        plan_date: "2026-11-23",
        meal_slot: "dinner",
        recipe_id: 1,
        servings: 2,
      },
      db
    );
    expect(updated.id).toBe(meal.id);
    expect(updated.servings).toBe(2);

    const range = listMealsByRange("2026-11-23", "2026-11-29", db);
    expect(range).toHaveLength(1);

    const sent = sendMealsToShopping("2026-11-23", "2026-11-29", db);
    expect(sent.addedCount).toBeGreaterThanOrEqual(4);

    const { items } = listShoppingItems(db);
    const patatas = items.find((i) => i.name.toLowerCase() === "patatas");
    expect(patatas).toBeDefined();
    expect(patatas?.is_checked).toBe(0);

    // Delete meal and verify shopping list removes/updates its ingredients
    const syncRes = deleteMealPlanAndSyncShopping(updated.id, db);
    expect(syncRes.deleted).toBe(true);
    expect(syncRes.removedCount).toBeGreaterThanOrEqual(1);

    const afterItems = listShoppingItems(db).items;
    expect(
      afterItems.find(
        (i) => i.name.toLowerCase() === "patatas" && i.is_checked === 0
      )
    ).toBeUndefined();

    sqlite.close();
  });
});
