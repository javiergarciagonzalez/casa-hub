import { describe, it, expect } from "vitest";
import { initDatabase } from "@/db";
import { createRecipe } from "@/lib/repos/recipes";
import { sendMealsToShopping, upsertMealPlan } from "@/lib/repos/meals";
import { listShoppingItems } from "@/lib/repos/shopping";
import { createPantryItem, listPantryItems } from "@/lib/repos/pantry";
import { createChore, toggleChoreToday } from "@/lib/repos/chores";
import { createNote, listNotes } from "@/lib/repos/notes";
import { getTodayIsoDate } from "@/lib/formatters";

describe("CasaHub End-to-End Integration Flow", () => {
  it("runs complete household workflow across recipes, meals, shopping, pantry, chores, and notes", () => {
    const { db, sqlite } = initDatabase(":memory:");
    const today = getTodayIsoDate();

    // 1. Create recipe -> plan it for today -> send ingredients to shopping
    const recipe = createRecipe(
      {
        title: "Pasta al pesto",
        servings: 2,
        ingredients: [
          { name: "Espaguetis", quantity: 250, unit: "g", aisle: "despensa" },
          { name: "Salsa pesto", quantity: 1, unit: "bote", aisle: "despensa" },
        ],
        steps: [{ text: "Cocer la pasta 10 min", timerMinutes: 10 }],
      },
      db
    );

    upsertMealPlan(
      {
        plan_date: today,
        meal_slot: "lunch",
        recipe_id: recipe.id,
        servings: 4,
      },
      db
    );

    const sent = sendMealsToShopping(today, today, db);
    expect(sent.addedCount).toBe(2);

    const { items: shoppingList } = listShoppingItems(db);
    const pastaItem = shoppingList.find((i) => i.name === "Espaguetis");
    expect(pastaItem).toBeDefined();
    expect(pastaItem?.is_checked).toBe(0);
    expect(pastaItem?.quantity).toBe("500 g"); // scaled 4/2 = 2x

    // 2. Add pantry item expiring in 1 day
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowIso = getTodayIsoDate(tomorrow);

    createPantryItem(
      {
        name: "Yogur natural",
        location: "fridge",
        quantity: 2,
        expiry_date: tomorrowIso,
      },
      db
    );
    const pantry = listPantryItems("all", db);
    expect(pantry[0].name).toBe("Yogur natural");
    expect(pantry[0].days_left).toBe(1);

    // 3. Complete chore -> verify completed_today & streak
    const chore = createChore({ title: "Revisión Neo", category: "pet" }, db);
    const toggled = toggleChoreToday(chore.id, 1, db);
    expect(toggled?.completed_today).toBe(true);
    expect(toggled?.streak_count).toBeGreaterThanOrEqual(1);

    // 4. Create pinned note -> appears first
    createNote(
      {
        title: "Nota urgente",
        content: "Comprar regalo",
        color: "rose",
        is_pinned: true,
      },
      db
    );
    const allNotes = listNotes(db);
    expect(allNotes[0].title).toBe("Nota urgente");
    expect(allNotes[0].is_pinned).toBe(1);

    sqlite.close();
  });
});
