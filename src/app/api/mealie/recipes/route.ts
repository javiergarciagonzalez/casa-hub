import { NextResponse } from "next/server";
import { getMealieRecipeDetail, listMealieRecipes } from "@/lib/mealie";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q") || "";
  const slug = searchParams.get("slug") || "";

  if (slug) {
    const detail = await getMealieRecipeDetail(slug);
    if (!detail) {
      return NextResponse.json({ error: "Receta no encontrada" }, { status: 404 });
    }
    return NextResponse.json({ recipe: detail });
  }

  const data = await listMealieRecipes(q);
  return NextResponse.json(data);
}
