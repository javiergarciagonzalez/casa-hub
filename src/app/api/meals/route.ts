import { NextResponse } from "next/server";
import {
  copyPreviousWeekMeals,
  listMealsByRange,
  upsertMealPlan,
  type MealSlot,
} from "@/lib/repos/meals";
import { getTodayIsoDate } from "@/lib/formatters";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const today = getTodayIsoDate();
    const start = url.searchParams.get("start") || today;
    const end = url.searchParams.get("end") || today;
    const items = listMealsByRange(start, end);
    return NextResponse.json(items);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error al listar menú" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();

    if (body?.action === "copy-previous" && typeof body.targetStart === "string") {
      const copiedCount = copyPreviousWeekMeals(body.targetStart);
      return NextResponse.json({ copiedCount });
    }

    if (!body?.plan_date || !body?.meal_slot) {
      return NextResponse.json(
        { error: "plan_date y meal_slot son obligatorios" },
        { status: 400 }
      );
    }

    const saved = upsertMealPlan({
      plan_date: body.plan_date,
      meal_slot: body.meal_slot as MealSlot,
      recipe_id: body.recipe_id ?? null,
      custom_title: body.custom_title ?? null,
      servings: typeof body.servings === "number" ? body.servings : 2,
      notes: body.notes ?? null,
    });
    return NextResponse.json(saved, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error al guardar comida" },
      { status: 500 }
    );
  }
}
