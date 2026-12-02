import { describe, expect, it } from "vitest";
import type { RecommendedRecipeDTO } from "@/lib/recipe-recommender";
import {
  DEFAULT_PICKER_FILTERS,
  extractTopTags,
  filterAndSortRecipes,
  getInitialMealTypeForSlot,
  normalizeSearchText,
  pickRandomRecipe,
} from "@/lib/recipe-picker";

function makeRecipe(
  overrides: Partial<RecommendedRecipeDTO> = {}
): RecommendedRecipeDTO {
  return {
    id: 1,
    title: "Pollo al limón",
    description: "Plato casero rápido",
    image_url: null,
    source_url: null,
    prep_minutes: 10,
    cook_minutes: 15,
    servings: 2,
    meal_type: "comida",
    prep_effort: "poca_prep",
    mood: "saludable",
    cuisine: "española",
    tags: ["mediterranea", "alta_proteina"],
    ingredients: [
      { name: "Pechuga de pollo", quantity: 400, unit: "g" },
      { name: "Limón", quantity: 1, unit: "ud" },
    ],
    steps: [],
    is_favorite: 0,
    created_at: "2026-01-01",
    updated_at: "2026-01-01",
    score: 10,
    expiringMatches: [],
    pantryMatches: [],
    favoriteMatches: [],
    missingIngredients: [],
    coveragePercent: 0,
    ...overrides,
  };
}

describe("recipe-picker", () => {
  it("normalizes accents and whitespace", () => {
    expect(normalizeSearchText("  Salmón   al Horno  ")).toBe(
      "salmon al horno"
    );
  });

  it("maps meal slots to initial mealType filter", () => {
    expect(getInitialMealTypeForSlot("lunch")).toBe("comida");
    expect(getInitialMealTypeForSlot("dinner")).toBe("cena");
    expect(getInitialMealTypeForSlot("breakfast")).toBe("all");
  });

  it("searches across title, ingredients, tags, and description without accents", () => {
    const recipes = [
      makeRecipe({ id: 1, title: "Lentejas estofadas", tags: ["cuchara"] }),
      makeRecipe({
        id: 2,
        title: "Bowl templado",
        ingredients: [{ name: "Salmón fresco", quantity: 200, unit: "g" }],
      }),
      makeRecipe({ id: 3, title: "Tortilla francesa", meal_type: "cena" }),
    ];

    expect(
      filterAndSortRecipes(recipes, {
        ...DEFAULT_PICKER_FILTERS,
        query: "salmon",
      }).map((r) => r.id)
    ).toEqual([2]);

    expect(
      filterAndSortRecipes(recipes, {
        ...DEFAULT_PICKER_FILTERS,
        query: "cuchara",
      }).map((r) => r.id)
    ).toEqual([1]);
  });

  it("filters by mealType (including ambos), quickOnly, favoriteOnly, pantryOnly, mood, and tag", () => {
    const recipes = [
      makeRecipe({
        id: 1,
        meal_type: "comida",
        prep_minutes: 10,
        cook_minutes: 10,
        is_favorite: 1,
        coveragePercent: 75,
        mood: "rapido",
        tags: ["pasta"],
        score: 20,
      }),
      makeRecipe({
        id: 2,
        meal_type: "ambos",
        prep_minutes: 20,
        cook_minutes: 30,
        is_favorite: 0,
        coveragePercent: 20,
        mood: "casero",
        tags: ["cuchara"],
        score: 50,
      }),
      makeRecipe({
        id: 3,
        meal_type: "cena",
        prep_minutes: 5,
        cook_minutes: 10,
        is_favorite: 0,
        coveragePercent: 0,
        expiringMatches: [{ name: "Espinacas", days_left: 2 }],
        mood: "ligero",
        tags: ["vegetariana"],
        score: 60,
      }),
    ];

    expect(
      filterAndSortRecipes(recipes, {
        ...DEFAULT_PICKER_FILTERS,
        mealType: "comida",
      }).map((r) => r.id)
    ).toEqual([2, 1]); // sorted by score desc

    expect(
      filterAndSortRecipes(recipes, {
        ...DEFAULT_PICKER_FILTERS,
        quickOnly: true,
      }).map((r) => r.id)
    ).toEqual([3, 1]);

    expect(
      filterAndSortRecipes(recipes, {
        ...DEFAULT_PICKER_FILTERS,
        favoriteOnly: true,
      }).map((r) => r.id)
    ).toEqual([1]);

    expect(
      filterAndSortRecipes(recipes, {
        ...DEFAULT_PICKER_FILTERS,
        pantryOnly: true,
      }).map((r) => r.id)
    ).toEqual([3, 1]);

    expect(
      filterAndSortRecipes(recipes, {
        ...DEFAULT_PICKER_FILTERS,
        tag: "cuchara",
      }).map((r) => r.id)
    ).toEqual([2]);
  });

  it("extracts top tags ignoring generic slot/origin tags", () => {
    const recipes = [
      makeRecipe({ id: 1, tags: ["comida", "española", "cuchara", "pescado"] }),
      makeRecipe({ id: 2, tags: ["cena", "pescado", "ligera"] }),
    ];

    const top = extractTopTags(recipes, 3);
    expect(top[0]).toEqual({ tag: "pescado", count: 2 });
    expect(top.some((t) => t.tag === "comida")).toBe(false);
  });

  it("picks a random recipe avoiding excluded id when possible", () => {
    const recipes = [makeRecipe({ id: 1 }), makeRecipe({ id: 2 })];
    expect(pickRandomRecipe(recipes, 1)?.id).toBe(2);
    expect(pickRandomRecipe([], 1)).toBeNull();
  });
});
