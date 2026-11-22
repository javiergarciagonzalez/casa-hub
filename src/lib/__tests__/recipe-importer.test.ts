import { describe, it, expect } from "vitest";
import { extractRecipeFromHtml } from "../recipe-importer";

describe("Recipe JSON-LD Importer", () => {
  it("extracts recipe from HTML with @graph, ISO duration, and timer minutes", () => {
    const html = `
      <!doctype html>
      <html>
        <head>
          <script type="application/ld+json">
            {
              "@context": "https://schema.org",
              "@graph": [
                { "@type": "WebPage", "name": "Blog" },
                {
                  "@type": "Recipe",
                  "name": "Arroz con pollo",
                  "description": "Receta casera tradicional.",
                  "prepTime": "PT15M",
                  "cookTime": "PT1H15M",
                  "recipeYield": "4 raciones",
                  "recipeCategory": "Comida",
                  "recipeIngredient": [
                    "400 g Arroz",
                    "500 g Pollo troceado",
                    "1 Pimiento rojo"
                  ],
                  "recipeInstructions": [
                    { "@type": "HowToStep", "text": "Sofreír el pollo y el pimiento durante 10 minutos." },
                    { "@type": "HowToStep", "text": "Añadir el arroz y el caldo, cocer 18 min." }
                  ]
                }
              ]
            }
          </script>
        </head>
        <body></body>
      </html>
    `;

    const draft = extractRecipeFromHtml(html, "https://ejemplo.com/arroz");
    expect(draft).not.toBeNull();
    expect(draft?.title).toBe("Arroz con pollo");
    expect(draft?.prep_minutes).toBe(15);
    expect(draft?.cook_minutes).toBe(75);
    expect(draft?.servings).toBe(4);
    expect(draft?.ingredients).toHaveLength(3);
    expect(draft?.ingredients[0].quantity).toBe(400);
    expect(draft?.steps[0].timerMinutes).toBe(10);
    expect(draft?.steps[1].timerMinutes).toBe(18);
  });
});
