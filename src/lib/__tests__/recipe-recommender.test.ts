import { afterEach, describe, expect, it } from "vitest";
import type Database from "better-sqlite3";
import { initDatabase } from "@/db";
import { createPantryItem } from "@/lib/repos/pantry";
import { parseOrderLinesFallback, upsertFavoriteProduct } from "@/lib/repos/favorites";
import { recommendRecipes } from "@/lib/recipe-recommender";

let sqlite: Database.Database | null = null;

function createTestDb() {
  const res = initDatabase(":memory:");
  sqlite = res.sqlite;
  return res.db;
}

afterEach(() => {
  sqlite?.close();
  sqlite = null;
});

describe("recipe-recommender & favorites", () => {
  it("seeds Spanish catalog and prioritizes recipes using expiring pantry items", () => {
    const db = createTestDb();
    const tomorrow = new Date(Date.now() + 86400_000).toISOString().slice(0, 10);

    createPantryItem(
      {
        name: "Salmón",
        location: "fridge",
        quantity: 2,
        unit: "ud",
        expiry_date: tomorrow,
      },
      db
    );
    upsertFavoriteProduct({ name: "Patatas", source: "carrefour" }, db);

    const recs = recommendRecipes({}, db);
    expect(recs.length).toBeGreaterThanOrEqual(45);

    const salmonRec = recs.find((r) => r.title.toLowerCase().includes("salmón"));
    expect(salmonRec).toBeDefined();
    expect(salmonRec!.expiringMatches.length).toBeGreaterThan(0);

    const guiltyPleasures = recommendRecipes({ mood: "placer_culpable" }, db);
    expect(guiltyPleasures.length).toBeGreaterThanOrEqual(5);
    expect(guiltyPleasures.every((r) => r.mood === "placer_culpable")).toBe(true);
  });

  it("extracts product names from Carrefour order text", () => {
    const sample = `
      Pedido Carrefour Online #12345
      2 x Pechuga de pollo fileteada 5,40 €
      Leche entera Asturiana 1,05 €
      Total pedido: 6,45 €
    `;
    const products = parseOrderLinesFallback(sample);
    expect(products).toContain("Pechuga de pollo fileteada");
    expect(products).toContain("Leche entera Asturiana");
    expect(products.some((p) => p.toLowerCase().includes("total"))).toBe(false);
  });
});
