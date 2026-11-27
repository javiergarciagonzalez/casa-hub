import { NextResponse } from "next/server";
import { extractRecipeFromHtml, isSafePublicHttpUrl } from "@/lib/recipe-importer";
import { getMealieConfig, importUrlViaMealie } from "@/lib/mealie";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const url = typeof body?.url === "string" ? body.url.trim() : "";
    if (!url || !isSafePublicHttpUrl(url)) {
      return NextResponse.json(
        { error: "URL inválida. Debe empezar por http:// o https:// pública." },
        { status: 400 }
      );
    }

    // Use Mealie's recipe-scrapers silently in the background when configured
    const mealieCfg = await getMealieConfig();
    if (mealieCfg) {
      const viaMealie = await importUrlViaMealie(url);
      if (viaMealie.ok && viaMealie.recipe) {
        return NextResponse.json({
          title: viaMealie.recipe.name,
          description: viaMealie.recipe.description,
          image_url: viaMealie.recipe.image_url,
          source_url: viaMealie.recipe.org_url || url,
          prep_minutes: viaMealie.recipe.prep_minutes,
          cook_minutes: viaMealie.recipe.cook_minutes,
          servings: viaMealie.recipe.servings,
          tags: viaMealie.recipe.tags,
          ingredients: viaMealie.recipe.ingredients,
          steps: viaMealie.recipe.steps,
        });
      }
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          "User-Agent":
            "Mozilla/5.0 (compatible; CasaHubBot/1.0; +http://localhost)",
          Accept: "text/html,application/xhtml+xml",
        },
      });
      if (!res.ok) {
        return NextResponse.json(
          { error: `No se pudo descargar la página (HTTP ${res.status})` },
          { status: 400 }
        );
      }

      const html = await res.text();
      const draft = extractRecipeFromHtml(html, url);
      if (!draft) {
        return NextResponse.json(
          { error: "No se encontraron datos estructurados de receta (JSON-LD) en esa URL." },
          { status: 404 }
        );
      }

      return NextResponse.json(draft);
    } finally {
      clearTimeout(timeout);
    }
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Error al importar la receta",
      },
      { status: 500 }
    );
  }
}
