import { NextResponse } from "next/server";
import { listPantryItems } from "@/lib/repos/pantry";
import {
  listShoppingItems,
  replacePendingShoppingItems,
} from "@/lib/repos/shopping";
import { optimizeShoppingListWithAI } from "@/lib/shopping-optimizer";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));

    if (body?.action === "apply") {
      if (!Array.isArray(body.items)) {
        return NextResponse.json(
          { error: "Falta la lista de productos para aplicar" },
          { status: 400 }
        );
      }

      const inserted = replacePendingShoppingItems(body.items);
      return NextResponse.json({
        appliedCount: inserted.length,
        items: inserted,
      });
    }

    const { items } = listShoppingItems();
    const pending = items.filter((i) => i.is_checked === 0);
    const pantry = listPantryItems("all");

    const suggestion = await optimizeShoppingListWithAI(pending, pantry);
    return NextResponse.json(suggestion);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Error al optimizar la lista de la compra",
      },
      { status: 500 }
    );
  }
}
