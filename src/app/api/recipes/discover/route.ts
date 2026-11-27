import { NextResponse } from "next/server";
import { discoverRecipesFromApi } from "@/lib/mealdb";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q") || "";
  const category = searchParams.get("category") || "";

  const recipes = await discoverRecipesFromApi({ q, category });
  return NextResponse.json({ recipes });
}
