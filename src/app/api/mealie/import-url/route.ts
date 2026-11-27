import { NextResponse } from "next/server";
import { importUrlViaMealie } from "@/lib/mealie";
import { createRecipe } from "@/lib/repos/recipes";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const url = typeof body?.url === "string" ? body.url.trim() : "";
    const saveToCasaHub = Boolean(body?.saveToCasaHub ?? true);

    if (!url || (!url.startsWith("http://") && !url.startsWith("https://"))) {
      return NextResponse.json(
        { error: "Introduce una URL válida (http:// o https://)" },
        { status: 400 }
      );
    }

    const res = await importUrlViaMealie(url);
    if (!res.ok || !res.recipe) {
      return NextResponse.json(
        { error: res.error || "No se pudo importar desde Mealie" },
        { status: 422 }
      );
    }

    if (saveToCasaHub) {
      const saved = createRecipe({
        title: res.recipe.name,
        description: res.recipe.description || null,
        image_url: res.recipe.image_url,
        source_url: res.recipe.org_url || url,
        prep_minutes: res.recipe.prep_minutes,
        cook_minutes: res.recipe.cook_minutes,
        servings: res.recipe.servings,
        tags: res.recipe.tags,
        ingredients: res.recipe.ingredients,
        steps: res.recipe.steps,
      });
      return NextResponse.json({ recipe: res.recipe, saved }, { status: 201 });
    }

    return NextResponse.json({ recipe: res.recipe });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error importando URL en Mealie" },
      { status: 500 }
    );
  }
}
