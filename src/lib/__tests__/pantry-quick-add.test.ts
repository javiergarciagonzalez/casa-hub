import { describe, expect, it } from "vitest";
import type { PantryItemDTO } from "@/lib/repos/pantry";
import {
  findMatchingPantryItem,
  parseQuantityAndUnit,
} from "@/lib/pantry-quick-add";

function makePantryItem(
  overrides: Partial<PantryItemDTO> = {}
): PantryItemDTO {
  return {
    id: 1,
    name: "Leche entera",
    location: "fridge",
    quantity: 2,
    unit: "l",
    expiry_date: null,
    aisle: "lacteos",
    image_url: null,
    notes: null,
    updated_at: "2026-01-01",
    days_left: null,
    ...overrides,
  };
}

describe("pantry-quick-add", () => {
  it("parses quantity and unit strings from shopping list and recipes", () => {
    expect(parseQuantityAndUnit("500 g")).toEqual({ quantity: 500, unit: "g" });
    expect(parseQuantityAndUnit("1,5 litros")).toEqual({
      quantity: 1.5,
      unit: "l",
    });
    expect(parseQuantityAndUnit("3")).toEqual({ quantity: 3, unit: "ud" });
    expect(parseQuantityAndUnit("al gusto")).toEqual({
      quantity: 1,
      unit: "ud",
    });
    expect(parseQuantityAndUnit(250, "gramos")).toEqual({
      quantity: 250,
      unit: "g",
    });
  });

  it("matches existing pantry items ignoring accents and case", () => {
    const items = [
      makePantryItem({ id: 1, name: "Salmón fresco" }),
      makePantryItem({ id: 2, name: "Arroz redondo" }),
    ];

    expect(findMatchingPantryItem("salmon", items)?.id).toBe(1);
    expect(findMatchingPantryItem("Arroz", items)?.id).toBe(2);
    expect(findMatchingPantryItem("Tomate frito", items)).toBeUndefined();
  });
});
