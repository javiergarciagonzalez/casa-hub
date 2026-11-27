import { describe, expect, it } from "vitest";
import { scaleIngredient } from "@/lib/ingredient-scaler";

describe("scaleIngredient", () => {
  it("scales structured quantity and unit", () => {
    const res = scaleIngredient(
      { name: "Pasta", quantity: 200, unit: "g", aisle: "despensa" },
      1.5
    );
    expect(res.name).toBe("Pasta");
    expect(res.qtyText).toBe("300 g");
    expect(res.shoppingQty).toBe("300 g");
  });

  it("scales embedded integer quantity in name when quantity is null", () => {
    const res = scaleIngredient(
      { name: "200 gr de queso mozzarella", quantity: null, unit: "", aisle: "otros" },
      2
    );
    expect(res.name).toBe("400 gr de queso mozzarella");
  });

  it("scales embedded fraction in name when quantity is null", () => {
    const res = scaleIngredient(
      { name: "1/2 taza de aceite", quantity: null, unit: "", aisle: "otros" },
      2
    );
    expect(res.name).toBe("1 taza de aceite");
  });

  it("scales embedded unicode fraction and decimal in name", () => {
    expect(
      scaleIngredient(
        { name: "½ cebolla picada", quantity: null, unit: "", aisle: "otros" },
        3
      ).name
    ).toBe("1.5 cebolla picada");

    expect(
      scaleIngredient(
        { name: "1,5 litros de caldo", quantity: null, unit: "", aisle: "otros" },
        2
      ).name
    ).toBe("3 litros de caldo");
  });

  it("scales ranges in name", () => {
    const res = scaleIngredient(
      { name: "2-3 dientes de ajo", quantity: null, unit: "", aisle: "otros" },
      2
    );
    expect(res.name).toBe("4-6 dientes de ajo");
  });

  it("leaves unquantified ingredients unchanged", () => {
    const res = scaleIngredient(
      { name: "Sal y pimienta al gusto", quantity: null, unit: "", aisle: "otros" },
      2
    );
    expect(res.name).toBe("Sal y pimienta al gusto");
  });
});
