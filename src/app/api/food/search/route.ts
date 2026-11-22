import { NextResponse } from "next/server";
import { searchFoodProducts } from "@/lib/food-search";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") || "").trim();
  const items = await searchFoodProducts(q, 6000);
  return NextResponse.json(items);
}
