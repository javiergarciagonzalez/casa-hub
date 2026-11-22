import { NextResponse } from "next/server";
import { recommendRecipes } from "@/lib/recipe-recommender";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const maxMinParam = url.searchParams.get("max_minutes");
    const maxMinutes = maxMinParam ? Number(maxMinParam) : null;

    const results = recommendRecipes({
      meal_type: url.searchParams.get("meal_type") || "all",
      max_minutes: maxMinutes && Number.isFinite(maxMinutes) ? maxMinutes : null,
      prep_effort: url.searchParams.get("prep_effort") || "all",
      mood: url.searchParams.get("mood") || "all",
      diet: url.searchParams.get("diet") || "all",
    });

    return NextResponse.json(results);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error al recomendar recetas" },
      { status: 500 }
    );
  }
}
