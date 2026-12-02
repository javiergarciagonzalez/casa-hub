import { describe, expect, it } from "vitest";
import {
  findEquivalentShoppingIds,
  normalizeIngredientKey,
  optimizeShoppingListDeterministic,
} from "@/lib/shopping-optimizer";
import { initDatabase } from "@/db";
import {
  addOrReactivateShoppingItem,
  listShoppingItems,
  replacePendingShoppingItems,
  updateShoppingItem,
} from "@/lib/repos/shopping";

describe("shopping-optimizer", () => {
  it("normalizes recipe-style ingredient prefixes and qualifiers", () => {
    expect(normalizeIngredientKey("Dientes de ajo picado")).toBe("ajo");
    expect(normalizeIngredientKey("Pizca de sal al gusto")).toBe("sal");
  });

  it("finds all equivalent duplicate shopping item ids", () => {
    const items = [
      { id: 1, name: "Sal" },
      { id: 2, name: "Pizca de sal" },
      { id: 3, name: "Sal al gusto" },
      { id: 4, name: "Tomates" },
      { id: 5, name: "Tomate" },
    ];

    expect(findEquivalentShoppingIds("Sal", items)).toEqual([1, 2, 3]);
    expect(findEquivalentShoppingIds("Tomate", items)).toEqual([4, 5]);
  });

  it("merges duplicates and sums compatible quantities deterministically", () => {
    const result = optimizeShoppingListDeterministic([
      { id: 1, name: "Sal", quantity: "1 pizca", aisle: "despensa" },
      { id: 2, name: "Sal al gusto", quantity: "1", aisle: "despensa" },
      { id: 3, name: "Pechuga de pollo", quantity: "300 g", aisle: "carniceria" },
      { id: 4, name: "Pechuga de pollo", quantity: "700 g", aisle: "carniceria" },
      { id: 5, name: "Dientes de ajo", quantity: "3 ud", aisle: "frutas" },
      { id: 6, name: "Ajos", quantity: "2 ud", aisle: "frutas" },
    ]);

    expect(result.originalCount).toBe(6);
    expect(result.optimizedCount).toBe(3);

    const chicken = result.items.find((i) =>
      i.name.toLowerCase().includes("pollo")
    );
    expect(chicken?.quantity).toBe("1 kg");

    const garlic = result.items.find((i) =>
      i.name.toLowerCase().includes("ajo")
    );
    expect(garlic?.quantity).toBe("5 ud");
  });

  it("recategorizes items marked as otros using expanded aisle rules", () => {
    const result = optimizeShoppingListDeterministic([
      { id: 1, name: "Aceite de oliva virgen extra", quantity: "2 cdas", aisle: "otros" },
      { id: 2, name: "Tomate frito", quantity: "1 bote", aisle: "otros" },
      { id: 3, name: "Calabacín", quantity: "2 ud", aisle: "otros" },
      { id: 4, name: "Bacalao fresco", quantity: "400 g", aisle: "otros" },
    ]);

    expect(result.items.find((i) => i.name.includes("Aceite"))?.aisle).toBe("despensa");
    expect(result.items.find((i) => i.name.includes("Tomate frito"))?.aisle).toBe("despensa");
    expect(result.items.find((i) => i.name.includes("Calabacin"))?.aisle).toBe("fruta_verdura");
    expect(result.items.find((i) => i.name.includes("Bacalao"))?.aisle).toBe("carne_pescado");
  });

  it("replaces only pending shopping items when applying optimized list", () => {
    const { db, sqlite } = initDatabase(":memory:");
    const done = addOrReactivateShoppingItem(
      { name: "Pan", quantity: "1" },
      db
    );
    updateShoppingItem(done.id, { is_checked: 1 }, db);

    addOrReactivateShoppingItem({ name: "Sal", quantity: "1" }, db);
    addOrReactivateShoppingItem({ name: "Sal fina", quantity: "1" }, db);

    replacePendingShoppingItems(
      [{ name: "Sal", quantity: "1 paquete", aisle: "despensa" }],
      db
    );

    const { items } = listShoppingItems(db);
    expect(items.filter((i) => i.is_checked === 0)).toHaveLength(1);
    expect(
      items.some((i) => i.name === "Pan" && i.is_checked === 1)
    ).toBe(true);
    expect(items.find((i) => i.is_checked === 0)?.quantity).toBe("1 paquete");
    sqlite.close();
  });
});
