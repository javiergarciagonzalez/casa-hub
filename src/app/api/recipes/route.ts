import { NextResponse } from "next/server";
import { createRecipe, listRecipes } from "@/lib/repos/recipes";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const q = url.searchParams.get("q") || undefined;
    const tag = url.searchParams.get("tag") || undefined;
    const favorite = url.searchParams.get("favorite") === "1";
    const items = listRecipes({ q, tag, favorite });
    return NextResponse.json(items);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error al listar recetas" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body?.title || typeof body.title !== "string" || !body.title.trim()) {
      return NextResponse.json(
        { error: "El título de la receta es obligatorio" },
        { status: 400 }
      );
    }

    const created = createRecipe({
      title: body.title,
      description: body.description,
      image_url: body.image_url,
      source_url: body.source_url,
      prep_minutes: typeof body.prep_minutes === "number" ? body.prep_minutes : 15,
      cook_minutes: typeof body.cook_minutes === "number" ? body.cook_minutes : 20,
      servings: typeof body.servings === "number" ? body.servings : 2,
      tags: Array.isArray(body.tags) ? body.tags : [],
      ingredients: Array.isArray(body.ingredients) ? body.ingredients : [],
      steps: Array.isArray(body.steps) ? body.steps : [],
      is_favorite: body.is_favorite,
    });
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error al crear receta" },
      { status: 500 }
    );
  }
}
