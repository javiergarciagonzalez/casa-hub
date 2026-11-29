import { describe, it, expect } from "vitest";
import { initDatabase } from "@/db";
import { guessAisle } from "@/lib/aisles";
import {
  addOrReactivateShoppingItem,
  clearCheckedShoppingItems,
  listShoppingItems,
  updateShoppingItem,
} from "../shopping";

describe("Shopping Repository and Aisle Guesser", () => {
  it("guesses aisles in Spanish accurately", () => {
    expect(guessAisle("Leche semidesnatada")).toBe("lacteos");
    expect(guessAisle("Tomates cherry")).toBe("fruta_verdura");
    expect(guessAisle("Salmón fresco")).toBe("carne_pescado");
    expect(guessAisle("Pienso Neo")).toBe("mascota");
    expect(guessAisle("Patatas fritas")).toBe("snacks");
    expect(guessAisle("Chocolate con leche")).toBe("dulces");
    expect(guessAisle("Producto raro")).toBe("otros");
  });

  it("adds items, reactivates checked duplicates, and preserves staples on clearChecked", () => {
    const { db, sqlite } = initDatabase(":memory:");

    const added = addOrReactivateShoppingItem(
      { name: "Manzanas", quantity: "1 kg" },
      db
    );
    expect(added.aisle).toBe("fruta_verdura");
    expect(added.is_checked).toBe(0);

    // Check it
    updateShoppingItem(added.id, { is_checked: 1 }, db);

    // Re-adding reactivates instead of duplicating
    const reactivated = addOrReactivateShoppingItem(
      { name: "manzanas", quantity: "2 kg" },
      db
    );
    expect(reactivated.id).toBe(added.id);
    expect(reactivated.is_checked).toBe(0);
    expect(reactivated.quantity).toBe("2 kg");

    // Check again and clearChecked
    updateShoppingItem(added.id, { is_checked: 1 }, db);
    const cleared = clearCheckedShoppingItems(db);
    expect(cleared).toBe(1);

    // Seeded staples (is_staple = 1, is_checked = 1) must remain
    const { staples } = listShoppingItems(db);
    expect(staples.length).toBeGreaterThanOrEqual(5);

    sqlite.close();
  });
});
