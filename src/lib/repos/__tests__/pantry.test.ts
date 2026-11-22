import { describe, it, expect } from "vitest";
import { initDatabase } from "@/db";
import {
  createPantryItem,
  deletePantryItem,
  listPantryItems,
  updatePantryItem,
} from "../pantry";

describe("Pantry Repository", () => {
  it("creates, sorts by expiry date, updates quantity, and deletes pantry items", () => {
    const { db, sqlite } = initDatabase(":memory:");

    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowIso = tomorrow.toISOString().slice(0, 10);

    const later = new Date();
    later.setDate(later.getDate() + 10);
    const laterIso = later.toISOString().slice(0, 10);

    createPantryItem(
      { name: "Arroz", location: "pantry", quantity: 2, expiry_date: null },
      db
    );
    createPantryItem(
      { name: "Yogur", location: "fridge", quantity: 4, expiry_date: laterIso },
      db
    );
    const urgent = createPantryItem(
      { name: "Pollo", location: "fridge", quantity: 1, expiry_date: tomorrowIso },
      db
    );

    const list = listPantryItems("all", db);
    expect(list).toHaveLength(3);
    expect(list[0].name).toBe("Pollo");
    expect(list[0].days_left).toBe(1);
    expect(list[2].name).toBe("Arroz");
    expect(list[2].days_left).toBeNull();

    const updated = updatePantryItem(urgent.id, { quantity: 3 }, db);
    expect(updated?.quantity).toBe(3);

    expect(deletePantryItem(urgent.id, db)).toBe(true);
    expect(listPantryItems("all", db)).toHaveLength(2);

    sqlite.close();
  });
});
